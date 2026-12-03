import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ConciergeBell, Plus, Pencil, ListChecks, ShoppingBag, Search } from 'lucide-react'
import { get, post, put, mensajeError } from '../lib/api'
import { useAuth } from '../lib/store'
import { bs, cn, fechaHora, ROLES } from '../lib/utils'
import { Avatar, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Skeleton, Tabs, Textarea, Vacio } from '../components/ui'
import { CargaConsumos, ICONOS_SERVICIO } from './Operaciones'

function FormServicio({ inicial, onClose }) {
  const qc = useQueryClient()
  const [f, setF] = useState(inicial ?? { nombre: '', descripcion: '', precioUnitario: '', icono: 'sparkles', activo: true })
  const guardar = useMutation({
    mutationFn: () => { const b = { ...f, precioUnitario: Number(f.precioUnitario) }; return inicial ? put(`/servicios/${inicial.idServicio}`, b) : post('/servicios', b) },
    onSuccess: () => { toast.success('Servicio guardado'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo={inicial ? 'Editar servicio' : 'Nuevo servicio'}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre"><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
          <Field label="Precio unitario (Bs)"><Input type="number" step="0.01" value={f.precioUnitario} onChange={(e) => setF({ ...f, precioUnitario: e.target.value })} /></Field>
        </div>
        <Field label="Descripción"><Textarea value={f.descripcion ?? ''} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
        <Field label="Ícono">
          <div className="flex flex-wrap gap-2">
            {Object.entries(ICONOS_SERVICIO).map(([k, I]) => (
              <button key={k} type="button" onClick={() => setF({ ...f, icono: k })} className={cn('grid size-10 place-items-center rounded-xl border-2', f.icono === k ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10' : 'border-zinc-100 dark:border-white/5')}><I className="size-4" /></button>
            ))}
          </div>
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} className="size-4 accent-brand-600" />Servicio activo</label>
      </div>
    </Modal>
  )
}

function Catalogo() {
  const esAdmin = useAuth((s) => s.usuario?.rol) === ROLES.admin
  const [editar, setEditar] = useState(null)
  const { data = [], isLoading } = useQuery({ queryKey: ['servicios'], queryFn: () => get('/servicios') })
  const max = Math.max(1, ...data.map((s) => s.vecesSolicitado))
  return (
    <>
      {esAdmin && <div className="mb-4 flex justify-end"><Button icono={Plus} onClick={() => setEditar({})}>Nuevo servicio</Button></div>}
      {isLoading ? <Skeleton className="h-64" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((s) => {
            const I = ICONOS_SERVICIO[s.icono] ?? ConciergeBell
            return (
              <Card key={s.idServicio} className={cn('group relative overflow-hidden p-5', !s.activo && 'opacity-60')}>
                <div className="absolute -top-8 -right-8 size-28 rounded-full bg-linear-to-br from-brand-500/10 to-violet-500/10 transition group-hover:scale-125" />
                <div className="relative flex items-start justify-between">
                  <div className="grid size-12 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/25"><I className="size-5" /></div>
                  {esAdmin && <Button variante="fantasma" tamano="icono" onClick={() => setEditar(s)} aria-label="Editar"><Pencil className="size-4" /></Button>}
                </div>
                <h3 className="relative mt-4 font-semibold">{s.nombre} {!s.activo && <Badge className="ml-1 bg-zinc-100 text-zinc-500 ring-zinc-300">Inactivo</Badge>}</h3>
                <p className="relative mt-1 min-h-10 text-sm muted">{s.descripcion}</p>
                <div className="relative mt-4 flex items-end justify-between">
                  <span className="font-display text-2xl font-bold">{bs(s.precioUnitario)}</span>
                  <span className="text-xs muted">{s.vecesSolicitado} pedidos</span>
                </div>
                <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/5">
                  <div className="h-full rounded-full bg-linear-to-r from-brand-500 to-violet-500" style={{ width: `${(s.vecesSolicitado / max) * 100}%` }} />
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {editar && <FormServicio inicial={editar.idServicio ? editar : null} onClose={() => setEditar(null)} />}
    </>
  )
}

function CargarConsumos() {
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const { data: alojados = [], isLoading } = useQuery({ queryKey: ['reservas', 'en-curso'], queryFn: () => get('/reservas', { estado: 'En Curso' }) })
  const { data: hoy = [] } = useQuery({ queryKey: ['consumos', 'hoy'], queryFn: () => get('/consumos') })
  const actual = alojados.find((r) => r.idReserva === sel)
  const lista = alojados.filter((r) => !q || r.huesped.nombreCompleto.toLowerCase().includes(q.toLowerCase()) || r.habitaciones.some((h) => h.nroHabitacion.includes(q)))

  return (
    <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
      <Card className="p-3">
        <div className="relative mb-2"><Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" /><Input placeholder="Habitación o huésped" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="px-2 py-1 text-xs font-semibold muted">Habitaciones ocupadas ({alojados.length})</div>
        {isLoading ? <Skeleton className="h-60" /> : lista.map((r) => (
          <button key={r.idReserva} onClick={() => setSel(r.idReserva)}
            className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition', sel === r.idReserva ? 'bg-brand-50 dark:bg-brand-500/10' : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]')}>
            <div className="grid size-10 place-items-center rounded-xl bg-rose-50 font-display font-bold text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{r.habitaciones[0].nroHabitacion}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{r.huesped.nombreCompleto}</div><div className="text-xs muted">Consumos: {bs(r.cuenta.consumos)}</div></div>
          </button>
        ))}
      </Card>
      <div className="space-y-4">
        <Card className="p-5">
          {actual ? (
            <>
              <div className="mb-4 flex items-center gap-3"><Avatar nombre={actual.huesped.nombreCompleto} /><div><div className="font-semibold">{actual.huesped.nombreCompleto}</div><div className="text-xs muted">Hab. {actual.habitaciones.map((h) => h.nroHabitacion).join(', ')} · saldo {bs(actual.cuenta.saldo)}</div></div></div>
              <CargaConsumos reserva={actual} />
            </>
          ) : <Vacio icono={ShoppingBag} titulo="Elija una habitación ocupada" texto="Los consumos se cargan a la cuenta del huésped y se cobran en el check-out." />}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-semibold">Consumos registrados hoy</h3>
          {hoy.length === 0 ? <p className="py-4 text-sm muted">Aún no hay consumos hoy.</p> : (
            <div className="divide-y divide-zinc-100 text-sm dark:divide-white/5">
              {hoy.map((c) => (
                <div key={c.idConsumo} className={cn('flex items-center justify-between py-2', c.anulado && 'line-through opacity-50')}>
                  <span>{c.servicio} ×{c.cantidad}</span><span className="text-xs muted">{fechaHora(c.fecha)}</span><span className="font-medium tabular-nums">{bs(c.subtotal)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

export default function Servicios({ inicial = 'catalogo' }) {
  const [tab, setTab] = useState(inicial)
  return (
    <div>
      <PageHeader titulo="Servicios extra y consumos" descripcion="Catálogo de servicios y carga rápida a habitaciones ocupadas." icono={ConciergeBell}>
        <Tabs valor={tab} onChange={setTab} opciones={[{ valor: 'catalogo', etiqueta: 'Catálogo', icono: ListChecks }, { valor: 'consumos', etiqueta: 'Cargar consumos', icono: ShoppingBag }]} />
      </PageHeader>
      {tab === 'catalogo' ? <Catalogo /> : <CargarConsumos />}
    </div>
  )
}
