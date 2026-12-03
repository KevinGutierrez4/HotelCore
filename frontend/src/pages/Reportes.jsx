import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { BarChart3, FileDown, Wallet, BedDouble, Moon, Percent, Users, Tag } from 'lucide-react'
import { get, descargar, mensajeError } from '../lib/api'
import { bs, bs0, hoyIso, masDias, num } from '../lib/utils'
import { Button, Card, Field, Input, PageHeader, Select, Skeleton, Stat } from '../components/ui'
import { TooltipGrafico } from './Dashboard'

const COLORES = ['#6366f1', '#a855f7', '#10b981', '#f59e0b', '#0ea5e9', '#f43f5e']
const RANGOS = [['7 días', -6], ['30 días', -29], ['90 días', -89], ['Este año', null]]

export default function Reportes() {
  const [r, setR] = useState({ desde: masDias(-29), hasta: hoyIso() })
  const [anio, setAnio] = useState(new Date().getFullYear())
  const [pdf, setPdf] = useState(false)
  const p = { desde: r.desde, hasta: r.hasta }

  const resumen = useQuery({ queryKey: ['rep-resumen', p], queryFn: () => get('/reportes/resumen', p) })
  const mensual = useQuery({ queryKey: ['rep-mensual', anio], queryFn: () => get('/reportes/ocupacion-mensual', { anio }) })
  const tipos = useQuery({ queryKey: ['rep-tipos', p], queryFn: () => get('/reportes/ingresos-por-tipo', p) })
  const metodos = useQuery({ queryKey: ['rep-metodos', p], queryFn: () => get('/reportes/pagos-por-metodo', p) })
  const servicios = useQuery({ queryKey: ['rep-servicios', p], queryFn: () => get('/reportes/servicios-top', p) })

  const exportar = async () => {
    setPdf(true)
    try { await descargar(`/reportes/ingresos/pdf?desde=${r.desde}&hasta=${r.hasta}`, `Reporte-Ingresos-${r.desde}-${r.hasta}.pdf`); toast.success('Reporte descargado') }
    catch (e) { toast.error(mensajeError(e)) } finally { setPdf(false) }
  }
  const s = resumen.data
  const ejeGris = { fontSize: 11, fill: '#a1a1aa' }

  return (
    <div>
      <PageHeader titulo="Centro de reportes" descripcion="Indicadores gerenciales de ocupación e ingresos." icono={BarChart3}>
        <Button icono={FileDown} cargando={pdf} onClick={exportar}>Exportar PDF</Button>
      </PageHeader>

      <Card className="mb-6 flex flex-wrap items-end gap-3 p-4">
        <Field label="Desde"><Input type="date" value={r.desde} onChange={(e) => setR({ ...r, desde: e.target.value })} /></Field>
        <Field label="Hasta"><Input type="date" value={r.hasta} onChange={(e) => setR({ ...r, hasta: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2">
          {RANGOS.map(([t, d]) => (
            <Button key={t} variante="secundario" tamano="sm" onClick={() => setR({ desde: d == null ? `${new Date().getFullYear()}-01-01` : masDias(d), hasta: hoyIso() })}>{t}</Button>
          ))}
        </div>
      </Card>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {!s ? [...Array(5)].map((_, i) => <Skeleton key={i} className="h-28" />) : <>
          <Stat etiqueta="Ingresos cobrados" valor={bs0(s.ingresos)} icono={Wallet} tono="verde" />
          <Stat etiqueta="Ocupación promedio" valor={`${s.ocupacionPct}%`} icono={Percent} tono="brand" />
          <Stat etiqueta="Noches vendidas" valor={num(s.noches)} icono={Moon} tono="cielo" />
          <Stat etiqueta="Tarifa promedio (ADR)" valor={bs0(s.tarifaPromedio)} icono={Tag} tono="ambar" />
          <Stat etiqueta="Huéspedes únicos" valor={num(s.huespedesUnicos)} icono={Users} tono="rosa" pie={`${s.reservas} reservas`} />
        </>}
      </div>

      <Card className="mb-6 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div><h3 className="font-semibold">Tasa de ocupación e ingresos mensuales</h3><p className="text-xs muted">Barras: ingresos cobrados · Línea: % de ocupación</p></div>
          <Select className="w-28" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>{[0, 1, 2].map((i) => <option key={i}>{new Date().getFullYear() - i}</option>)}</Select>
        </div>
        <div className="h-80">
          {mensual.data && (
            <ResponsiveContainer>
              <ComposedChart data={mensual.data} margin={{ left: 0, right: 0 }}>
                <defs><linearGradient id="barMes" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" stopOpacity={0.7} /></linearGradient></defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-zinc-100 dark:stroke-white/5" />
                <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tick={ejeGris} />
                <YAxis yAxisId="i" tickLine={false} axisLine={false} tick={ejeGris} tickFormatter={(v) => `${v / 1000}k`} />
                <YAxis yAxisId="o" orientation="right" tickLine={false} axisLine={false} tick={ejeGris} unit="%" domain={[0, 100]} />
                <Tooltip cursor={{ fill: 'rgb(99 102 241 / 0.06)' }} content={<TooltipGrafico formato={(v, k) => (k === 'valor' ? `${v}%` : bs(v))} />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="i" dataKey="valor2" name="Ingresos" fill="url(#barMes)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                <Line yAxisId="o" dataKey="valor" name="Ocupación" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} type="monotone" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5">
          <h3 className="font-semibold">Ingresos por categoría</h3><p className="mb-2 text-xs muted">Hospedaje por tipo de habitación</p>
          <div className="h-64">
            {tipos.data && (
              <ResponsiveContainer>
                <BarChart data={tipos.data} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="etiqueta" tickLine={false} axisLine={false} tick={{ ...ejeGris, fontSize: 12 }} width={90} />
                  <Tooltip cursor={{ fill: 'rgb(99 102 241 / 0.06)' }} content={<TooltipGrafico formato={(v) => bs(v)} />} />
                  <Bar dataKey="valor" name="Ingresos" radius={[0, 8, 8, 0]} barSize={26}>{tipos.data.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold">Cobros por método de pago</h3><p className="mb-2 text-xs muted">Distribución del dinero recibido</p>
          <div className="h-48">
            {metodos.data && (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={metodos.data} dataKey="valor" nameKey="etiqueta" innerRadius={50} outerRadius={80} paddingAngle={3} cornerRadius={6} stroke="none">
                    {metodos.data.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}
                  </Pie>
                  <Tooltip content={<TooltipGrafico formato={(v) => bs(v)} />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="space-y-1.5">
            {metodos.data?.map((m, i) => (
              <div key={m.etiqueta} className="flex items-center gap-2 text-sm"><span className="size-2.5 rounded-full" style={{ background: COLORES[i] }} /><span className="flex-1 muted">{m.etiqueta}</span><span className="font-semibold tabular-nums">{bs0(m.valor)}</span></div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold">Servicios más solicitados</h3><p className="mb-4 text-xs muted">Unidades vendidas en el período</p>
          <div className="space-y-4">
            {servicios.data?.map((x, i) => {
              const max = servicios.data[0]?.valor || 1
              return (
                <div key={x.etiqueta}>
                  <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{x.etiqueta}</span><span className="muted">{x.valor} u · {bs0(x.valor2)}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/5"><div className="h-full rounded-full" style={{ width: `${(x.valor / max) * 100}%`, background: COLORES[i % COLORES.length] }} /></div>
                </div>
              )
            })}
            {servicios.data?.length === 0 && <p className="py-8 text-center text-sm muted"><BedDouble className="mx-auto mb-2 size-6" />Sin consumos en el período.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}
