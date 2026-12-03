import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Wallet, Banknote, QrCode, CreditCard, Landmark, Receipt, HandCoins, History, CalendarCheck2, FileDown, Check, X, ClipboardCheck } from 'lucide-react'
import { get, post, abrirPdf, mensajeError } from '../lib/api'
import { bs, cn, fecha, fechaHora, hoyIso, masDias } from '../lib/utils'
import { Avatar, Button, Card, EstadoRes, Field, Input, Modal, PageHeader, Select, Skeleton, Stat, Tabla, Tabs, Vacio } from '../components/ui'
import ReservaDrawer from '../components/ReservaDrawer'

const ICONO_METODO = { Efectivo: Banknote, 'QR Simple': QrCode, 'Tarjeta de Débito/Crédito': CreditCard, Transferencia: Landmark }

function Cobrar({ saldo, onClose }) {
  const qc = useQueryClient()
  const { data: metodos = [] } = useQuery({ queryKey: ['metodos'], queryFn: () => get('/pagos/metodos') })
  const [f, setF] = useState({ idMetodoPago: 1, monto: saldo.saldo.toFixed(2), referencia: '' })
  const metodo = metodos.find((m) => m.idMetodoPago === Number(f.idMetodoPago))
  const esEfectivo = metodo?.nombre === 'Efectivo'
  const pagar = useMutation({
    mutationFn: () => post('/pagos', { idReserva: saldo.idReserva, idMetodoPago: Number(f.idMetodoPago), monto: Number(f.monto), referencia: f.referencia.trim() || undefined }),
    onSuccess: (p) => { toast.success(esEfectivo ? `Pago confirmado · ${p.nroComprobante}` : `Pago pendiente de verificación · ${p.nroComprobante}`); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo="Registrar pago" descripcion={`${saldo.huesped} · Hab. ${saldo.habitaciones}`}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button variante="exito" cargando={pagar.isPending} onClick={() => pagar.mutate()}>Registrar {bs(f.monto)}</Button></>}>
      <div className="mb-5 grid grid-cols-3 gap-2 text-center">
        {[['Total', saldo.total], ['Pagado', saldo.pagado], ['Saldo', saldo.saldo]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-zinc-50 p-3 dark:bg-white/[0.03]"><div className="text-xs muted">{k}</div><div className="font-semibold tabular-nums">{bs(v)}</div></div>
        ))}
      </div>
      <Field label="Método de pago">
        <div className="grid grid-cols-2 gap-2">
          {metodos.map((m) => {
            const I = ICONO_METODO[m.nombre] ?? Wallet
            return (
              <button key={m.idMetodoPago} onClick={() => setF({ ...f, idMetodoPago: m.idMetodoPago })}
                className={cn('flex items-center gap-2 rounded-xl border-2 p-3 text-left text-sm font-medium', Number(f.idMetodoPago) === m.idMetodoPago ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-zinc-100 dark:border-white/5')}>
                <I className="size-4 shrink-0" />{m.nombre}
              </button>
            )
          })}
        </div>
      </Field>
      <Field label="Monto (Bs)" className="mt-4"><Input type="number" step="0.01" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} /></Field>
      {!esEfectivo && <Field label="Referencia de operación" className="mt-4"><Input required maxLength={120} placeholder="Código del banco o terminal POS" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></Field>}
      <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
        {esEfectivo ? 'El efectivo queda confirmado al registrarlo.' : 'Este método queda pendiente hasta que el personal compruebe la operación en el banco o terminal. No hay conexión automática con una pasarela de pago.'}
      </p>
    </Modal>
  )
}

function Cierre() {
  const [dia, setDia] = useState(hoyIso())
  const { data, isLoading } = useQuery({ queryKey: ['cierre', dia], queryFn: () => get('/pagos/cierre', { fecha: dia }) })
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><Input type="date" className="w-48" value={dia} max={hoyIso()} onChange={(e) => setDia(e.target.value)} /><span className="text-sm muted inline-block first-letter:uppercase">{fecha(dia, "EEEE dd 'de' MMMM")}</span></div>
      {isLoading || !data ? <Skeleton className="h-64" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card className="bg-linear-to-br from-brand-600 to-violet-600 p-5 text-white sm:col-span-2 xl:col-span-1">
              <div className="text-xs text-white/75">Total recaudado</div>
              <div className="mt-2 font-display text-3xl font-bold">{bs(data.total)}</div>
              <div className="mt-2 text-xs text-white/75">{data.cantidad} transacciones</div>
            </Card>
            {['Efectivo', 'QR Simple', 'Tarjeta de Débito/Crédito', 'Transferencia'].map((m) => {
              const x = data.porMetodo.find((p) => p.metodo === m)
              const I = ICONO_METODO[m]
              return (
                <Card key={m} className="p-5">
                  <div className="flex items-center gap-2 text-xs muted"><I className="size-4" />{m}</div>
                  <div className="mt-2 font-display text-xl font-bold">{bs(x?.total ?? 0)}</div>
                  <div className="text-xs muted">{x?.cantidad ?? 0} pagos</div>
                </Card>
              )
            })}
          </div>
          <Card>
            <TablaPagos filas={data.pagos} vacio={<Vacio icono={Receipt} titulo="Sin cobros en esta fecha" />} />
          </Card>
        </>
      )}
    </div>
  )
}

function TablaPagos({ filas, vacio }) {
  const [abierta, setAbierta] = useState(null)
  return (
    <>
      <Tabla clave="idPago" filas={filas} vacio={vacio} onFila={(p) => setAbierta(p.idReserva)} columnas={[
        { titulo: 'Comprobante', render: (p) => <span className="font-mono text-xs font-semibold">{p.nroComprobante}</span> },
        { titulo: 'Fecha', render: (p) => <span className="muted">{fechaHora(p.fecha)}</span> },
        { titulo: 'Huésped', render: (p) => <div className="flex items-center gap-2"><Avatar nombre={p.huesped} className="size-7 text-[10px]" />{p.huesped}</div> },
        { titulo: 'Concepto', campo: 'concepto' },
        { titulo: 'Método', render: (p) => { const I = ICONO_METODO[p.metodoPago] ?? Wallet; return <span className="flex items-center gap-1.5"><I className="size-3.5 text-zinc-400" />{p.metodoPago}</span> } },
        { titulo: 'Estado', render: (p) => <span className={cn('rounded-full px-2 py-1 text-xs font-medium', p.estado === 'Confirmado' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : p.estado === 'Pendiente' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-zinc-100 text-zinc-600 dark:bg-white/10')}>{p.estado}</span> },
        { titulo: 'Monto', className: 'text-right', render: (p) => <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{bs(p.monto)}</span> },
        { titulo: '', className: 'w-10', render: (p) => <Button variante="fantasma" tamano="icono" title="Estado de cuenta PDF" onClick={(e) => { e.stopPropagation(); abrirPdf(`/reservas/${p.idReserva}/estado-cuenta`) }}><FileDown className="size-4" /></Button> },
      ]} />
      <ReservaDrawer id={abierta} onClose={() => setAbierta(null)} />
    </>
  )
}

function Pendientes() {
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: ['pagos-pendientes'], queryFn: () => get('/pagos/pendientes') })
  const accion = useMutation({
    mutationFn: ({ id, decision }) => post(`/pagos/${id}/${decision}`),
    onSuccess: (_, v) => { toast.success(v.decision === 'confirmar' ? 'Pago verificado y confirmado' : 'Pago rechazado'); qc.invalidateQueries() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return <Card>
    <div className="border-b border-zinc-100 p-4 text-sm muted dark:border-white/5">Comprueba la operación directamente en la aplicación bancaria o terminal antes de confirmarla. Referencia registrada por recepción: {data.length} pendiente(s).</div>
    {isLoading ? <Skeleton className="m-4 h-64" /> : <Tabla clave="idPago" filas={data} vacio={<Vacio icono={ClipboardCheck} titulo="No hay pagos para verificar" />} columnas={[
      { titulo: 'Huésped', render: (p) => <div><div className="font-medium">{p.huesped}</div><div className="font-mono text-[11px] muted">{p.codigoQR}</div></div> },
      { titulo: 'Método / referencia', render: (p) => <div>{p.metodoPago}<div className="font-mono text-xs muted">{p.referencia || 'Sin referencia'}</div></div> },
      { titulo: 'Fecha', render: (p) => <span className="muted">{fechaHora(p.fecha)}</span> },
      { titulo: 'Monto', className: 'text-right', render: (p) => <span className="font-semibold tabular-nums">{bs(p.monto)}</span> },
      { titulo: 'Acciones', className: 'text-right', render: (p) => <div className="flex justify-end gap-2"><Button tamano="sm" variante="exito" cargando={accion.isPending && accion.variables?.id === p.idPago} onClick={(e) => { e.stopPropagation(); accion.mutate({ id: p.idPago, decision: 'confirmar' }) }}><Check className="mr-1 size-4" />Confirmar</Button><Button tamano="sm" variante="secundario" disabled={accion.isPending} onClick={(e) => { e.stopPropagation(); accion.mutate({ id: p.idPago, decision: 'rechazar' }) }}><X className="mr-1 size-4" />Rechazar</Button></div> },
    ]} />}
  </Card>
}

function Saldos() {
  const [cobrar, setCobrar] = useState(null)
  const { data = [], isLoading } = useQuery({ queryKey: ['saldos'], queryFn: () => get('/pagos/saldos-pendientes') })
  const total = data.reduce((a, s) => a + s.saldo, 0)
  const enCurso = data.filter((s) => s.estado === 'En Curso')
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat etiqueta="Saldo total por cobrar" valor={bs(total)} icono={HandCoins} tono="ambar" />
        <Stat etiqueta="Huéspedes alojados con deuda" valor={enCurso.length} icono={Wallet} tono="rosa" pie={bs(enCurso.reduce((a, s) => a + s.saldo, 0))} />
        <Stat etiqueta="Reservas futuras con saldo" valor={data.length - enCurso.length} icono={CalendarCheck2} tono="cielo" />
      </div>
      <Card>
        {isLoading ? <Skeleton className="m-4 h-64" /> : (
          <Tabla clave="idReserva" filas={data} columnas={[
            { titulo: 'Huésped', render: (s) => <div><div className="font-medium">{s.huesped}</div><div className="font-mono text-[11px] muted">{s.codigoQR}</div></div> },
            { titulo: 'Hab.', campo: 'habitaciones' },
            { titulo: 'Estado', render: (s) => <EstadoRes estado={s.estado} /> },
            { titulo: 'Salida', render: (s) => fecha(s.fechaSalida, 'dd MMM') },
            { titulo: 'Total', className: 'text-right', render: (s) => <span className="tabular-nums">{bs(s.total)}</span> },
            { titulo: 'Pagado', className: 'text-right', render: (s) => <span className="tabular-nums muted">{bs(s.pagado)}</span> },
            { titulo: 'Saldo', className: 'text-right', render: (s) => <span className="font-semibold tabular-nums text-amber-600">{bs(s.saldo)}</span> },
            { titulo: '', className: 'text-right', render: (s) => <Button tamano="sm" variante="suave" onClick={() => setCobrar(s)}>Cobrar</Button> },
          ]} />
        )}
      </Card>
      {cobrar && <Cobrar saldo={cobrar} onClose={() => setCobrar(null)} />}
    </div>
  )
}

function Historial() {
  const [r, setR] = useState({ desde: masDias(-30), hasta: hoyIso(), idMetodo: '' })
  const { data: metodos = [] } = useQuery({ queryKey: ['metodos'], queryFn: () => get('/pagos/metodos') })
  const { data = [], isLoading } = useQuery({ queryKey: ['pagos', r], queryFn: () => get('/pagos', { ...r, idMetodo: r.idMetodo || undefined }) })
  return (
    <Card>
      <div className="flex flex-wrap items-end gap-3 border-b border-zinc-100 p-4 dark:border-white/5">
        <Field label="Desde"><Input type="date" value={r.desde} onChange={(e) => setR({ ...r, desde: e.target.value })} /></Field>
        <Field label="Hasta"><Input type="date" value={r.hasta} onChange={(e) => setR({ ...r, hasta: e.target.value })} /></Field>
        <Field label="Método"><Select value={r.idMetodo} onChange={(e) => setR({ ...r, idMetodo: e.target.value })} className="w-56"><option value="">Todos</option>{metodos.map((m) => <option key={m.idMetodoPago} value={m.idMetodoPago}>{m.nombre}</option>)}</Select></Field>
        <div className="ml-auto text-right"><div className="text-xs muted">{data.filter((p) => p.estado === 'Confirmado').length} confirmados · {data.filter((p) => p.estado === 'Pendiente').length} pendientes</div><div className="font-display text-xl font-bold">{bs(data.filter((p) => p.estado === 'Confirmado').reduce((a, p) => a + p.monto, 0))}</div></div>
      </div>
      {isLoading ? <Skeleton className="m-4 h-64" /> : <TablaPagos filas={data} />}
    </Card>
  )
}

export default function Pagos() {
  const [tab, setTab] = useState('cierre')
  return (
    <div>
      <PageHeader titulo="Caja, pagos y facturación" descripcion="Cobros por método, saldos pendientes y cierre diario." icono={Wallet}>
        <Tabs valor={tab} onChange={setTab} opciones={[
          { valor: 'cierre', etiqueta: 'Cierre del día', icono: CalendarCheck2 },
          { valor: 'saldos', etiqueta: 'Por cobrar', icono: HandCoins },
          { valor: 'verificar', etiqueta: 'Por verificar', icono: ClipboardCheck },
          { valor: 'historial', etiqueta: 'Historial', icono: History },
        ]} />
      </PageHeader>
      {tab === 'cierre' ? <Cierre /> : tab === 'saldos' ? <Saldos /> : tab === 'verificar' ? <Pendientes /> : <Historial />}
    </div>
  )
}
