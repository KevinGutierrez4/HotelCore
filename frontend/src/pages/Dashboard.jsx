import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BedDouble, LogIn, LogOut, TrendingUp, TrendingDown, Wallet, Sparkles, CalendarPlus, ScanLine, ArrowRight, Clock } from 'lucide-react'
import { get } from '../lib/api'
import { useAuth } from '../lib/store'
import { bs, bs0, fecha } from '../lib/utils'
import { Button, Card, EstadoRes, Skeleton, Stat, Avatar, Vacio } from '../components/ui'
import ReservaDrawer from '../components/ReservaDrawer'

export function TooltipGrafico({ active, payload, label, formato = (v) => v }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-white/10 dark:bg-zinc-900/95">
      <div className="mb-1 font-semibold">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span className="muted">{p.name}:</span> <span className="font-semibold">{formato(p.value, p.dataKey)}</span>
        </div>
      ))}
    </div>
  )
}

function Movimientos({ titulo, icono: Icono, items, vacio, onAbrir }) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <h3 className="flex items-center gap-2 font-semibold"><Icono className="size-4 text-brand-500" />{titulo}</h3>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold dark:bg-white/5">{items.length}</span>
      </div>
      <div className="flex-1 px-2 pb-2">
        {items.length === 0 && <p className="px-3 py-8 text-center text-sm muted">{vacio}</p>}
        {items.map((m) => (
          <button key={m.idReserva} onClick={() => onAbrir(m.idReserva)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
            <Avatar nombre={m.huesped} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{m.huesped}</div>
              <div className="text-xs muted">Hab. {m.habitaciones} · {m.codigoQR}</div>
            </div>
            <div className="text-right">
              <EstadoRes estado={m.estado} />
              {m.saldo > 0 && <div className="mt-1 text-[11px] font-medium text-amber-600">Debe {bs0(m.saldo)}</div>}
            </div>
          </button>
        ))}
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const usuario = useAuth((s) => s.usuario)
  const [abierta, setAbierta] = useState(null)
  const { data: d, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/reportes/dashboard') })

  const hora = new Date().getHours()
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'

  if (isLoading || !d) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-80" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
        <div className="grid gap-4 xl:grid-cols-3"><Skeleton className="h-80 xl:col-span-2" /><Skeleton className="h-80" /></div>
      </div>
    )
  }

  const delta = d.ingresosMesAnterior > 0 ? ((d.ingresosMes - d.ingresosMesAnterior) / d.ingresosMesAnterior) * 100 : null
  const dona = [
    { name: 'Ocupadas', value: d.ocupadas, color: '#f43f5e' },
    { name: 'Disponibles', value: d.disponibles, color: '#10b981' },
    { name: 'En limpieza', value: d.enLimpieza, color: '#f59e0b' },
    { name: 'Mantenimiento', value: d.mantenimiento, color: '#71717a' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-600 inline-block first-letter:uppercase dark:text-brand-400">{fecha(new Date(), "EEEE, dd 'de' MMMM")}</p>
          <h1 className="mt-1 text-3xl font-bold">{saludo}, {usuario?.nombre.split(' ')[0]} 👋</h1>
          <p className="mt-1 text-sm muted">Esto es lo que pasa hoy en el hotel.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/recepcion/operaciones"><Button variante="secundario" icono={ScanLine}>Escanear QR</Button></Link>
          <Link to="/reservas/nueva"><Button icono={CalendarPlus}>Nueva reserva</Button></Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="relative overflow-hidden p-5">
          <div className="flex items-center gap-5">
            <div className="relative size-[76px] shrink-0">
              <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" className="stroke-zinc-100 dark:stroke-white/5" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#gradOcup)" strokeWidth="3.5" strokeLinecap="round"
                  strokeDasharray={`${(d.ocupacionPct / 100) * 97.4} 97.4`} className="transition-all duration-1000" />
                <defs><linearGradient id="gradOcup"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
              </svg>
              <div className="absolute inset-0 grid place-items-center font-display text-lg font-bold">{Math.round(d.ocupacionPct)}%</div>
            </div>
            <div>
              <p className="text-xs font-medium muted">Ocupación actual</p>
              <p className="mt-1 font-display text-2xl font-bold">{d.ocupadas}<span className="text-base muted">/{d.totalHabitaciones}</span></p>
              <p className="text-xs muted">habitaciones ocupadas</p>
            </div>
          </div>
        </Card>
        <Stat etiqueta="Llegadas de hoy" valor={d.llegadasHoy} icono={LogIn} tono="cielo" pie={`${d.reservasPendientes} reservas pendientes de confirmar`} />
        <Stat etiqueta="Salidas de hoy" valor={d.salidasHoy} icono={LogOut} tono="ambar" pie={<span>Saldo por cobrar: <b className="text-zinc-700 dark:text-zinc-200">{bs0(d.saldoPorCobrar)}</b></span>} />
        <Stat etiqueta="Ingresos del mes" valor={bs0(d.ingresosMes)} icono={Wallet} tono="verde"
          pie={delta != null && (
            <span className={`inline-flex items-center gap-1 font-semibold ${delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {delta >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}{Math.abs(delta).toFixed(1)}% vs. mismo período del mes anterior
            </span>
          )} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div><h3 className="font-semibold">Ocupación e ingresos</h3><p className="text-xs muted">Últimos 14 días</p></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-56">
              <ResponsiveContainer>
                <AreaChart data={d.ocupacion14Dias} margin={{ left: -24, right: 4, top: 4 }}>
                  <defs>
                    <linearGradient id="ocup" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" stopOpacity={0.35} /><stop offset="1" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-zinc-100 dark:stroke-white/5" />
                  <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#a1a1aa' }} interval={2} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#a1a1aa' }} unit="%" domain={[0, 100]} />
                  <Tooltip content={<TooltipGrafico formato={(v) => `${v}%`} />} />
                  <Area type="monotone" dataKey="valor" name="Ocupación" stroke="#6366f1" strokeWidth={2.5} fill="url(#ocup)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={d.ingresos14Dias} margin={{ left: -10, right: 4, top: 4 }}>
                  <defs><linearGradient id="ing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10b981" /><stop offset="1" stopColor="#14b8a6" stopOpacity={0.6} /></linearGradient></defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-zinc-100 dark:stroke-white/5" />
                  <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#a1a1aa' }} interval={2} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#a1a1aa' }} tickFormatter={(v) => `${v / 1000}k`} />
                  <Tooltip cursor={{ fill: 'rgb(99 102 241 / 0.06)' }} content={<TooltipGrafico formato={(v) => bs(v)} />} />
                  <Bar dataKey="valor" name="Ingresos" fill="url(#ing)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div><h3 className="font-semibold">Estado de habitaciones</h3><p className="text-xs muted">En este momento</p></div>
            <Link to="/habitaciones/tablero" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">Ver tablero →</Link>
          </div>
          <div className="relative mx-auto h-44 w-44">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={dona} dataKey="value" innerRadius={56} outerRadius={78} paddingAngle={3} cornerRadius={6} stroke="none">
                  {dona.map((x) => <Cell key={x.name} fill={x.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div><div className="font-display text-3xl font-bold">{d.totalHabitaciones}</div><div className="text-[11px] muted">habitaciones</div></div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {dona.map((x) => (
              <div key={x.name} className="flex items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2 dark:bg-white/[0.03]">
                <span className="size-2.5 rounded-full" style={{ background: x.color }} />
                <span className="flex-1 text-xs muted">{x.name}</span>
                <span className="text-sm font-bold">{x.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Movimientos titulo="Llegadas de hoy" icono={LogIn} items={d.llegadas} vacio="No hay llegadas programadas." onAbrir={setAbierta} />
        <Movimientos titulo="Salidas de hoy" icono={LogOut} items={d.salidas} vacio="No hay salidas programadas." onAbrir={setAbierta} />
        <Card className="relative overflow-hidden p-6">
          <div className="absolute -top-10 -right-10 size-40 rounded-full bg-linear-to-br from-amber-400/30 to-orange-500/20 blur-2xl" />
          <div className="relative">
            <div className="grid size-11 place-items-center rounded-2xl bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/30"><Sparkles className="size-5" /></div>
            <h3 className="mt-4 font-semibold">Limpieza y mantenimiento</h3>
            <p className="mt-1 text-sm muted">Tareas abiertas en este momento.</p>
            <div className="mt-5 flex items-end gap-6">
              <div><div className="font-display text-4xl font-bold">{d.tareasPendientes}</div><div className="text-xs muted">tareas abiertas</div></div>
              <div><div className="font-display text-4xl font-bold text-amber-500">{d.enLimpieza}</div><div className="text-xs muted">cuartos en limpieza</div></div>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-zinc-50 p-3 text-xs muted dark:bg-white/[0.03]">
              <Clock className="size-4 shrink-0" />Cuando limpieza marque una habitación como lista, el tablero se actualiza solo.
            </div>
            <Link to="/habitaciones/tablero" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-brand-400">
              <BedDouble className="size-4" /> Abrir tablero en vivo <ArrowRight className="size-4" />
            </Link>
          </div>
        </Card>
      </div>
      <ReservaDrawer id={abierta} onClose={() => setAbierta(null)} />
    </div>
  )
}
