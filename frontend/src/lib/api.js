import axios from 'axios'
import { useAuth } from './store'

/** Cliente HTTP: agrega el JWT y normaliza los mensajes de error del backend. */
export const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const res = error.response
    let data = res?.data
    if (data instanceof Blob) {
      try { data = JSON.parse(await data.text()) } catch { data = null }
    }
    let mensaje = data?.detail || data?.title || error.message
    if (data?.errors) mensaje = Object.values(data.errors).flat().join(' · ')
    if (!res) mensaje = 'No se pudo conectar con el servidor. ¿Está ejecutándose la API?'
    if (res?.status === 403 && !data?.detail) mensaje = 'No tiene permisos para esta acción.'

    // Token vencido o inválido → cerrar sesión
    if (res?.status === 401 && !error.config.url.includes('/auth/login')) {
      useAuth.getState().cerrar()
      if (!location.pathname.startsWith('/login') && !location.pathname.startsWith('/portal'))
        location.href = '/login?expirada=1'
    }
    error.mensaje = mensaje
    return Promise.reject(error)
  },
)

export const mensajeError = (e) => e?.mensaje || e?.message || 'Ocurrió un error'

/** Descarga un archivo (PDF) protegido por JWT. */
export async function descargar(url, nombre) {
  const r = await api.get(url, { responseType: 'blob' })
  const href = URL.createObjectURL(r.data)
  const a = document.createElement('a')
  a.href = href
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}

/** Abre un PDF protegido en una pestaña nueva. */
export async function abrirPdf(url) {
  const ventana = window.open('', '_blank')
  const r = await api.get(url, { responseType: 'blob' })
  const href = URL.createObjectURL(r.data)
  if (ventana) ventana.location.href = href
  else window.location.href = href
}

export const get = (url, params) => api.get(url, { params }).then((r) => r.data)
export const post = (url, body) => api.post(url, body ?? {}).then((r) => r.data)
export const put = (url, body) => api.put(url, body).then((r) => r.data)
export const patch = (url, body, params) => api.patch(url, body ?? {}, { params }).then((r) => r.data)
export const del = (url) => api.delete(url).then((r) => r.data)
