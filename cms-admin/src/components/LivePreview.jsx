import { useEffect, useRef, useState } from 'react'
import { getPreviewTicket } from '../api/documents'
import { readMedia } from '../api/media'

const imageMarker = /<img data-cms-media="([0-9a-f-]{36})"/g
const asDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(blob)
})

async function loadImages(html, cache, signal) {
  const ids = [...new Set(Array.from(html.matchAll(imageMarker), (match) => match[1]))].slice(0, 24)
  const images = new Map()
  let available = 24 * 1024 * 1024
  for (const id of ids) {
    try {
      if (signal.aborted) break
      let image = cache.get(id)
      if (!image) {
        const blob = await readMedia(id, signal)
        if (blob.size > available) continue
        image = { size: blob.size, url: await asDataUrl(blob) }
      }
      if (image.size > available) continue
      available -= image.size
      images.set(id, image)
    } catch { /* La vista mantiene el texto alternativo si el archivo no está disponible. */ }
  }
  return {
    images,
    html: html.replace(imageMarker, (marker, id) => images.has(id) ? marker + ' src="' + images.get(id).url + '"' : marker),
    incomplete: Array.from(html.matchAll(imageMarker)).some((match) => !images.has(match[1])),
  }
}

function usePreview(documentId, snapshot) {
  const latest = useRef(snapshot)
  const sender = useRef(null)
  const [view, setView] = useState({ status: 'Conectando…', html: '', timestamp: '' })
  useEffect(() => {
    latest.current = snapshot
    const timer = setTimeout(() => sender.current?.('delta'), 300)
    return () => clearTimeout(timer)
  }, [snapshot])

  useEffect(() => {
    let closed = false
    let socket, timer, heartbeat, session, seq, attempt = 0
    let imageRequest
    let imageCache = new Map()
    function send(type) {
      if (socket?.readyState !== WebSocket.OPEN || !session) return
      const frame = JSON.stringify({ type, session_id: session, seq: ++seq, ...latest.current })
      if (new TextEncoder().encode(frame).length > 65_536) {
        setView((prior) => ({ ...prior, status: 'El lienzo supera el límite de previsualización.' }))
        return
      }
      socket.send(frame)
    }
    function retry() {
      clearTimeout(heartbeat)
      if (closed) return
      setView((prior) => ({ ...prior, status: attempt >= 5 ? 'Conexión interrumpida. Vuelve a abrir la vista previa.'
        : 'Conexión interrumpida. Reconectando…' }))
      if (attempt < 5) timer = setTimeout(connect, 500 * 2 ** attempt++)
    }
    function watch() {
      clearTimeout(heartbeat)
      heartbeat = setTimeout(() => socket?.close(), 65_000)
    }
    async function connect() {
      session = null
      seq = 0
      try {
        const ticket = await getPreviewTicket(documentId)
        if (closed) return
        socket = new WebSocket(ticket.websocket_url)
        socket.onopen = () => {
          if (closed) return
          socket.send(JSON.stringify({ type: 'authorize', ticket: ticket.ticket }))
          watch()
        }
        socket.onmessage = async ({ data }) => {
          if (closed) return
          let message
          try { message = JSON.parse(data) } catch { socket.close(); return }
          watch()
          if (message.type === 'ready') {
            session = message.session_id
            send('sync')
          } else if (message.session_id === session) {
            if (message.type === 'heartbeat') socket.send(JSON.stringify({ type: 'pong', session_id: session }))
            if (message.type === 'resync') {
              seq = Math.max(seq, message.last_seq)
              send('sync')
            }
            if (message.type === 'render' && message.seq === seq) {
              attempt = 0
              imageRequest?.abort()
              const controller = new AbortController()
              imageRequest = controller
              const render = await loadImages(message.rendered_preview_payload, imageCache, controller.signal)
              if (closed || controller.signal.aborted || message.session_id !== session || message.seq !== seq) return
              imageCache = render.images
              setView({ status: render.incomplete ? 'Vista previa sincronizada · faltan algunas imágenes' : 'Vista previa sincronizada',
                html: render.html, timestamp: message.sync_timestamp })
            }
          }
        }
        socket.onclose = retry
      } catch (error) {
        if (closed) return
        if ([401, 403, 404, 409, 503].includes(error.status)) {
          setView((prior) => ({ ...prior, status: 'Vista previa no disponible para este documento o entorno.' }))
        } else retry()
      }
    }
    sender.current = send
    connect()
    return () => {
      closed = true
      sender.current = null
      clearTimeout(heartbeat)
      clearTimeout(timer)
      imageRequest?.abort()
      socket?.close()
    }
  }, [documentId])
  return view
}

export function LivePreview({ documentId, snapshot }) {
  const { html, status, timestamp } = usePreview(documentId, snapshot)
  return <section className="panel preview-panel" aria-label="Previsualización">
    <div className="panel-heading editor-row"><h2>Previsualización</h2>
    </div>
    <p role="status">{status} {timestamp && <time dateTime={timestamp}>{new Date(timestamp).toLocaleTimeString()}</time>}</p>
    {html && <iframe title="Vista previa del documento" sandbox="" referrerPolicy="no-referrer" srcDoc={html} />}
  </section>
}
