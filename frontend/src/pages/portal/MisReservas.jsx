import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { CalendarDays, Moon, Users, FileDown, XCircle, Plus, Luggage, BedDouble } from 'lucide-react'
import { get, post, descargar, mensajeError } from '../../lib/api'
import { useAuth } from '../../lib/store'
import { bs, cn, fecha, hoyIso } from '../../lib/utils'
import { Button, Card, Confirmar, EstadoRes, Img, Skeleton, Vacio } from '../../components/ui'

function TarjetaReserva({ r, onCancelar }) {
  const proxima = ['Pendiente', 'Confirmada', 'En Curso'].includes(r.estado)
  const h = r.habitaciones[0]
  const dias = Math.ceil((new Date(r.fechaEntrada + 'T00:00') - new Date(hoyIso() + 'T00:00')) / 86400000)
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <Card className={cn('grid overflow-hidden', proxima ? 'md:grid-cols-[1fr_260px]' : 'sm:grid-cols-[200px_1fr]')}>
        {!proxima && <Img src={h?.fotoPrincipal} className="h-40 w-full sm:h-full" />}
        <div className="p-6">
          {proxima && <Img src={h?.fotoPrincipal} className="mb-5 h-40 w-full rounded-2xl" />}
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold">Habitación {h?.tipo} · N° {h?.nroHabitacion}</h3>
            <EstadoRes estado={r.estado} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm muted">
            <span className="flex items-center gap-1.5"><CalendarDays className="size-4" />{fecha(r.fechaEntrada, 'EEE dd MMM')} → {fecha(r.fechaSalida, 'EEE dd MMM yyyy')}</span>
            <span className="flex items-center gap-1.5"><Moon className="size-4" />{r.noches} noches</span>
            <span className="flex items-center gap-1.5"><Users className="size-4" />{r.cantidadHuespedes}</span>
          </div>
          {proxima && r.estado !== 'En Curso' && dias >= 0 && (
            <p className="mt-4 inline-flex rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
              {dias === 0 ? '¡Te esperamos hoy!' : dias === 1 ? '¡Llegas mañana!' : `Faltan ${dias} días`}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-zinc-100 pt-4 text-sm dark:border-white/5">
            <span>Total <b>{bs(r.cuenta.total)}</b></span>
            <span className="muted">Pagado {bs(r.cuenta.pagado)}</span>
            {r.cuenta.saldo > 0 && <span className="text-amber-600">Saldo {bs(r.cuenta.saldo)}</span>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variante="secundario" tamano="sm" icono={FileDown} onClick={() => descargar(`/portal/reservas/${r.idReserva}/comprobante`, `Reserva-${r.codigoQR}.pdf`).catch((e) => toast.error(mensajeError(e)))}>
              {r.estado === 'Finalizada' ? 'Recibo PDF' : 'Comprobante PDF'}
            </Button>
            {['Pendiente', 'Confirmada'].includes(r.estado) && dias > 0 && (
              <Button variante="fantasma" tamano="sm" icono={XCircle} className="text-rose-600" onClick={() => onCancelar(r)}>Cancelar</Button>
            )}
          </div>
        </div>
        {proxima && (
          <div className="flex flex-col items-center justify-center gap-3 border-t border-zinc-100 bg-linear-to-br from-brand-50 to-violet-50 p-6 md:border-t-0 md:border-l dark:border-white/5 dark:from-brand-500/10 dark:to-violet-500/5">
            <div className="rounded-2xl bg-white p-3 shadow-lg">
              <img src={`/api/publico/qr/${r.codigoQR}.png`} alt="QR de check-in" className="size-44" />
            </div>
            <div className="font-mono text-sm font-bold tracking-widest">{r.codigoQR}</div>
            <p className="text-center text-xs muted">Muestra este código en recepción para tu check-in exprés.</p>
          </div>
        )}
      </Card>
    </motion.div>
  )
}

export default function MisReservas() {
  const qc = useQueryClient()
  const usuario = useAuth((s) => s.usuario)
  const [cancelar, setCancelar] = useState(null)
  const { data = [], isLoading } = useQuery({ queryKey: ['mis-reservas'], queryFn: () => get('/portal/mis-reservas') })
  const anular = useMutation({
    mutationFn: () => post(`/portal/reservas/${cancelar.idReserva}/cancelar`, {}),
    onSuccess: () => { toast.success('Reserva cancelada'); setCancelar(null); qc.invalidateQueries() },
    onError: (e) => { toast.error(mensajeError(e)); setCancelar(null) },
  })
  const proximas = data.filter((r) => ['Pendiente', 'Confirmada', 'En Curso'].includes(r.estado))
  const pasadas = data.filter((r) => !proximas.includes(r))

  return (
    <div className="mx-auto max-w-5xl px-4 pt-28 pb-20 sm:px-6">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">Hola, {usuario?.nombre.split(' ')[0]} 👋</p>
          <h1 className="mt-1 text-4xl font-bold">Mis reservas</h1>
        </div>
        <Link to="/portal/buscar"><Button icono={Plus}>Nueva reserva</Button></Link>
      </div>
      {isLoading ? <Skeleton className="h-80" /> : (
        <div className="space-y-12">
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Luggage className="size-5 text-brand-500" />Próximas estadías</h2>
            {proximas.length === 0 ? (
              <Card><Vacio icono={BedDouble} titulo="No tienes reservas próximas" texto="¿Planeando un viaje a Cochabamba?"><Link to="/portal/buscar"><Button>Buscar habitación</Button></Link></Vacio></Card>
            ) : <div className="space-y-5">{proximas.map((r) => <TarjetaReserva key={r.idReserva} r={r} onCancelar={setCancelar} />)}</div>}
          </section>
          {pasadas.length > 0 && (
            <section>
              <h2 className="mb-4 text-lg font-semibold">Historial</h2>
              <div className="space-y-4">{pasadas.map((r) => <TarjetaReserva key={r.idReserva} r={r} />)}</div>
            </section>
          )}
        </div>
      )}
      <Confirmar abierto={!!cancelar} onClose={() => setCancelar(null)} titulo="¿Cancelar tu reserva?" accion="Sí, cancelar" cargando={anular.isPending}
        texto={`Se liberará la habitación del ${fecha(cancelar?.fechaEntrada)} al ${fecha(cancelar?.fechaSalida)}.`} onConfirmar={() => anular.mutate()} />
    </div>
  )
}
