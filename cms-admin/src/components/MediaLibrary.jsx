import { useEffect, useRef, useState } from 'react'
import { getMedia, readMedia, retireMedia, uploadMedia } from '../api/media'

const projects = {
  'personal-landing': 'Portafolio',
  'personal-blog': 'Blog personal',
  'cms-product': 'Producto CMS',
}

export function PrivateImage({ id, alt, ...props }) {
  const [source, setSource] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    let url
    readMedia(id, controller.signal).then((blob) => {
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob)
        setSource(url)
      }
    }).catch(() => {
      if (!controller.signal.aborted) setSource('')
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return source ? <img {...props} src={source} alt={alt} /> : <span className="media-placeholder">Imagen no disponible</span>
}

export function MediaLibrary({ project, onSelect }) {
  const [filter, setFilter] = useState(project || '')
  const [uploadProject, setUploadProject] = useState(project || 'personal-blog')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const input = useRef(null)
  const request = useRef(0)

  useEffect(() => {
    const turn = ++request.current
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const batch = await getMedia({ project: filter, q: query.trim() })
        if (cancelled || request.current !== turn) return
        setItems(batch)
        setMore(batch.length === 24)
        setError('')
      } catch {
        if (!cancelled && request.current === turn) setError('No fue posible consultar la biblioteca.')
      } finally {
        if (!cancelled && request.current === turn) setLoading(false)
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      cancelled = true
    }
  }, [filter, query, refresh])

  async function loadMore() {
    const turn = request.current
    setLoading(true)
    try {
      const batch = await getMedia({ project: filter, q: query.trim(), before: items.at(-1).media_id })
      if (request.current !== turn) return
      setItems(items.concat(batch))
      setMore(batch.length === 24)
    } catch {
      if (request.current === turn) setError('No se pudo cargar la siguiente página.')
    } finally {
      if (request.current === turn) setLoading(false)
    }
  }

  async function add(file) {
    if (!file || uploading) return
    setError('')
    setMessage('')
    if (file.size > 10 * 1024 * 1024) {
      setError('La imagen supera 10 MiB.')
      return
    }
    setUploading(true)
    try {
      const asset = await uploadMedia(file, uploadProject)
      setFilter(uploadProject)
      setQuery('')
      setRefresh((value) => value + 1)
      setPreview(asset)
      setMessage('Imagen cargada.')
    } catch (failure) {
      setError(failure.status === 422 ? 'Comprueba el formato y las dimensiones de la imagen.' : 'No se pudo cargar la imagen.')
    } finally {
      setUploading(false)
    }
  }

  async function retire(asset) {
    if (!window.confirm('¿Retirar esta imagen de la biblioteca?')) return
    try {
      await retireMedia(asset.media_id)
      setPreview(null)
      setRefresh((value) => value + 1)
      setMessage('Imagen retirada.')
    } catch (failure) {
      setError(failure.status === 409 ? 'La imagen está protegida por su historial editorial.' : 'No se pudo retirar la imagen.')
    }
  }

  return <div className="media-library">
    <div className="media-upload" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault()
      void add(event.dataTransfer.files[0])
    }}>
      <div><strong>Arrastra una imagen aquí</strong><p>JPEG, PNG o WebP · hasta 10 MiB</p></div>
      <label>Proyecto de la carga<select value={uploadProject} onChange={(event) => setUploadProject(event.target.value)}>
        {Object.entries(projects).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></label>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
        void add(event.target.files[0])
        event.target.value = ''
      }} />
      <button type="button" className="primary-button" disabled={uploading} onClick={() => input.current?.click()}>
        {uploading ? 'Cargando…' : 'Subir imagen'}
      </button>
    </div>
    <div className="media-filters">
      <label>Buscar imágenes<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120} /></label>
      <label>Filtrar por proyecto<select value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="">Todos</option>
        {Object.entries(projects).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></label>
    </div>
    {error && <p role="alert" className="error-notice">{error}</p>}
    {message && <p role="status">{message}</p>}
    {preview && <section className="panel media-detail" aria-label="Vista previa del recurso">
      <PrivateImage key={preview.media_id} id={preview.media_id} alt={preview.name} />
      <div><strong>{preview.name}</strong><p>{projects[preview.site_key]} · {preview.width} × {preview.height} px</p>
        <div className="row-actions">
          {onSelect ? <button type="button" className="primary-button" onClick={() => onSelect(preview)}>Usar imagen</button>
            : <button type="button" className="secondary-button" onClick={() => void retire(preview)}>Retirar imagen</button>}
          <button type="button" className="secondary-button" onClick={() => setPreview(null)}>Cerrar vista</button>
        </div>
      </div>
    </section>}
    {loading && <p role="status">Cargando biblioteca…</p>}
    {!loading && !items.length && !error && <p className="empty-state">No hay imágenes para este filtro.</p>}
    <ul className="media-grid" role="list">{items.map((asset) => <li key={asset.media_id}>
      <button type="button" className="media-card" onClick={() => setPreview(asset)} aria-pressed={preview?.media_id === asset.media_id}>
        <PrivateImage id={asset.media_id} alt="" loading="lazy" />
        <span><strong>{asset.name}</strong><small>{projects[asset.site_key]}</small></span>
      </button>
    </li>)}</ul>
    {more && <button type="button" className="secondary-button" onClick={() => void loadMore()} disabled={loading}>Cargar más</button>}
  </div>
}

export function MediaPicker({ project, onClose, onSelect }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  return <dialog ref={dialog} className="media-dialog" onClose={onClose} aria-labelledby="media-picker-title">
    <div className="media-dialog-heading">
      <h2 id="media-picker-title">Seleccionar imagen</h2>
      <button type="button" className="secondary-button" onClick={() => dialog.current.close()}>Cerrar</button>
    </div>
    <MediaLibrary project={project} onSelect={onSelect} />
  </dialog>
}
