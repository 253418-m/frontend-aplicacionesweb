import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { AudiencePanel } from '../components/AudiencePanel'
import { AdminIcon } from '../components/AdminIcon'
import { getDocuments } from '../api/documents'
import { getTemplates } from '../api/templates'
import { dataErrorMessage, ErrorNotice } from '../components/ErrorNotice'
import { StatusBadge } from '../components/StatusBadge'
import { useApiData } from '../hooks/useApiData'
import { formatDate } from '../utils/format'
import { inProject, useProject } from '../utils/projects'

async function loadDashboard(project) {
  const [documents, templates] = await Promise.all([getDocuments({ site_key: project }), getTemplates()])
  return { documents, templates }
}

export function DashboardPage() {
  const project = useProject()
  const load = useCallback(() => loadDashboard(project), [project])
  const { loading, data, error } = useApiData(load)

  if (loading) return <p className="page-status" role="status">Cargando resumen del CMS…</p>
  if (error) return <ErrorNotice message={dataErrorMessage(error)} />

  const { documents, templates } = data
  const metrics = [
    { label: 'Borradores', icon: 'content', value: documents.filter((item) => item.status === 'BORRADOR').length },
    { label: 'En revisión', icon: 'review', value: documents.filter((item) => item.status === 'EN_REVISION').length },
    { label: 'Publicados', icon: 'publish', value: documents.filter((item) => item.status === 'PUBLICADO').length },
    { label: 'Archivados', icon: 'archive', value: documents.filter((item) => item.status === 'ARCHIVADO').length },
    { label: 'Plantillas', icon: 'templates', value: templates.length },
  ]
  const recent = [...documents]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5)

  return (
    <>
      <div className="page-heading">
        <span className="eyebrow">Vista general</span>
        <h1>Dashboard</h1>
        <p>Estado actual del contenido y las plantillas del CMS.</p>
      </div>
      <section className="metrics-grid" aria-label="Resumen editorial">
        {metrics.map(({ label, value, icon }) => (
          <article className="metric-card" key={label}>
            <span className="metric-icon"><AdminIcon name={icon} /></span>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </section>
      <AudiencePanel key={project} project={project} documents={documents} />
      <section className="panel" aria-labelledby="recent-title">
        <div className="panel-heading"><h2 id="recent-title">Documentos recientes</h2></div>
        {recent.length === 0 ? <p className="empty-state">Todavía no hay documentos.</p> : (
          <ul className="recent-list">
            {recent.map((item) => (
              <li key={item.document_id}>
                <div><Link to={inProject(`/contenido/${item.document_id}`, project)}>{item.title}</Link>
                  <span>{item.content_type} · {formatDate(item.updated_at)}</span></div>
                <StatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
