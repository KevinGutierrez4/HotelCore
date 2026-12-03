import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Users, Moon, Check, BedDouble, PartyPopper, FileDown, CalendarDays } from 'lucide-react'
import { get, post, descargar, mensajeError } from '../../lib/api'
import { useAuth } from '../../lib/store'
import { bs, bs0, fecha, hoyIso, masDias, ROLES } from '../../lib/utils'
import { Button, Card, Carrusel, Field, Modal, Skeleton, Textarea, Vacio } from '../../components/ui'
import { BuscadorEstadia } from './Inicio'

export default function Buscar() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const usuario = useAuth((s) => s.usuario)
  const entrada = params.get('entrada') || hoyIso()
  const salida = params.get('salida') || masDias(2)
  const huespedes = Number(params.get('huespedes') || 2)
  const [elegido, setElegido] = useState(null)
  const [obs, setObs] = useState('')
  const [creada, setCreada] = useState(null)

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['portal-disp', entrada, salida, huespedes],
    queryFn: () => get('/publico/disponibilidad', { entrada, salida, huespedes }),
    retry: false,
  })

  const reservar = useMutation({
    mutationFn: () => post('/portal/reservas', { idTipo: elegido.idTipo, fechaEntrada: entrada, fechaSalida: salida, cantidadHuespedes: huespedes, observaciones: obs || null }),
    onSuccess: (r) => { setElegido(null); setCreada(r); qc.invalidateQueries() },
    onError: (e) => {
      toast.error(mensajeError(e))
      // La habitación pudo ser reservada desde otra sesión mientras se confirmaba.
      qc.invalidateQueries({ queryKey: ['portal-disp', entrada, salida, huespedes] })
    },
  })

  const elegir = (t) => {
    if (usuario?.rol !== ROLES.huesped) {
      toast.info('Ingresa o crea tu cuenta para completar la reserva')
      nav(`/portal/ingresar?volver=${encodeURIComponent(`/portal/buscar?entrada=${entrada}&salida=${salida}&huespedes=${huespedes}`)}`)
      return
    }
    setElegido(t)
  }

  if (creada) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-28 pb-20">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="overflow-hidden text-center">
            <div className="bg-linear-to-br from-brand-600 via-violet-600 to-fuchsia-600 px-8 py-10 text-white">
              <PartyPopper className="mx-auto size-10" />
              <h1 className="mt-3 text-3xl font-bold">¡Reserva registrada!</h1>
              <p className="mt-2 text-white/85">Te esperamos el {fecha(creada.fechaEntrada, "EEEE dd 'de' MMMM")}.</p>
            </div>
            <div className="p-8">
              <div className="mx-auto w-56 rounded-3xl border border-zinc-100 bg-white p-4 shadow-lg dark:border-white/10">
                <img src={`/api/publico/qr/${creada.codigoQR}.png`} alt="Código QR" className="w-full" />
                <div className="mt-1 font-mono text-sm font-bold tracking-widest text-zinc-900">{creada.codigoQR}</div>
              </div>
              <p className="mx-auto mt-5 max-w-sm text-sm muted">Muestra este código en recepción para tu check-in exprés. Habitación {creada.habitaciones[0].tipo} N° {creada.habitaciones[0].nroHabitacion} · Total {bs(creada.cuenta.total)} (pago en el hotel).</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button icono={FileDown} onClick={() => descargar(`/portal/reservas/${creada.idReserva}/comprobante`, `Reserva-${creada.codigoQR}.pdf`)}>Descargar comprobante</Button>
                <Link to="/portal/mis-reservas"><Button variante="secundario">Ver mis reservas</Button></Link>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    )
  }

  const n = Math.max(0, (new Date(salida) - new Date(entrada)) / 86400000)
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6">
      <div className="mb-8">
        <BuscadorEstadia compacto inicial={{ entrada, salida, huespedes }} key={`${entrada}${salida}${huespedes}`} />
      </div>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-bold">Habitaciones disponibles</h1>
        <p className="flex items-center gap-3 text-sm muted">
          <span className="flex items-center gap-1"><CalendarDays className="size-4" />{fecha(entrada, 'dd MMM')} → {fecha(salida, 'dd MMM')}</span>
          <span className="flex items-center gap-1"><Moon className="size-4" />{n} noche(s)</span>
          <span className="flex items-center gap-1"><Users className="size-4" />{huespedes}</span>
        </p>
      </div>

      {isLoading ? <div className="space-y-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}</div>
        : error ? <Card><Vacio icono={CalendarDays} titulo="Revisa las fechas" texto={mensajeError(error)} /></Card>
        : data.length === 0 ? <Card><Vacio icono={BedDouble} titulo="Sin habitaciones para esa cantidad de personas" /></Card> : (
          <div className="space-y-5">
            {data.map((t, i) => (
              <motion.div key={t.idTipo} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Card className={`grid overflow-hidden md:grid-cols-[380px_1fr] ${t.disponibles === 0 ? 'opacity-60' : ''}`}>
                  <Carrusel fotos={t.fotos} alto="h-64 md:h-full md:min-h-64" redondeo="rounded-none" />
                  <div className="flex flex-col p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-2xl font-bold">Habitación {t.nombre}</h2>
                        <p className="mt-1 flex items-center gap-1.5 text-sm muted"><Users className="size-4" />Hasta {t.capacidadMaxima} personas</p>
                      </div>
                      {t.disponibles > 0
                        ? <span className={`rounded-full px-3 py-1 text-xs font-semibold ${t.disponibles <= 2 ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>{t.disponibles <= 2 ? `¡Solo quedan ${t.disponibles}!` : `${t.disponibles} disponibles`}</span>
                        : <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold dark:bg-white/5">Agotada</span>}
                    </div>
                    <p className="mt-4 text-sm muted">{t.descripcion}</p>
                    <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
                      {['Wi-Fi gratis', 'Baño privado', 'TV por cable', 'Check-in con QR'].map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-4 text-emerald-500" />{x}</li>)}
                    </ul>
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-6">
                      <div>
                        <div className="text-sm muted">{bs0(t.tarifaBase)} × {t.noches} noche(s)</div>
                        <div className="font-display text-3xl font-bold">{bs(t.total)}</div>
                        <div className="text-xs muted">Pagas al llegar · cancelación gratis hasta un día antes</div>
                      </div>
                      <Button tamano="lg" disabled={t.disponibles === 0} onClick={() => elegir(t)}>Reservar ahora</Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

      <Modal abierto={!!elegido} onClose={() => setElegido(null)} titulo="Confirmar reserva" descripcion={`Habitación ${elegido?.nombre}`}
        pie={<><Button variante="secundario" onClick={() => setElegido(null)}>Volver</Button><Button cargando={reservar.isPending} onClick={() => reservar.mutate()}>Confirmar reserva</Button></>}>
        {elegido && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              {[['Llegada', fecha(entrada, 'EEE dd MMM')], ['Salida', fecha(salida, 'EEE dd MMM')], ['Personas', huespedes]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-zinc-50 p-3 dark:bg-white/[0.03]"><div className="text-xs muted">{k}</div><div className="font-semibold inline-block first-letter:uppercase">{v}</div></div>
              ))}
            </div>
            <div className="flex items-baseline justify-between rounded-xl border border-dashed border-zinc-200 p-4 dark:border-white/10"><span className="text-sm">Total a pagar en el hotel</span><span className="font-display text-2xl font-bold">{bs(elegido.total)}</span></div>
            <Field label="¿Algo que debamos saber? (opcional)"><Textarea placeholder="Hora estimada de llegada, cama extra, celebración…" value={obs} onChange={(e) => setObs(e.target.value)} /></Field>
            <p className="text-xs muted">Recibirás un código QR para hacer check-in exprés. El sistema te asigna automáticamente la mejor habitación disponible.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
