import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { Sparkles, Wrench, Play, CheckCheck, Clock, AlertTriangle, Plus, Timer, PartyPopper } from 'lucide-react'
import { get, post, mensajeError } from '../lib/api'
import { useAuth } from '../lib/store'
import { cn, hace, ROLES } from '../lib/utils'
import { Badge, Button, Card, Field, Modal, PageHeader, Select, Skeleton, Textarea } from '../components/ui'

const COLUMNAS = [
  { estado: 'Pendiente', titulo: 'Por hacer', color: 'bg-amber-500' },
  { estado: 'En proceso', titulo: 'En proceso', color: 'bg-brand-500' },
  { estado: 'Completada', titulo: 'Listas hoy', color: 'bg-emerald-500' },
]

function minutos(desde, hasta = new Date()) {
  return Math.max(0, Math.round((new Date(hasta) - new Date(desde)) / 60000))
}

function TarjetaTarea({ t }) {
  const qc = useQueryClient()
  const accion = useMutation({
    mutationFn: (ruta) => post(`/limpieza/tareas/${t.idTarea}/${ruta}`, ruta === 'completar' ? {} : undefined),
    onSuccess: (_, ruta) => {
      if (ruta === 'completar') toast.success(`¡Habitación ${t.nroHabitacion} lista!`, { description: 'Recepción ya la ve como disponible.', icon: <PartyPopper className="size-4" /> })
      qc.invalidateQueries()
    },
    onError: (e) => toast.error(mensajeError(e)),
  })
  const esMant = t.tipoTarea === 'Mantenimiento'
  const urgente = t.llegadaHoy || t.prioridad === 'Alta'

  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
      className={cn('card overflow-hidden', urgente && t.estado !== 'Completada' && 'ring-2 ring-rose-500/40')}>
      <div className="flex items-start gap-3 p-4">
        <div className={cn('grid size-14 shrink-0 place-items-center rounded-2xl font-display text-xl font-extrabold',
          t.estado === 'Completada' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' : esMant ? 'bg-zinc-100 text-zinc-700 dark:bg-white/5 dark:text-zinc-200' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300')}>
          {t.nroHabitacion}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-sm font-semibold">{esMant ? <Wrench className="size-3.5" /> : <Sparkles className="size-3.5" />}{t.tipoTarea}</span>
            {t.llegadaHoy && t.estado !== 'Completada' && <Badge className="bg-rose-500 text-white ring-0">Llega huésped hoy</Badge>}
            {!t.llegadaHoy && t.prioridad === 'Alta' && t.estado !== 'Completada' && <Badge className="bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300">Alta</Badge>}
          </div>
          <div className="mt-0.5 text-xs muted">{t.tipo} · Piso {t.piso}</div>
          {t.observaciones && <p className="mt-1.5 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">{t.observaciones}</p>}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] muted">
            {t.estado === 'Pendiente' && <span className="flex items-center gap-1"><Clock className="size-3" />Creada {hace(t.fechaCreacion)}</span>}
            {t.estado === 'En proceso' && <span className="flex items-center gap-1"><Timer className="size-3" />{minutos(t.fechaInicio)} min · {t.responsable}</span>}
            {t.estado === 'Completada' && <span className="flex items-center gap-1"><CheckCheck className="size-3" />{t.responsable} · {minutos(t.fechaInicio, t.fechaFin)} min</span>}
          </div>
        </div>
      </div>
      {t.estado !== 'Completada' && (
        <div className="flex border-t border-zinc-100 dark:border-white/5">
          {t.estado === 'Pendiente' && (
            <button onClick={() => accion.mutate('iniciar')} disabled={accion.isPending}
              className="flex flex-1 items-center justify-center gap-2 py-3.5 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
              <Play className="size-4" />Empezar
            </button>
          )}
          <button onClick={() => accion.mutate('completar')} disabled={accion.isPending}
            className="flex flex-1 items-center justify-center gap-2 border-l border-zinc-100 bg-emerald-500 py-3.5 text-sm font-semibold text-white transition first:border-0 hover:bg-emerald-600 dark:border-white/5">
            <CheckCheck className="size-4" />Marcar lista
          </button>
        </div>
      )}
    </motion.div>
  )
}

function NuevaTarea({ onClose }) {
  const qc = useQueryClient()
  const { data: habs = [] } = useQuery({ queryKey: ['habitaciones'], queryFn: () => get('/habitaciones') })
  const [f, setF] = useState({ idHabitacion: '', tipoTarea: 'Mantenimiento', prioridad: 'Normal', observaciones: '' })
  const crear = useMutation({
    mutationFn: () => post('/limpieza/tareas', { ...f, idHabitacion: Number(f.idHabitacion) }),
    onSuccess: () => { toast.success('Tarea creada'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo="Nueva orden de trabajo"
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button disabled={!f.idHabitacion} cargando={crear.isPending} onClick={() => crear.mutate()}>Crear</Button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Habitación"><Select value={f.idHabitacion} onChange={(e) => setF({ ...f, idHabitacion: e.target.value })}><option value="">Elegir…</option>{habs.filter((h) => h.estado !== 'Ocupada').map((h) => <option key={h.idHabitacion} value={h.idHabitacion}>{h.nroHabitacion} · {h.estado}</option>)}</Select></Field>
        <Field label="Tipo"><Select value={f.tipoTarea} onChange={(e) => setF({ ...f, tipoTarea: e.target.value })}><option>Mantenimiento</option><option>Limpieza</option></Select></Field>
        <Field label="Prioridad"><Select value={f.prioridad} onChange={(e) => setF({ ...f, prioridad: e.target.value })}><option>Normal</option><option>Alta</option></Select></Field>
      </div>
      <Field label="Detalle" className="mt-4"><Textarea placeholder="Ej.: cambiar foco del baño" value={f.observaciones} onChange={(e) => setF({ ...f, observaciones: e.target.value })} /></Field>
    </Modal>
  )
}

/** Panel de limpieza: pensado para el celular del personal de aseo. */
export default function Limpieza() {
  const usuario = useAuth((s) => s.usuario)
  const [nueva, setNueva] = useState(false)
  const [col, setCol] = useState('Pendiente')
  const { data = [], isLoading } = useQuery({ queryKey: ['tareas'], queryFn: () => get('/limpieza/tareas'), refetchInterval: 60_000 })
  const urgentes = data.filter((t) => t.llegadaHoy && t.estado !== 'Completada').length

  return (
    <div>
      <PageHeader titulo="Panel de limpieza en vivo" descripcion="Las tareas llegan solas tras cada check-out. Al marcar 'Lista', recepción lo ve al instante." icono={Sparkles}>
        {usuario?.rol !== ROLES.limpieza && <Button icono={Plus} onClick={() => setNueva(true)}>Nueva tarea</Button>}
      </PageHeader>

      {urgentes > 0 && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
          className="mb-5 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertTriangle className="size-5 shrink-0" />
          <span><b>{urgentes} habitación(es)</b> deben quedar listas hoy: hay huéspedes por llegar.</span>
        </motion.div>
      )}

      {/* Selector de columna en móvil */}
      <div className="mb-4 flex gap-2 md:hidden">
        {COLUMNAS.map((c) => (
          <button key={c.estado} onClick={() => setCol(c.estado)} className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold', col === c.estado ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'bg-white dark:bg-zinc-900')}>
            {c.titulo}<span className="opacity-60">{data.filter((t) => t.estado === c.estado).length}</span>
          </button>
        ))}
      </div>

      {isLoading ? <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96" />)}</div> : (
        <div className="grid gap-5 md:grid-cols-3">
          {COLUMNAS.map((c) => {
            const items = data.filter((t) => t.estado === c.estado)
            return (
              <section key={c.estado} className={cn('rounded-3xl bg-zinc-100/70 p-3 dark:bg-white/[0.02]', col !== c.estado && 'hidden md:block')}>
                <div className="mb-3 flex items-center gap-2 px-2 pt-1">
                  <span className={cn('size-2.5 rounded-full', c.color)} />
                  <h2 className="text-sm font-semibold">{c.titulo}</h2>
                  <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-semibold dark:bg-zinc-800">{items.length}</span>
                </div>
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {items.map((t) => <TarjetaTarea key={t.idTarea} t={t} />)}
                  </AnimatePresence>
                  {items.length === 0 && <p className="py-10 text-center text-sm muted">{c.estado === 'Pendiente' ? '¡Todo al día! 🎉' : 'Nada por aquí.'}</p>}
                </div>
              </section>
            )
          })}
        </div>
      )}
      {nueva && <NuevaTarea onClose={() => setNueva(false)} />}
    </div>
  )
}
