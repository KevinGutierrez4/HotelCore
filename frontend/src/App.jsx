import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout, { RutaProtegida } from './components/AppLayout'
import PortalLayout from './components/PortalLayout'
import { ROLES, ROLES_SERVICIOS } from './lib/utils'
import { Spinner } from './components/ui'

const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Tablero = lazy(() => import('./pages/Tablero'))
const GestionHabitaciones = lazy(() => import('./pages/GestionHabitaciones'))
const Reservas = lazy(() => import('./pages/Reservas'))
const NuevaReserva = lazy(() => import('./pages/NuevaReserva'))
const Operaciones = lazy(() => import('./pages/Operaciones'))
const Huespedes = lazy(() => import('./pages/Huespedes'))
const Servicios = lazy(() => import('./pages/Servicios'))
const ServiciosCliente = lazy(() => import('./pages/portal/ServiciosCliente'))
const PedidosServicios = lazy(() => import('./pages/PedidosServicios'))
const Pagos = lazy(() => import('./pages/Pagos'))
const Limpieza = lazy(() => import('./pages/Limpieza'))
const Usuarios = lazy(() => import('./pages/Usuarios'))
const Reportes = lazy(() => import('./pages/Reportes'))

const Inicio = lazy(() => import('./pages/portal/Inicio'))
const Buscar = lazy(() => import('./pages/portal/Buscar'))
const Ingresar = lazy(() => import('./pages/portal/Ingresar'))
const MisReservas = lazy(() => import('./pages/portal/MisReservas'))

const { admin: A, recepcion: R, limpieza: L, huesped: H } = ROLES

/** Las 12 vistas del personal (rutas protegidas por rol) + el portal público del huésped. */
export default function App() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner className="size-8" /></div>}>
    <Routes>
      {/* ── Portal público del huésped ── */}
      <Route element={<PortalLayout />}>
        <Route index element={<Inicio />} />
        <Route path="portal/buscar" element={<Buscar />} />
        <Route path="portal/ingresar" element={<Ingresar />} />
        <Route path="portal/servicios" element={<RutaProtegida roles={[H]}><ServiciosCliente /></RutaProtegida>} />
        <Route path="portal/mis-reservas" element={<RutaProtegida roles={[H]}><MisReservas /></RutaProtegida>} />
      </Route>

      {/* 1. Inicio de sesión del personal */}
      <Route path="login" element={<Login />} />

      {/* ── Sistema interno ── */}
      <Route element={<RutaProtegida roles={[A, R, L, ...ROLES_SERVICIOS]}><AppLayout /></RutaProtegida>}>
        <Route path="dashboard" element={<RutaProtegida roles={[A, R]}><Dashboard /></RutaProtegida>} />
        <Route path="habitaciones/tablero" element={<RutaProtegida roles={[A, R]}><Tablero /></RutaProtegida>} />
        <Route path="habitaciones/gestion" element={<RutaProtegida roles={[A]}><GestionHabitaciones /></RutaProtegida>} />
        <Route path="reservas" element={<RutaProtegida roles={[A, R]}><Reservas /></RutaProtegida>} />
        <Route path="reservas/nueva" element={<RutaProtegida roles={[A, R]}><NuevaReserva /></RutaProtegida>} />
        <Route path="recepcion/operaciones" element={<RutaProtegida roles={[A, R]}><Operaciones /></RutaProtegida>} />
        <Route path="huespedes" element={<RutaProtegida roles={[A, R]}><Huespedes /></RutaProtegida>} />
        <Route path="servicios" element={<RutaProtegida roles={[A, R]}><Servicios /></RutaProtegida>} />
        <Route path="servicios/pedidos" element={<RutaProtegida roles={[A, R, ...ROLES_SERVICIOS]}><PedidosServicios /></RutaProtegida>} />
        <Route path="consumos" element={<RutaProtegida roles={[A, R]}><Servicios inicial="consumos" /></RutaProtegida>} />
        <Route path="pagos" element={<RutaProtegida roles={[A, R]}><Pagos /></RutaProtegida>} />
        <Route path="limpieza" element={<RutaProtegida roles={[A, L]}><Limpieza /></RutaProtegida>} />
        <Route path="usuarios" element={<RutaProtegida roles={[A]}><Usuarios /></RutaProtegida>} />
        <Route path="reportes" element={<RutaProtegida roles={[A]}><Reportes /></RutaProtegida>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
