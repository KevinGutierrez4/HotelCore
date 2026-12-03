import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Sesión del usuario (token JWT + datos básicos), persistida en localStorage. */
export const useAuth = create(
  persist(
    (set) => ({
      token: null,
      usuario: null,
      expira: null,
      iniciar: ({ token, usuario, expira }) => set({ token, usuario, expira }),
      cerrar: () => set({ token: null, usuario: null, expira: null }),
    }),
    { name: 'hotelcore-sesion' },
  ),
)

/** Tema claro / oscuro / sistema. */
export const useTema = create(
  persist(
    (set) => ({
      tema: 'sistema',
      setTema: (tema) => {
        set({ tema })
        aplicarTema(tema)
      },
    }),
    { name: 'hotelcore-tema' },
  ),
)

export function aplicarTema(tema) {
  const oscuro = tema === 'oscuro' || (tema === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', oscuro)
}

/** Estado de la conexión en tiempo real y feed de eventos para la campana de notificaciones. */
export const useLive = create((set) => ({
  estado: 'desconectado',
  eventos: [],
  noLeidos: 0,
  cambios: {}, // idHabitacion -> timestamp (para animar la tarjeta que cambió)
  setEstado: (estado) => set({ estado }),
  agregar: (ev) =>
    set((s) => ({
      eventos: [{ ...ev, id: crypto.randomUUID(), fecha: new Date() }, ...s.eventos].slice(0, 30),
      noLeidos: s.noLeidos + 1,
    })),
  marcarCambio: (idHabitacion) => set((s) => ({ cambios: { ...s.cambios, [idHabitacion]: Date.now() } })),
  leer: () => set({ noLeidos: 0 }),
}))

/** Estado de UI global (sidebar plegado, paleta de comandos). */
export const useUI = create(
  persist(
    (set) => ({
      plegado: false,
      paleta: false,
      togglePlegado: () => set((s) => ({ plegado: !s.plegado })),
      setPaleta: (paleta) => set({ paleta }),
    }),
    { name: 'hotelcore-ui', partialize: (s) => ({ plegado: s.plegado }) },
  ),
)
