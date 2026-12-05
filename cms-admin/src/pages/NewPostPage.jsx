import { useCallback, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { createDocument, getDocuments } from '../api/documents'
import { ApiError } from '../api/http'
import { createTemplate, getTemplates } from '../api/templates'
import { DocumentForm } from '../components/DocumentForm'
import { ErrorNotice } from '../components/ErrorNotice'
import { useApiData } from '../hooks/useApiData'
import { inProject, projectLayouts, useProject } from '../utils/projects'

export function NewPostPage() {
  const navigate = useNavigate()
  const project = useProject() || 'personal-blog'
  const landing = projectLayouts[project]
  const [params] = useSearchParams()
  const isProject = project === 'personal-blog' && params.get('kind') === 'project'
  const load = useCallback(async () => {
    if (!landing) return { templates: await getTemplates({ target_type: 'POST' }) }
    const [all, documents] = await Promise.all([
      getTemplates({ target_type: 'LANDING' }), getDocuments({ site_key: project, content_type: 'LANDING' }),
    ])
    return {
      templates: all.filter((item) => item.layout_structure?.public_layout === landing.layout),
      existing: documents.find((doc) => doc.slug === landing.slug),
    }
  }, [landing, project])
  const { loading, data, error } = useApiData(load)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [available, setAvailable] = useState(null)

  async function save(payload) {
    setSaving(true)
    setSaveError('')
    try {
      const result = await createDocument(isProject ? { ...payload, project_details: {} } : payload)
      navigate(inProject(`/contenido/${result.document_id}/editar`, project), { replace: true })
    } catch (failure) {
      setSaveError(failure instanceof ApiError && failure.status === 409
        ? 'Ya existe un documento con ese slug. Elige otro.'
        : failure instanceof ApiError && failure.status === 422
          ? 'Revisa los datos y metadatos del borrador.'
          : 'No fue posible guardar el borrador. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  async function useStandardTemplate() {
    setSaving(true)
    setSaveError('')
    try {
      const name = 'Artículo técnico estándar'
      const existing = (await getTemplates({ target_type: 'POST' })).find((item) => item.name === name)
      const standard = existing || await createTemplate({
        name, target_type: 'POST', is_default: (await getTemplates()).length === 0,
        allow_published_edit: false, layout_structure: {},
        metadata_contract: [
          { field_key: 'description', expected_type: 'STRING', is_required: false },
          { field_key: 'category', expected_type: 'STRING', is_required: false },
        ],
      })
      setAvailable([standard])
    } catch (failure) {
      const templates = [409, 422].includes(failure.status) ? await getTemplates({ target_type: 'POST' }).catch(() => []) : []
      if (templates.length) setAvailable(templates)
      else setSaveError('No se pudo preparar la plantilla estándar. Inténtalo nuevamente.')
    } finally { setSaving(false) }
  }

  if (data?.existing) return <Navigate replace
    to={inProject(`/contenido/${data.existing.document_id}${data.existing.status === 'ARCHIVADO' ? '' : '/editar'}`, project)} />
  const templates = available || data?.templates || []

  return <>
    <div className="page-heading">
      <Link className="back-link" to={inProject('/contenido', project)}>← Volver a Contenido</Link>
      <span className="eyebrow">{landing ? 'Página del proyecto' : 'Blog personal · Crear contenido'}</span>
      <h1>{landing ? 'Landing del sitio' : isProject ? 'Nuevo proyecto' : 'Nuevo post'}</h1>
      <p>Elige una plantilla compatible y guarda los datos iniciales del borrador.</p>
    </div>
    {loading ? <p className="page-status" role="status">Cargando plantillas de artículos…</p>
      : error ? <ErrorNotice message="No fue posible cargar las plantillas de artículos." />
        : templates.length === 0 ? <div className="panel empty-state">
          {landing ? 'No existe una plantilla compatible con la landing.' : 'No existe una plantilla para crear posts.'}
          {!landing && <div><button type="button" className="primary-button" disabled={saving} onClick={useStandardTemplate}>
            Usar plantilla estándar
          </button></div>}
          {saveError && <p role="alert">{saveError}</p>}
        </div> : <DocumentForm key={project + isProject} templates={templates} creationSite={project} creationSlug={landing?.slug}
          onSubmit={save} saving={saving} error={saveError} visualCreation />}
  </>
}
