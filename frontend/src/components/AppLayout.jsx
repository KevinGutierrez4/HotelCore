import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  Search, Bell, Sun, Moon, Monitor, LogOut, PanelLeftClose, PanelLeft, Menu, Globe, X,
  BedSingle, ClipboardList, CreditCard, CalendarCheck,
} from 'lucide-react'
import { useAuth, useLive, useTema, useUI } from '../lib/store'
import { useRealtime } from '../lib/realtime'
import { cn, hace, ROLES, rutaInicio } from '../lib/utils'
import { Avatar, Button, Spinner } from './ui'
import CommandPalette from './CommandPalette'
import { NAV } from '../lib/nav'

export function RutaProtegida({ roles, children }) {
  const usuario = useAuth((s) => s.usuario)
  const loc = useLocation()
  if (!usuario) {
    const portal = roles?.length === 1 && roles[0] === ROLES.huesped
    return <Navigate to={portal ? `/portal/ingresar?volver=${loc.pathname}` : '/login'} state={{ desde: loc.pathname }} replace />
  }
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={rutaInicio(usuario.rol)} replace />
  return children
}

function Logo({ compacto }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-500 font-display text-lg font-extrabold text-white shadow-lg shadow-brand-500/30">H</div>
      {!compacto && (
        <div className="leading-tight">
          <div className="font-display text-[15px] font-bold text-white">HotelCore</div>
          <div className="text-[10px] font-medium tracking-wider text-zinc-500 uppercase">Gestión hotelera</div>
        </div>
      )}
    </Link>
  )
}

function Sidebar({ compacto, onNavegar }) {
  const rol = useAuth((s) => s.usuario?.rol)
  return (
    <div className="flex h-full flex-col bg-zinc-950 text-zinc-400">
      <div className={cn('flex h-16 items-center', compacto ? 'justify-center' : 'px-5')}>
        <Logo compacto={compacto} />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {NAV.map((g) => {
          const items = g.items.filter((i) => i.roles.includes(rol))
          if (!items.length) return null
          return (
            <div key={g.grupo}>
              {!compacto && <div className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-zinc-600 uppercase">{g.grupo}</div>}
              <div className="space-y-0.5">
                {items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.fin} onClick={onNavegar} title={compacto ? i.etiqueta : undefined}
                    className={({ isActive }) => cn(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition',
                      compacto && 'justify-center px-0',
                      isActive ? 'bg-white/[0.08] text-white' : 'hover:bg-white/[0.04] hover:text-zinc-200',
                    )}>
                    {({ isActive }) => (
                      <>
                        {isActive && <motion.span layoutId="nav-activo" className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-linear-to-b from-brand-400 to-violet-400" />}
                        <i.icono className={cn('size-[18px] shrink-0', isActive ? 'text-brand-300' : 'text-zinc-500 group-hover:text-zinc-300')} />
                        {!compacto && i.etiqueta}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          )
        })}
      </nav>
      {!compacto && (
        <div className="m-3 rounded-2xl border border-white/5 bg-linear-to-br from-brand-500/15 to-violet-500/10 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white"><Globe className="size-4 text-brand-300" />Portal del huésped</div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Así ven los clientes el hotel y reservan en línea.</p>
          <Link to="/" target="_blank" className="mt-2.5 inline-block text-[11px] font-semibold text-brand-300 hover:text-brand-200">Abrir sitio web →</Link>
        </div>
      )}
    </div>
  )
}

function IndicadorVivo() {
  const estado = useLive((s) => s.estado)
  const conf = {
    conectado: ['bg-emerald-500 animate-pulso', 'En vivo'],
    conectando: ['bg-amber-400', 'Conectando'],
    reconectando: ['bg-amber-400 animate-pulse', 'Reconectando'],
    desconectado: ['bg-zinc-400', 'Sin conexión'],
  }[estado]
  return (
    <div className="hidden items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium sm:flex dark:border-white/10 dark:bg-zinc-900"
      title="Sincronización en tiempo real (WebSockets / SignalR)">
      <span className={cn('size-2 rounded-full', conf[0])} />
      {conf[1]}
    </div>
  )
}

function useClickFuera(ref, cerrar) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && cerrar()
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [ref, cerrar])
}

function Notificaciones() {
  const { eventos, noLeidos, leer } = useLive()
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  useClickFuera(ref, () => setAbierto(false))
  const iconos = { habitacion: BedSingle, tarea: ClipboardList, pago: CreditCard, reserva: CalendarCheck }
  return (
    <div ref={ref} className="relative">
      <Button variante="fantasma" tamano="icono" aria-label="Notificaciones" onClick={() => { setAbierto(!abierto); leer() }} className="relative">
        <Bell className="size-[18px]" />
        {noLeidos > 0 && (
          <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-zinc-950">
            {noLeidos > 9 ? '9+' : noLeidos}
          </span>
        )}
      </Button>
      <AnimatePresence>
        {abierto && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="card absolute right-0 z-30 mt-2 w-80 overflow-hidden shadow-xl dark:bg-zinc-900">
            <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold dark:border-white/5">Actividad en tiempo real</div>
            <div className="max-h-96 overflow-y-auto">
              {eventos.length === 0 && <p className="px-4 py-8 text-center text-sm muted">Los cambios del hotel aparecerán aquí al instante.</p>}
              {eventos.map((e) => {
                const Ico = iconos[e.tipo] ?? Bell
                return (
                  <div key={e.id} className="flex gap-3 border-b border-zinc-50 px-4 py-3 last:border-0 dark:border-white/[0.03]">
                    <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Ico className="size-4" /></div>
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug">{e.titulo}</p>
                      <p className="mt-0.5 text-[11px] muted">{hace(e.fecha)}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function SelectorTema() {
  const { tema, setTema } = useTema()
  const sig = { claro: 'oscuro', oscuro: 'sistema', sistema: 'claro' }
  const Ico = { claro: Sun, oscuro: Moon, sistema: Monitor }[tema]
  return (
    <Button variante="fantasma" tamano="icono" onClick={() => setTema(sig[tema])} title={`Tema: ${tema}`} aria-label="Cambiar tema">
      <Ico className="size-[18px]" />
    </Button>
  )
}

function MenuUsuario() {
  const { usuario, cerrar } = useAuth()
  const nav = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  useClickFuera(ref, () => setAbierto(false))
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setAbierto(!abierto)} className="flex items-center gap-2.5 rounded-xl py-1 pr-2 pl-1 transition hover:bg-zinc-100 dark:hover:bg-white/5">
        <Avatar nombre={usuario?.nombre} className="size-8" />
        <div className="hidden text-left leading-tight md:block">
          <div className="text-[13px] font-semibold">{usuario?.nombre}</div>
          <div className="text-[11px] muted">{usuario?.rol}</div>
        </div>
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="card absolute right-0 z-30 mt-2 w-56 p-1.5 shadow-xl dark:bg-zinc-900">
            <div className="px-3 py-2">
              <div className="truncate text-sm font-semibold">{usuario?.nombre}</div>
              <div className="truncate text-xs muted">{usuario?.email}</div>
            </div>
            <div className="my-1 h-px bg-zinc-100 dark:bg-white/5" />
            <button onClick={() => { cerrar(); nav('/login') }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10">
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function AppLayout() {
  useRealtime()
  const { plegado, togglePlegado, setPaleta } = useUI()
  const [movil, setMovil] = useState(false)
  const loc = useLocation()
  useEffect(() => { setMovil(false) }, [loc.pathname])

  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaleta(true) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [setPaleta])

  return (
    <div className="flex min-h-screen">
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden border-r border-white/5 transition-[width] duration-300 lg:block', plegado ? 'w-[76px]' : 'w-64')}>
        <Sidebar compacto={plegado} />
      </aside>

      <AnimatePresence>
        {movil && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-zinc-950/50" onClick={() => setMovil(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div className="absolute inset-y-0 left-0 w-72" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
              <Sidebar onNavegar={() => setMovil(false)} />
              <button onClick={() => setMovil(false)} className="absolute top-4 right-3 text-zinc-400"><X className="size-5" /></button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={cn('flex min-w-0 flex-1 flex-col transition-[padding] duration-300', plegado ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-zinc-200/70 bg-white/75 px-4 backdrop-blur-xl sm:px-6 dark:border-white/5 dark:bg-zinc-950/70">
          <Button variante="fantasma" tamano="icono" className="lg:hidden" onClick={() => setMovil(true)} aria-label="Menú"><Menu className="size-5" /></Button>
          <Button variante="fantasma" tamano="icono" className="hidden lg:inline-flex" onClick={togglePlegado} aria-label="Plegar menú">
            {plegado ? <PanelLeft className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          </Button>
          <button onClick={() => setPaleta(true)}
            className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 text-sm text-zinc-400 transition hover:border-zinc-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20">
            <Search className="size-4" />
            <span className="flex-1 truncate text-left">Buscar reserva, huésped, habitación…</span>
            <kbd className="hidden rounded-md border border-zinc-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-zinc-500 sm:block dark:border-white/10 dark:bg-zinc-900">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <IndicadorVivo />
            <Notificaciones />
            <SelectorTema />
            <div className="mx-1 hidden h-6 w-px bg-zinc-200 sm:block dark:bg-white/10" />
            <MenuUsuario />
          </div>
        </header>
        <main className="bg-malla flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mx-auto max-w-[1500px]">
            <Suspense fallback={<div className="grid h-96 place-items-center"><Spinner className="size-7" /></div>}><Outlet /></Suspense>
          </motion.div>
        </main>
      </div>
      <CommandPalette />
    </div>
  )
}
