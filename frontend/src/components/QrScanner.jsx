import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { CameraOff, Loader2 } from 'lucide-react'

/** Lector de códigos QR con la cámara del navegador (html5-qrcode). Requiere localhost o HTTPS. */
export default function QrScanner({ onLeer, activo }) {
  const id = 'qr-' + useId().replace(/:/g, '')
  const onLeerActual = useRef(onLeer)
  const procesado = useRef(false)
  const [estado, setEstado] = useState('apagado')
  const [error, setError] = useState('')

  useEffect(() => { onLeerActual.current = onLeer }, [onLeer])

  useEffect(() => {
    if (!activo) {
      setEstado('apagado')
      setError('')
      return
    }
    let cancelado = false
    const qr = new Html5Qrcode(id, { verbose: false })
    procesado.current = false
    setEstado('iniciando')
    qr.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1.333 },
      (texto) => {
        if (procesado.current || cancelado) return
        procesado.current = true
        navigator.vibrate?.(60)
        onLeerActual.current(texto.trim())
      }, () => {})
      .then(async () => {
        if (cancelado) {
          if (qr.isScanning) await qr.stop()
          await qr.clear().catch(() => {})
          return
        }
        setEstado('leyendo')
      })
      .catch((e) => {
        if (cancelado) return
        setEstado('error')
        setError(String(e).includes('NotAllowed') ? 'Permiso de cámara denegado.' : 'No se encontró una cámara disponible.')
      })
    return () => {
      cancelado = true
      if (qr.isScanning) qr.stop().then(() => qr.clear()).catch(() => {})
    }
  }, [activo, id])

  return (
    <div className="relative mx-auto aspect-[4/3] max-h-80 overflow-hidden rounded-2xl bg-zinc-950">
      <div id={id} className="size-full [&_video]:size-full [&_video]:object-cover" />
      {estado === 'apagado' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white/70">
          <CameraOff className="size-8" />
          <p className="text-sm">Cámara apagada</p>
          <p className="text-xs text-white/50">Activa el interruptor para escanear un código QR.</p>
        </div>
      )}
      {estado === 'leyendo' && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="relative size-56">
            {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
              <span key={c} className={`absolute size-10 border-white ${c}`} />
            ))}
            <span className="absolute inset-x-4 top-1/2 h-0.5 animate-pulse bg-brand-400 shadow-[0_0_20px_4px_rgb(129_140_248/0.7)]" />
          </div>
        </div>
      )}
      {estado === 'iniciando' && <div className="absolute inset-0 grid place-items-center text-white/70"><Loader2 className="size-7 animate-spin" /></div>}
      {estado === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white/80">
          <CameraOff className="size-8" /><p className="text-sm">{error}</p><p className="text-xs text-white/50">Puede escribir el código manualmente.</p>
        </div>
      )}
    </div>
  )
}
