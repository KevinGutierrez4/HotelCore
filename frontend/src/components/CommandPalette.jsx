import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import { AnimatePresence, motion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, User, Moon, Search, CornerDownLeft } from 'lucide-react'
import { get } from '../lib/api'
import { useAuth, useTema, useUI } from '../lib/store'
import { fecha, ROLES_SERVICIOS } from '../lib/utils'
import { NAV } from '../lib/nav'
import { EstadoRes } from './ui'

/** Paleta de comandos (Ctrl+K): navegar y buscar reservas/huéspedes desde cualquier pantalla. */
export default function CommandPalette() {
  const { paleta, setPaleta } = useUI()
  const rol = useAuth((s) => s.usuario?.rol)
  const { tema, setTema } = useTema()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 220); return () => clearTimeout(t) }, [q])
  useEffect(() => { if (!paleta) setQ('') }, [paleta])

  // El personal de servicios solo necesita navegar a la cola de pedidos; no tiene
  // permisos para consultar reservas o huéspedes desde los endpoints administrativos.
  const puedeBuscar = debounced.length >= 2 && rol !== 'Limpieza' && !ROLES_SERVICIOS.includes(rol)
  const { data: reservas = [] } = useQuery({ queryKey: ['cmd-reservas', debounced], queryFn: () => get('/reservas', { q: debounced, max: 6 }), enabled: puedeBuscar })
  const { data: huespedes = [] } = useQuery({ queryKey: ['cmd-huespedes', debounced], queryFn: () => get('/huespedes', { q: debounced }), enabled: puedeBuscar })

  const ir = (to) => { setPaleta(false); nav(to) }
  const paginas = NAV.flatMap((g) => g.items).filter((i) => i.roles.includes(rol))
  const item = 'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm aria-selected:bg-brand-50 aria-selected:text-brand-900 dark:aria-selected:bg-brand-500/15 dark:aria-selected:text-white'

  return (
    <AnimatePresence>
      {paleta && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <motion.div className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm" onClick={() => setPaleta(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div initial={{ opacity: 0, scale: 0.97, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}
            className="card relative w-full max-w-xl overflow-hidden shadow-2xl dark:bg-zinc-900">
            <Command shouldFilter={false} onKeyDown={(e) => e.key === 'Escape' && setPaleta(false)} loop>
              <div className="flex items-center gap-3 border-b border-zinc-100 px-4 dark:border-white/5">
                <Search className="size-5 text-zinc-400" />
                <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Escriba un código HC-…, nombre, CI o número de habitación"
                  className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-400" />
                <kbd className="rounded-md border border-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-500 dark:border-white/10">ESC</kbd>
              </div>
              <Command.List className="max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="py-10 text-center text-sm muted">Sin resultados para “{q}”.</Command.Empty>

                {reservas.length > 0 && (
                  <Command.Group heading="Reservas" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-400 [&_[cmdk-group-heading]]:uppercase">
                    {reservas.map((r) => (
                      <Command.Item key={r.idReserva} value={`r-${r.idReserva}`} onSelect={() => ir(`/reservas?id=${r.idReserva}`)} className={item}>
                        <CalendarDays className="size-4 text-zinc-400" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{r.huesped.nombreCompleto} · Hab. {r.habitaciones.map((h) => h.nroHabitacion).join(', ')}</div>
                          <div className="text-xs muted">{r.codigoQR} · {fecha(r.fechaEntrada, 'dd MMM')} → {fecha(r.fechaSalida, 'dd MMM')}</div>
                        </div>
                        <EstadoRes estado={r.estado} />
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {huespedes.length > 0 && (
                  <Command.Group heading="Huéspedes" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-400 [&_[cmdk-group-heading]]:uppercase">
                    {huespedes.slice(0, 5).map((h) => (
                      <Command.Item key={h.idHuesped} value={`h-${h.idHuesped}`} onSelect={() => ir(`/huespedes?id=${h.idHuesped}`)} className={item}>
                        <User className="size-4 text-zinc-400" />
                        <div className="flex-1"><div className="font-medium">{h.nombreCompleto}</div><div className="text-xs muted">CI {h.documentoIdentidad} · {h.nacionalidad}</div></div>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                <Command.Group heading="Ir a" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-zinc-400 [&_[cmdk-group-heading]]:uppercase">
                  {paginas.filter((p) => !q || p.etiqueta.toLowerCase().includes(q.toLowerCase())).map((p) => (
                    <Command.Item key={p.to} value={p.to} onSelect={() => ir(p.to)} className={item}>
                      <p.icono className="size-4 text-zinc-400" />
                      <span className="flex-1">{p.etiqueta}</span>
                      <CornerDownLeft className="size-3.5 text-zinc-300" />
                    </Command.Item>
                  ))}
                  {(!q || 'tema oscuro claro'.includes(q.toLowerCase())) && (
                    <Command.Item value="tema" onSelect={() => setTema(tema === 'oscuro' ? 'claro' : 'oscuro')} className={item}>
                      <Moon className="size-4 text-zinc-400" /> Cambiar tema claro / oscuro
                    </Command.Item>
                  )}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
