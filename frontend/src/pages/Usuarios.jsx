import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UserCog, UserPlus, Pencil, ShieldCheck, ConciergeBell, Sparkles, Globe } from 'lucide-react'
import { get, post, put, patch, mensajeError } from '../lib/api'
import { useAuth } from '../lib/store'
import { cn, fecha } from '../lib/utils'
import { Avatar, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Skeleton, Tabla } from '../components/ui'

const ICONO_ROL = { Administrador: ShieldCheck, Recepcionista: ConciergeBell, Limpieza: Sparkles, Huesped: Globe }
const COLOR_ROL = {
  Administrador: 'bg-violet-50 text-violet-700 ring-violet-600/15 dark:bg-violet-500/10 dark:text-violet-300',
  Recepcionista: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300',
  Limpieza: 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300',
  Huesped: 'bg-zinc-100 text-zinc-600 ring-zinc-500/15 dark:bg-white/5 dark:text-zinc-300',
}

function FormUsuario({ inicial, roles, onClose }) {
  const qc = useQueryClient()
  const [f, setF] = useState(inicial ?? { nombre: '', email: '', idRol: 2, password: '', activo: true })
  const guardar = useMutation({
    mutationFn: () => (inicial ? put(`/usuarios/${inicial.idUsuario}`, f) : post('/usuarios', f)),
    onSuccess: () => { toast.success('Usuario guardado'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo={inicial ? 'Editar usuario' : 'Nuevo empleado'}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre completo" className="sm:col-span-2"><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
        <Field label="Correo"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Rol"><Select value={f.idRol} onChange={(e) => setF({ ...f, idRol: Number(e.target.value) })}>{roles.filter((r) => r.nombre !== 'Huesped').map((r) => <option key={r.idRol} value={r.idRol}>{r.nombre}</option>)}</Select></Field>
        <Field label={inicial ? 'Nueva contraseña (opcional)' : 'Contraseña'} hint="Mínimo 6 caracteres"><Input type="password" value={f.password ?? ''} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="size-4 accent-brand-600" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />Cuenta activa</label>
      </div>
    </Modal>
  )
}

export default function Usuarios() {
  const qc = useQueryClient()
  const yo = useAuth((s) => s.usuario)
  const [editar, setEditar] = useState(null)
  const { data: roles = [] } = useQuery({ queryKey: ['roles'], queryFn: () => get('/roles') })
  const { data = [], isLoading } = useQuery({ queryKey: ['usuarios'], queryFn: () => get('/usuarios') })
  const activar = useMutation({
    mutationFn: (u) => patch(`/usuarios/${u.idUsuario}/activo`, null, { activo: !u.activo }),
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => toast.error(mensajeError(e)),
  })

  return (
    <div>
      <PageHeader titulo="Usuarios y roles" descripcion="Personal del hotel y sus permisos de acceso." icono={UserCog}>
        <Button icono={UserPlus} onClick={() => setEditar({})}>Nuevo empleado</Button>
      </PageHeader>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {roles.map((r) => {
          const I = ICONO_ROL[r.nombre] ?? UserCog
          return (
            <Card key={r.idRol} className="p-5">
              <div className="flex items-center justify-between"><Badge className={COLOR_ROL[r.nombre]}><I className="size-3" />{r.nombre}</Badge><span className="font-display text-2xl font-bold">{r.cantidadUsuarios}</span></div>
              <p className="mt-3 text-xs muted">{r.descripcion}</p>
            </Card>
          )
        })}
      </div>
      <Card>
        {isLoading ? <Skeleton className="m-4 h-64" /> : (
          <Tabla clave="idUsuario" filas={data} columnas={[
            { titulo: 'Empleado', render: (u) => <div className="flex items-center gap-3"><Avatar nombre={u.nombre} /><div><div className="font-medium">{u.nombre} {u.idUsuario === yo.idUsuario && <span className="text-xs muted">(tú)</span>}</div><div className="text-xs muted">{u.email}</div></div></div> },
            { titulo: 'Rol', render: (u) => <Badge className={COLOR_ROL[u.rol]}>{u.rol}</Badge> },
            { titulo: 'Alta', render: (u) => <span className="muted">{fecha(u.fechaCreacion)}</span> },
            { titulo: 'Estado', render: (u) => (
              <button disabled={u.idUsuario === yo.idUsuario} onClick={() => activar.mutate(u)} title={u.activo ? 'Desactivar' : 'Activar'}
                className={cn('relative h-6 w-11 rounded-full transition disabled:opacity-40', u.activo ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700')}>
                <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', u.activo ? 'left-[22px]' : 'left-0.5')} />
              </button>) },
            { titulo: '', className: 'text-right', render: (u) => <Button variante="fantasma" tamano="icono" onClick={() => setEditar({ ...u, password: '' })} aria-label="Editar"><Pencil className="size-4" /></Button> },
          ]} />
        )}
      </Card>
      {editar && <FormUsuario inicial={editar.idUsuario ? editar : null} roles={roles} onClose={() => setEditar(null)} />}
    </div>
  )
}
