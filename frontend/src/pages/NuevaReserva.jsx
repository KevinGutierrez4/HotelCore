import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, CalendarDays, BedDouble, UserRound, Wallet, Users, Search, UserPlus, FileDown, PartyPopper, Moon } from 'lucide-react'
import { get, post, descargar, mensajeError } from '../lib/api'
import { bs, cn, fecha, hoyIso, masDias, noches as calcNoches } from '../lib/utils'
import { Avatar, Button, Card, Carrusel, Field, Input, PageHeader, Select, Skeleton, Textarea, Vacio } from '../components/ui'

const PASOS = [
  { t: 'Fechas', d: 'Entrada y salida', i: CalendarDays },
  { t: 'Habitaciones', d: 'Con galería de fotos', i: BedDouble },
  { t: 'Huésped', d: 'Existente o nuevo', i: UserRound },
  { t: 'Pago y QR', d: 'Anticipo y confirmación', i: Wallet },
]
const HUESPED_VACIO = { documentoIdentidad: '', nombres: '', apellidos: '', telefono: '', email: '', nacionalidad: 'Boliviana' }

export default function NuevaReserva() {
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const [paso, setPaso] = useState(0)
  const [f, setF] = useState({
    entrada: params.get('entrada') || hoyIso(), salida: params.get('salida') || masDias(2),
    cantidad: 1, idTipo: '', habitaciones: params.get('hab') ? [Number(params.get('hab'))] : [],
    huesped: null, nuevo: HUESPED_VACIO, modoHuesped: 'buscar', anticipo: '', idMetodoPago: 1, referenciaPago: '', observaciones: '',
  })
  const [busca, setBusca] = useState('')
  const [creada, setCreada] = useState(null)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const n = Math.max(0, calcNoches(f.entrada, f.salida))

  const { data: tipos = [] } = useQuery({ queryKey: ['tipos'], queryFn: () => get('/tipos-habitacion') })
  const { data: metodos = [] } = useQuery({ queryKey: ['metodos'], queryFn: () => get('/pagos/metodos') })
  const disp = useQuery({
    queryKey: ['disponibilidad', f.entrada, f.salida, f.idTipo],
    queryFn: () => get('/reservas/disponibilidad', { entrada: f.entrada, salida: f.salida, idTipo: f.idTipo || undefined }),
    enabled: n > 0 && f.entrada >= hoyIso(),
  })
  const { data: huespedes = [], isFetching: buscando } = useQuery({
    queryKey: ['huespedes', busca], queryFn: () => get('/huespedes', { q: busca }), enabled: busca.length >= 2,
  })

  // Si cambian las fechas, se descartan habitaciones que ya no estén libres
  useEffect(() => {
    if (disp.data) setF((x) => ({ ...x, habitaciones: x.habitaciones.filter((id) => disp.data.some((h) => h.idHabitacion === id)) }))
  }, [disp.data])

  const elegidas = (disp.data ?? []).filter((h) => f.habitaciones.includes(h.idHabitacion))
  const capacidad = elegidas.reduce((a, h) => a + h.capacidad, 0)
  const total = elegidas.reduce((a, h) => a + h.tarifa, 0) * n
  const metodoAnticipo = metodos.find((m) => m.idMetodoPago === Number(f.idMetodoPago))
  const anticipoEfectivo = metodoAnticipo?.nombre === 'Efectivo'

  const crear = useMutation({
    mutationFn: () => post('/reservas', {
      fechaEntrada: f.entrada, fechaSalida: f.salida, habitaciones: f.habitaciones, cantidadHuespedes: Number(f.cantidad),
      idHuesped: f.modoHuesped === 'buscar' ? f.huesped?.idHuesped : null,
      nuevoHuesped: f.modoHuesped === 'nuevo' ? f.nuevo : null,
      anticipo: f.anticipo ? Number(f.anticipo) : null, idMetodoPago: f.anticipo ? Number(f.idMetodoPago) : null,
      observaciones: f.observaciones || null, referenciaPago: f.referenciaPago.trim() || null,
    }),
    onSuccess: (r) => { setCreada(r); qc.invalidateQueries(); toast.success('Reserva registrada', { description: `Código ${r.codigoQR}` }) },
    onError: (e) => toast.error(mensajeError(e)),
  })

  const valido = [
    n > 0 && f.entrada >= hoyIso() && f.cantidad > 0,
    f.habitaciones.length > 0 && capacidad >= f.cantidad,
    f.modoHuesped === 'buscar' ? !!f.huesped : f.nuevo.documentoIdentidad && f.nuevo.nombres && f.nuevo.apellidos,
    !f.anticipo || (Number(f.anticipo) > 0 && Number(f.anticipo) <= total && (anticipoEfectivo || !!f.referenciaPago.trim())),
  ]

  if (creada) return <Exito r={creada} onOtra={() => { setCreada(null); setPaso(0); setF((x) => ({ ...x, habitaciones: [], huesped: null, nuevo: HUESPED_VACIO, anticipo: '', referenciaPago: '', observaciones: '' })) }} />

  return (
    <div>
      <PageHeader titulo="Nueva reserva" descripcion="Asistente paso a paso con validación anti-overbooking en tiempo real." icono={CalendarPlus} />

      <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4">
        {PASOS.map((p, i) => (
          <button key={p.t} onClick={() => i < paso && setPaso(i)} disabled={i > paso}
            className={cn('flex items-center gap-3 rounded-2xl border p-3 text-left transition',
              i === paso ? 'border-brand-300 bg-white shadow-sm ring-4 ring-brand-500/10 dark:border-brand-500/40 dark:bg-zinc-900' : 'border-transparent',
              i < paso && 'cursor-pointer hover:bg-white dark:hover:bg-zinc-900')}>
            <div className={cn('grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold',
              i < paso ? 'bg-emerald-500 text-white' : i === paso ? 'bg-linear-to-br from-brand-500 to-violet-500 text-white' : 'bg-zinc-200/70 text-zinc-500 dark:bg-white/5')}>
              {i < paso ? <Check className="size-4" /> : <p.i className="size-4" />}
            </div>
            <div className="min-w-0"><div className="text-sm font-semibold">{p.t}</div><div className="truncate text-xs muted">{p.d}</div></div>
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="p-6">
          <AnimatePresence mode="wait">
            <motion.div key={paso} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
              {paso === 0 && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold">¿Cuándo llega el huésped?</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Fecha de entrada"><Input type="date" min={hoyIso()} value={f.entrada} onChange={(e) => { set('entrada', e.target.value); if (e.target.value >= f.salida) set('salida', masDias(1, new Date(e.target.value + 'T00:00'))) }} /></Field>
                    <Field label="Fecha de salida"><Input type="date" min={f.entrada} value={f.salida} onChange={(e) => set('salida', e.target.value)} /></Field>
                    <Field label="Cantidad de personas"><Input type="number" min={1} max={20} value={f.cantidad} onChange={(e) => set('cantidad', e.target.value)} /></Field>
                    <Field label="Tipo de habitación (opcional)">
                      <Select value={f.idTipo} onChange={(e) => set('idTipo', e.target.value)}>
                        <option value="">Todos los tipos</option>
                        {tipos.map((t) => <option key={t.idTipo} value={t.idTipo}>{t.nombre} · {bs(t.tarifaBase)}</option>)}
                      </Select>
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 7].map((d) => (
                      <button key={d} onClick={() => set('salida', masDias(d, new Date(f.entrada + 'T00:00')))}
                        className={cn('rounded-full border px-3 py-1.5 text-xs font-medium', n === d ? 'border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-zinc-200 dark:border-white/10')}>
                        {d} noche{d > 1 && 's'}
                      </button>
                    ))}
                  </div>
                  {n > 0 && <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200"><Moon className="size-4" />{n} noche(s): {fecha(f.entrada, 'EEEE dd MMM')} → {fecha(f.salida, 'EEEE dd MMM')}</p>}
                </div>
              )}

              {paso === 1 && (
                <div>
                  <div className="mb-4 flex items-end justify-between">
                    <div><h2 className="text-lg font-semibold">Habitaciones disponibles</h2><p className="text-sm muted">{disp.data?.length ?? 0} libres para esas fechas · puede elegir varias</p></div>
                  </div>
                  {disp.isLoading ? <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-64" />)}</div> :
                    disp.data?.length === 0 ? <Vacio icono={BedDouble} titulo="Sin disponibilidad" texto="No hay habitaciones libres para ese rango. Pruebe con otras fechas o tipo." /> : (
                    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                      {disp.data.map((h) => {
                        const sel = f.habitaciones.includes(h.idHabitacion)
                        return (
                          <div key={h.idHabitacion} role="button" tabIndex={0} aria-pressed={sel}
                            onClick={() => set('habitaciones', sel ? f.habitaciones.filter((x) => x !== h.idHabitacion) : [...f.habitaciones, h.idHabitacion])}
                            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.currentTarget.click())}
                            className={cn('cursor-pointer overflow-hidden rounded-2xl border-2 text-left transition outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30', sel ? 'border-brand-500 shadow-lg shadow-brand-500/15' : 'border-zinc-100 hover:border-zinc-200 dark:border-white/5 dark:hover:border-white/15')}>
                            <Carrusel fotos={h.fotos} alto="h-40" redondeo="rounded-none">
                              <div className={cn('pointer-events-none absolute top-3 right-3 grid size-7 place-items-center rounded-full border-2 border-white shadow transition', sel ? 'bg-brand-500' : 'bg-black/20')}>
                                {sel && <Check className="size-4 text-white" />}
                              </div>
                              {h.estadoActual !== 'Disponible' && <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">Hoy: {h.estadoActual}</span>}
                            </Carrusel>
                            <div className="p-4">
                              <div className="flex items-baseline justify-between">
                                <span className="font-display text-xl font-bold">N° {h.nroHabitacion}</span>
                                <span className="text-sm font-semibold">{bs(h.tarifa)}<span className="text-xs font-normal muted">/noche</span></span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs muted">{h.tipo} · Piso {h.piso} · <Users className="size-3.5" /> {h.capacidad}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  {f.habitaciones.length > 0 && capacidad < f.cantidad && <p className="mt-4 text-sm text-amber-600">Las habitaciones elegidas admiten {capacidad} persona(s); se indicaron {f.cantidad}.</p>}
                </div>
              )}

              {paso === 2 && (
                <div className="space-y-5">
                  <div className="flex gap-2">
                    {[['buscar', 'Huésped registrado', Search], ['nuevo', 'Nuevo huésped', UserPlus]].map(([v, t, I]) => (
                      <button key={v} onClick={() => set('modoHuesped', v)} className={cn('flex flex-1 items-center gap-2 rounded-xl border-2 p-3 text-sm font-medium', f.modoHuesped === v ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-zinc-100 dark:border-white/5')}>
                        <I className="size-4" />{t}
                      </button>
                    ))}
                  </div>
                  {f.modoHuesped === 'buscar' ? (
                    <div>
                      <div className="relative">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
                        <Input autoFocus placeholder="Buscar por CI/pasaporte, nombre o correo…" className="pl-9" value={busca} onChange={(e) => setBusca(e.target.value)} />
                      </div>
                      <div className="mt-3 space-y-1.5">
                        {f.huesped && !huespedes.some((h) => h.idHuesped === f.huesped.idHuesped) && (
                          <FilaHuesped h={f.huesped} sel onClick={() => {}} />
                        )}
                        {huespedes.slice(0, 6).map((h) => <FilaHuesped key={h.idHuesped} h={h} sel={f.huesped?.idHuesped === h.idHuesped} onClick={() => set('huesped', h)} />)}
                        {busca.length >= 2 && !buscando && huespedes.length === 0 && (
                          <p className="py-6 text-center text-sm muted">No encontrado. <button className="font-semibold text-brand-600" onClick={() => { set('modoHuesped', 'nuevo'); set('nuevo', { ...f.nuevo, documentoIdentidad: /\d/.test(busca) ? busca : '' }) }}>Registrar como nuevo</button></p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[['documentoIdentidad', 'CI / Pasaporte *'], ['nacionalidad', 'Nacionalidad'], ['nombres', 'Nombres *'], ['apellidos', 'Apellidos *'], ['telefono', 'Teléfono'], ['email', 'Correo']].map(([k, l]) => (
                        <Field key={k} label={l}><Input value={f.nuevo[k]} type={k === 'email' ? 'email' : 'text'} onChange={(e) => set('nuevo', { ...f.nuevo, [k]: e.target.value })} /></Field>
                      ))}
                      <p className="text-xs muted sm:col-span-2">Los huéspedes presenciales se registran sin contraseña. Si luego crean una cuenta web con el mismo CI, se vincula automáticamente.</p>
                    </div>
                  )}
                </div>
              )}

              {paso === 3 && (
                <div className="space-y-5">
                  <h2 className="text-lg font-semibold">Anticipo y confirmación</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Anticipo (opcional)" hint={`Sugerido 30%: ${bs(total * 0.3)}`}>
                      <Input type="number" min={0} step="0.01" max={total} placeholder="0.00" value={f.anticipo} onChange={(e) => set('anticipo', e.target.value)} />
                    </Field>
                    <Field label="Método de pago">
                      <Select value={f.idMetodoPago} onChange={(e) => set('idMetodoPago', e.target.value)} disabled={!f.anticipo}>
                        {metodos.map((m) => <option key={m.idMetodoPago} value={m.idMetodoPago}>{m.nombre}</option>)}
                      </Select>
                    </Field>
                  </div>
                  {f.anticipo && !anticipoEfectivo && <Field label="Referencia de operación" hint="Se verificará manualmente antes de confirmar la reserva."><Input required maxLength={120} placeholder="Código del banco o terminal POS" value={f.referenciaPago} onChange={(e) => set('referenciaPago', e.target.value)} /></Field>}
                  <div className="flex flex-wrap gap-2">
                    {[0.3, 0.5, 1].map((p) => <Button key={p} variante="secundario" tamano="sm" onClick={() => set('anticipo', (total * p).toFixed(2))}>{p * 100}%</Button>)}
                    <Button variante="fantasma" tamano="sm" onClick={() => set('anticipo', '')}>Sin anticipo</Button>
                  </div>
                  <Field label="Observaciones"><Textarea placeholder="Llegada tardía, cama extra, aniversario…" value={f.observaciones} onChange={(e) => set('observaciones', e.target.value)} /></Field>
                  <p className="rounded-xl bg-zinc-50 p-3 text-sm muted dark:bg-white/[0.03]">
                    {f.anticipo ? (anticipoEfectivo ? 'El anticipo en efectivo deja la reserva ' : 'El anticipo electrónico queda pendiente de verificación; la reserva permanece ') : 'Sin anticipo la reserva queda '}<b>{f.anticipo && !anticipoEfectivo ? 'Pendiente' : f.anticipo ? 'Confirmada' : 'Pendiente'}</b>. Se generará un código QR de reserva para el check-in exprés.
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex justify-between border-t border-zinc-100 pt-5 dark:border-white/5">
            <Button variante="secundario" icono={ChevronLeft} onClick={() => setPaso(paso - 1)} disabled={paso === 0}>Atrás</Button>
            {paso < 3
              ? <Button onClick={() => setPaso(paso + 1)} disabled={!valido[paso]}>Continuar <ChevronRight className="size-4" /></Button>
              : <Button variante="exito" icono={Check} cargando={crear.isPending} disabled={!valido.every(Boolean)} onClick={() => crear.mutate()}>Confirmar y generar QR</Button>}
          </div>
        </Card>

        <Card className="h-fit p-5 xl:sticky xl:top-24">
          <h3 className="font-semibold">Resumen</h3>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><span className="muted">Estadía</span><span className="font-medium">{n > 0 ? `${fecha(f.entrada, 'dd MMM')} → ${fecha(f.salida, 'dd MMM')}` : '—'}</span></div>
            <div className="flex justify-between"><span className="muted">Noches · personas</span><span className="font-medium">{n} · {f.cantidad}</span></div>
            <div className="flex justify-between"><span className="muted">Huésped</span><span className="truncate pl-4 font-medium">{f.modoHuesped === 'buscar' ? f.huesped?.nombreCompleto ?? '—' : `${f.nuevo.nombres} ${f.nuevo.apellidos}`.trim() || '—'}</span></div>
          </div>
          <div className="mt-4 space-y-2">
            {elegidas.map((h) => (
              <div key={h.idHabitacion} className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-sm dark:bg-white/[0.03]">
                <span>N° {h.nroHabitacion} <span className="muted">· {h.tipo}</span></span><span className="tabular-nums">{bs(h.tarifa * n)}</span>
              </div>
            ))}
            {elegidas.length === 0 && <p className="text-xs muted">Aún no eligió habitaciones.</p>}
          </div>
          <div className="mt-4 border-t border-dashed border-zinc-200 pt-4 dark:border-white/10">
            <div className="flex items-baseline justify-between"><span className="text-sm font-semibold">Total estimado</span><span className="font-display text-2xl font-bold">{bs(total)}</span></div>
            {f.anticipo > 0 && <div className="mt-1 flex justify-between text-sm"><span className="muted">Anticipo</span><span className="text-emerald-600">− {bs(f.anticipo)}</span></div>}
          </div>
        </Card>
      </div>
    </div>
  )
}

function FilaHuesped({ h, sel, onClick }) {
  return (
    <button onClick={onClick} className={cn('flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition', sel ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10' : 'border-transparent hover:bg-zinc-50 dark:hover:bg-white/[0.03]')}>
      <Avatar nombre={h.nombreCompleto} />
      <div className="flex-1"><div className="font-medium">{h.nombreCompleto}</div><div className="text-xs muted">CI {h.documentoIdentidad} · {h.nacionalidad}{h.totalEstadias > 0 && ` · ${h.totalEstadias} estadías`}</div></div>
      {sel && <Check className="size-5 text-brand-600" />}
    </button>
  )
}

function Exito({ r, onOtra }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-2xl">
      <Card className="overflow-hidden">
        <div className="bg-linear-to-br from-emerald-500 to-teal-600 p-8 text-center text-white">
          <PartyPopper className="mx-auto size-10" />
          <h2 className="mt-3 text-2xl font-bold">¡Reserva registrada!</h2>
          <p className="mt-1 text-white/85">{r.huesped.nombreCompleto} · Hab. {r.habitaciones.map((h) => h.nroHabitacion).join(', ')} · {r.estado}</p>
        </div>
        <div className="grid items-center gap-8 p-8 sm:grid-cols-[200px_1fr]">
          <div className="rounded-2xl border border-zinc-100 bg-white p-3 dark:border-white/10">
            <img src={`/api/publico/qr/${r.codigoQR}.png`} alt={`QR ${r.codigoQR}`} className="w-full" />
            <div className="mt-1 text-center font-mono text-sm font-bold tracking-wider text-zinc-900">{r.codigoQR}</div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="muted">Estadía</span><span className="font-medium">{fecha(r.fechaEntrada)} → {fecha(r.fechaSalida)}</span></div>
            <div className="flex justify-between"><span className="muted">Total</span><span className="font-medium">{bs(r.cuenta.total)}</span></div>
            <div className="flex justify-between"><span className="muted">Pagado</span><span className="font-medium text-emerald-600">{bs(r.cuenta.pagado)}</span></div>
            <div className="flex justify-between"><span className="muted">Saldo</span><span className="font-semibold">{bs(r.cuenta.saldo)}</span></div>
            <div className="flex flex-wrap gap-2 pt-3">
              <Button icono={FileDown} onClick={() => descargar(`/reservas/${r.idReserva}/comprobante`, `Reserva-${r.codigoQR}.pdf`).catch((e) => toast.error(mensajeError(e)))}>Comprobante PDF</Button>
              <Link to={`/reservas?id=${r.idReserva}`}><Button variante="secundario">Ver reserva</Button></Link>
              <Button variante="fantasma" onClick={onOtra}>Otra reserva</Button>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}
