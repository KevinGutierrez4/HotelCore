import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { BedDouble, Plus, Pencil, Images, Trash2, Star, UploadCloud, Users, Layers, ImagePlus, X } from 'lucide-react'
import { api, get, post, put, del, mensajeError } from '../lib/api'
import { bs, cn } from '../lib/utils'
import { Badge, Button, Card, Confirmar, EstadoHab, Field, Img, Input, Modal, PageHeader, Select, Skeleton, Tabla, Tabs, Textarea } from '../components/ui'

/** Cargador de galería: arrastrar y soltar, vista previa, foto principal y eliminación. */
function Galeria({ hab, onClose }) {
  const qc = useQueryClient()
  const input = useRef(null)
  const [previas, setPrevias] = useState([])
  const [arrastrando, setArrastrando] = useState(false)
  const { data: h } = useQuery({ queryKey: ['habitacion', hab.idHabitacion], queryFn: () => get(`/habitaciones/${hab.idHabitacion}`), initialData: hab })

  const refrescar = () => qc.invalidateQueries()
  const subir = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      previas.forEach((p) => fd.append('archivosSubidos', p.file))
      return api.post(`/habitaciones/${hab.idHabitacion}/fotos`, fd)
    },
    onSuccess: () => { toast.success(`${previas.length} foto(s) subida(s)`); previas.forEach((p) => URL.revokeObjectURL(p.url)); setPrevias([]); refrescar() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  const principal = useMutation({ mutationFn: (id) => put(`/habitaciones/fotos/${id}/principal`), onSuccess: () => { toast.success('Foto de portada actualizada'); refrescar() } })
  const eliminar = useMutation({ mutationFn: (id) => del(`/habitaciones/fotos/${id}`), onSuccess: () => { toast.success('Foto eliminada'); refrescar() }, onError: (e) => toast.error(mensajeError(e)) })

  const agregar = (files) => {
    const validas = [...files].filter((f) => {
      if (!/image\/(jpeg|png|webp)/.test(f.type)) { toast.error(`${f.name}: use JPG, PNG o WEBP`); return false }
      if (f.size > 5 * 1024 * 1024) { toast.error(`${f.name}: supera 5 MB`); return false }
      return true
    })
    setPrevias((p) => [...p, ...validas.map((file) => ({ file, url: URL.createObjectURL(file) }))])
  }

  return (
    <Modal abierto onClose={onClose} ancho="max-w-3xl" titulo={`Galería · Habitación ${hab.nroHabitacion}`} descripcion={`${h.fotos.length} foto(s) · la marcada con ★ es la portada`}
      pie={<><Button variante="secundario" onClick={onClose}>Cerrar</Button>{previas.length > 0 && <Button icono={UploadCloud} cargando={subir.isPending} onClick={() => subir.mutate()}>Subir {previas.length} foto(s)</Button>}</>}>
      <div onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }} onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastrando(false); agregar(e.dataTransfer.files) }} onClick={() => input.current.click()}
        className={cn('flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition',
          arrastrando ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-zinc-200 hover:border-brand-300 hover:bg-zinc-50 dark:border-white/10 dark:hover:bg-white/[0.02]')}>
        <div className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><ImagePlus className="size-6" /></div>
        <p className="mt-3 text-sm font-medium">Arrastre imágenes aquí o haga clic para elegir</p>
        <p className="mt-1 text-xs muted">JPG, PNG o WEBP · máximo 5 MB cada una · hasta 12 por habitación</p>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { agregar(e.target.files); e.target.value = '' }} />
      </div>

      {previas.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold muted">Vista previa (sin subir)</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {previas.map((p, i) => (
              <div key={p.url} className="relative aspect-square overflow-hidden rounded-xl ring-2 ring-brand-400">
                <img src={p.url} className="size-full object-cover" alt="" />
                <button onClick={() => setPrevias(previas.filter((_, k) => k !== i))} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"><X className="size-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AnimatePresence>
          {h.fotos.map((f) => (
            <motion.div key={f.idFoto} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.9 }}
              className={cn('group relative aspect-[4/3] overflow-hidden rounded-xl', f.esPrincipal && 'ring-3 ring-amber-400')}>
              <Img src={f.urlImagen} className="size-full" />
              <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-0 transition group-hover:opacity-100" />
              {f.esPrincipal && <Badge className="absolute top-2 left-2 bg-amber-400 text-amber-950 ring-0"><Star className="size-3 fill-current" />Portada</Badge>}
              <div className="absolute right-2 bottom-2 flex gap-1.5 opacity-0 transition group-hover:opacity-100">
                {!f.esPrincipal && <Button tamano="sm" variante="secundario" onClick={() => principal.mutate(f.idFoto)}><Star className="size-3.5" />Portada</Button>}
                <Button tamano="sm" variante="peligro" onClick={() => eliminar.mutate(f.idFoto)} aria-label="Eliminar"><Trash2 className="size-3.5" /></Button>
              </div>
              {f.descripcion && <span className="absolute bottom-2 left-2 text-xs font-medium text-white opacity-0 group-hover:opacity-100">{f.descripcion}</span>}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Modal>
  )
}

function FormHabitacion({ inicial, tipos, onClose }) {
  const qc = useQueryClient()
  const [f, setF] = useState(inicial ?? { nroHabitacion: '', piso: 1, idTipo: tipos[0]?.idTipo, observaciones: '' })
  const guardar = useMutation({
    mutationFn: () => { const b = { ...f, piso: Number(f.piso), idTipo: Number(f.idTipo) }; return inicial ? put(`/habitaciones/${inicial.idHabitacion}`, b) : post('/habitaciones', b) },
    onSuccess: () => { toast.success('Habitación guardada'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo={inicial ? `Editar habitación ${inicial.nroHabitacion}` : 'Nueva habitación'}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Número"><Input value={f.nroHabitacion} onChange={(e) => setF({ ...f, nroHabitacion: e.target.value })} /></Field>
        <Field label="Piso"><Input type="number" value={f.piso} onChange={(e) => setF({ ...f, piso: e.target.value })} /></Field>
        <Field label="Tipo"><Select value={f.idTipo} onChange={(e) => setF({ ...f, idTipo: e.target.value })}>{tipos.map((t) => <option key={t.idTipo} value={t.idTipo}>{t.nombre}</option>)}</Select></Field>
      </div>
      <Field label="Observaciones" className="mt-4"><Textarea value={f.observaciones ?? ''} onChange={(e) => setF({ ...f, observaciones: e.target.value })} /></Field>
    </Modal>
  )
}

function FormTipo({ inicial, onClose }) {
  const qc = useQueryClient()
  const [f, setF] = useState(inicial ?? { nombre: '', descripcion: '', capacidadMaxima: 2, tarifaBase: '' })
  const guardar = useMutation({
    mutationFn: () => { const b = { ...f, capacidadMaxima: Number(f.capacidadMaxima), tarifaBase: Number(f.tarifaBase) }; return inicial ? put(`/tipos-habitacion/${inicial.idTipo}`, b) : post('/tipos-habitacion', b) },
    onSuccess: () => { toast.success('Tipo guardado'); qc.invalidateQueries(); onClose() },
    onError: (e) => toast.error(mensajeError(e)),
  })
  return (
    <Modal abierto onClose={onClose} titulo={inicial ? `Editar ${inicial.nombre}` : 'Nuevo tipo de habitación'}
      pie={<><Button variante="secundario" onClick={onClose}>Cancelar</Button><Button cargando={guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nombre"><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
        <Field label="Capacidad"><Input type="number" value={f.capacidadMaxima} onChange={(e) => setF({ ...f, capacidadMaxima: e.target.value })} /></Field>
        <Field label="Tarifa por noche (Bs)"><Input type="number" step="0.01" value={f.tarifaBase} onChange={(e) => setF({ ...f, tarifaBase: e.target.value })} /></Field>
      </div>
      <Field label="Descripción" className="mt-4"><Textarea value={f.descripcion ?? ''} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
      <p className="mt-3 text-xs muted">Cambiar la tarifa no afecta reservas existentes: cada reserva guarda su tarifa histórica.</p>
    </Modal>
  )
}

export default function GestionHabitaciones() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('habitaciones')
  const [galeria, setGaleria] = useState(null)
  const [editHab, setEditHab] = useState(null)
  const [editTipo, setEditTipo] = useState(null)
  const [borrar, setBorrar] = useState(null)
  const { data: habs = [], isLoading } = useQuery({ queryKey: ['habitaciones'], queryFn: () => get('/habitaciones') })
  const { data: tipos = [] } = useQuery({ queryKey: ['tipos'], queryFn: () => get('/tipos-habitacion') })
  const eliminar = useMutation({
    mutationFn: () => del(`/habitaciones/${borrar.idHabitacion}`),
    onSuccess: () => { toast.success('Habitación eliminada'); setBorrar(null); qc.invalidateQueries() },
    onError: (e) => { toast.error(mensajeError(e)); setBorrar(null) },
  })

  return (
    <div>
      <PageHeader titulo="Habitaciones y galería" descripcion="Inventario, tarifas y fotos de cada cuarto." icono={BedDouble}>
        <Tabs valor={tab} onChange={setTab} opciones={[{ valor: 'habitaciones', etiqueta: 'Habitaciones', icono: BedDouble, conteo: habs.length }, { valor: 'tipos', etiqueta: 'Tipos y tarifas', icono: Layers, conteo: tipos.length }]} />
        <Button icono={Plus} onClick={() => (tab === 'habitaciones' ? setEditHab({}) : setEditTipo({}))}>{tab === 'habitaciones' ? 'Nueva habitación' : 'Nuevo tipo'}</Button>
      </PageHeader>

      {tab === 'habitaciones' ? (
        <Card>
          {isLoading ? <Skeleton className="m-4 h-96" /> : (
            <Tabla clave="idHabitacion" filas={habs} columnas={[
              { titulo: 'Habitación', render: (h) => (
                <div className="flex items-center gap-3">
                  <button onClick={() => setGaleria(h)} className="group relative h-12 w-16 overflow-hidden rounded-lg">
                    <Img src={h.fotoPrincipal} className="size-full transition group-hover:scale-110" />
                    <span className="absolute right-0.5 bottom-0.5 rounded bg-black/60 px-1 text-[9px] font-bold text-white">{h.fotos.length}</span>
                  </button>
                  <div><div className="font-display text-lg font-bold">{h.nroHabitacion}</div><div className="text-xs muted">Piso {h.piso}</div></div>
                </div>) },
              { titulo: 'Tipo', render: (h) => <div><div className="font-medium">{h.tipo}</div><div className="flex items-center gap-1 text-xs muted"><Users className="size-3" />{h.capacidad} pers.</div></div> },
              { titulo: 'Tarifa', render: (h) => <span className="tabular-nums">{bs(h.tarifa)}</span> },
              { titulo: 'Estado', render: (h) => <EstadoHab estado={h.estado} /> },
              { titulo: 'Observaciones', render: (h) => <span className="line-clamp-1 max-w-56 text-xs muted">{h.observaciones || '—'}</span> },
              { titulo: '', className: 'text-right', render: (h) => (
                <div className="flex justify-end gap-1">
                  <Button tamano="sm" variante="suave" icono={Images} onClick={() => setGaleria(h)}>Galería</Button>
                  <Button tamano="icono" variante="fantasma" onClick={() => setEditHab(h)} aria-label="Editar"><Pencil className="size-4" /></Button>
                  <Button tamano="icono" variante="fantasma" className="hover:text-rose-600" onClick={() => setBorrar(h)} aria-label="Eliminar"><Trash2 className="size-4" /></Button>
                </div>) },
            ]} />
          )}
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {tipos.map((t) => (
            <Card key={t.idTipo} className="overflow-hidden">
              <div className="grid h-36 grid-cols-3 gap-0.5">
                {[0, 1, 2].map((i) => <Img key={i} src={t.fotos[i]} className={cn('size-full', i === 0 && 'col-span-2 row-span-2')} />)}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between">
                  <div><h3 className="text-lg font-bold">{t.nombre}</h3><p className="text-xs muted">{t.cantidadHabitaciones} habitaciones · hasta {t.capacidadMaxima} pers.</p></div>
                  <Button variante="fantasma" tamano="icono" onClick={() => setEditTipo(t)} aria-label="Editar"><Pencil className="size-4" /></Button>
                </div>
                <p className="mt-2 line-clamp-3 text-sm muted">{t.descripcion}</p>
                <div className="mt-4 font-display text-2xl font-bold">{bs(t.tarifaBase)}<span className="text-sm font-normal muted"> /noche</span></div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {galeria && <Galeria hab={galeria} onClose={() => setGaleria(null)} />}
      {editHab && tipos.length > 0 && <FormHabitacion inicial={editHab.idHabitacion ? editHab : null} tipos={tipos} onClose={() => setEditHab(null)} />}
      {editTipo && <FormTipo inicial={editTipo.idTipo ? editTipo : null} onClose={() => setEditTipo(null)} />}
      <Confirmar abierto={!!borrar} onClose={() => setBorrar(null)} titulo={`¿Eliminar la habitación ${borrar?.nroHabitacion}?`} accion="Eliminar" cargando={eliminar.isPending}
        texto="Solo se pueden eliminar habitaciones sin reservas. Si tiene historial, póngala en mantenimiento." onConfirmar={() => eliminar.mutate()} />
    </div>
  )
}
