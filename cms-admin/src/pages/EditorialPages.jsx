import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDocuments } from '../api/documents'
import { getOperation, getOperations, getProjects, retryOperation } from '../api/editorial'
import { ErrorNotice } from '../components/ErrorNotice'
import { StatusBadge } from '../components/StatusBadge'
import { useApiData } from '../hooks/useApiData'
import { inProject, useProject } from '../utils/projects'

const deliveryLabel = {
  LIVE: 'Entrega confirmada', WITHDRAWN: 'Retiro confirmado', FAILED: 'Falló la entrega',
  SUPERSEDED: 'Sustituida por una revisión posterior',
}

function operationLabel(item) {
  if (item.delivery_state !== 'PENDING') return deliveryLabel[item.delivery_state] || item.delivery_state
  if (item.build_state === 'RUNNING') return 'Generando el sitio con Quarto…'
  if (item.build_state === 'SUCCEEDED') return 'Verificación y activación pendientes'
  return item.action === 'withdraw' ? 'Retiro en cola' : 'Compilación en cola'
}

const failures = {
  generator_http_422: 'El generador rechazó el contenido de la revisión. La última entrega válida sigue en línea.',
  generator_build_failed: 'El generador no pudo compilar la revisión. La última entrega válida sigue en línea.',
  generator_timeout: 'El generador no respondió a tiempo.',
}

export function OperationStatus({ id, initial = null }) {
  const [activeId, setActiveId] = useState(id)
  const [result, setResult] = useState(initial)
  const [unavailable, setUnavailable] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')
  const [monitor, setMonitor] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    let active = true
    let timer
    let request
    const deadline = Date.now() + 180_000
    let failuresInRow = 0
    async function update() {
      let next
      request = new AbortController()
      const requestTimeout = setTimeout(() => request.abort(), 8000)
      try {
        next = await getOperation(activeId, request.signal)
        failuresInRow = 0
        if (active) { setResult(next); setUnavailable(false) }
      } catch (error) {
        failuresInRow += 1
        if (active) setUnavailable(true)
        if ([401, 403, 404].includes(error.status)) {
          if (active) setPaused(true)
          return
        }
      } finally {
        clearTimeout(requestTimeout)
      }
      if (!active || (next && next.delivery_state !== 'PENDING')) return
      if (Date.now() >= deadline) {
        setPaused(true)
      } else {
        timer = setTimeout(update, Math.min(12000, 1500 * 2 ** failuresInRow))
      }
    }
    update()
    return () => { active = false; clearTimeout(timer); request?.abort() }
  }, [activeId, monitor])
  async function retry() {
    setRetrying(true)
    setRetryError('')
    try {
      const next = await retryOperation(result.operation_id)
      setResult(next)
      setActiveId(next.operation_id)
      setPaused(false)
    } catch (error) {
      setRetryError(error.status === 409
        ? 'Ya hay una revisión posterior. Vuelve a abrir el documento para consultar la entrega actual.'
        : 'El reintento no se confirmó. Consulta la entrega antes de intentarlo de nuevo.')
    } finally {
      setRetrying(false)
    }
  }
  return <div className="operation-status" data-delivery={result?.delivery_state}>
    <div role="status">
    {paused ? 'Seguimiento en pausa. La operación puede continuar en el servidor.'
      : unavailable ? 'Consulta temporalmente no disponible. Volveremos a intentarlo.'
        : result ? operationLabel(result) : 'Consultando entrega…'}
    {result && <small>Revisión pública {result.public_revision || 'sin entregar'}</small>}
    {result?.delivery_seconds != null && <small> · {result.delivery_seconds} s desde la aceptación</small>}
    {result?.delivery_state === 'FAILED' && <p>{failures[result.error_code] ||
      'La entrega falló. La versión pública anterior se conserva si ya existía.'}</p>}
    </div>
    {paused && <button className="secondary-button" type="button" onClick={() => {
      setPaused(false)
      setMonitor((value) => value + 1)
    }}>Consultar entrega</button>}
    {result?.retry_available && <button className="secondary-button" type="button" disabled={retrying}
      onClick={retry}>{retrying ? 'Reintentando…' : 'Reintentar entrega'}</button>}
    {retryError && <small role="alert">{retryError}</small>}
  </div>
}

export function ProjectsPage() {
  const { loading, error, data } = useApiData(getProjects)
  return <>
    <div className="page-heading"><h1>Sitios administrados</h1><p>Selecciona el sitio que deseas administrar.</p></div>
    {loading ? <p role="status">Cargando sitios…</p> : error ? <ErrorNotice message="No fue posible consultar los sitios." />
      : <div className="projects-grid">{data.map((item) => <article className="panel editor-card" key={item.site_key}>
        <h2>{item.name}</h2><p>{item.proposed_public_path}</p>
        <div className="row-actions"><Link className="primary-button button-link" to={inProject('/contenido/nuevo', item.site_key)}>
          {item.allowed_content_types.includes('POST') ? 'Crear artículo' : 'Abrir landing'}
        </Link>
        {item.site_key === 'personal-blog' && <Link to="/contenido/nuevo?project=personal-blog&kind=project">Crear proyecto</Link>}
        <Link to={inProject('/contenido', item.site_key)}>Ver contenido</Link></div>
      </article>)}</div>}
  </>
}

export function ReviewsPage() {
  const project = useProject()
  const load = useCallback(() => getDocuments({ site_key: project, status: 'EN_REVISION' }), [project])
  const { loading, error, data } = useApiData(load)
  return <>
    <div className="page-heading"><h1>Revisiones</h1><p>Documentos en revisión editorial.</p></div>
    {loading ? <p role="status">Cargando revisiones…</p> : error ? <ErrorNotice message="No fue posible consultar las revisiones." />
      : <ul className="recent-list panel">{data.length ? data.map((doc) => <li key={doc.document_id}>
        <Link to={inProject(`/contenido/${doc.document_id}`, project)}>{doc.title}</Link><StatusBadge status={doc.status} />
      </li>) : <li>Sin documentos en revisión.</li>}</ul>}
  </>
}

export function PublicationsPage() {
  const project = useProject()
  const load = useCallback(() => getOperations(project), [project])
  const { loading, error, data } = useApiData(load)
  return <>
    <div className="page-heading"><h1>Publicaciones</h1><p>Historial de compilación y entrega del destino público.</p></div>
    {loading ? <p role="status">Cargando publicaciones…</p> : error ? <ErrorNotice message="No fue posible consultar las publicaciones." />
      : <ul className="recent-list panel">{data.length ? data.map((item) => <li key={item.operation_id}>
        <div><Link to={inProject(`/contenido/${item.document_id}`, project)}>{item.title}</Link>
          <span>{item.site_key} · revisión {item.manifest_revision}</span><StatusBadge status={item.editorial_status} /></div>
        {item.delivery_state === 'PENDING' || item.delivery_state === 'FAILED' && item === data[0]
          ? <OperationStatus id={item.operation_id} initial={item} />
          : <div><strong>{operationLabel(item)}</strong></div>}
      </li>) : <li>Sin operaciones de entrega.</li>}</ul>}
  </>
}
