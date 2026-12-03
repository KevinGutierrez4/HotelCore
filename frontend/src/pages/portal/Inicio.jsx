import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { CalendarDays, Users, Search, QrCode, Wifi, ShieldCheck, Clock, Star, ArrowRight, MapPin } from 'lucide-react'
import { get } from '../../lib/api'
import { bs0, hoyIso, masDias } from '../../lib/utils'
import { Button, Card, Carrusel } from '../../components/ui'
import { ICONOS_SERVICIO } from '../Operaciones'

/** Buscador de disponibilidad reutilizable (portada y página de resultados). */
export function BuscadorEstadia({ inicial, compacto }) {
  const nav = useNavigate()
  const [f, setF] = useState(inicial ?? { entrada: hoyIso(), salida: masDias(2), huespedes: 2 })
  const buscar = (e) => { e.preventDefault(); nav(`/portal/buscar?entrada=${f.entrada}&salida=${f.salida}&huespedes=${f.huespedes}`) }
  const campo = 'flex flex-1 items-center gap-3 rounded-2xl px-4 py-2.5 transition hover:bg-zinc-50 dark:hover:bg-white/5'
  return (
    <form onSubmit={buscar} className={`glass flex flex-col gap-1 rounded-3xl p-2 shadow-2xl shadow-black/10 md:flex-row md:items-center ${compacto ? '' : 'md:p-2.5'}`}>
      <label className={campo}>
        <CalendarDays className="size-5 text-brand-500" />
        <div className="flex-1"><div className="text-[11px] font-semibold tracking-wide uppercase muted">Llegada</div>
          <input type="date" min={hoyIso()} required value={f.entrada} onChange={(e) => setF({ ...f, entrada: e.target.value, salida: e.target.value >= f.salida ? masDias(1, new Date(e.target.value + 'T00:00')) : f.salida })} className="w-full bg-transparent text-sm font-semibold outline-none" /></div>
      </label>
      <div className="hidden h-10 w-px bg-zinc-200 md:block dark:bg-white/10" />
      <label className={campo}>
        <CalendarDays className="size-5 text-brand-500" />
        <div className="flex-1"><div className="text-[11px] font-semibold tracking-wide uppercase muted">Salida</div>
          <input type="date" min={f.entrada} required value={f.salida} onChange={(e) => setF({ ...f, salida: e.target.value })} className="w-full bg-transparent text-sm font-semibold outline-none" /></div>
      </label>
      <div className="hidden h-10 w-px bg-zinc-200 md:block dark:bg-white/10" />
      <label className={campo}>
        <Users className="size-5 text-brand-500" />
        <div className="flex-1"><div className="text-[11px] font-semibold tracking-wide uppercase muted">Huéspedes</div>
          <select value={f.huespedes} onChange={(e) => setF({ ...f, huespedes: Number(e.target.value) })} className="w-full bg-transparent text-sm font-semibold outline-none">
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} persona{n > 1 && 's'}</option>)}
          </select></div>
      </label>
      <Button type="submit" tamano="lg" icono={Search} className="rounded-2xl md:h-14 md:px-7">Buscar</Button>
    </form>
  )
}

export default function Inicio() {
  const { data: tipos = [] } = useQuery({ queryKey: ['tipos'], queryFn: () => get('/tipos-habitacion') })
  const { data: servicios = [] } = useQuery({ queryKey: ['servicios', 'activos'], queryFn: () => get('/servicios', { soloActivos: true }) })

  return (
    <div>
      {/* Hero */}
      <section className="relative flex min-h-[92vh] items-end overflow-hidden pt-32 pb-16">
        <img src="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=2000&q=80" alt=""
          className="absolute inset-0 size-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <div className="absolute inset-0 bg-linear-to-b from-zinc-950/60 via-zinc-950/30 to-zinc-950/80" />
        <div className="absolute inset-0 bg-linear-to-br from-brand-900/40 to-transparent" />
        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-3xl text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
              <MapPin className="size-3.5" /> Cochabamba, Bolivia
            </span>
            <h1 className="mt-5 text-5xl leading-[1.05] font-extrabold sm:text-6xl lg:text-7xl">Tu descanso,<br /><span className="bg-linear-to-r from-brand-300 to-fuchsia-300 bg-clip-text text-transparent">sin filas ni papeles.</span></h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">Reserva en línea, recibe tu código QR y haz check-in en segundos al llegar.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }} className="mt-10 max-w-4xl text-zinc-900 dark:text-white">
            <BuscadorEstadia />
          </motion.div>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-white/80">
            {[[Star, '4.9 de valoración'], [QrCode, 'Check-in exprés con QR'], [Wifi, 'Wi-Fi de alta velocidad'], [ShieldCheck, 'Pago seguro en el hotel']].map(([I, t]) => (
              <span key={t} className="flex items-center gap-2"><I className="size-4" />{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Habitaciones */}
      <section id="habitaciones" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">Nuestras habitaciones</p>
            <h2 className="mt-2 text-4xl font-bold">Elige tu espacio ideal</h2>
            <p className="mt-3 max-w-lg muted">Cada habitación con fotos reales. Lo que ves es lo que recibes.</p>
          </div>
          <Link to="/portal/buscar"><Button variante="secundario">Ver disponibilidad <ArrowRight className="size-4" /></Button></Link>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {tipos.map((t, i) => (
            <motion.div key={t.idTipo} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}>
              <Card className="group overflow-hidden transition hover:-translate-y-1 hover:shadow-xl">
                <Carrusel fotos={t.fotos} alto="h-60" redondeo="rounded-none">
                  <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-zinc-900 shadow backdrop-blur">Hasta {t.capacidadMaxima} pers.</span>
                </Carrusel>
                <div className="p-5">
                  <h3 className="text-xl font-bold">{t.nombre}</h3>
                  <p className="mt-2 line-clamp-2 min-h-10 text-sm muted">{t.descripcion}</p>
                  <div className="mt-5 flex items-end justify-between">
                    <div><span className="text-xs muted">desde</span><div className="font-display text-2xl font-bold">{bs0(t.tarifaBase)}<span className="text-sm font-normal muted">/noche</span></div></div>
                    <Link to={`/portal/buscar?huespedes=${Math.min(2, t.capacidadMaxima)}`}><Button tamano="sm">Reservar</Button></Link>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="bg-zinc-950 py-24 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-sm font-semibold text-brand-300">Check-in exprés</p>
          <h2 className="mt-2 max-w-2xl text-4xl font-bold">Llega, escanea y descansa. Así de simple.</h2>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              ['01', 'Reserva en línea', 'Elige fechas y tipo de habitación. Ves la disponibilidad real al instante.', CalendarDays],
              ['02', 'Recibe tu código QR', 'Tu comprobante PDF trae un QR único. Guárdalo en tu celular.', QrCode],
              ['03', 'Check-in en segundos', 'En recepción escanean tu QR y tu habitación ya está lista.', Clock],
            ].map(([n, t, d, I]) => (
              <div key={n} className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-7">
                <span className="absolute -top-4 right-4 font-display text-8xl font-extrabold text-white/5">{n}</span>
                <div className="grid size-12 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-500"><I className="size-6" /></div>
                <h3 className="mt-5 text-xl font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-white/60">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Servicios */}
      <section id="servicios" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6">
        <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">Servicios</p>
        <h2 className="mt-2 text-4xl font-bold">Todo lo que necesitas durante tu estadía</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {servicios.map((s) => {
            const I = ICONOS_SERVICIO[s.icono] ?? Star
            return (
              <div key={s.idServicio} className="flex items-start gap-4 rounded-2xl border border-zinc-100 p-5 transition hover:border-brand-200 hover:shadow-md dark:border-white/5">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><I className="size-5" /></div>
                <div><h3 className="font-semibold">{s.nombre}</h3><p className="mt-1 text-sm muted">{s.descripcion}</p><p className="mt-2 text-sm font-semibold">{bs0(s.precioUnitario)}</p></div>
              </div>
            )
          })}
        </div>
        <div className="mt-16 overflow-hidden rounded-3xl bg-linear-to-br from-brand-600 via-violet-600 to-fuchsia-600 p-10 text-white md:p-14">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div><h3 className="text-3xl font-bold">¿Listo para tu próxima visita?</h3><p className="mt-2 text-white/80">Crea tu cuenta y gestiona tus reservas desde el celular.</p></div>
            <Link to="/portal/ingresar?modo=registro"><Button variante="secundario" tamano="lg" className="border-0 bg-white text-brand-700 hover:bg-white/90">Crear cuenta gratis <ArrowRight className="size-4" /></Button></Link>
          </div>
        </div>
      </section>
    </div>
  )
}
