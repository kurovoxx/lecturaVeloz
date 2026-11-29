export interface NavItem {
  to: string
  label: string
  icon: string
  end?: boolean
}

export const studentNavItems: NavItem[] = [
  { to: '/app', label: 'Inicio', icon: '🏠', end: true },
  { to: '/app/leer', label: 'Leer', icon: '🎙️' },
  { to: '/app/analisis', label: 'Análisis', icon: '📊' },
  { to: '/app/logros', label: 'Logros', icon: '🏅' },
  { to: '/perfil', label: 'Perfil', icon: '👤' },
]

export const teacherNavItems: NavItem[] = [
  { to: '/docente', label: 'Panel', icon: '🧑‍🏫', end: true },
  { to: '/perfil', label: 'Perfil', icon: '👤' },
]
