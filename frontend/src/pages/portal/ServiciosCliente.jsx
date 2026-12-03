import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  BedDouble, Car, Clock3, Coffee, GlassWater, Plane, Plus, RefreshCw,
  Shirt, ShoppingBag, Sparkles, Utensils, XCircle,
} from 'lucide-react'
import { get, post, mensajeError } from '../../lib/api'
import { useAuth } from '../../lib/store'
import { bs, cn, fecha } from '../../lib/utils'
import { Button, Card, Field, Input, Modal, Skeleton, Textarea, Vacio } from '../../components/ui'

const ICONOS = { coffee: Coffee, shirt: Shirt, car: Car, 'glass-water': GlassWater, utensils: Utensils, plane: Plane, sparkles: Sparkles }
const ESTADO = {
  Pendiente: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  'En proceso': 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  Entregado: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  Cancelado: 'bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-400',
}

export default function ServiciosCliente() {
  const qc = useQueryClient()
  const usuario = useAuth((s) => s.usuario)
  const [reservaId, setReservaId] = useState(null)
  const [seleccionado, setSeleccionado] = useState(null)
  const [cantidad, setCantidad] = useState(1)
  const [fechaTraslado, setFechaTraslado] = useState('')
  const [pasajeros, setPasajeros] = useState(1)
  const [observaciones, setObservaciones] = useState('')
  const esTraslado = seleccionado?.icono === 'plane'

  const { data: reservas = [], isLoading: cargandoReservas } = useQuery({
    queryKey: ['mis-reservas'], queryFn: () => get('/portal/mis-reservas'),
  })
  const { data: servicios = [], isLoading: cargandoServicios } = useQuery({
    queryKey: ['portal-servicios'], queryFn: () => get('/servicios', { soloActivos: true }),
  })
  const { data: solicitudes = [], isLoading: cargandoSolicitudes } = useQuery({
    queryKey: ['portal-solicitudes-servicio'], queryFn: () => get('/portal/solicitudes-servicio'), refetchInterval: 15000,
  })

  const estadias = reservas.filter((r) => r.estado === 'En Curso')
  const estadia = estadias.find((r) => r.idReserva === reservaId) ?? estadias[0]
  const habitacionId = estadia?.habitaciones[0]?.idHabitacion
  const nroHabitacion = estadia?.habitaciones.map((h) => h.nroHabitacion).join(', ')
  const solicitudesEstadia = useMemo(() => solicitudes
    .filter((s) => estadias.some((r) => r.idReserva === s.idReserva))
    .sort((a, b) => new Date(b.fechaSolicitud) - new Date(a.fechaSolicitud)), [solicitudes, estadias])
  const proxima = reservas.find((r) => ['Pendiente', 'Confirmada'].includes(r.estado))

  const pedir = useMutation({
    mutationFn: () => post(`/portal/reservas/${estadia.idReserva}/solicitudes-servicio`, {
      idServicio: seleccionado.idServicio,
      idHabitacion: habitacionId,
      cantidad: esTraslado ? 1 : Number(cantidad),
      observaciones: [
        esTraslado ? `Traslado solicitado: ${new Date(fechaTraslado).toLocaleString('es-BO')} · Pasajeros: ${pasajeros}` : null,
        observaciones.trim() || null,
      ].filter(Boolean).join(' · ') || null,
    }),
    onSuccess: (r) => {
      toast.success('Pedido enviado', { description: `${r.servicio} · Habitación ${r.nroHabitacion}` })
      setSeleccionado(null); setCantidad(1); setFechaTraslado(''); setPasajeros(1); setObservaciones('')
      qc.invalidateQueries({ queryKey: ['portal-solicitudes-servicio'] })
      qc.invalidateQueries({ queryKey: ['mis-reservas'] })
    },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const cancelar = useMutation({
    mutationFn: (id) => post(`/portal/solicitudes-servicio/${id}/cancelar`),
    onSuccess: () => {
      toast.success('Pedido cancelado')
      qc.invalidateQueries({ queryKey: ['portal-solicitudes-servicio'] })
    },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const cerrarModal = () => { if (!pedir.isPending) { setSeleccionado(null); setCantidad(1); setFechaTraslado(''); setPasajeros(1); setObservaciones('') } }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-28 pb-20 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">Atención durante tu estadía</p>
          <h1 className="mt-1 text-4xl font-bold">Servicios para tu habitación</h1>
          <p className="mt-2 max-w-2xl text-sm muted">Pide servicios desde aquí. El personal recibirá el pedido con el número de tu habitación y podrás seguir su estado.</p>
        </div>
        <Link to="/portal/mis-reservas"><Button variante="secundario" icono={BedDouble}>Mis reservas</Button></Link>
      </div>

      {cargandoReservas ? <Skeleton className="mb-6 h-28" /> : estadias.length === 0 ? (
        <Card className="mb-8 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"><Clock3 className="size-5" /></div>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Los pedidos están disponibles durante una estadía activa</h2>
              <p className="mt-1 text-sm muted">{proxima
                ? `Tu próxima reserva es para la habitación ${proxima.habitaciones.map((h) => h.nroHabitacion).join(', ')} desde el ${fecha(proxima.fechaEntrada, 'dd MMM yyyy')}. Podrás pedir servicios después del check-in.`
                : 'Cuando recepción registre tu check-in, podrás pedir servicios para tu habitación desde esta página.'}</p>
            </div>
            <Link to="/portal/mis-reservas"><Button variante="secundario">Ver mis reservas</Button></Link>
          </div>
        </Card>
      ) : (
        <Card className="mb-8 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><BedDouble className="size-5" /></div>
              <div><p className="text-xs muted">Estadía activa</p><p className="font-semibold">{estadia?.huesped?.nombreCompleto || usuario?.nombre} · Hab. {nroHabitacion}</p></div>
            </div>
            {estadias.length > 1 && <Field label="Elegir habitación"><select className="input min-w-48" value={estadia.idReserva} onChange={(e) => setReservaId(Number(e.target.value))}>
              {estadias.map((r) => <option key={r.idReserva} value={r.idReserva}>Hab. {r.habitaciones.map((h) => h.nroHabitacion).join(', ')}</option>)}
            </select></Field>}
            <p className="text-sm muted">Los pedidos se agregan a la cuenta de esta habitación al entregarse.</p>
          </div>
        </Card>
      )}

      <div className="mb-4 flex items-end justify-between gap-3">
        <div><h2 className="text-xl font-bold">Catálogo de servicios</h2><p className="mt-1 text-sm muted">El importe se carga a tu cuenta cuando el personal entrega el pedido.</p></div>
        <Button variante="fantasma" tamano="sm" icono={RefreshCw} onClick={() => qc.invalidateQueries({ queryKey: ['portal-solicitudes-servicio'] })}>Actualizar</Button>
      </div>
      {cargandoServicios ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((x) => <Skeleton key={x} className="h-48" />)}</div> : servicios.length === 0 ? (
        <Card><Vacio icono={ShoppingBag} titulo="No hay servicios disponibles ahora" /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {servicios.map((s) => {
            const Icono = ICONOS[s.icono] ?? ShoppingBag
            return <Card key={s.idServicio} className="group relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="absolute -top-8 -right-8 size-28 rounded-full bg-linear-to-br from-brand-500/10 to-violet-500/10 transition group-hover:scale-125" />
              <div className="relative grid size-12 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/25"><Icono className="size-5" /></div>
              <div className="relative mt-4 flex flex-wrap items-center gap-2"><h3 className="font-semibold">{s.nombre}</h3><span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{s.categoria}</span></div>
              <p className="relative mt-1 min-h-10 text-sm muted">{s.descripcion}</p>
              <div className="relative mt-5 flex items-center justify-between gap-3">
                <span className="font-display text-xl font-bold">{bs(s.precioUnitario)}{s.icono === 'plane' && <span className="ml-1 text-xs font-medium muted">/ traslado</span>}</span>
                <Button tamano="sm" icono={Plus} disabled={!estadia} onClick={() => setSeleccionado(s)}>Pedir a mi habitación</Button>
              </div>
            </Card>
          })}
        </div>
      )}

      {estadia && <section className="mt-10">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><ShoppingBag className="size-5 text-brand-500" />Pedidos de esta estadía</h2>
        {cargandoSolicitudes ? <Skeleton className="h-36" /> : solicitudesEstadia.length === 0 ? (
          <Card className="p-5 text-sm muted">Todavía no has pedido servicios para la habitación {nroHabitacion}.</Card>
        ) : <Card className="divide-y divide-zinc-100 px-5 dark:divide-white/5">
          {solicitudesEstadia.map((s) => {
            const Icono = ICONOS[s.icono] ?? ShoppingBag
            return <div key={s.idSolicitudServicio} className="flex flex-wrap items-center gap-3 py-4">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Icono className="size-4" /></div>
              <div className="min-w-0 flex-1"><div className="font-medium">{s.servicio}{s.icono === 'plane' ? '' : ` ×${s.cantidad}`} <span className="text-xs muted">· Hab. {s.nroHabitacion}</span></div>
                <div className="text-xs muted">Pedido {fecha(s.fechaSolicitud, 'dd MMM, HH:mm')}{s.responsable ? ` · ${s.responsable}` : ''}</div>
                {s.observaciones && <p className="mt-1 text-xs muted">Nota: {s.observaciones}</p>}
              </div>
              <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', ESTADO[s.estado])}>{s.estado}</span>
              {s.estado === 'Entregado' && <span className="text-sm font-semibold">{bs(s.subtotal)}</span>}
              {s.estado === 'Pendiente' && <Button tamano="sm" variante="fantasma" className="text-rose-600" cargando={cancelar.isPending && cancelar.variables === s.idSolicitudServicio} onClick={() => cancelar.mutate(s.idSolicitudServicio)}><XCircle className="size-4" />Cancelar</Button>}
            </div>
          })}
        </Card>}
      </section>}

      <Modal abierto={!!seleccionado} onClose={cerrarModal} titulo={`Pedir ${seleccionado?.nombre ?? 'servicio'}`} descripcion={`Entrega en la habitación ${nroHabitacion ?? ''}`}
        pie={<><Button variante="secundario" disabled={pedir.isPending} onClick={cerrarModal}>Volver</Button><Button disabled={esTraslado && !fechaTraslado} cargando={pedir.isPending} onClick={() => pedir.mutate()}>Enviar pedido</Button></>}>
        {seleccionado && <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-zinc-50 p-4 dark:bg-white/[0.03]"><span>{seleccionado.nombre} · {bs(seleccionado.precioUnitario)}{esTraslado ? ' por traslado' : ' c/u'}</span><span className="font-semibold">{bs(seleccionado.precioUnitario * (esTraslado ? 1 : Number(cantidad || 0)))}</span></div>
          {esTraslado ? <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Fecha y hora del traslado"><Input type="datetime-local" required value={fechaTraslado} onChange={(e) => setFechaTraslado(e.target.value)} /></Field>
            <Field label="Pasajeros"><Input type="number" min="1" max="8" required value={pasajeros} onChange={(e) => setPasajeros(Math.max(1, Math.min(8, Number(e.target.value) || 1)))} /></Field>
            <p className="text-xs muted sm:col-span-2">El traslado se cobra por viaje. Indica la hora y cuántos pasajeros viajarán; el personal coordinará el servicio contigo.</p>
          </div> : <Field label="Cantidad"><Input type="number" min="1" max="20" required value={cantidad} onChange={(e) => setCantidad(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} /></Field>}
          <Field label={esTraslado ? 'Vuelo, destino u otras indicaciones (opcional)' : 'Indicaciones para el personal (opcional)'}><Textarea maxLength={220} placeholder={esTraslado ? 'Por ejemplo: vuelo OB 612, salida al aeropuerto…' : 'Por ejemplo: sin azúcar, dejar en recepción…'} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></Field>
          <p className="text-xs muted">El personal recibirá la solicitud asociada a tu habitación. El importe se agregará a la cuenta cuando complete el servicio.</p>
        </div>}
      </Modal>
    </div>
  )
}
