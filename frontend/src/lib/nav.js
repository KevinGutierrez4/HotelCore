import {
  LayoutDashboard, LayoutGrid, CalendarRange, CalendarPlus, ScanLine, Users, ConciergeBell, Wallet, Sparkles,
  BedDouble, UserCog, BarChart3,
} from 'lucide-react'
import { ROLES, ROLES_SERVICIOS } from './utils'

/** Menú lateral: cada opción indica qué roles la ven (rutas protegidas por rol). */
const A = ROLES.admin, R = ROLES.recepcion, L = ROLES.limpieza, S = [...ROLES_SERVICIOS]

export const NAV = [
  { grupo: 'Operación', items: [
    { to: '/dashboard', etiqueta: 'Dashboard', icono: LayoutDashboard, roles: [A, R] },
    { to: '/habitaciones/tablero', etiqueta: 'Tablero en vivo', icono: LayoutGrid, roles: [A, R] },
    { to: '/reservas', etiqueta: 'Reservas', icono: CalendarRange, roles: [A, R], fin: true },
    { to: '/reservas/nueva', etiqueta: 'Nueva reserva', icono: CalendarPlus, roles: [A, R] },
    { to: '/recepcion/operaciones', etiqueta: 'Check-in / Check-out', icono: ScanLine, roles: [A, R] },
    { to: '/limpieza', etiqueta: 'Limpieza', icono: Sparkles, roles: [A, L] },
    { to: '/servicios/pedidos', etiqueta: 'Pedidos por categoría', icono: ConciergeBell, roles: [A, R, ...S] },
  ]},
  { grupo: 'Clientes y caja', items: [
    { to: '/huespedes', etiqueta: 'Huéspedes', icono: Users, roles: [A, R] },
    { to: '/servicios', etiqueta: 'Servicios y consumos', icono: ConciergeBell, roles: [A, R] },
    { to: '/pagos', etiqueta: 'Caja y pagos', icono: Wallet, roles: [A, R] },
  ]},
  { grupo: 'Administración', items: [
    { to: '/habitaciones/gestion', etiqueta: 'Habitaciones', icono: BedDouble, roles: [A] },
    { to: '/usuarios', etiqueta: 'Usuarios y roles', icono: UserCog, roles: [A] },
    { to: '/reportes', etiqueta: 'Reportes', icono: BarChart3, roles: [A] },
  ]},
]
