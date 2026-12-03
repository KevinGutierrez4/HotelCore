import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNowStrict, parseISO, differenceInCalendarDays, addDays } from 'date-fns'
import { es } from 'date-fns/locale'

export const cn = (...a) => twMerge(clsx(a))

const nf = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nf0 = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 })
export const bs = (n) => `Bs ${nf.format(Number(n ?? 0))}`
export const bs0 = (n) => `Bs ${nf0.format(Number(n ?? 0))}`
export const num = (n) => nf0.format(Number(n ?? 0))

const aFecha = (d) => (typeof d === 'string' ? parseISO(d) : d)
export const fecha = (d, f = 'dd MMM yyyy') => (d ? format(aFecha(d), f, { locale: es }) : '—')
export const fechaHora = (d) => fecha(d, "dd MMM, HH:mm")
export const hace = (d) => (d ? formatDistanceToNowStrict(aFecha(d), { locale: es, addSuffix: true }) : '')
export const iso = (d) => format(d, 'yyyy-MM-dd')
export const hoyIso = () => iso(new Date())
export const masDias = (n, base = new Date()) => iso(addDays(base, n))
export const noches = (a, b) => differenceInCalendarDays(aFecha(b), aFecha(a))

export const iniciales = (nombre = '') =>
  nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

/** Colores por estado de habitación. */
export const ESTADO_HAB = {
  Disponible: { punto: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300', borde: 'border-emerald-500/40', grad: 'from-emerald-500/90' },
  Ocupada: { punto: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300', borde: 'border-rose-500/40', grad: 'from-rose-500/90' },
  'En limpieza': { punto: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300', borde: 'border-amber-500/40', grad: 'from-amber-500/90' },
  Mantenimiento: { punto: 'bg-zinc-500', chip: 'bg-zinc-100 text-zinc-700 ring-zinc-600/15 dark:bg-zinc-500/15 dark:text-zinc-300', borde: 'border-zinc-500/40', grad: 'from-zinc-600/90' },
  Reservada: { punto: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300', borde: 'border-sky-500/40', grad: 'from-sky-500/90' },
}

/** Colores por estado de reserva (también para la línea de tiempo). */
export const ESTADO_RES = {
  Pendiente: { chip: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300', barra: 'bg-amber-400/90 text-amber-950', punto: 'bg-amber-500' },
  Confirmada: { chip: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300', barra: 'bg-sky-500 text-white', punto: 'bg-sky-500' },
  'En Curso': { chip: 'bg-brand-50 text-brand-700 ring-brand-600/15 dark:bg-brand-500/15 dark:text-brand-300', barra: 'bg-linear-to-r from-brand-600 to-violet-500 text-white', punto: 'bg-brand-500' },
  Finalizada: { chip: 'bg-zinc-100 text-zinc-600 ring-zinc-500/15 dark:bg-white/5 dark:text-zinc-400', barra: 'bg-zinc-300 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200', punto: 'bg-zinc-400' },
  Cancelada: { chip: 'bg-red-50 text-red-600 ring-red-600/15 dark:bg-red-500/10 dark:text-red-300', barra: 'bg-red-200 text-red-800 line-through', punto: 'bg-red-400' },
}

export const ROLES = {
  admin: 'Administrador', recepcion: 'Recepcionista', limpieza: 'Limpieza', huesped: 'Huesped',
  alimentos: 'Personal de alimentos y bebidas', lavanderia: 'Personal de lavandería', transporte: 'Personal de transporte', acomodador: 'Acomodador de autos',
}
export const ROLES_SERVICIOS = [ROLES.alimentos, ROLES.lavanderia, ROLES.transporte, ROLES.acomodador]
export const CATEGORIA_ROL_SERVICIOS = {
  [ROLES.alimentos]: 'Alimentos y bebidas',
  [ROLES.lavanderia]: 'Lavandería',
  [ROLES.transporte]: 'Transporte',
  [ROLES.acomodador]: 'Estacionamiento',
}
export const PERSONAL = [ROLES.admin, ROLES.recepcion]

export const rutaInicio = (rol) =>
  rol === ROLES.limpieza ? '/limpieza' : ROLES_SERVICIOS.includes(rol) ? '/servicios/pedidos' : rol === ROLES.huesped ? '/portal/mis-reservas' : '/dashboard'

/** Fallback visual cuando una foto no carga. */
export const FOTO_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7d2fe"/><stop offset="1" stop-color="#e9d5ff"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><path d="M120 200v-60h160v60M120 170h160M140 140v-20h40v20M220 140v-20h40v20" stroke="#6366f1" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/></svg>`)
