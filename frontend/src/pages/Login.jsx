import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Lock, Mail, ShieldCheck, Sparkles, ScanLine, Radio } from 'lucide-react'
import { toast } from 'sonner'
import { post, mensajeError } from '../lib/api'
import { useAuth } from '../lib/store'
import { rutaInicio } from '../lib/utils'
import { Button, Field, Input } from '../components/ui'

// Cuentas creadas por el seeder de la base de datos (solo para la demostración)
const DEMO = [
  { rol: 'Administrador', email: 'admin@hotelcore.com', password: 'Admin123!' },
  { rol: 'Recepción', email: 'recepcion@hotelcore.com', password: 'Recepcion123!' },
  { rol: 'Limpieza', email: 'limpieza@hotelcore.com', password: 'Limpieza123!' },
  { rol: 'Alimentos y bebidas', email: 'alimentos@hotelcore.com', password: 'Alimentos123!' },
  { rol: 'Lavandería', email: 'lavanderia@hotelcore.com', password: 'Lavanderia123!' },
  { rol: 'Transporte', email: 'transporte@hotelcore.com', password: 'Transporte123!' },
  { rol: 'Acomodador de autos', email: 'acomodador@hotelcore.com', password: 'Acomodador123!' },
]

export default function Login() {
  const { usuario, iniciar } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [cargando, setCargando] = useState(false)

  if (usuario) return <Navigate to={rutaInicio(usuario.rol)} replace />

  const enviar = async (e) => {
    e.preventDefault()
    setCargando(true)
    try {
      const r = await post('/auth/login', form)
      iniciar(r)
      toast.success(`¡Bienvenido, ${r.usuario.nombre.split(' ')[0]}!`)
      nav(loc.state?.desde && r.usuario.rol !== 'Huesped' ? loc.state.desde : rutaInicio(r.usuario.rol), { replace: true })
    } catch (err) {
      toast.error(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-500 font-display text-lg font-extrabold text-white shadow-lg shadow-brand-500/30">H</div>
          <span className="font-display text-lg font-bold">HotelCore</span>
        </Link>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="m-auto w-full max-w-sm py-12">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
            <ShieldCheck className="size-3.5" /> Acceso del personal
          </div>
          <h1 className="text-3xl font-bold">Inicia sesión</h1>
          <p className="mt-2 text-sm muted">Gestiona reservas, habitaciones y caja desde un solo lugar.</p>
          {params.get('expirada') && (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Tu sesión expiró. Vuelve a ingresar.</p>
          )}

          <form onSubmit={enviar} className="mt-8 space-y-4">
            <Field label="Correo electrónico">
              <div className="relative">
                <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
                <Input type="email" required autoFocus className="pl-9" placeholder="tu@hotelcore.com"
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
            </Field>
            <Field label="Contraseña">
              <div className="relative">
                <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
                <Input type="password" required className="pl-9" placeholder="••••••••"
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
            </Field>
            <Button type="submit" tamano="lg" className="w-full" cargando={cargando}>
              Ingresar <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="mt-8">
            <div className="mb-2.5 text-xs font-medium muted">Cuentas de demostración</div>
            <div className="flex flex-wrap gap-2">
              {DEMO.map((d) => (
                <button key={d.email} type="button" onClick={() => setForm({ email: d.email, password: d.password })}
                  className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-medium transition hover:border-brand-300 hover:bg-brand-50 dark:border-white/10 dark:hover:bg-brand-500/10">
                  {d.rol}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-8 text-sm muted">
            ¿Eres huésped? <Link to="/portal/ingresar" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">Ingresa al portal</Link>
          </p>
        </motion.div>
        <p className="text-xs muted">© {new Date().getFullYear()} HotelCore · Universidad del Valle · Programación Web III</p>
      </div>

      <div className="relative hidden overflow-hidden lg:block">
        <img src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=80" alt=""
          className="absolute inset-0 size-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <div className="absolute inset-0 bg-linear-to-br from-zinc-950/80 via-brand-900/60 to-violet-900/70" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <h2 className="max-w-md text-4xl leading-tight font-bold">Todo tu hotel, sincronizado en tiempo real.</h2>
          <div className="mt-8 grid max-w-lg gap-3">
            {[
              [Radio, 'Tablero en vivo', 'Recepción y limpieza ven cada cambio al instante.'],
              [ScanLine, 'Check-in exprés con QR', 'Escanea el código y registra la llegada en un clic.'],
              [Sparkles, 'Galería por habitación', 'Muestra fotos reales al momento de reservar.'],
            ].map(([Ico, t, d], i) => (
              <motion.div key={t} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.1 }}
                className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
                <div className="grid size-10 place-items-center rounded-xl bg-white/15"><Ico className="size-5" /></div>
                <div><div className="font-semibold">{t}</div><div className="text-sm text-white/70">{d}</div></div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
