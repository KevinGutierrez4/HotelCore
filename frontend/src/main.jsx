import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import App from './App'
import { useTema, aplicarTema } from './lib/store'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } },
})

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => aplicarTema(useTema.getState().tema))

function Notificador() {
  const tema = useTema((s) => s.tema)
  return <Toaster position="top-right" richColors closeButton theme={tema === 'oscuro' ? 'dark' : tema === 'claro' ? 'light' : 'system'} />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Notificador />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
