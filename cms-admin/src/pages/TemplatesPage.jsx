import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getTemplates } from '../api/templates'
import { ErrorNotice } from '../components/ErrorNotice'
import { Feedback } from '../components/Feedback'
import { targetTypeLabel } from '../components/TemplateForm'
import { useApiData } from '../hooks/useApiData'

const structure = {
  'professional-v1': ['Portafolio profesional', 'Proyectos · Credenciales · Contacto'],
  'product-v1': ['CMS editorial', 'Funciones · Cómo funciona · Acceso'],
  POST: ['Artículo del blog', 'Título, metadatos y cuerpo editorial'],
}

function TemplateThumbnail({ layout }) {
  const [title, sections] = structure[layout]
  const article = layout === 'POST'
  const product = layout === 'product-v1'
  return <figure className="template-thumbnail" data-layout={layout}>
    <div className="thumbnail-page" role="img" aria-label={title + '. ' + sections}>
      <div className="thumbnail-nav" aria-hidden="true"><b>{article ? 'Blog personal' : product ? 'CMS' : 'Portafolio'}</b>
        <span>{article ? 'Publicaciones' : product ? 'Funciones' : 'Proyectos'}</span></div>
      <div className="thumbnail-hero" aria-hidden="true">
        <div><small>{article ? 'PUBLICACIONES' : product ? 'PLATAFORMA EDITORIAL' : 'PRESENTACIÓN'}</small>
          <strong>{title}</strong>
          {article ? <span className="thumbnail-meta">Fecha · Autor</span> : <span className="thumbnail-cta">{product ? 'Acceder' : 'Ver proyectos'}</span>}
        </div>
        {!article && <div className={product ? 'thumbnail-interface' : 'thumbnail-portrait'}><i /><i /><i /></div>}
      </div>
      <div className="thumbnail-content" aria-hidden="true">
        {article ? <div className="thumbnail-article"><b>Contenido</b><i /><i /><i /></div> :
          sections.split(' · ').map((section) => <div key={section} className="thumbnail-section"><b>{section}</b><i /><i /></div>)}
      </div>
    </div>
  </figure>
}

export function TemplatesPage() {
  const location = useLocation()
  const [targetType, setTargetType] = useState('')
  const [search, setSearch] = useState('')
  const load = useCallback(() => getTemplates({ target_type: targetType }), [targetType])
  const { loading, data: templates, error } = useApiData(load)
  const visible = (templates || []).filter((item) =>
    item.name.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es')))

  return <>
    <div className="page-heading content-heading">
      <div>
        <span className="eyebrow">Estructura editorial</span>
        <h1>Plantillas</h1>
        <p>Las plantillas definen qué información debe completar cada tipo de contenido.</p>
      </div>
      <Link className="primary-button button-link" to="/plantillas/nueva">+ Nueva plantilla</Link>
    </div>
    <p className="muted">Las plantillas de artículos y landings se seleccionan según el proyecto y el tipo de documento.</p>
    {location.state?.flash && <Feedback tone="success">{location.state.flash}</Feedback>}
    <section className="panel" aria-label="Lista de plantillas">
      <div className="filter-bar" role="group" aria-label="Filtrar plantillas por tipo">
        {[
          { value: '', label: 'Todas' },
          { value: 'POST', label: 'Para artículos' },
          { value: 'LANDING', label: 'Para páginas' },
        ].map(({ value, label }) => <button key={value} type="button" aria-pressed={targetType === value}
          className={targetType === value ? 'filter-button selected' : 'filter-button'}
          onClick={() => setTargetType(value)}>{label}</button>)}
      </div>
      <label className="template-search">Buscar plantilla
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      {loading ? <p className="page-status" role="status">Cargando plantillas…</p>
        : error ? <ErrorNotice message="No fue posible cargar las plantillas." />
          : visible.length === 0 ? <p className="empty-state">No hay plantillas para este filtro.</p>
            : <div className="template-gallery">{visible.map((item) => {
              const layout = item.target_type === 'POST' ? 'POST' : item.layout_structure?.public_layout
              const fields = item.metadata_contract.length
              return <article key={item.template_id} className="panel template-card">
                {structure[layout] ? <TemplateThumbnail layout={layout} /> : <p className="muted">Sin diseño público compatible.</p>}
                <h2>{item.name}</h2>
                <p>{targetTypeLabel(item.target_type)}</p>
                <p>{fields} {fields === 1 ? 'campo' : 'campos'}</p>
                <p>Edición publicada · <span>{item.allow_published_edit ? 'Permitida' : 'No permitida'}</span></p>
                {item.is_default && <p className="muted">Predeterminada global</p>}
                {item.retired_at && <p className="muted">Retirada</p>}
                <div className="row-actions">
                  <Link to={`/plantillas/${item.template_id}`}>Ver</Link>
                  {!item.retired_at && <Link to={`/plantillas/${item.template_id}/editar`}>Editar</Link>}
                </div>
              </article>
            })}</div>}
    </section>
  </>
}
