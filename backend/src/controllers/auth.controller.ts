// ╔══════════════════════════════════════════════════════════════╗
// ║  ThunderShock — Controlador de Autenticación                ║
// ║  Login + Registro con roles (admin/usuario)                 ║
// ╚══════════════════════════════════════════════════════════════╝
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import type { JwtPayload } from '../types';

const JWT_SECRET = process.env.JWT_SECRET || 'thundershock_secret_key_2026';
const CLAVE_SECRETA_ADMIN = '32577915';

// ─── LOGIN ──────────────────────────────────────────────────────
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { usuario, contraseña, rol } = req.body;

    if (!usuario || !contraseña) {
      res.status(400).json({ mensaje: 'Usuario y contraseña son requeridos' });
      return;
    }

    let query = 'SELECT * FROM usuarios WHERE (nombre = ? OR correo = ?) AND activo = 1';
    const params: any[] = [usuario, usuario];

    if (rol) {
      query += ' AND rol = ?';
      params.push(rol);
    }

    const [rows] = await pool.query(query, params);
    const usuarios = rows as any[];

    if (usuarios.length === 0) {
      res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
      return;
    }

    const user = usuarios[0];

    // Comparar contraseña — soporta tanto hash bcrypt como texto plano (datos legacy)
    let validPassword = false;
    if (user.contraseña.startsWith('$2')) {
      validPassword = await bcrypt.compare(contraseña, user.contraseña);
    } else {
      // Contraseña en texto plano (datos existentes en la BD)
      validPassword = user.contraseña === contraseña;
    }

    if (!validPassword) {
      res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
      return;
    }

    // Generar JWT
    const payload: JwtPayload = {
      id: user.id_usuario,
      nombre: user.nombre,
      correo: user.correo,
      rol: user.rol,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: 86400 });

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
    console.error('Error en login:', error);
    res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
};

// ─── REGISTRO ───────────────────────────────────────────────────
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, correo, contraseña, rol, clave_secreta, id_vivienda } = req.body;

    // Validar campos obligatorios
    if (!nombre || !correo || !contraseña || !rol) {
      res.status(400).json({ mensaje: 'Nombre, correo, contraseña y rol son obligatorios' });
      return;
    }

    // Validar rol
    if (rol !== 'admin' && rol !== 'usuario') {
      res.status(400).json({ mensaje: 'El rol debe ser "admin" o "usuario"' });
      return;
    }

    // Si es admin: verificar clave secreta
    if (rol === 'admin') {
      if (!clave_secreta || clave_secreta !== CLAVE_SECRETA_ADMIN) {
        res.status(403).json({ mensaje: 'Clave secreta de administrador incorrecta' });
        return;
      }
    }

    // Si es usuario: debe seleccionar vivienda
    if (rol === 'usuario' && !id_vivienda) {
      res.status(400).json({ mensaje: 'Los usuarios deben seleccionar una vivienda' });
      return;
    }

    // Verificar que el correo no exista
    const [existing] = await pool.query(
      'SELECT id_usuario FROM usuarios WHERE correo = ?',
      [correo]
    );
    if ((existing as any[]).length > 0) {
      res.status(400).json({ mensaje: 'El correo ya está registrado' });
      return;
    }

    // Hashear contraseña
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(contraseña, salt);

    // Insertar usuario
    const [result] = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contraseña, rol, fecha_creacion, activo)
       VALUES (?, ?, ?, ?, NOW(), 1)`,
      [nombre, correo, hashedPassword, rol]
    ) as any;

    const nuevoUsuarioId = result.insertId;

    // Asociar la vivienda al usuario recién creado
    if (rol === 'usuario' && id_vivienda) {
      await pool.query(
        'UPDATE viviendas SET id_usuario = ? WHERE id_vivienda = ?',
        [nuevoUsuarioId, id_vivienda]
      );
    }

    // Generar token automáticamente después del registro
    const payload: JwtPayload = {
      id: nuevoUsuarioId,
      nombre,
      correo,
      rol,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: 86400 });

    res.status(201).json({
      mensaje: 'Usuario registrado exitosamente',
      token,
      usuario: {
        id: nuevoUsuarioId,
        nombre,
        correo,
        rol,
      },
    });
  } catch (error) {
    console.error('Error en registro:', error);
    res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
};

// ─── OBTENER VIVIENDAS (para el select del registro de usuario) ──
export const getViviendas = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await pool.query(
      'SELECT id_vivienda, nombre_vivienda, direccion, ciudad FROM viviendas'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener viviendas:', error);
    res.status(500).json({ mensaje: 'Error al obtener viviendas' });
  }
};