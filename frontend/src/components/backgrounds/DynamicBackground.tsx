import { useTheme } from '@/contexts/ThemeContext';
import { GalaxyBackground } from './GalaxyBackground';
import { SkyBackground } from './SkyBackground';

export function DynamicBackground() {
  const { tema } = useTheme();

  return tema === 'oscuro' ? <GalaxyBackground /> : <SkyBackground />;
}
