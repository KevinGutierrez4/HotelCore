import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Users, Search, UserPlus, Pencil, Globe2, Phone, Mail, IdCard, BadgeCheck, Star } from 'lucide-react'
import { get, post, put, mensajeError } from '../lib/api'
import { bs, bs0, cn, fecha } from '../lib/utils'
import { Avatar, Badge, Button, Card, Drawer, EstadoRes, Field, Input, Modal, PageHeader, Skeleton, Spinner, Tabla } from '../components/ui'
import ReservaDrawer from '../components/ReservaDrawer'

const VACIO = { documentoIdentidad: '', nombres: '', apellidos: '', telefono: '', email: '', nacionalidad: 'Boliviana' }

function FormHuesped({ inicial, onClose }) {
  const qc = useQueryClient()
  const [f, setF] = useState(inicial ?? VACIO)
  const guardar = useMutation({
    mutationFn: () => (inicial?.idHuesped ? put(`/huespedes/${inicial.idHuesped}`, f) : post('/huespedes', f)),
    onSuccess: () => { toast.success('Huésped guardado'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo={inicial?.idHuesped ? 'Editar huésped' : 'Nuevo huésped'}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {[['documentoIdentidad', 'CI / Pasaporte'], ['nacionalidad', 'Nacionalidad'], ['nombres', 'Nombres'], ['apellidos', 'Apellidos'], ['telefono', 'Teléfono'], ['email', 'Correo']].map(([k, l]) => (
          <Field key={k} label={l}><Input value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
        ))}
      </div>
    </Modal>
  )
}

function Ficha({ id, onClose, onEditar, onReserva }) {
  const { data, isLoading } = useQuery({ queryKey: ['huesped', id], queryFn: () => get(`/huespedes/${id}`), enabled: !!id })
  const h = data?.huesped
  return (
    <Drawer abierto={!!id} onClose={onClose} titulo="Ficha del huésped" ancho="max-w-2xl">
      {isLoading || !h ? <div className="grid h-60 place-items-center"><Spinner /></div> : (
        <div className="space-y-6 p-6">
          <div className="flex items-start gap-4">
            <Avatar nombre={h.nombreCompleto} className="size-16 text-lg" />
            <div className="flex-1">
              <div className="flex items-center gap-2"><h2 className="text-xl font-bold">{h.nombreCompleto}</h2>{h.tieneCuentaWeb && <BadgeCheck className="size-5 text-brand-500" title="Tiene cuenta web" />}</div>
              <div className="mt-2 grid gap-1.5 text-sm muted sm:grid-cols-2">
                <span className="flex items-center gap-2"><IdCard className="size-4" />{h.documentoIdentidad}</span>
                <span className="flex items-center gap-2"><Globe2 className="size-4" />{h.nacionalidad}</span>
                {h.telefono && <span className="flex items-center gap-2"><Phone className="size-4" />{h.telefono}</span>}
                {h.email && <span className="flex items-center gap-2 truncate"><Mail className="size-4" />{h.email}</span>}
              </div>
            </div>
            <Button variante="secundario" tamano="sm" icono={Pencil} onClick={() => onEditar(h)}>Editar</Button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[['Estadías', h.totalEstadias], ['Total pagado', bs0(h.totalGastado)], ['Última visita', h.ultimaVisita ? fecha(h.ultimaVisita, 'dd MMM yy') : '—']].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-zinc-50 p-4 dark:bg-white/[0.03]"><div className="text-xs muted">{k}</div><div className="mt-1 font-display text-xl font-bold">{v}</div></div>
            ))}
          </div>
          {data.consumosFavoritos.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Star className="size-4 text-amber-500" />Servicios preferidos</h3>
              <div className="flex flex-wrap gap-2">
                {data.consumosFavoritos.map((s) => <Badge key={s.etiqueta} className="bg-amber-50 py-1 text-amber-800 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-200">{s.etiqueta} · {s.valor2}×</Badge>)}
              </div>
            </div>
          )}
          <div>
            <h3 className="mb-3 text-sm font-semibold">Historial de reservas</h3>
            <div className="relative space-y-3 border-l-2 border-zinc-100 pl-5 dark:border-white/5">
              {data.reservas.map((r) => (
                <button key={r.idReserva} onClick={() => onReserva(r.idReserva)} className="relative block w-full rounded-xl border border-zinc-100 p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/30 dark:border-white/5 dark:hover:bg-white/[0.02]">
                  <span className="absolute top-4 -left-[27px] size-3 rounded-full border-2 border-white bg-brand-500 dark:border-zinc-900" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{fecha(r.fechaEntrada, 'dd MMM yyyy')} · {r.noches} noches</span><EstadoRes estado={r.estado} />
                  </div>
                  <div className="mt-1 flex justify-between text-xs muted"><span>Hab. {r.habitaciones.map((x) => `${x.nroHabitacion} (${x.tipo})`).join(', ')}</span><span>{bs(r.cuenta.total)}</span></div>
                </button>
              ))}
              {data.reservas.length === 0 && <p className="text-sm muted">Sin reservas.</p>}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  )
}

export default function Huespedes() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [editar, setEditar] = useState(null)
  const [reserva, setReserva] = useState(null)
  const ficha = params.get('id')
  const { data = [], isLoading } = useQuery({ queryKey: ['huespedes', q], queryFn: () => get('/huespedes', { q: q || undefined }) })

  return (
    <div>
      <PageHeader titulo="Directorio de huéspedes" descripcion={`${data.length} huéspedes · búsqueda por CI, nombre o correo`} icono={Users}>
        <Button icono={UserPlus} onClick={() => setEditar(VACIO)}>Nuevo huésped</Button>
      </PageHeader>
      <Card>
        <div className="border-b border-zinc-100 p-4 dark:border-white/5">
          <div className="relative max-w-md">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
            <Input autoFocus placeholder="Buscar huésped…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {isLoading ? <Skeleton className="m-4 h-96" /> : (
          <Tabla clave="idHuesped" filas={data} onFila={(h) => setParams({ id: h.idHuesped })} columnas={[
            { titulo: 'Huésped', render: (h) => (
              <div className="flex items-center gap-3"><Avatar nombre={h.nombreCompleto} />
                <div><div className="flex items-center gap-1.5 font-medium">{h.nombreCompleto}{h.tieneCuentaWeb && <BadgeCheck className="size-4 text-brand-500" />}</div><div className="text-xs muted">{h.email ?? 'Sin correo'}</div></div></div>) },
            { titulo: 'Documento', render: (h) => <span className="font-mono text-xs">{h.documentoIdentidad}</span> },
            { titulo: 'Nacionalidad', campo: 'nacionalidad' },
            { titulo: 'Teléfono', render: (h) => <span className="muted">{h.telefono ?? '—'}</span> },
            { titulo: 'Estadías', className: 'text-center', render: (h) => <span className={cn('inline-grid size-7 place-items-center rounded-full text-xs font-bold', h.totalEstadias >= 3 ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-zinc-100 dark:bg-white/5')}>{h.totalEstadias}</span> },
            { titulo: 'Total pagado', className: 'text-right', render: (h) => <span className="font-medium tabular-nums">{bs(h.totalGastado)}</span> },
            { titulo: 'Última visita', className: 'text-right', render: (h) => <span className="muted">{h.ultimaVisita ? fecha(h.ultimaVisita, 'dd MMM yy') : '—'}</span> },
          ]} />
        )}
      </Card>
      <Ficha id={ficha} onClose={() => setParams({})} onEditar={setEditar} onReserva={setReserva} />
      {editar && <FormHuesped inicial={editar.idHuesped ? editar : null} onClose={() => setEditar(null)} />}
      <ReservaDrawer id={reserva} onClose={() => setReserva(null)} />
    </div>
  )
}
