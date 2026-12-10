// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador de Autenticación (Prisma + JWT)  ║
// ║  Bcrypt auto-upgrade, comparación en tiempo constante,       ║
// ║  transacciones atómicas y auditoría de seguridad             ║
// ╚══════════════════════════════════════════════════════════════╝

import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma';
import { env } from '../config/env';
import { authEventsTotal } from '../telemetry/metrics';
import { registrarAuditoria } from '../services/audit.service';
import { catalogCache, tenantCache } from '../utils/cache';
import type { JwtPayload } from '../types';

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ─── POST /api/auth/login ───────────────────────────────────────
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { usuario, contraseña, rol } = req.body;

    const user = await prisma.usuario.findFirst({
      where: {
        activo: true,
        OR: [
          { nombre: usuario },
          { correo: usuario.toLowerCase() },
        ],
        ...(rol ? { rol } : {}),
      },
      include: {
        viviendas: {
          select: { id_vivienda: true },
          orderBy: { id_vivienda: 'asc' },
          take: 1,
        },
      },
    });

    if (!user) {
      authEventsTotal.inc({ event: 'login_failed' });
      registrarAuditoria({
        accion: 'AUTH_LOGIN_FALLIDO',
        recurso: 'usuarios',
        detalles: { usuario_intentado: usuario, motivo: 'usuario_no_encontrado' },
      });
      res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
      return;
    }

    let validPassword = false;
    let requiresRehash = false;

    if (user.contrasena.startsWith('$2')) {
      validPassword = await bcrypt.compare(contraseña, user.contrasena);
    } else {
      // Migración transparente: si algún usuario legacy quedó en texto plano, se valida y re-hashea de inmediato
      validPassword = safeTimingEqual(user.contrasena, contraseña);
      requiresRehash = validPassword;
    }

    if (!validPassword) {
      authEventsTotal.inc({ event: 'login_failed' });
      registrarAuditoria({
        idUsuario: user.id_usuario,
        accion: 'AUTH_LOGIN_FALLIDO',
        recurso: 'usuarios',
        recursoId: user.id_usuario,
        detalles: { motivo: 'credenciales_invalidas' },
      });
      res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
      return;
    }

    if (requiresRehash) {
      const upgradedHash = await bcrypt.hash(contraseña, env.BCRYPT_ROUNDS);
      await prisma.usuario.update({
        where: { id_usuario: user.id_usuario },
        data: { contrasena: upgradedHash },
      });
    }

    const viviendaId = user.viviendas[0]?.id_vivienda;
    if (viviendaId) {
      tenantCache.set(`user:${user.id_usuario}`, viviendaId);
    }

    const payload: JwtPayload = {
      id: user.id_usuario,
      nombre: user.nombre,
      correo: user.correo,
      rol: user.rol,
      ...(viviendaId ? { id_vivienda: viviendaId } : {}),
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    authEventsTotal.inc({ event: 'login_success' });
    registrarAuditoria({
      idUsuario: user.id_usuario,
      accion: 'AUTH_LOGIN_EXITOSO',
      recurso: 'usuarios',
      recursoId: user.id_usuario,
      detalles: { rol: user.rol, id_vivienda: viviendaId ?? null },
    });

    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: {
        id: user.id_usuario,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/auth/register ────────────────────────────────────
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { nombre, correo, contraseña, rol, clave_secreta, id_vivienda } = req.body;

    if (rol === 'admin') {
      if (!clave_secreta || !safeTimingEqual(clave_secreta, env.ADMIN_SECRET_KEY)) {
        authEventsTotal.inc({ event: 'forbidden' });
        registrarAuditoria({
          accion: 'AUTH_REGISTRO_ADMIN_DENEGADO',
          recurso: 'usuarios',
          detalles: { correo },
        });
        res.status(403).json({ mensaje: 'Clave secreta de administrador incorrecta' });
        return;
      }
    }

    if (rol === 'usuario' && !id_vivienda) {
      res.status(400).json({ mensaje: 'Los usuarios deben seleccionar una vivienda' });
      return;
    }

    const existing = await prisma.usuario.findUnique({
      where: { correo },
      select: { id_usuario: true },
    });

    if (existing) {
      res.status(400).json({ mensaje: 'El correo ya está registrado' });
      return;
    }

    if (rol === 'usuario' && id_vivienda) {
      const vivExists = await prisma.vivienda.findUnique({
        where: { id_vivienda },
        select: { id_vivienda: true },
      });
      if (!vivExists) {
        res.status(404).json({ mensaje: 'La vivienda seleccionada no existe' });
        return;
      }
    }

    const hashedPassword = await bcrypt.hash(contraseña, env.BCRYPT_ROUNDS);

    // Transacción atómica: crear usuario y asociar vivienda
    const nuevoUsuario = await prisma.$transaction(async (tx) => {
      const created = await tx.usuario.create({
        data: {
          nombre,
          correo,
          contrasena: hashedPassword,
          rol,
          activo: true,
        },
      });

      if (rol === 'usuario' && id_vivienda) {
        await tx.vivienda.update({
          where: { id_vivienda },
          data: { id_usuario: created.id_usuario },
        });
      }

      return created;
    });

    catalogCache.invalidate('public:viviendas');
    if (id_vivienda) {
      tenantCache.set(`user:${nuevoUsuario.id_usuario}`, id_vivienda);
    }

    const payload: JwtPayload = {
      id: nuevoUsuario.id_usuario,
      nombre: nuevoUsuario.nombre,
      correo: nuevoUsuario.correo,
      rol: nuevoUsuario.rol,
      ...(id_vivienda ? { id_vivienda } : {}),
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    authEventsTotal.inc({ event: 'register_success' });
    registrarAuditoria({
      idUsuario: nuevoUsuario.id_usuario,
      accion: 'AUTH_USUARIO_REGISTRADO',
      recurso: 'usuarios',
      recursoId: nuevoUsuario.id_usuario,
      detalles: { rol, id_vivienda: id_vivienda ?? null },
    });

    res.status(201).json({
      mensaje: 'Usuario registrado exitosamente',
      token,
      usuario: {
        id: nuevoUsuario.id_usuario,
        nombre: nuevoUsuario.nombre,
        correo: nuevoUsuario.correo,
        rol: nuevoUsuario.rol,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/auth/viviendas ────────────────────────────────────
// Omite dirección exacta en endpoint público para no exponer PII innecesaria
export const getViviendas = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const viviendas = await catalogCache.getOrSet(
      'public:viviendas',
      () =>
        prisma.vivienda.findMany({
          select: {
            id_vivienda: true,
            nombre_vivienda: true,
            ciudad: true,
          },
          orderBy: { id_vivienda: 'asc' },
        }),
      2 * 60 * 1000
    );
    res.json(viviendas);
  } catch (error) {
    next(error);
  }
};
