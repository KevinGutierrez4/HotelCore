import { useEffect } from 'react'
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth, useLive } from './store'
import { CATEGORIA_ROL_SERVICIOS, ROLES, ROLES_SERVICIOS } from './utils'

/**
 * Conexión WebSocket (SignalR) con /hubs/hotel.
 * Cada evento refresca los datos en pantalla sin recargar y alimenta la campana de notificaciones.
 */
export function useRealtime() {
  const token = useAuth((s) => s.token)
  const rol = useAuth((s) => s.usuario?.rol)
  const qc = useQueryClient()

  useEffect(() => {
    if (!token || rol === ROLES.huesped) return
    const { setEstado, agregar, marcarCambio } = useLive.getState()

    const conn = new HubConnectionBuilder()
      .withUrl('/hubs/hotel', { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build()

    let timer
    const refrescar = () => {
      clearTimeout(timer)
      timer = setTimeout(() => qc.invalidateQueries(), 250)
    }
    const esPersonal = rol === ROLES.admin || rol === ROLES.recepcion
    const esLimpieza = rol === ROLES.limpieza || rol === ROLES.admin
    const esServicios = ROLES_SERVICIOS.includes(rol)
    const categoriaServicios = CATEGORIA_ROL_SERVICIOS[rol]

    conn.on('HabitacionActualizada', (e) => {
      marcarCambio(e.idHabitacion)
      agregar({ tipo: 'habitacion', titulo: e.mensaje || `Habitación ${e.nroHabitacion}: ${e.estado}`, estado: e.estado })
      if (esPersonal && e.estado === 'Disponible')
        toast.success(`Habitación ${e.nroHabitacion} lista`, { description: 'Limpieza la marcó como disponible.' })
      refrescar()
    })
    conn.on('NuevaTareaLimpieza', (e) => {
      agregar({ tipo: 'tarea', titulo: `Nueva tarea de ${e.tipoTarea.toLowerCase()} · Hab. ${e.nroHabitacion}`, estado: e.prioridad })
      if (esLimpieza)
        toast(`🧹 Nueva tarea: habitación ${e.nroHabitacion}`, {
          description: e.prioridad === 'Alta' ? 'Prioridad ALTA · hay llegada hoy' : e.tipoTarea,
        })
      refrescar()
    })
    conn.on('TareaActualizada', (e) => {
      agregar({ tipo: 'tarea', titulo: `Hab. ${e.nroHabitacion}: tarea ${e.estado.toLowerCase()}` })
      refrescar()
    })
    conn.on('ReservaActualizada', (e) => {
      agregar({ tipo: 'reserva', titulo: e.mensaje, estado: e.estado })
      if (esPersonal && e.mensaje?.includes('Portal web'))
        toast.info('Nueva reserva desde el portal web', { description: e.mensaje })
      refrescar()
    })
    conn.on('SolicitudServicioActualizada', (e) => {
      const corresponde = !categoriaServicios || categoriaServicios === e.categoria
      if (corresponde) {
        agregar({ tipo: 'servicio', titulo: e.mensaje, estado: e.estado })
        if (esServicios && e.estado === 'Pendiente')
          toast.info('Nuevo pedido en tu categoría', { description: e.mensaje })
      }
      refrescar()
    })
    conn.on('PagoRegistrado', (e) => {
      agregar({ tipo: 'pago', titulo: e.mensaje })
      refrescar()
    })

    conn.onreconnecting(() => setEstado('reconectando'))
    conn.onreconnected(() => { setEstado('conectado'); refrescar() })
    conn.onclose(() => setEstado('desconectado'))

    let activo = true
    setEstado('conectando')
    // Se difiere el inicio para que el doble montaje de React (StrictMode) no corte la negociación
    const arranque = setTimeout(() => {
      conn.start().then(() => activo && setEstado('conectado')).catch(() => activo && setEstado('desconectado'))
    }, 0)

    return () => {
      activo = false
      clearTimeout(arranque)
      clearTimeout(timer)
      conn.stop()
    }
  }, [token, rol, qc])
}
