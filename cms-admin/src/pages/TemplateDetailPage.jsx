import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { deleteTemplate, getTemplate, getTemplates } from '../api/templates'
import { ApiError } from '../api/http'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ErrorNotice } from '../components/ErrorNotice'
import { Feedback } from '../components/Feedback'
import { targetTypeLabel } from '../components/TemplateForm'
import { useApiData } from '../hooks/useApiData'
import { formatDate } from '../utils/format'
import { metadataLabel } from '../utils/metadataLabel'

const DATA_TYPES = { STRING: 'Texto', INTEGER: 'Número entero', BOOLEAN: 'Sí / No', DATE: 'Fecha' }

export function TemplateDetailPage() {
  const { templateId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const load = useCallback(() => getTemplate(templateId), [templateId])
  const { loading, data: template, error } = useApiData(load)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [fallback, setFallback] = useState('')
  const [choices, setChoices] = useState([])

  async function askRemove() {
    setConfirmDelete(true)
    try {
      const active = await getTemplates({ target_type: template.target_type })
      setChoices(active.filter((item) => item.template_id !== templateId && !item.retired_at
        && (item.layout_structure?.public_layout || null) === (template.layout_structure?.public_layout || null)))
    } catch { setChoices([]) }
  }

  async function remove() {
    setBusy(true)
    setFeedback('')
    try {
      const result = await deleteTemplate(templateId, fallback)
      const flash = result?.retired ? 'Plantilla retirada. Las publicaciones conservan su snapshot.' : 'Plantilla eliminada.'
      navigate('/plantillas', { replace: true, state: { flash } })
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        try {
          const templates = await getTemplates()
          setFeedback(templates.length === 1
            ? 'No se puede eliminar la última plantilla.'
            : 'No se puede eliminar esta plantilla porque está siendo utilizada por uno o más documentos.')
        } catch {
          setFeedback('No se puede eliminar esta plantilla. Comprueba si está en uso o es la última.')
        }
      } else {
        setFeedback('No fue posible eliminar la plantilla.')
      }
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  if (loading) return <p className="page-status" role="status">Cargando plantilla…</p>
  if (error) return <ErrorNotice message="No fue posible cargar la plantilla." />
  if (!template) return <div className="panel empty-state">Plantilla no encontrada. <Link to="/plantillas">Volver a Plantillas</Link></div>

  return <>
    <div className="page-heading">
      <Link className="back-link" to="/plantillas">← Volver a Plantillas</Link>
      <span className="eyebrow">Estructura editorial</span>
      <h1>{template.name}</h1>
      {template.retired_at && <p role="status">Plantilla retirada.</p>}
    </div>
    {location.state?.flash && <Feedback tone="success">{location.state.flash}</Feedback>}
    {feedback && <Feedback tone="error">{feedback}</Feedback>}
    <section className="panel detail-panel" aria-label="Detalle de la plantilla">
      <dl className="detail-grid">
        <div><dt>Tipo de contenido</dt><dd>{targetTypeLabel(template.target_type)}</dd></div>
        <div><dt>Plantilla predeterminada</dt><dd>{template.is_default ? 'Sí' : 'No'}</dd></div>
        <div><dt>Permitir edición después de publicar</dt><dd>{template.allow_published_edit ? 'Sí' : 'No'}</dd></div>
        <div><dt>Creada</dt><dd>{formatDate(template.created_at)}</dd></div>
      </dl>
      <h2>Campos adicionales</h2>
      <div className="table-scroll"><table>
        <thead><tr><th scope="col">Nombre visible</th><th scope="col">Identificador del campo</th>
          <th scope="col">Tipo de dato</th><th scope="col">Obligatorio al publicar</th></tr></thead>
        <tbody>{template.metadata_contract.map((field) => <tr key={field.field_key}>
          <td>{metadataLabel(field.field_key)}</td><td>{field.field_key}</td>
          <td>{DATA_TYPES[field.expected_type] || field.expected_type}</td>
          <td>{field.is_required ? 'Sí' : 'No'}</td>
        </tr>)}</tbody>
      </table></div>
      <h2>Estructura de contenido</h2>
      <pre className="content-text">{JSON.stringify(template.layout_structure, null, 2)}</pre>
    </section>
    {!template.retired_at && <div className="detail-actions">
      <Link className="secondary-button button-link" to={`/plantillas/${templateId}/editar`}>Editar</Link>
      <button type="button" className="danger-button" onClick={askRemove}>Eliminar plantilla</button>
    </div>}
    {confirmDelete && <ConfirmDialog title="Eliminar plantilla" confirmLabel="Eliminar plantilla" danger
      busy={busy} onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
      <p>Los borradores pueden reasignarse a una plantilla compatible. Las publicaciones conservan la plantilla congelada.</p>
      <label>Plantilla de reemplazo
        <select value={fallback} onChange={(event) => setFallback(event.target.value)}>
          <option value="">Selección automática del Core</option>
          {choices.map((item) => <option key={item.template_id} value={item.template_id}>{item.name}</option>)}
        </select>
      </label>
    </ConfirmDialog>}
  </>
}
