import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, X, ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { cn, iniciales, ESTADO_HAB, ESTADO_RES, FOTO_FALLBACK } from '../lib/utils'

// ───────────── Botones ─────────────
const VARIANTES = {
  primario:
    'bg-linear-to-b from-brand-500 to-brand-600 text-white shadow-[0_1px_0_rgb(255_255_255/0.2)_inset,0_4px_14px_-4px_rgb(79_70_229/0.6)] hover:from-brand-500 hover:to-brand-700',
  secundario:
    'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
  fantasma: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white',
  peligro: 'bg-rose-600 text-white hover:bg-rose-700 shadow-[0_4px_14px_-4px_rgb(225_29_72/0.5)]',
  exito: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-[0_4px_14px_-4px_rgb(5_150_105/0.5)]',
  suave: 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20',
}
const TAMANOS = { sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-6 text-base gap-2 rounded-xl', icono: 'h-9 w-9 rounded-xl' }

export function Button({ variante = 'primario', tamano = 'md', cargando, icono: Icono, className, children, ...p }) {
  return (
    <button
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        VARIANTES[variante], TAMANOS[tamano], className,
      )}
      disabled={cargando || p.disabled}
      {...p}
    >
      {cargando ? <Loader2 className="size-4 animate-spin" /> : Icono && <Icono className="size-4" />}
      {children}
    </button>
  )
}

// ───────────── Formularios ─────────────
export function Field({ label, error, hint, className, children }) {
  return (
    <label className={cn('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </label>
  )
}
export const Input = ({ className, ...p }) => <input className={cn('input', className)} {...p} />
export const Textarea = ({ className, ...p }) => <textarea className={cn('input h-auto py-2', className)} rows={3} {...p} />
export const Select = ({ className, children, ...p }) => (
  <select className={cn('input appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9', className)}
    style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a1a1aa' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")` }}
    {...p}>
    {children}
  </select>
)

// ───────────── Contenedores ─────────────
export const Card = ({ className, ...p }) => <div className={cn('card', className)} {...p} />

export function PageHeader({ titulo, descripcion, icono: Icono, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-3.5">
        {Icono && (
          <div className="grid size-11 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/25">
            <Icono className="size-5" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{titulo}</h1>
          {descripcion && <p className="mt-0.5 text-sm muted">{descripcion}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Badge({ className, children, punto }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset', className)}>
      {punto && <span className={cn('size-1.5 rounded-full', punto)} />}
      {children}
    </span>
  )
}
export const EstadoHab = ({ estado }) => (
  <Badge className={ESTADO_HAB[estado]?.chip} punto={ESTADO_HAB[estado]?.punto}>{estado}</Badge>
)
export const EstadoRes = ({ estado }) => (
  <Badge className={ESTADO_RES[estado]?.chip} punto={ESTADO_RES[estado]?.punto}>{estado}</Badge>
)

export function Avatar({ nombre, className }) {
  const hue = [...(nombre || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
  return (
    <div className={cn('grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-white', className)}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 58%), hsl(${(hue + 40) % 360} 70% 48%))` }}>
      {iniciales(nombre)}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-xl bg-zinc-200/70 dark:bg-white/5', className)} />
}

export function Vacio({ icono: Icono = Inbox, titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-white/5">
        <Icono className="size-6" />
      </div>
      <p className="font-medium">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm muted">{texto}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function Stat({ etiqueta, valor, icono: Icono, tono = 'brand', pie, className }) {
  const tonos = {
    brand: 'from-brand-500 to-violet-500 shadow-brand-500/30',
    verde: 'from-emerald-500 to-teal-500 shadow-emerald-500/30',
    ambar: 'from-amber-500 to-orange-500 shadow-amber-500/30',
    rosa: 'from-rose-500 to-pink-500 shadow-rose-500/30',
    cielo: 'from-sky-500 to-cyan-500 shadow-sky-500/30',
  }
  return (
    <Card className={cn('relative overflow-hidden p-5', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium muted">{etiqueta}</p>
          <p className="mt-2 font-display text-[28px] leading-none font-bold tracking-tight">{valor}</p>
        </div>
        {Icono && (
          <div className={cn('grid size-10 place-items-center rounded-xl bg-linear-to-br text-white shadow-lg', tonos[tono])}>
            <Icono className="size-5" />
          </div>
        )}
      </div>
      {pie && <div className="mt-3 text-xs muted">{pie}</div>}
    </Card>
  )
}

export function Tabs({ valor, onChange, opciones, className }) {
  return (
    <div className={cn('inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-white/5', className)}>
      {opciones.map((o) => (
        <button key={o.valor} onClick={() => onChange(o.valor)}
          className={cn('relative flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition',
            valor === o.valor ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200')}>
          {valor === o.valor && (
            <motion.span layoutId={`tab-${opciones.map((x) => x.valor).join()}`} className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-zinc-800"
              transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />
          )}
          <span className="relative flex items-center gap-1.5">
            {o.icono && <o.icono className="size-4" />}
            {o.etiqueta}
            {o.conteo != null && <span className="rounded-md bg-zinc-200/80 px-1.5 text-[10px] dark:bg-white/10">{o.conteo}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

// ───────────── Overlays ─────────────
function useEscape(abierto, onClose) {
  useEffect(() => {
    if (!abierto) return
    const h = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [abierto, onClose])
}

export function Modal({ abierto, onClose, titulo, descripcion, children, pie, ancho = 'max-w-lg' }) {
  useEscape(abierto, onClose)
  return createPortal(
    <AnimatePresence>
      {abierto && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
          <motion.div className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div role="dialog" aria-modal="true"
            className={cn('card relative w-full overflow-hidden shadow-2xl dark:bg-zinc-900', ancho)}
            initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}>
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-4 dark:border-white/5">
              <div>
                <h3 className="text-lg font-semibold">{titulo}</h3>
                {descripcion && <p className="mt-0.5 text-sm muted">{descripcion}</p>}
              </div>
              <Button variante="fantasma" tamano="icono" onClick={onClose} aria-label="Cerrar"><X className="size-4" /></Button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
            {pie && <div className="flex justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-6 py-3.5 dark:border-white/5 dark:bg-white/[0.02]">{pie}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Drawer({ abierto, onClose, titulo, subtitulo, children, ancho = 'max-w-xl' }) {
  useEscape(abierto, onClose)
  return createPortal(
    <AnimatePresence>
      {abierto && (
        <div className="fixed inset-0 z-40">
          <motion.div className="absolute inset-0 bg-zinc-950/30 backdrop-blur-[2px]" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside className={cn('absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl dark:bg-zinc-900', ancho)}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.4 }}>
            <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-white/5">
              <div>
                <h3 className="text-lg font-semibold">{titulo}</h3>
                {subtitulo && <div className="mt-0.5 text-sm muted">{subtitulo}</div>}
              </div>
              <Button variante="fantasma" tamano="icono" onClick={onClose} aria-label="Cerrar"><X className="size-4" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Confirmar({ abierto, onClose, onConfirmar, titulo, texto, accion = 'Confirmar', variante = 'peligro', cargando }) {
  return (
    <Modal abierto={abierto} onClose={onClose} titulo={titulo} ancho="max-w-md"
      pie={<><Button variante="secundario" onClick={onClose}>Volver</Button><Button variante={variante} cargando={cargando} onClick={onConfirmar}>{accion}</Button></>}>
      <p className="text-sm muted">{texto}</p>
    </Modal>
  )
}

// ───────────── Galería de fotos (carrusel) ─────────────
export function Carrusel({ fotos = [], className, alto = 'h-48', redondeo = 'rounded-xl', children }) {
  const [i, setI] = useState(0)
  const lista = fotos.length ? fotos : [FOTO_FALLBACK]
  const mover = (d, e) => { e.stopPropagation(); e.preventDefault(); setI((x) => (x + d + lista.length) % lista.length) }
  return (
    <div className={cn('group relative overflow-hidden bg-zinc-100 dark:bg-zinc-800', alto, redondeo, className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img key={lista[i]} src={lista[i]} alt="" loading="lazy" onError={(e) => (e.currentTarget.src = FOTO_FALLBACK)}
          className="absolute inset-0 size-full object-cover"
          initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} />
      </AnimatePresence>
      {children}
      {lista.length > 1 && (
        <>
          <button onClick={(e) => mover(-1, e)} aria-label="Anterior"
            className="absolute top-1/2 left-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-zinc-800 opacity-0 shadow backdrop-blur transition group-hover:opacity-100">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={(e) => mover(1, e)} aria-label="Siguiente"
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-zinc-800 opacity-0 shadow backdrop-blur transition group-hover:opacity-100">
            <ChevronRight className="size-4" />
          </button>
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5">
            {lista.map((_, k) => (
              <span key={k} className={cn('h-1.5 rounded-full bg-white/90 shadow transition-all', k === i ? 'w-4' : 'w-1.5 opacity-60')} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function Img({ src, className, ...p }) {
  return <img src={src || FOTO_FALLBACK} onError={(e) => (e.currentTarget.src = FOTO_FALLBACK)} className={cn('object-cover', className)} alt="" {...p} />
}

export function Spinner({ className }) {
  return <Loader2 className={cn('size-5 animate-spin text-brand-500', className)} />
}

/** Tabla simple con estilo moderno. */
export function Tabla({ columnas, filas, vacio, onFila, clave }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-xs font-medium muted dark:border-white/5">
            {columnas.map((c) => (
              <th key={c.titulo} className={cn('px-4 py-3 font-medium whitespace-nowrap', c.className)}>{c.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={clave ? f[clave] : i} onClick={onFila ? () => onFila(f) : undefined}
              className={cn('border-b border-zinc-100/80 last:border-0 dark:border-white/[0.04]', onFila && 'cursor-pointer transition hover:bg-zinc-50 dark:hover:bg-white/[0.03]')}>
              {columnas.map((c) => (
                <td key={c.titulo} className={cn('px-4 py-3', c.className)}>{c.render ? c.render(f) : f[c.campo]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {filas.length === 0 && (vacio ?? <Vacio titulo="Sin resultados" />)}
    </div>
  )
}
