import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { ArrowRight } from 'lucide-react'
import { post, mensajeError } from '../../lib/api'
import { useAuth } from '../../lib/store'
import { rutaInicio, ROLES } from '../../lib/utils'
import { Button, Card, Field, Input, Tabs } from '../../components/ui'

export default function Ingresar() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const iniciar = useAuth((s) => s.iniciar)
  const [modo, setModo] = useState(params.get('modo') === 'registro' ? 'registro' : 'ingresar')
  const [cargando, setCargando] = useState(false)
  const [f, setF] = useState({ email: '', password: '', nombres: '', apellidos: '', documentoIdentidad: '', telefono: '', nacionalidad: 'Boliviana' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const enviar = async (e) => {
    e.preventDefault()
    setCargando(true)
    try {
      const r = modo === 'ingresar' ? await post('/auth/login', { email: f.email, password: f.password }) : await post('/auth/registro', f)
      iniciar(r)
      toast.success(modo === 'ingresar' ? `¡Hola de nuevo, ${r.usuario.nombre.split(' ')[0]}!` : '¡Cuenta creada! Bienvenido a HotelCore')
      const volver = params.get('volver')
      nav(r.usuario.rol === ROLES.huesped ? volver || '/portal/mis-reservas' : rutaInicio(r.usuario.rol), { replace: true })
    } catch (err) {
      toast.error(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pt-28 pb-16">
      <div className="absolute inset-0 bg-malla" />
      <div className="absolute top-20 -left-32 size-96 rounded-full bg-brand-500/15 blur-3xl" />
      <div className="absolute -right-32 bottom-0 size-96 rounded-full bg-fuchsia-500/10 blur-3xl" />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-bold">{modo === 'ingresar' ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}</h1>
          <p className="mt-2 text-sm muted">{modo === 'ingresar' ? 'Consulta tus reservas y tu código QR.' : 'Reserva en segundos y lleva tu QR en el celular.'}</p>
        </div>
        <Card className="p-6 shadow-xl">
          <Tabs className="mb-6 w-full [&>button]:flex-1" valor={modo} onChange={setModo} opciones={[{ valor: 'ingresar', etiqueta: 'Ingresar' }, { valor: 'registro', etiqueta: 'Crear cuenta' }]} />
          <form onSubmit={enviar} className="space-y-4">
            {modo === 'registro' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombres"><Input required value={f.nombres} onChange={set('nombres')} /></Field>
                <Field label="Apellidos"><Input required value={f.apellidos} onChange={set('apellidos')} /></Field>
                <Field label="CI / Pasaporte"><Input required value={f.documentoIdentidad} onChange={set('documentoIdentidad')} /></Field>
                <Field label="Teléfono"><Input value={f.telefono} onChange={set('telefono')} /></Field>
              </div>
            )}
            <Field label="Correo electrónico"><Input type="email" required value={f.email} onChange={set('email')} /></Field>
            <Field label="Contraseña" hint={modo === 'registro' ? 'Mínimo 6 caracteres' : undefined}><Input type="password" required minLength={modo === 'registro' ? 6 : undefined} value={f.password} onChange={set('password')} /></Field>
            <Button type="submit" tamano="lg" className="w-full" cargando={cargando}>{modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta'} <ArrowRight className="size-4" /></Button>
          </form>
          {modo === 'ingresar' && (
            <button type="button" onClick={() => setF({ ...f, email: 'huesped@demo.com', password: 'Huesped123!' })} className="mt-4 w-full text-center text-xs muted hover:text-brand-600">
              Usar cuenta de demostración
            </button>
          )}
        </Card>
        <p className="mt-6 text-center text-sm muted">¿Trabajas en el hotel? <Link to="/login" className="font-semibold text-brand-600 dark:text-brand-400">Acceso del personal</Link></p>
      </motion.div>
    </div>
  )
}
