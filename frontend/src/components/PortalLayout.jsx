import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, CalendarCheck, LayoutDashboard, MapPin, Phone, Mail, Moon, Sun } from 'lucide-react'
import { useAuth, useTema } from '../lib/store'
import { cn, ROLES, rutaInicio } from '../lib/utils'
import { Avatar, Button, Spinner } from './ui'

/** Estructura del sitio público del hotel (portal del huésped). */
export default function PortalLayout() {
  const { usuario, cerrar } = useAuth()
  const { tema, setTema } = useTema()
  const nav = useNavigate()
  const loc = useLocation()
  const [scroll, setScroll] = useState(false)
  const sobreHero = loc.pathname === '/' && !scroll

  useEffect(() => {
    const h = () => setScroll(window.scrollY > 40)
    h()
    window.addEventListener('scroll', h)
    return () => window.removeEventListener('scroll', h)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])

  const esHuesped = usuario?.rol === ROLES.huesped
  const oscuro = document.documentElement.classList.contains('dark')

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950">
      <header className={cn('fixed inset-x-0 top-0 z-30 transition-all duration-300',
        sobreHero ? 'bg-transparent text-white' : 'border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl dark:border-white/5 dark:bg-zinc-950/80')}>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-500 font-display text-lg font-extrabold text-white shadow-lg shadow-brand-500/30">H</div>
            <span className="font-display text-lg font-bold">HotelCore</span>
          </Link>
          <nav className={cn('hidden items-center gap-1 text-sm font-medium md:flex', sobreHero ? 'text-white/85' : 'muted')}>
            <a href="/#habitaciones" className="rounded-lg px-3 py-2 hover:text-current">Habitaciones</a>
            {esHuesped
              ? <NavLink to="/portal/servicios" className={({ isActive }) => cn('rounded-lg px-3 py-2 hover:text-current', isActive && 'bg-brand-500/10 text-brand-700 dark:text-brand-300')}>Servicios</NavLink>
              : <a href="/#servicios" className="rounded-lg px-3 py-2 hover:text-current">Servicios</a>}
            <a href="/#contacto" className="rounded-lg px-3 py-2 hover:text-current">Contacto</a>
            {esHuesped && <NavLink to="/portal/mis-reservas" className="rounded-lg px-3 py-2 hover:text-current">Mis reservas</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setTema(oscuro ? 'claro' : 'oscuro')} aria-label="Cambiar tema"
              className={cn('grid size-9 place-items-center rounded-xl transition', sobreHero ? 'hover:bg-white/10' : 'hover:bg-zinc-100 dark:hover:bg-white/5')}>
              {tema === 'oscuro' || oscuro ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            {esHuesped ? (
              <>
                <Link to="/portal/buscar"><Button tamano="sm" icono={CalendarCheck}>Reservar</Button></Link>
                <Link to="/portal/mis-reservas" className="flex items-center gap-2 rounded-xl py-1 pr-3 pl-1 hover:bg-black/5">
                  <Avatar nombre={usuario.nombre} className="size-8" /><span className="hidden text-sm font-semibold sm:block">{usuario.nombre.split(' ')[0]}</span>
                </Link>
                <button onClick={() => { cerrar(); nav('/') }} className="grid size-9 place-items-center rounded-xl hover:bg-black/5" title="Cerrar sesión"><LogOut className="size-4" /></button>
              </>
            ) : usuario ? (
              <Link to={rutaInicio(usuario.rol)}><Button tamano="sm" icono={LayoutDashboard}>Ir al panel</Button></Link>
            ) : (
              <>
                <Link to="/portal/ingresar" className={cn('hidden rounded-xl px-3 py-2 text-sm font-semibold sm:block', sobreHero ? 'hover:bg-white/10' : 'hover:bg-zinc-100 dark:hover:bg-white/5')}>Ingresar</Link>
                <Link to="/portal/buscar"><Button tamano="sm" icono={CalendarCheck}>Reservar</Button></Link>
              </>
            )}
          </div>
        </div>
      </header>

      <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner className="size-7" /></div>}><Outlet /></Suspense>

      <footer id="contacto" className="border-t border-zinc-100 bg-zinc-50 dark:border-white/5 dark:bg-zinc-900/40">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-500 font-display text-lg font-extrabold text-white">H</div>
              <span className="font-display text-lg font-bold">HotelCore</span>
            </div>
            <p className="mt-3 max-w-sm text-sm muted">Hospedaje moderno en el corazón de Cochabamba. Reserva en línea y haz tu check-in en segundos con tu código QR.</p>
          </div>
          <div className="space-y-2 text-sm muted">
            <div className="font-semibold text-zinc-900 dark:text-white">Contacto</div>
            <p className="flex items-center gap-2"><MapPin className="size-4" />Av. América #1250, Cochabamba</p>
            <p className="flex items-center gap-2"><Phone className="size-4" />+591 4 4123456</p>
            <p className="flex items-center gap-2"><Mail className="size-4" />reservas@hotelcore.com</p>
          </div>
          <div className="space-y-2 text-sm muted">
            <div className="font-semibold text-zinc-900 dark:text-white">Horarios</div>
            <p>Check-in desde las 14:00</p><p>Check-out hasta las 12:00</p><p>Recepción 24 horas</p>
            <Link to="/login" className="inline-block pt-2 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">Acceso del personal →</Link>
          </div>
        </div>
        <div className="border-t border-zinc-100 py-5 text-center text-xs muted dark:border-white/5">© {new Date().getFullYear()} HotelCore · Proyecto de Programación Web III · Universidad del Valle</div>
      </footer>
    </div>
  )
}
