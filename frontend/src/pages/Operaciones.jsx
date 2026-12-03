import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import {
  ScanLine, Camera, Keyboard, LogIn, LogOut, Plus, Minus, Receipt, FileText, Undo2, CheckCircle2, AlertTriangle, RefreshCw,
  Coffee, Shirt, Car, GlassWater, Utensils, Plane, Sparkles as Spark, Search, CalendarDays, Moon, BedDouble,
} from 'lucide-react'
import { get, post, abrirPdf, mensajeError } from '../lib/api'
import { bs, cn, fecha, fechaHora, hoyIso } from '../lib/utils'
import { Avatar, Button, Card, EstadoRes, Field, Img, Input, Modal, PageHeader, Select, Spinner, Tabs, Vacio } from '../components/ui'
import QrScanner from '../components/QrScanner'
import { ResumenCuenta } from '../components/ReservaDrawer'

export const ICONOS_SERVICIO = { coffee: Coffee, shirt: Shirt, car: Car, 'glass-water': GlassWater, utensils: Utensils, plane: Plane, sparkles: Spark }

/** Carga rápida de consumos a una reserva en curso. */
export function CargaConsumos({ reserva }) {
  const qc = useQueryClient()
  const [cant, setCant] = useState({})
  const { data: servicios = [] } = useQuery({ queryKey: ['servicios', 'activos'], queryFn: () => get('/servicios', { soloActivos: true }) })
  const cargar = useMutation({
    mutationFn: (s) => post('/consumos', { idReserva: reserva.idReserva, idServicio: s.idServicio, cantidad: cant[s.idServicio] ?? 1 }),
    onSuccess: (c) => { toast.success(`${c.servicio} ×${c.cantidad} cargado`, { description: bs(c.subtotal) }); setCant({}); qc.invalidateQueries() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {servicios.map((s) => {
        const I = ICONOS_SERVICIO[s.icono] ?? Spark
        const n = cant[s.idServicio] ?? 1
        return (
          <div key={s.idServicio} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-2.5 dark:border-white/5">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><I className="size-4" /></div>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{s.nombre}</div><div className="text-xs muted">{bs(s.precioUnitario)}</div></div>
            <div className="flex items-center rounded-lg border border-zinc-200 dark:border-white/10">
              <button className="px-1.5 py-1 text-zinc-500" onClick={() => setCant({ ...cant, [s.idServicio]: Math.max(1, n - 1) })}><Minus className="size-3" /></button>
              <span className="w-5 text-center text-xs font-semibold">{n}</span>
              <button className="px-1.5 py-1 text-zinc-500" onClick={() => setCant({ ...cant, [s.idServicio]: n + 1 })}><Plus className="size-3" /></button>
            </div>
            <Button tamano="sm" variante="suave" cargando={cargar.isPending && cargar.variables?.idServicio === s.idServicio} onClick={() => cargar.mutate(s)} aria-label={`Cargar ${s.nombre}`}><Plus className="size-3.5" /></Button>
          </div>
        )
      })}
    </div>
  )
}

function PanelReserva({ r }) {
  const qc = useQueryClient()
  const [salida, setSalida] = useState(false)
  const [pago, setPago] = useState({ idMetodoPago: 1, monto: '' })
  const { data: metodos = [] } = useQuery({ queryKey: ['metodos'], queryFn: () => get('/pagos/metodos') })

  const ok = (msg) => () => { toast.success(msg); qc.invalidateQueries() }
  const err = (e) => toast.error(mensajeError(e), { duration: 6000 })
  const checkin = useMutation({ mutationFn: () => post(`/reservas/${r.idReserva}/checkin`), onSuccess: ok(`✅ Check-in de ${r.huesped.nombreCompleto} registrado`), onError: err })
  const confirmar = useMutation({ mutationFn: () => post(`/reservas/${r.idReserva}/confirmar`), onSuccess: ok('Reserva confirmada'), onError: err })
  const anular = useMutation({ mutationFn: (id) => post(`/consumos/${id}/anular`), onSuccess: ok('Consumo anulado'), onError: err })
  const checkout = useMutation({
    mutationFn: () => post(`/reservas/${r.idReserva}/checkout`, { idMetodoPago: Number(pago.idMetodoPago), monto: Number(pago.monto) || null }),
    onSuccess: () => { ok('👋 Check-out completado. La habitación pasó a limpieza.')(); setSalida(false) },
    onError: err,
  })

  const hoy = hoyIso()
  const llegaDespues = r.fechaEntrada > hoy
  const noListas = r.habitaciones.filter((h) => h.estado !== 'Disponible')

  return (
    <motion.div key={r.idReserva} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-zinc-100 p-5 dark:border-white/5">
          <Avatar nombre={r.huesped.nombreCompleto} className="size-14 text-base" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{r.huesped.nombreCompleto}</h2><EstadoRes estado={r.estado} /></div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm muted">
              <span className="font-mono">{r.codigoQR}</span><span>CI {r.huesped.documentoIdentidad}</span>
              <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />{fecha(r.fechaEntrada, 'dd MMM')} → {fecha(r.fechaSalida, 'dd MMM')}</span>
              <span className="flex items-center gap-1"><Moon className="size-3.5" />{r.noches} noches</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variante="secundario" tamano="sm" icono={FileText} onClick={() => abrirPdf(`/reservas/${r.idReserva}/comprobante`).catch(err)}>QR</Button>
            <Button variante="secundario" tamano="sm" icono={Receipt} onClick={() => abrirPdf(`/reservas/${r.idReserva}/estado-cuenta`).catch(err)}>Cuenta</Button>
          </div>
        </div>
        <div className="grid gap-5 p-5 lg:grid-cols-[1fr_280px]">
          <div className="grid gap-3 sm:grid-cols-2">
            {r.habitaciones.map((h) => (
              <div key={h.idHabitacion} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-2 dark:border-white/5">
                <Img src={h.fotoPrincipal} className="h-16 w-20 rounded-lg" />
                <div><div className="font-display text-lg font-bold">N° {h.nroHabitacion}</div><div className="text-xs muted">{h.tipo} · Piso {h.piso}</div>
                  <div className={cn('mt-1 text-xs font-semibold', h.estado === 'Disponible' ? 'text-emerald-600' : h.estado === 'Ocupada' ? 'text-rose-600' : 'text-amber-600')}>{h.estado}</div></div>
              </div>
            ))}
          </div>
          <ResumenCuenta cuenta={r.cuenta} />
        </div>

        {['Pendiente', 'Confirmada'].includes(r.estado) && (
          <div className="border-t border-zinc-100 bg-zinc-50/50 p-5 dark:border-white/5 dark:bg-white/[0.02]">
            {llegaDespues ? (
              <p className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300"><AlertTriangle className="size-4" />La llegada es el {fecha(r.fechaEntrada, 'EEEE dd MMM')}. El check-in se habilita ese día.</p>
            ) : noListas.length > 0 ? (
              <p className="mb-3 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300"><AlertTriangle className="size-4" />Hab. {noListas.map((h) => `${h.nroHabitacion} (${h.estado})`).join(', ')}: espere a que limpieza la marque lista. Se actualizará aquí solo.</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button tamano="lg" icono={LogIn} cargando={checkin.isPending} disabled={llegaDespues || noListas.length > 0} onClick={() => checkin.mutate()} className="min-w-56">
                Registrar check-in
              </Button>
              {r.estado === 'Pendiente' && <Button tamano="lg" variante="secundario" icono={CheckCircle2} cargando={confirmar.isPending} onClick={() => confirmar.mutate()}>Solo confirmar</Button>}
            </div>
          </div>
        )}
        {['Finalizada', 'Cancelada'].includes(r.estado) && (
          <div className="border-t border-zinc-100 p-5 text-sm muted dark:border-white/5">Esta reserva está {r.estado.toLowerCase()}{r.fechaCheckOut && ` (check-out ${fechaHora(r.fechaCheckOut)})`}.</div>
        )}
      </Card>

      {r.estado === 'En Curso' && (
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <Card className="p-5">
            <h3 className="mb-4 font-semibold">Cargar consumos</h3>
            <CargaConsumos reserva={r} />
          </Card>
          <Card className="flex flex-col p-5">
            <h3 className="mb-3 font-semibold">Consumos de la estadía</h3>
            <div className="flex-1 space-y-1">
              {r.consumos.length === 0 && <p className="py-6 text-center text-sm muted">Sin consumos aún.</p>}
              {r.consumos.map((c) => (
                <div key={c.idConsumo} className={cn('group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm', c.anulado && 'opacity-40 line-through')}>
                  <span className="flex-1">{c.servicio} ×{c.cantidad} <span className="text-xs muted">{fechaHora(c.fecha)}</span></span>
                  <span className="tabular-nums">{bs(c.subtotal)}</span>
                  {!c.anulado && <button title="Anular" onClick={() => anular.mutate(c.idConsumo)} className="text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:text-rose-600"><Undo2 className="size-3.5" /></button>}
                </div>
              ))}
            </div>
            <Button tamano="lg" variante="peligro" icono={LogOut} className="mt-4 w-full" onClick={() => { setPago({ idMetodoPago: 1, monto: r.cuenta.saldo > 0 ? r.cuenta.saldo.toFixed(2) : '' }); setSalida(true) }}>
              Check-out y cobro
            </Button>
          </Card>
        </div>
      )}

      <Modal abierto={salida} onClose={() => setSalida(false)} titulo="Check-out" descripcion={`${r.huesped.nombreCompleto} · Hab. ${r.habitaciones.map((h) => h.nroHabitacion).join(', ')}`}
        pie={<><Button variante="secundario" onClick={() => setSalida(false)}>Cancelar</Button><Button variante="peligro" icono={LogOut} cargando={checkout.isPending} onClick={() => checkout.mutate()}>Cobrar y cerrar estadía</Button></>}>
        <ResumenCuenta cuenta={r.cuenta} />
        {r.cuenta.saldo > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Monto a cobrar"><Input type="number" step="0.01" value={pago.monto} onChange={(e) => setPago({ ...pago, monto: e.target.value })} /></Field>
            <Field label="Método de pago">
              <Select value={pago.idMetodoPago} onChange={(e) => setPago({ ...pago, idMetodoPago: e.target.value })}>
                {metodos.map((m) => <option key={m.idMetodoPago} value={m.idMetodoPago}>{m.nombre}</option>)}
              </Select>
            </Field>
          </div>
        ) : <p className="mt-4 text-sm text-emerald-600">La cuenta está saldada. Solo se cerrará la estadía.</p>}
        <p className="mt-4 text-xs muted">En una sola transacción: se registra el pago, se cierra la reserva, la habitación pasa a "En limpieza" y el personal de aseo recibe la tarea al instante.</p>
      </Modal>
    </motion.div>
  )
}

export default function Operaciones() {
  const [params, setParams] = useSearchParams()
  const codigo = params.get('codigo')
  const [modo, setModo] = useState('camara')
  const [camaraActiva, setCamaraActiva] = useState(false)
  const [manual, setManual] = useState('')

  const { data: r, isFetching, error } = useQuery({
    queryKey: ['reserva-qr', codigo], queryFn: () => get(`/reservas/qr/${encodeURIComponent(codigo)}`), enabled: !!codigo, retry: false,
  })
  const { data: hoy } = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/reportes/dashboard') })

  const leer = useCallback((texto) => {
    setCamaraActiva(false)
    setParams({ codigo: texto.toUpperCase() }, { replace: true })
    toast.success('Código leído', { description: texto })
  }, [setParams])

  const nuevoEscaneo = () => {
    setCamaraActiva(false)
    setParams({}, { replace: true })
    setManual('')
  }

  return (
    <div>
      <PageHeader titulo="Check-in QR / Check-out" descripcion="Escanee el QR del comprobante para encontrar la reserva al instante." icono={ScanLine}>
        {codigo && <Button variante="secundario" icono={RefreshCw} onClick={nuevoEscaneo}>Nuevo escaneo</Button>}
      </PageHeader>
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <Tabs className="mb-4 w-full" valor={modo} onChange={(valor) => { setModo(valor); if (valor !== 'camara') setCamaraActiva(false) }} opciones={[{ valor: 'camara', etiqueta: 'Cámara', icono: Camera }, { valor: 'manual', etiqueta: 'Código', icono: Keyboard }]} />
            {modo === 'camara' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-zinc-100 px-3 py-2.5 dark:border-white/10">
                  <div>
                    <div className="text-sm font-medium">Escáner de cámara</div>
                    <div className="text-xs muted">{camaraActiva ? 'Cámara activa' : 'Cámara apagada'}</div>
                  </div>
                  <button type="button" role="switch" aria-checked={camaraActiva} aria-label={camaraActiva ? 'Apagar cámara' : 'Activar cámara'} onClick={() => setCamaraActiva((activa) => !activa)}
                    className={cn('relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900', camaraActiva ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700')}>
                    <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform', camaraActiva ? 'translate-x-5' : 'translate-x-0.5')} />
                  </button>
                </div>
                <QrScanner activo={camaraActiva && !codigo} onLeer={leer} />
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); manual.trim() && leer(manual.trim()) }} className="space-y-3">
                <Input autoFocus placeholder="HC-XXXXXXXXXX" className="h-12 text-center font-mono text-lg tracking-widest uppercase" value={manual} onChange={(e) => setManual(e.target.value)} />
                <Button type="submit" className="w-full" icono={Search}>Buscar reserva</Button>
                <p className="text-center text-xs muted">También funciona con un lector QR USB (escribe el código y presiona Enter).</p>
              </form>
            )}
          </Card>
          <Card className="p-4">
            <h3 className="mb-2 px-1 text-sm font-semibold">Llegadas y salidas de hoy</h3>
            <div className="space-y-1">
              {[...(hoy?.llegadas ?? []).map((m) => ({ ...m, tipo: 'Llega' })), ...(hoy?.salidas ?? []).filter((m) => m.estado === 'En Curso').map((m) => ({ ...m, tipo: 'Sale' }))].map((m) => (
                <button key={m.tipo + m.idReserva} onClick={() => { setCamaraActiva(false); setParams({ codigo: m.codigoQR }) }}
                  className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-zinc-50 dark:hover:bg-white/[0.03]', codigo === m.codigoQR && 'bg-brand-50 dark:bg-brand-500/10')}>
                  <Avatar nombre={m.huesped} className="size-8" />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{m.huesped}</div><div className="text-xs muted">Hab. {m.habitaciones}</div></div>
                  <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase', m.tipo === 'Llega' ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>{m.tipo}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div>
          <AnimatePresence mode="wait">
            {!codigo ? (
              <Card key="vacio" className="grid min-h-[460px] place-items-center">
                <Vacio icono={ScanLine} titulo="Esperando un código" texto="Acerque el QR del comprobante a la cámara, escriba el código o elija una llegada de hoy." />
              </Card>
            ) : isFetching && !r ? (
              <Card key="cargando" className="grid min-h-[460px] place-items-center"><Spinner className="size-8" /></Card>
            ) : error ? (
              <Card key="error" className="grid min-h-[460px] place-items-center">
                <Vacio icono={AlertTriangle} titulo="Código no válido" texto={mensajeError(error)}><Button variante="secundario" onClick={() => setParams({})}>Intentar de nuevo</Button></Vacio>
              </Card>
            ) : r && <PanelReserva r={r} />}
          </AnimatePresence>
          {r && (
            <p className="mt-3 flex items-center gap-1.5 text-xs muted"><BedDouble className="size-3.5" />Los cambios se reflejan al instante en el tablero y en el panel de limpieza.</p>
          )}
        </div>
      </div>
    </div>
  )
}
