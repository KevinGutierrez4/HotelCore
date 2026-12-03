import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarDays, Moon, Users, FileText, Receipt, LogIn, LogOut, XCircle, CheckCircle2, Phone, IdCard, Globe2 } from 'lucide-react'
import { get, post, abrirPdf, mensajeError } from '../lib/api'
import { bs, fecha, fechaHora } from '../lib/utils'
import { Button, Drawer, EstadoRes, Img, Spinner, Avatar, Confirmar } from './ui'

/** Resumen de cuenta: hospedaje + consumos − pagos = saldo. */
export function ResumenCuenta({ cuenta, compacto }) {
  const filas = [['Hospedaje', cuenta.hospedaje], ['Consumos', cuenta.consumos], ['Pagado', -cuenta.pagado]]
  return (
    <div className="rounded-2xl bg-zinc-50 p-4 dark:bg-white/[0.03]">
      {!compacto && filas.map(([k, v]) => (
        <div key={k} className="flex justify-between py-1 text-sm"><span className="muted">{k}</span><span className="tabular-nums">{v < 0 ? `− ${bs(-v)}` : bs(v)}</span></div>
      ))}
      <div className={`flex items-baseline justify-between ${compacto ? '' : 'mt-2 border-t border-dashed border-zinc-200 pt-3 dark:border-white/10'}`}>
        <span className="text-sm font-semibold">Saldo</span>
        <span className={`font-display text-2xl font-bold tabular-nums ${cuenta.saldo > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{bs(cuenta.saldo)}</span>
      </div>
    </div>
  )
}

/** Panel lateral con el detalle completo de una reserva y sus acciones según el estado. */
export default function ReservaDrawer({ id, onClose }) {
  const qc = useQueryClient()
  const nav = useNavigate()
  const [cancelar, setCancelar] = useState(false)
  const { data: r, isLoading } = useQuery({ queryKey: ['reserva', id], queryFn: () => get(`/reservas/${id}`), enabled: !!id })

  const accion = useMutation({
    mutationFn: ({ ruta, body }) => post(`/reservas/${id}/${ruta}`, body),
    onSuccess: (_, v) => { toast.success(v.ok); qc.invalidateQueries() ; setCancelar(false) },
    onError: (e) => toast.error(mensajeError(e)),
  })

  return (
    <Drawer abierto={!!id} onClose={onClose} titulo={r ? `Reserva ${r.codigoQR}` : 'Reserva'}
      subtitulo={r && <span className="flex items-center gap-2"><EstadoRes estado={r.estado} /> · {r.origen}</span>}>
      {isLoading || !r ? <div className="grid h-60 place-items-center"><Spinner /></div> : (
        <div className="space-y-6 p-6">
          <div className="flex items-center gap-3">
            <Avatar nombre={r.huesped.nombreCompleto} className="size-12 text-sm" />
            <div className="min-w-0">
              <div className="text-lg font-semibold">{r.huesped.nombreCompleto}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs muted">
                <span className="flex items-center gap-1"><IdCard className="size-3.5" />{r.huesped.documentoIdentidad}</span>
                {r.huesped.telefono && <span className="flex items-center gap-1"><Phone className="size-3.5" />{r.huesped.telefono}</span>}
                <span className="flex items-center gap-1"><Globe2 className="size-3.5" />{r.huesped.nacionalidad}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[[CalendarDays, 'Entrada', fecha(r.fechaEntrada, 'EEE dd MMM')], [CalendarDays, 'Salida', fecha(r.fechaSalida, 'EEE dd MMM')], [Moon, 'Noches', `${r.noches} · ${r.cantidadHuespedes}`]].map(([I, k, v], i) => (
              <div key={k} className="rounded-xl border border-zinc-100 p-3 dark:border-white/5">
                <div className="flex items-center gap-1.5 text-[11px] muted">{i === 2 ? <Users className="size-3.5" /> : <I className="size-3.5" />}{i === 2 ? 'Noches · pers.' : k}</div>
                <div className="mt-1 text-sm font-semibold inline-block first-letter:uppercase">{v}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {r.habitaciones.map((h) => (
              <div key={h.idHabitacion} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-2 dark:border-white/5">
                <Img src={h.fotoPrincipal} className="h-14 w-20 rounded-lg" />
                <div className="flex-1">
                  <div className="font-semibold">Habitación {h.nroHabitacion}</div>
                  <div className="text-xs muted">{h.tipo} · Piso {h.piso} · {h.estado}</div>
                </div>
                <div className="pr-2 text-right text-sm"><div className="font-semibold">{bs(h.tarifaAcordada)}</div><div className="text-[11px] muted">por noche</div></div>
              </div>
            ))}
          </div>

          <ResumenCuenta cuenta={r.cuenta} />

          {r.consumos.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Consumos</h4>
              <div className="divide-y divide-zinc-100 text-sm dark:divide-white/5">
                {r.consumos.map((c) => (
                  <div key={c.idConsumo} className={`flex justify-between py-2 ${c.anulado ? 'line-through opacity-50' : ''}`}>
                    <span>{c.servicio} ×{c.cantidad} <span className="text-xs muted">· {fechaHora(c.fecha)}</span></span>
                    <span className="tabular-nums">{bs(c.subtotal)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {r.pagos.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Pagos</h4>
              <div className="divide-y divide-zinc-100 text-sm dark:divide-white/5">
                {r.pagos.map((p) => (
                  <div key={p.idPago} className="flex justify-between py-2">
                    <span>{p.concepto} · {p.metodoPago} <span className="text-xs muted">· {p.nroComprobante}</span></span>
                    <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{bs(p.monto)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {r.observaciones && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{r.observaciones}</p>}

          <div className="text-xs muted">
            Registrada {fechaHora(r.fechaCreacion)}{r.registradoPor && ` por ${r.registradoPor}`}
            {r.fechaCheckIn && ` · Check-in ${fechaHora(r.fechaCheckIn)}`}{r.fechaCheckOut && ` · Check-out ${fechaHora(r.fechaCheckOut)}`}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-5 dark:border-white/5">
            {r.estado === 'Pendiente' && (
              <Button variante="suave" icono={CheckCircle2} cargando={accion.isPending} onClick={() => accion.mutate({ ruta: 'confirmar', ok: 'Reserva confirmada' })}>Confirmar</Button>
            )}
            {['Pendiente', 'Confirmada'].includes(r.estado) && (
              <Button icono={LogIn} onClick={() => nav(`/recepcion/operaciones?codigo=${r.codigoQR}`)}>Ir a check-in</Button>
            )}
            {r.estado === 'En Curso' && (
              <Button icono={LogOut} onClick={() => nav(`/recepcion/operaciones?codigo=${r.codigoQR}`)}>Consumos / Check-out</Button>
            )}
            <Button variante="secundario" icono={FileText} onClick={() => abrirPdf(`/reservas/${id}/comprobante`).catch((e) => toast.error(mensajeError(e)))}>Comprobante QR</Button>
            <Button variante="secundario" icono={Receipt} onClick={() => abrirPdf(`/reservas/${id}/estado-cuenta`).catch((e) => toast.error(mensajeError(e)))}>Estado de cuenta</Button>
            {['Pendiente', 'Confirmada'].includes(r.estado) && (
              <Button variante="fantasma" className="text-rose-600" icono={XCircle} onClick={() => setCancelar(true)}>Cancelar</Button>
            )}
          </div>
        </div>
      )}
      <Confirmar abierto={cancelar} onClose={() => setCancelar(false)} titulo="¿Cancelar la reserva?" accion="Sí, cancelar"
        texto="La habitación quedará libre para esas fechas. Los pagos registrados se conservan en el historial."
        cargando={accion.isPending} onConfirmar={() => accion.mutate({ ruta: 'cancelar', body: { motivo: 'Cancelada en recepción' }, ok: 'Reserva cancelada' })} />
    </Drawer>
  )
}
