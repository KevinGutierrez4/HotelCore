import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { addDays, differenceInCalendarDays, format, isToday, isWeekend, parseISO, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarRange, ChevronLeft, ChevronRight, CalendarPlus, GanttChart, List, Search } from 'lucide-react'
import { get } from '../lib/api'
import { bs, cn, ESTADO_RES, fecha, iso } from '../lib/utils'
import { Avatar, Button, Card, EstadoRes, Input, PageHeader, Select, Skeleton, Tabla, Tabs } from '../components/ui'
import ReservaDrawer from '../components/ReservaDrawer'

const COL = 52 // ancho de cada día en px
const DIAS = 21

/** Línea de tiempo tipo Gantt: habitaciones en filas, días en columnas, reservas como bloques. */
function LineaDeTiempo({ onAbrir }) {
  const nav = useNavigate()
  const [inicio, setInicio] = useState(() => addDays(startOfDay(new Date()), -3))
  const fin = addDays(inicio, DIAS - 1)
  const scroll = useRef(null)

  const { data: habs = [], isLoading: l1 } = useQuery({ queryKey: ['habitaciones'], queryFn: () => get('/habitaciones') })
  const { data: reservas = [], isLoading: l2 } = useQuery({
    queryKey: ['reservas', 'timeline', iso(inicio)],
    queryFn: () => get('/reservas', { desde: iso(inicio), hasta: iso(fin), max: 1000 }),
  })
  const dias = [...Array(DIAS)].map((_, i) => addDays(inicio, i))

  const porHab = useMemo(() => {
    const m = {}
    for (const r of reservas.filter((x) => x.estado !== 'Cancelada'))
      for (const h of r.habitaciones) (m[h.idHabitacion] ??= []).push(r)
    return m
  }, [reservas])

  const ocupacionDia = (d) => {
    const n = reservas.filter((r) => r.estado !== 'Cancelada' && parseISO(r.fechaEntrada) <= d && d < parseISO(r.fechaSalida))
      .reduce((a, r) => a + r.habitaciones.length, 0)
    return habs.length ? Math.round((n / habs.length) * 100) : 0
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-4 py-3 dark:border-white/5">
        <Button variante="secundario" tamano="icono" onClick={() => setInicio(addDays(inicio, -7))} aria-label="Semana anterior"><ChevronLeft className="size-4" /></Button>
        <Button variante="secundario" tamano="sm" onClick={() => setInicio(addDays(startOfDay(new Date()), -3))}>Hoy</Button>
        <Button variante="secundario" tamano="icono" onClick={() => setInicio(addDays(inicio, 7))} aria-label="Semana siguiente"><ChevronRight className="size-4" /></Button>
        <span className="ml-2 text-sm font-semibold inline-block first-letter:uppercase">{format(inicio, "dd MMM", { locale: es })} – {format(fin, "dd MMM yyyy", { locale: es })}</span>
        <div className="ml-auto flex flex-wrap gap-3 text-xs">
          {['Pendiente', 'Confirmada', 'En Curso', 'Finalizada'].map((e) => (
            <span key={e} className="flex items-center gap-1.5 muted"><span className={cn('h-2.5 w-4 rounded', ESTADO_RES[e].barra)} />{e}</span>
          ))}
        </div>
      </div>
      {l1 || l2 ? <Skeleton className="m-4 h-96" /> : (
        <div ref={scroll} className="overflow-x-auto">
          <div style={{ width: 140 + COL * DIAS }} className="relative">
            {/* Cabecera de días */}
            <div className="sticky top-0 z-10 flex border-b border-zinc-100 bg-white dark:border-white/5 dark:bg-zinc-900">
              <div className="sticky left-0 z-10 w-[140px] shrink-0 bg-white px-4 py-2 text-xs font-semibold muted dark:bg-zinc-900">Habitación</div>
              {dias.map((d) => (
                <div key={d.toISOString()} style={{ width: COL }}
                  className={cn('shrink-0 py-2 text-center', isToday(d) && 'bg-brand-50 dark:bg-brand-500/10', isWeekend(d) && !isToday(d) && 'bg-zinc-50/70 dark:bg-white/[0.02]')}>
                  <div className={cn('text-[10px] font-medium uppercase', isToday(d) ? 'text-brand-600' : 'muted')}>{format(d, 'EEE', { locale: es })}</div>
                  <div className={cn('mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-sm font-semibold', isToday(d) && 'bg-brand-600 text-white')}>{format(d, 'd')}</div>
                  <div className="mt-1 text-[9px] muted">{ocupacionDia(d)}%</div>
                </div>
              ))}
            </div>
            {/* Filas */}
            {habs.map((h) => (
              <div key={h.idHabitacion} className="group relative flex h-12 border-b border-zinc-50 dark:border-white/[0.03]">
                <div className="sticky left-0 z-[5] flex w-[140px] shrink-0 items-center gap-2 border-r border-zinc-100 bg-white px-4 dark:border-white/5 dark:bg-zinc-900">
                  <span className="font-display font-bold">{h.nroHabitacion}</span>
                  <span className="truncate text-[11px] muted">{h.tipo}</span>
                </div>
                {dias.map((d) => (
                  <button key={d.toISOString()} style={{ width: COL }} title="Crear reserva aquí"
                    onClick={() => nav(`/reservas/nueva?hab=${h.idHabitacion}&entrada=${iso(d)}&salida=${iso(addDays(d, 1))}`)}
                    className={cn('shrink-0 border-r border-zinc-50 transition hover:bg-brand-50/60 dark:border-white/[0.03] dark:hover:bg-brand-500/5', isToday(d) && 'bg-brand-50/40 dark:bg-brand-500/[0.04]')} />
                ))}
                {(porHab[h.idHabitacion] ?? []).map((r) => {
                  const ent = parseISO(r.fechaEntrada), sal = parseISO(r.fechaSalida)
                  const ini = Math.max(differenceInCalendarDays(ent, inicio) + 0.5, 0)
                  const fn = Math.min(differenceInCalendarDays(sal, inicio) + 0.5, DIAS)
                  if (fn <= 0 || ini >= DIAS) return null
                  return (
                    <button key={r.idReserva} onClick={() => onAbrir(r.idReserva)} title={`${r.huesped.nombreCompleto} · ${r.codigoQR}`}
                      style={{ left: 140 + ini * COL + 2, width: (fn - ini) * COL - 4 }}
                      className={cn('absolute top-1.5 bottom-1.5 flex items-center gap-1.5 overflow-hidden rounded-lg px-2 text-left text-xs font-semibold shadow-sm transition hover:brightness-110 hover:shadow-md', ESTADO_RES[r.estado].barra)}>
                      <span className="truncate">{r.huesped.nombreCompleto}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="border-t border-zinc-100 px-4 py-2.5 text-xs muted dark:border-white/5">Tip: haga clic en un espacio vacío para crear una reserva en esa habitación y fecha.</p>
    </Card>
  )
}

function Listado({ onAbrir }) {
  const [estado, setEstado] = useState('')
  const [q, setQ] = useState('')
  const { data = [], isLoading } = useQuery({ queryKey: ['reservas', 'lista', estado, q], queryFn: () => get('/reservas', { estado: estado || undefined, q: q || undefined, max: 300 }) })
  const conteo = (e) => data.filter((r) => r.estado === e).length

  return (
    <Card>
      <div className="flex flex-wrap gap-2 border-b border-zinc-100 p-4 dark:border-white/5">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
          <Input placeholder="Buscar por código, huésped, CI o N° de habitación" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={estado} onChange={(e) => setEstado(e.target.value)} className="w-48">
          <option value="">Todos los estados</option>
          {Object.keys(ESTADO_RES).map((e) => <option key={e}>{e}</option>)}
        </Select>
      </div>
      {!estado && data.length > 0 && (
        <div className="flex flex-wrap gap-4 border-b border-zinc-100 px-5 py-3 text-xs dark:border-white/5">
          {Object.keys(ESTADO_RES).map((e) => <span key={e} className="flex items-center gap-1.5 muted"><span className={cn('size-2 rounded-full', ESTADO_RES[e].punto)} />{e}: <b className="text-zinc-700 dark:text-zinc-200">{conteo(e)}</b></span>)}
        </div>
      )}
      {isLoading ? <Skeleton className="m-4 h-80" /> : (
        <Tabla clave="idReserva" filas={data} onFila={(r) => onAbrir(r.idReserva)} columnas={[
          { titulo: 'Huésped', render: (r) => (
            <div className="flex items-center gap-3"><Avatar nombre={r.huesped.nombreCompleto} className="size-8" />
              <div><div className="font-medium">{r.huesped.nombreCompleto}</div><div className="font-mono text-[11px] muted">{r.codigoQR}</div></div></div>) },
          { titulo: 'Habitación', render: (r) => r.habitaciones.map((h) => h.nroHabitacion).join(', ') },
          { titulo: 'Estadía', render: (r) => <span className="whitespace-nowrap">{fecha(r.fechaEntrada, 'dd MMM')} → {fecha(r.fechaSalida, 'dd MMM yy')} <span className="muted">· {r.noches}n</span></span> },
          { titulo: 'Origen', render: (r) => <span className="text-xs muted">{r.origen}</span> },
          { titulo: 'Estado', render: (r) => <EstadoRes estado={r.estado} /> },
          { titulo: 'Total', className: 'text-right', render: (r) => <span className="font-medium tabular-nums">{bs(r.cuenta.total)}</span> },
          { titulo: 'Saldo', className: 'text-right', render: (r) => <span className={cn('tabular-nums', r.cuenta.saldo > 0 ? 'font-semibold text-amber-600' : 'muted')}>{bs(r.cuenta.saldo)}</span> },
        ]} />
      )}
    </Card>
  )
}

export default function Reservas() {
  const [params, setParams] = useSearchParams()
  const [vista, setVista] = useState('timeline')
  const abierta = params.get('id')
  const abrir = (id) => setParams(id ? { id } : {})

  return (
    <div>
      <PageHeader titulo="Reservas" descripcion="Calendario de ocupación y listado con filtros." icono={CalendarRange}>
        <Tabs valor={vista} onChange={setVista} opciones={[{ valor: 'timeline', etiqueta: 'Línea de tiempo', icono: GanttChart }, { valor: 'lista', etiqueta: 'Lista', icono: List }]} />
        <Link to="/reservas/nueva"><Button icono={CalendarPlus}>Nueva reserva</Button></Link>
      </PageHeader>
      {vista === 'timeline' ? <LineaDeTiempo onAbrir={abrir} /> : <Listado onAbrir={abrir} />}
      <ReservaDrawer id={abierta} onClose={() => abrir(null)} />
    </div>
  )
}
