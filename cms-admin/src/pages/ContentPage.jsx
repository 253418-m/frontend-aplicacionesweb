import { useCallback, useDeferredValue, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getDocuments } from '../api/documents'
import { dataErrorMessage, ErrorNotice } from '../components/ErrorNotice'
import { Feedback } from '../components/Feedback'
import { StatusBadge } from '../components/StatusBadge'
import { useApiData } from '../hooks/useApiData'
import { formatDate } from '../utils/format'
import { inProject, projectLayouts, useProject } from '../utils/projects'

const FILTERS = [
  { label: 'Todos', value: '' },
  { label: 'Borradores', value: 'BORRADOR' },
  { label: 'En revisión', value: 'EN_REVISION' },
  { label: 'Publicados', value: 'PUBLICADO' },
  { label: 'Archivados', value: 'ARCHIVADO' },
]

export function ContentPage() {
  const location = useLocation()
  const project = useProject()
  const [status, setStatus] = useState('')
  const [contentType, setContentType] = useState('')
  const [title, setTitle] = useState('')
  const query = useDeferredValue(title.trim())
  const load = useCallback(() => getDocuments({ status, content_type: contentType === 'LANDING' ? 'LANDING'
    : contentType ? 'POST' : '', site_key: project, title: query }),
    [status, contentType, project, query])
  const { loading, data: documents, error } = useApiData(load)
  const visible = (documents || []).filter((item) => contentType === 'PROJECT' ? item.project_details
    : contentType !== 'POST' || !item.project_details)

  return <>
    <div className="page-heading content-heading">
      <div>
        <span className="eyebrow">Biblioteca editorial</span>
        <h1>Contenido</h1>
        <p>Abre un documento para editarlo, enviarlo a revisión o gestionar su entrega.</p>
      </div>
      <div className="content-heading-actions">
        <Link className="primary-button button-link" to={inProject('/contenido/nuevo', project)}>
          {projectLayouts[project] ? 'Gestionar landing' : '+ Nuevo post'}
        </Link>
        {!projectLayouts[project] && <Link className="secondary-button button-link"
          to="/contenido/nuevo?project=personal-blog&kind=project">+ Nuevo proyecto</Link>}
      </div>
    </div>
    {location.state?.flash && <Feedback tone="success">{location.state.flash}</Feedback>}
    <section className="panel" aria-label="Lista de documentos">
      <div className="content-filters">
        <label className="type-filter">Buscar por título
          <input type="search" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className="filter-bar" role="group" aria-label="Filtrar documentos por estado">
          {FILTERS.map(({ label, value }) => (
            <button key={label} type="button" aria-pressed={status === value}
              className={status === value ? 'filter-button selected' : 'filter-button'}
              onClick={() => setStatus(value)}>{label}</button>
          ))}
        </div>
        <label className="type-filter" htmlFor="type-filter">Tipo
          <select id="type-filter" value={contentType} onChange={(event) => setContentType(event.target.value)}>
            <option value="">Todos</option>
            <option value="POST">Artículo</option>
            <option value="PROJECT">Proyecto</option>
            <option value="LANDING">LANDING</option>
          </select>
        </label>
      </div>
      {loading ? <p className="page-status" role="status">Cargando documentos…</p>
        : error ? <ErrorNotice message={dataErrorMessage(error)} />
          : visible.length === 0 ? <p className="empty-state">No hay documentos para estos filtros.</p>
            : <div className="table-scroll"><table className="document-table">
              <thead><tr><th scope="col">Título</th><th scope="col">Tipo</th><th scope="col">Estado</th>
                <th scope="col">Actualizado</th><th scope="col">Publicado</th><th scope="col">Acciones</th></tr></thead>
              <tbody>{visible.map((item) => (
                <tr key={item.document_id}>
                  <td className="title-cell" data-label="Título">{item.title}</td>
                  <td data-label="Tipo">{item.project_details ? 'Proyecto' : item.content_type}</td>
                  <td data-label="Estado"><StatusBadge status={item.status} /></td>
                  <td data-label="Actualizado">{formatDate(item.updated_at)}</td>
                  <td data-label="Publicado">{formatDate(item.published_at)}</td>
                  <td data-label="Acciones"><div className="row-actions">
                    <Link to={inProject(`/contenido/${item.document_id}`, project || item.site_key)}>Ver</Link>
                    {item.status === 'BORRADOR' && <>
                      <Link to={inProject(`/contenido/${item.document_id}/editar`, project)}>Editar</Link>
                      <Link to={inProject(`/contenido/${item.document_id}`, project)} state={{ intent: 'publish' }}>Publicar</Link>
                      <Link className="danger-link" to={inProject(`/contenido/${item.document_id}`, project)} state={{ intent: 'delete' }}>Eliminar</Link>
                    </>}
                    {item.status === 'PUBLICADO' && <Link to={inProject(`/contenido/${item.document_id}`, project)}
                      state={{ intent: 'archive' }}>Archivar</Link>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>}
    </section>
  </>
}
