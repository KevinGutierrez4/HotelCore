import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { BedDouble, CheckCircle2, Clock3, ConciergeBell, Play, ShoppingBag, UserRound, Wifi, WifiOff } from 'lucide-react'
import { get, post, mensajeError } from '../lib/api'
import { useAuth } from '../lib/store'
import { bs, CATEGORIA_ROL_SERVICIOS, cn, fecha, ROLES_SERVICIOS } from '../lib/utils'
import { useLive } from '../lib/store'
import { Avatar, Button, Card, PageHeader, Skeleton, Tabs, Vacio } from '../components/ui'

const ESTADO = {
  Pendiente: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  'En proceso': 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  Entregado: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  Cancelado: 'bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-400',
}
const FILTROS = [
  { valor: 'abiertos', etiqueta: 'Pendientes y en proceso' },
  { valor: 'Pendiente', etiqueta: 'Pendientes' },
  { valor: 'En proceso', etiqueta: 'En proceso' },
  { valor: 'cerrados', etiqueta: 'Historial' },
]

export default function PedidosServicios() {
  const qc = useQueryClient()
  const usuario = useAuth((s) => s.usuario)
  const estadoConexion = useLive((s) => s.estado)
  const [filtro, setFiltro] = useState('abiertos')
  const categoriaAsignada = CATEGORIA_ROL_SERVICIOS[usuario?.rol]
  const [categoriaActiva, setCategoriaActiva] = useState('Todas')
  const { data = [], isLoading } = useQuery({
    queryKey: ['pedidos-servicio'], queryFn: () => get('/servicios/pedidos'),
    refetchInterval: estadoConexion === 'conectado' ? false : 20000,
  })

  const cambiarEstado = useMutation({
    mutationFn: ({ id, accion }) => post(`/servicios/pedidos/${id}/${accion}`),
    onSuccess: (s, variables) => {
      toast.success(variables.accion === 'iniciar' ? 'Pedido tomado' : 'Pedido marcado como entregado', { description: `Hab. ${s.nroHabitacion} · ${s.servicio}` })
      qc.invalidateQueries()
    },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const categorias = useMemo(() => categoriaAsignada ? [categoriaAsignada] : ['Todas', ...new Set(data.map((s) => s.categoria))], [data, categoriaAsignada])
  const pedidosCategoria = useMemo(() => data.filter((s) => categoriaAsignada
    ? s.categoria === categoriaAsignada
    : categoriaActiva === 'Todas' || s.categoria === categoriaActiva), [data, categoriaActiva, categoriaAsignada])
  const pedidos = useMemo(() => pedidosCategoria.filter((s) => {
    if (filtro === 'abiertos') return ['Pendiente', 'En proceso'].includes(s.estado)
    if (filtro === 'cerrados') return ['Entregado', 'Cancelado'].includes(s.estado)
    return s.estado === filtro
  }), [pedidosCategoria, filtro])
  const pendientes = pedidosCategoria.filter((s) => s.estado === 'Pendiente').length
  const enProceso = pedidosCategoria.filter((s) => s.estado === 'En proceso').length
  const esSupervisor = !ROLES_SERVICIOS.includes(usuario?.rol)
  const conectado = estadoConexion === 'conectado'

  return (
    <div>
      <PageHeader titulo="Pedidos por categoría" descripcion="Las solicitudes nuevas y los cambios de estado aparecen en vivo." icono={ConciergeBell}>
        <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold', conectado ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300')}>
          {conectado ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
          {conectado ? 'En vivo' : 'Reconectando · respaldo automático'}
        </span>
      </PageHeader>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[[ShoppingBag, 'Pendientes', pendientes, 'text-amber-600 bg-amber-50 dark:bg-amber-500/10'], [Clock3, 'En preparación', enProceso, 'text-sky-600 bg-sky-50 dark:bg-sky-500/10'], [UserRound, 'Personal', usuario?.nombre, 'text-brand-600 bg-brand-50 dark:bg-brand-500/10']].map(([Icon, label, value, color]) => (
          <Card key={label} className="flex items-center gap-3 p-4"><div className={cn('grid size-10 place-items-center rounded-xl', color)}><Icon className="size-5" /></div><div className="min-w-0"><p className="text-xs muted">{label}</p><p className="truncate font-semibold">{value}</p></div></Card>
        ))}
      </div>
      {esSupervisor && <div className="mb-3 flex flex-wrap gap-2">
        {categorias.map((categoria) => <button key={categoria} onClick={() => setCategoriaActiva(categoria)}
          className={cn('rounded-full px-3 py-1.5 text-xs font-semibold transition', categoriaActiva === categoria ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10')}>
          {categoria}
        </button>)}
      </div>}
      {categoriaAsignada && <p className="mb-3 text-xs font-medium text-brand-600 dark:text-brand-300">Tu área: {categoriaAsignada}</p>}
      <div className="mb-4 overflow-x-auto"><Tabs valor={filtro} onChange={setFiltro} opciones={FILTROS.map((x) => ({ ...x, etiqueta: x.valor === 'Pendiente' ? `${x.etiqueta} (${pendientes})` : x.valor === 'En proceso' ? `${x.etiqueta} (${enProceso})` : x.etiqueta }))} /></div>
      {isLoading ? <div className="space-y-3">{[0, 1, 2].map((n) => <Skeleton key={n} className="h-36" />)}</div> : pedidos.length === 0 ? (
        <Card><Vacio icono={ShoppingBag} titulo={filtro === 'abiertos' || filtro === 'Pendiente' ? 'No hay pedidos pendientes' : 'No hay pedidos en esta sección'} texto="Cuando un huésped pida un servicio, aparecerá aquí con la habitación y las indicaciones." /></Card>
      ) : <div className="space-y-3">
        {pedidos.map((s) => {
          const tomando = cambiarEstado.isPending && cambiarEstado.variables?.id === s.idSolicitudServicio
          const asignadoAOtro = s.idUsuarioAsignado && s.idUsuarioAsignado !== usuario?.idUsuario && ROLES_SERVICIOS.includes(usuario?.rol)
          return <Card key={s.idSolicitudServicio} className="overflow-hidden">
            <div className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
              <div className="flex min-w-0 gap-4">
                <Avatar nombre={s.huesped} className="size-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{s.servicio}{s.icono === 'plane' ? '' : ` ×${s.cantidad}`}</h2><span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', ESTADO[s.estado])}>{s.estado}</span></div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm muted">
                    <span className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-100"><BedDouble className="size-4 text-brand-500" />Habitación {s.nroHabitacion}</span>
                    <span>{s.huesped}</span>
                    <span className="flex items-center gap-1.5"><Clock3 className="size-4" />{fecha(s.fechaSolicitud, 'dd MMM, HH:mm')}</span>
                    {s.responsable && <span>Atiende: {s.responsable}</span>}
                  </div>
                  {s.observaciones && <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm dark:bg-white/[0.03]">Indicaciones: {s.observaciones}</p>}
                  {s.estado === 'Entregado' && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-4" />Entregado {s.fechaEntrega && fecha(s.fechaEntrega, 'dd MMM, HH:mm')} · {bs(s.subtotal)} cargados a la cuenta</p>}
                  {s.estado === 'Cancelado' && <p className="mt-2 text-sm muted">El huésped canceló este pedido antes de que fuera tomado.</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-3 md:border-0 md:pt-0 dark:border-white/5">
                <span className="mr-2 text-sm font-semibold">{bs(s.subtotal)}</span>
                {s.estado === 'Pendiente' && <Button cargando={tomando && cambiarEstado.variables?.accion === 'iniciar'} icono={Play} onClick={() => cambiarEstado.mutate({ id: s.idSolicitudServicio, accion: 'iniciar' })}>Tomar pedido</Button>}
                {s.estado === 'En proceso' && <Button variante="exito" disabled={asignadoAOtro} cargando={tomando && cambiarEstado.variables?.accion === 'entregar'} icono={CheckCircle2} onClick={() => cambiarEstado.mutate({ id: s.idSolicitudServicio, accion: 'entregar' })}>{asignadoAOtro ? `Lo atiende ${s.responsable}` : 'Marcar entregado'}</Button>}
              </div>
            </div>
          </Card>
        })}
      </div>}
    </div>
  )
}
