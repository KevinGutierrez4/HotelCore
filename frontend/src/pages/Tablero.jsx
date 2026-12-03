import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { LayoutGrid, Grid3x3, Users, LogIn, Wrench, Sparkles, CalendarClock, Settings2, Search } from 'lucide-react'
import { get, patch, mensajeError } from '../lib/api'
import { useLive } from '../lib/store'
import { bs0, cn, ESTADO_HAB, fecha } from '../lib/utils'
import { Badge, Button, Card, Carrusel, Field, Input, Modal, PageHeader, Select, Skeleton, Tabs, Textarea } from '../components/ui'
import ReservaDrawer from '../components/ReservaDrawer'

const ESTADOS = ['Disponible', 'Ocupada', 'En limpieza', 'Mantenimiento']

/** Hook que re-renderiza cada segundo mientras haya cambios recientes (para la animación de resalte). */
function useRecienCambiada(id) {
  const ts = useLive((s) => s.cambios[id])
  const [activo, setActivo] = useState(false)
  useEffect(() => {
    if (!ts || Date.now() - ts > 3000) return
    setActivo(true)
    const t = setTimeout(() => setActivo(false), 2600)
    return () => clearTimeout(t)
  }, [ts])
  return activo
}

function TarjetaHabitacion({ h, onAbrir, onEstado }) {
  const nav = useNavigate()
  const resalte = useRecienCambiada(h.idHabitacion)
  const e = ESTADO_HAB[h.estado]
  const llegada = h.llegadaHoy

  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className={cn('card group overflow-hidden transition-shadow hover:shadow-lg', resalte && 'animate-resalte')}>
      <Carrusel fotos={h.fotos} alto="h-36" redondeo="rounded-none">
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
        <div className="pointer-events-none absolute top-3 left-3"><Badge className={cn(e.chip, 'shadow-sm backdrop-blur')} punto={e.punto}>{h.estado}</Badge></div>
        {llegada && h.estado !== 'Ocupada' && (
          <div className="pointer-events-none absolute top-3 right-3"><Badge className="bg-sky-500 text-white ring-0 shadow">Llega hoy</Badge></div>
        )}
        <div className="pointer-events-none absolute bottom-2.5 left-3.5 text-white">
          <div className="font-display text-3xl leading-none font-extrabold drop-shadow">{h.nroHabitacion}</div>
          <div className="mt-0.5 text-xs text-white/85">{h.tipo} · {bs0(h.tarifa)}/noche</div>
        </div>
      </Carrusel>

      <div className="space-y-3 p-4">
        {h.ocupante ? (
          <button onClick={() => onAbrir(h.ocupante.idReserva)} className="w-full text-left">
            <div className="flex items-center gap-2 text-sm font-medium"><Users className="size-4 text-rose-500" /><span className="truncate">{h.ocupante.huesped}</span></div>
            <div className="mt-1 flex items-center gap-1.5 text-xs muted"><CalendarClock className="size-3.5" />Sale {fecha(h.ocupante.fechaSalida, 'EEE dd MMM')}</div>
          </button>
        ) : llegada ? (
          <button onClick={() => onAbrir(llegada.idReserva)} className="w-full text-left">
            <div className="flex items-center gap-2 text-sm font-medium"><LogIn className="size-4 text-sky-500" /><span className="truncate">{llegada.huesped}</span></div>
            <div className="mt-1 text-xs muted">Llega hoy · hasta {fecha(llegada.fechaSalida, 'dd MMM')}</div>
          </button>
        ) : h.estado === 'Mantenimiento' ? (
          <div className="flex items-start gap-2 text-sm"><Wrench className="mt-0.5 size-4 shrink-0 text-zinc-500" /><span className="muted line-clamp-2">{h.observaciones || 'En mantenimiento'}</span></div>
        ) : h.estado === 'En limpieza' ? (
          <div className="flex items-center gap-2 text-sm"><Sparkles className="size-4 text-amber-500" /><span className="muted">Tarea {h.estadoTarea?.toLowerCase() ?? 'pendiente'}</span></div>
        ) : (
          <div className="flex items-center gap-2 text-sm muted"><span className="size-2 rounded-full bg-emerald-500" />Lista para recibir huéspedes</div>
        )}

        <div className="flex gap-2">
          {llegada && h.estado === 'Disponible' && (
            <Button tamano="sm" className="flex-1" icono={LogIn} onClick={() => nav(`/recepcion/operaciones?codigo=${llegada.codigoQR}`)}>Check-in</Button>
          )}
          {h.ocupante && (
            <Button tamano="sm" variante="suave" className="flex-1" onClick={() => nav(`/recepcion/operaciones?codigo=${h.ocupante.codigoQR}`)}>Cuenta / salida</Button>
          )}
          {!h.ocupante && !(llegada && h.estado === 'Disponible') && <div className="flex-1" />}
          <Button tamano="sm" variante="secundario" onClick={() => onEstado(h)} title="Cambiar estado" aria-label="Cambiar estado"><Settings2 className="size-3.5" /></Button>
        </div>
      </div>
    </motion.div>
  )
}

function CeldaCompacta({ h, onAbrir, onEstado }) {
  const resalte = useRecienCambiada(h.idHabitacion)
  const e = ESTADO_HAB[h.estado]
  const id = h.ocupante?.idReserva ?? h.llegadaHoy?.idReserva
  return (
    <button onClick={() => (id ? onAbrir(id) : onEstado(h))}
      className={cn('card relative flex aspect-square flex-col justify-between overflow-hidden border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md', e.borde, resalte && 'animate-resalte')}>
      <div className={cn('absolute inset-x-0 top-0 h-1', e.punto)} />
      <div className="flex items-start justify-between">
        <span className="font-display text-2xl font-extrabold">{h.nroHabitacion}</span>
        {h.llegadaHoy && h.estado !== 'Ocupada' && <span className="size-2.5 rounded-full bg-sky-500 ring-4 ring-sky-500/20" title="Llega hoy" />}
      </div>
      <div>
        <div className="text-[11px] font-medium muted">{h.tipo}</div>
        <div className="truncate text-xs font-semibold">{h.ocupante?.huesped ?? h.llegadaHoy?.huesped ?? h.estado}</div>
      </div>
    </button>
  )
}

export default function Tablero() {
  const qc = useQueryClient()
  const [vista, setVista] = useState('tarjetas')
  const [filtro, setFiltro] = useState('Todos')
  const [piso, setPiso] = useState('Todos')
  const [q, setQ] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [editar, setEditar] = useState(null)
  const [nuevoEstado, setNuevoEstado] = useState({ estado: '', observaciones: '' })

  const { data = [], isLoading } = useQuery({ queryKey: ['tablero'], queryFn: () => get('/habitaciones/tablero') })

  const cambiar = useMutation({
    mutationFn: () => patch(`/habitaciones/${editar.idHabitacion}/estado`, nuevoEstado),
    onSuccess: () => { toast.success(`Habitación ${editar.nroHabitacion}: ${nuevoEstado.estado}`); setEditar(null); qc.invalidateQueries() },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const conteo = useMemo(() => Object.fromEntries(ESTADOS.map((s) => [s, data.filter((h) => h.estado === s).length])), [data])
  const llegadasHoy = data.filter((h) => h.llegadaHoy).length
  const pisos = [...new Set(data.map((h) => h.piso))]
  const filtradas = data.filter((h) =>
    (filtro === 'Todos' || (filtro === 'Llegan hoy' ? h.llegadaHoy : h.estado === filtro)) &&
    (piso === 'Todos' || h.piso === Number(piso)) &&
    (!q || h.nroHabitacion.includes(q) || h.ocupante?.huesped.toLowerCase().includes(q.toLowerCase()) || h.tipo.toLowerCase().includes(q.toLowerCase())))
  const porPiso = pisos.map((p) => ({ piso: p, habs: filtradas.filter((h) => h.piso === p) })).filter((g) => g.habs.length)

  const abrirEstado = (h) => { setEditar(h); setNuevoEstado({ estado: h.estado === 'Ocupada' ? 'Ocupada' : h.estado, observaciones: h.observaciones ?? '' }) }

  return (
    <div>
      <PageHeader titulo="Tablero en tiempo real" descripcion="Mapa del hotel por pisos. Se actualiza solo cuando recepción o limpieza hacen cambios." icono={LayoutGrid}>
        <Tabs valor={vista} onChange={setVista} opciones={[{ valor: 'tarjetas', etiqueta: 'Tarjetas', icono: LayoutGrid }, { valor: 'compacta', etiqueta: 'Plano', icono: Grid3x3 }]} />
      </PageHeader>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {['Todos', ...ESTADOS, 'Llegan hoy'].map((s) => {
            const n = s === 'Todos' ? data.length : s === 'Llegan hoy' ? llegadasHoy : conteo[s]
            const activo = filtro === s
            return (
              <button key={s} onClick={() => setFiltro(s)}
                className={cn('flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                  activo ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-white/10 dark:bg-zinc-900')}>
                {s !== 'Todos' && <span className={cn('size-2 rounded-full', s === 'Llegan hoy' ? 'bg-sky-500' : ESTADO_HAB[s].punto)} />}
                {s}<span className={cn('text-xs', activo ? 'opacity-70' : 'muted')}>{n}</span>
              </button>
            )
          })}
        </div>
        <div className="flex gap-2 lg:ml-auto">
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
            <Input placeholder="N°, huésped o tipo" className="w-52 pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select value={piso} onChange={(e) => setPiso(e.target.value)} className="w-32">
            <option>Todos</option>{pisos.map((p) => <option key={p} value={p}>Piso {p}</option>)}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">{[...Array(12)].map((_, i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : (
        <div className="space-y-8">
          {porPiso.map((g) => (
            <section key={g.piso}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-sm font-bold tracking-wider text-zinc-500 uppercase">Piso {g.piso}</h2>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-white/10" />
                <span className="text-xs muted">{g.habs.filter((h) => h.estado === 'Disponible').length} libres de {g.habs.length}</span>
              </div>
              <div className={cn('grid gap-4', vista === 'tarjetas' ? 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6' : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-9')}>
                {g.habs.map((h) => vista === 'tarjetas'
                  ? <TarjetaHabitacion key={h.idHabitacion} h={h} onAbrir={setAbierta} onEstado={abrirEstado} />
                  : <CeldaCompacta key={h.idHabitacion} h={h} onAbrir={setAbierta} onEstado={abrirEstado} />)}
              </div>
            </section>
          ))}
          {porPiso.length === 0 && <Card className="py-16 text-center text-sm muted">No hay habitaciones con ese filtro.</Card>}
        </div>
      )}

      <Modal abierto={!!editar} onClose={() => setEditar(null)} titulo={`Habitación ${editar?.nroHabitacion}`} descripcion="Cambio manual de estado físico"
        pie={<><Button variante="secundario" onClick={() => setEditar(null)}>Cancelar</Button><Button cargando={cambiar.isPending} onClick={() => cambiar.mutate()}>Guardar</Button></>}>
        <div className="grid grid-cols-2 gap-2">
          {ESTADOS.filter((s) => s !== 'Ocupada').map((s) => (
            <button key={s} onClick={() => setNuevoEstado({ ...nuevoEstado, estado: s })}
              className={cn('flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-medium transition',
                nuevoEstado.estado === s ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-zinc-100 hover:border-zinc-200 dark:border-white/5')}>
              <span className={cn('size-2.5 rounded-full', ESTADO_HAB[s].punto)} />{s}
            </button>
          ))}
        </div>
        {editar?.estado === 'Ocupada' && <p className="mt-3 text-sm text-amber-600">Hay un huésped alojado: el estado solo cambia con el check-out.</p>}
        <Field label="Observaciones" className="mt-4">
          <Textarea placeholder="Ej.: cambio de foco, revisión del aire acondicionado…" value={nuevoEstado.observaciones} onChange={(e) => setNuevoEstado({ ...nuevoEstado, observaciones: e.target.value })} />
        </Field>
        <p className="mt-3 text-xs muted">Al pasar a "En limpieza" o "Mantenimiento" se crea una tarea en el panel de limpieza automáticamente.</p>
      </Modal>
      <ReservaDrawer id={abierta} onClose={() => setAbierta(null)} />
    </div>
  )
}
