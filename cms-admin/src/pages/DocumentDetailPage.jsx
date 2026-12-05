import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { archiveDocument, deleteDocument, getDocument, publishDocument, submitReview } from '../api/documents'
import { ApiError } from '../api/http'
import { getOperations } from '../api/editorial'
import { getTemplates } from '../api/templates'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { AudiencePanel } from '../components/AudiencePanel'
import { ErrorNotice } from '../components/ErrorNotice'
import { Feedback } from '../components/Feedback'
import { StatusBadge } from '../components/StatusBadge'
import { useApiData } from '../hooks/useApiData'
import { missingPublishFields } from '../utils/documentForm'
import { formatDate } from '../utils/format'
import { OperationStatus } from './EditorialPages'
import { inProject, useProject } from '../utils/projects'

function actionError(action, error, contentType) {
  if (error.retryable) return 'La operación no se pudo confirmar. Reintenta la misma acción para recuperar el resultado.'
  if (action === 'review') return 'El Core no aceptó la solicitud de revisión. Comprueba el estado editorial.'
  if (action === 'publish') {
    if (error instanceof ApiError && error.status === 409) return 'No fue posible publicar: el slug o el contenido Quarto ya existe, o cambió el estado.'
    if (error instanceof ApiError && error.status === 422) return 'No fue posible publicar: revisa título, contenido y metadatos obligatorios.'
    if (error instanceof ApiError && error.status === 500) return 'No fue posible publicar el post. El borrador se conservó.'
    return 'No fue posible publicar el documento. Comprueba el estado del borrador.'
  }
  if (action === 'archive' && contentType === 'POST' && error instanceof ApiError && error.status === 500) {
    return 'No fue posible archivar el post. El contenido permanece publicado.'
  }
  if (error instanceof ApiError && error.status === 409) return 'La operación no está permitida para el estado actual.'
  return action === 'delete' ? 'No fue posible eliminar el borrador.' : 'No fue posible archivar el documento.'
}

export function DocumentDetailPage() {
  const { documentId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const project = useProject()
  const load = useCallback(async () => {
    const [document, templates] = await Promise.all([getDocument(documentId), getTemplates()])
    return { document, templates }
  }, [documentId])
  const { loading, data, error } = useApiData(load)
  const [updated, setUpdated] = useState(null)
  const [intent, setIntent] = useState(location.state?.intent || null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [operation, setOperation] = useState(null)
  const document = updated?.document_id === documentId ? updated : data?.document
  const [latest, setLatest] = useState(null)
  const template = data?.templates.find((item) => item.template_id === document?.template_id)
  const review = document?.latest_review
  const waitingReview = document?.status === 'EN_REVISION' && Boolean(document.pending_review_request_id)
  const canPublish = document?.status === 'BORRADOR' || document?.status === 'EN_REVISION'
  useEffect(() => {
    if (!document || canPublish || operation) return
    let active = true
    getOperations('', documentId).then((rows) => {
      if (active) setLatest(rows[0] || null)
    }).catch(() => {})
    return () => { active = false }
  }, [document, documentId, canPublish, operation])

  useEffect(() => {
    if (location.state?.intent) navigate(location.pathname + location.search, { replace: true, state: null })
  }, [location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    if (!waitingReview || busy) return
    let active = true
    const timer = setInterval(async () => {
      try {
        const next = await getDocument(documentId)
        if (active) setUpdated(next)
      } catch { /* Conserva el último estado confirmado hasta la próxima consulta. */ }
    }, 2500)
    return () => { active = false; clearInterval(timer) }
  }, [waitingReview, busy, documentId])

  useEffect(() => {
    if (!intent || !document) return
    const permitted = (canPublish && intent === 'publish') || (document.status === 'BORRADOR' && intent === 'delete') ||
      (document.status === 'PUBLICADO' && intent === 'archive')
    if (!permitted) {
      setIntent(null)
      setFeedback({ tone: 'error', message: 'La acción ya no está disponible para este documento.' })
      return
    }
    if (intent !== 'publish') return
    const missing = missingPublishFields(document, template)
    if (!template || missing.length) {
      setIntent(null)
      setFeedback({ tone: 'error', message: !template
        ? 'No fue posible comprobar la plantilla del documento.'
        : `Antes de publicar completa: ${missing.join(', ')}.` })
    }
  }, [intent, document, template, canPublish])

  function askPublish() {
    const missing = missingPublishFields(document, template)
    if (!template) {
      setFeedback({ tone: 'error', message: 'No fue posible comprobar la plantilla del documento.' })
    } else if (missing.length) {
      setFeedback({ tone: 'error', message: `Antes de publicar completa: ${missing.join(', ')}.` })
    } else {
      setFeedback(null)
      setIntent('publish')
    }
  }

  async function confirmAction() {
    const action = intent
    setBusy(true)
    setFeedback(null)
    try {
      if (action === 'delete') {
        await deleteDocument(documentId)
        navigate('/contenido', { replace: true, state: { flash: 'Borrador eliminado.' } })
        return
      }
      let confirmation
      if (action === 'publish') {
        if (document.pending_review_request_id) confirmation = { pending_review_request_id: document.pending_review_request_id }
        if (review?.findings?.length) confirmation = { review_report_id: review.report_id, override_review_warnings: true }
      }
      const result = action === 'publish' ? await publishDocument(documentId, confirmation) : await archiveDocument(documentId)
      if (result.operation_id) setOperation(result.operation_id)
      setUpdated(result)
      try { setUpdated(await getDocument(documentId)) } catch { /* La aceptación ya refleja el estado editorial. */ }
      let message = 'Documento archivado.'
      if (result.operation_id) {
        message = action === 'publish' ? 'Publicación aceptada. El sitio se está generando.'
          : 'Archivado aceptado. El retiro público se aplicará al activar la revisión.'
      } else if (action === 'publish') {
        message = result.delivery_state === 'PENDING'
          ? 'Publicación registrada.' : 'Post publicado correctamente.'
      } else if (document.content_type === 'POST') {
        message = result.delivery_state === 'PENDING'
          ? 'Post archivado.'
          : 'Post archivado correctamente y retirado del sitio generado.'
      }
      setFeedback({ tone: 'success', message })
    } catch (failure) {
      setFeedback({ tone: 'error', message: actionError(action, failure, document.content_type) })
    } finally {
      setBusy(false)
      setIntent(null)
    }
  }

  async function requestReview() {
    setBusy(true)
    setFeedback(null)
    try {
      const received = await submitReview(documentId)
      setUpdated({ ...document, status: received.status, pending_review_request_id: received.request_id })
      setFeedback({ tone: 'success', message: 'Solicitud de revisión registrada.' })
    } catch (error) {
      setFeedback({ tone: 'error', message: actionError('review', error) })
    } finally { setBusy(false) }
  }

  if (loading) return <p className="page-status" role="status">Cargando documento…</p>
  if (error instanceof ApiError && error.status === 404) return <div className="panel empty-state">Documento no encontrado. <Link to="/contenido">Volver a Contenido</Link></div>
  if (error) return <ErrorNotice message="No fue posible cargar el documento." />

  return <>
    <div className="page-heading">
      <Link className="back-link" to={inProject('/contenido', project)}>← Volver a Contenido</Link>
      <span className="eyebrow">{document.project_details ? 'Proyecto' : document.content_type} · {document.slug}</span>
      <h1>{document.title}</h1>
      <StatusBadge status={document.status} />
    </div>
    {location.state?.flash && <Feedback tone="success">{location.state.flash}</Feedback>}
    {feedback && <Feedback tone={feedback.tone}>{feedback.message}</Feedback>}
    {(operation || latest?.document_id === documentId) && <OperationStatus
      key={operation || latest.operation_id} id={operation || latest.operation_id} initial={operation ? null : latest} />}
    {waitingReview && <p className="operation-status" role="status">Revisión pendiente · Solicitud {document.pending_review_request_id}</p>}
    {review && <section className="panel editor-card" aria-label="Dictamen editorial">
      <h2>Dictamen editorial</h2><p>{formatDate(review.audited_at)}</p>
      {review.findings.length ? <ul>{review.findings.map((finding, index) => <li key={index}>
        <strong>{finding.severity || 'Observación'}</strong> {finding.message || finding.issue}
        {finding.line && <small> · línea {finding.line}</small>}{finding.block_id && <small> · bloque {finding.block_id}</small>}
      </li>)}</ul> : <p>Dictamen recibido sin observaciones.</p>}
    </section>}
    {busy && <p className="page-status" role="status">{intent === 'publish' ? 'Publicando y generando el sitio...'
      : intent === 'archive' && document.content_type === 'POST' ? 'Archivando y actualizando el sitio...' : 'Procesando…'}</p>}
    <section className="panel detail-panel" aria-label="Detalle del documento">
      <dl className="detail-grid">
        <div><dt>Tipo</dt><dd>{document.project_details ? 'Proyecto' : document.content_type}</dd></div>
        <div><dt>Slug</dt><dd>{document.slug}</dd></div>
        <div><dt>Plantilla</dt><dd>{template?.name || (document.historical_source_sha256
          ? 'Artículo histórico importado' : document.template_id)}</dd></div>
        <div><dt>Creado</dt><dd>{formatDate(document.created_at)}</dd></div>
        <div><dt>Actualizado</dt><dd>{formatDate(document.updated_at)}</dd></div>
        <div><dt>Publicado</dt><dd>{formatDate(document.published_at)}</dd></div>
      </dl>
      <h2>Metadatos</h2>
      {Object.keys(document.metadata_values || {}).length === 0 ? <p className="muted">Sin metadatos.</p> : (
        <dl className="metadata-summary">{Object.entries(document.metadata_values)
          .filter(([key]) => !document.historical_source_sha256 || !['image', 'cover_source', 'resources'].includes(key))
          .map(([key, value]) => (
          <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>
        ))}</dl>
      )}
      {document.historical_source_sha256 && <HistoricalResources document={document} />}
      {document.project_details && <>
        <h2>Ficha del proyecto</h2>
        <dl className="metadata-summary">
          {[['description', 'Descripción'], ['technologies', 'Tecnologías'], ['objective', 'Objetivo'],
            ['problem', 'Problemática'], ['solution', 'Solución'], ['results', 'Resultados'],
            ['github', 'Repositorio'], ['demo', 'Demostración']].map(([key, label]) => {
            const value = document.project_details[key]
            return value?.length ? <div key={key}><dt>{label}</dt><dd>{Array.isArray(value) ? value.join(', ') : value}</dd></div> : null
          })}
        </dl>
      </>}
      <h2>Contenido</h2>
      {document.canvas_blocks?.length ? <p className="muted">
        {document.canvas_blocks.length} {document.canvas_blocks.length === 1 ? 'bloque en el lienzo' : 'bloques en el lienzo'}
        {document.cover && ' · Portada seleccionada'}
      </p> : <pre className="content-text">{document.content || 'Sin contenido todavía.'}</pre>}
    </section>
    <div className="detail-actions">
      {(canPublish || document.status === 'PUBLICADO' && document.frozen_template?.allow_published_edit)
        && <Link className="secondary-button button-link" to={inProject(`/contenido/${documentId}/editar`, project)}>Editar</Link>}
      {canPublish && <>
        <button type="button" className="primary-button" onClick={askPublish} disabled={busy}>Publicar</button>
        {document.status === 'BORRADOR' && <>
          <button type="button" className="secondary-button" onClick={requestReview} disabled={busy}>Solicitar revisión</button>
          <button type="button" className="danger-button" onClick={() => setIntent('delete')} disabled={busy}>Eliminar borrador</button>
        </>}
      </>}
      {document.status === 'PUBLICADO' && <button type="button" className="secondary-button"
        onClick={() => setIntent('archive')} disabled={busy}>Archivar</button>}
    </div>
    {document.status === 'ARCHIVADO' && <p className="muted">Archivado: no admite nuevas acciones editoriales.</p>}
    {document.historical_source_sha256 && <AudiencePanel key={documentId} project={document.site_key}
      documents={[document]} documentId={documentId} />}
    {intent && <ConfirmDialog
      title={intent === 'publish' ? 'Publicar documento' : intent === 'archive' && document.content_type === 'POST'
        ? '¿Archivar este post?' : intent === 'archive' ? 'Archivar documento' : 'Eliminar borrador'}
      confirmLabel={intent === 'publish' ? 'Publicar ahora' : intent === 'archive' ? 'Archivar' : 'Eliminar borrador'}
      danger={intent === 'delete'} busy={busy} onConfirm={confirmAction} onCancel={() => setIntent(null)}>
      {intent === 'publish' ? <p>{waitingReview ? 'El dictamen está pendiente. Confirma si deseas publicar esta versión.'
        : review?.findings?.length ? 'Confirma que deseas publicar con las observaciones del dictamen vigente.'
        : document.content_type === 'POST' && !template?.allow_published_edit
        ? 'Al publicar este post ya no podrá editarse. ¿Deseas continuar?'
        : 'Se publicará este documento. ¿Deseas continuar?'}</p>
        : intent === 'archive' ? <p>{document.content_type === 'POST'
          ? 'El post se retirará del sitio generado. Esta acción no puede deshacerse desde el CMS.'
          : '¿Deseas archivar este documento? Esta acción no puede deshacerse desde el CMS.'}</p>
          : <p>Esta acción eliminará el borrador. ¿Deseas continuar?</p>}
    </ConfirmDialog>}
  </>
}

function HistoricalResources({ document }) {
  const metadata = document.metadata_values || {}
  const cover = metadata.image || metadata.cover_source
  const resources = metadata.resources ? JSON.parse(metadata.resources) : []
  const origin = import.meta.env.VITE_PUBLIC_SITE_BASE_URL
  return <>
    <h2>Recursos históricos</h2>
    <dl className="metadata-summary">
      <div><dt>Ruta original</dt><dd>{origin && document.status === 'PUBLICADO'
        ? <a href={new URL('posts/' + document.slug + '/', origin).href}>Ver artículo</a>
        : `/posts/${document.slug}/`}</dd></div>
      {cover && <div><dt>Portada</dt><dd>{cover}</dd></div>}
      {resources.length > 0 && <div><dt>Archivos asociados</dt><dd>
        <ul>{resources.map((path) => <li key={path}>{path}</li>)}</ul>
      </dd></div>}
    </dl>
  </>
}
