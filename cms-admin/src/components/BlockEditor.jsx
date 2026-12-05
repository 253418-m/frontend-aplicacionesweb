import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getFeaturedCandidates, updateDocument } from '../api/documents'
import { buildMetadataValues, SLUG_PATTERN } from '../utils/documentForm'
import { MetadataFields } from './DocumentForm'
import { LivePreview } from './LivePreview'
import { AdminIcon } from './AdminIcon'
import { MediaPicker, PrivateImage } from './MediaLibrary'
import { OperationStatus } from '../pages/EditorialPages'
import { useApiData } from '../hooks/useApiData'

const compactEditorQuery = '(max-width: 920px)'
const KINDS = {
  HEADING: ['Encabezado', { text: '', level: 2 }],
  PARAGRAPH: ['Párrafo', { text: '' }],
  IMAGE: ['Imagen', { url: '', alt: '', caption: '', decorative: false }],
  CODE: ['Código', { code: '' }],
  MARKDOWN_LEGACY: ['Markdown heredado', { markdown: '' }],
}

function editable(document) {
  const canvas = document.canvas_blocks?.length ? document.canvas_blocks : document.content
    ? [{ block_type: 'MARKDOWN_LEGACY', content_payload: { markdown: document.content } }] : []
  return {
    title: document.title, slug: document.slug, template_id: document.template_id,
    metadata_values: document.metadata_values || {},
    cover: document.cover || null,
    featuredArticleIds: document.featured_article_ids ?? null,
    featuredProjectIds: document.featured_project_ids ?? null,
    projectDetails: document.project_details ?? null,
    blocks: canvas.map((block, index) => ({ ...block, localKey: block.block_id || `initial-${index}` })),
  }
}

function FeaturedDocuments({ value, onChange, project = false }) {
  const load = useCallback(() => getFeaturedCandidates(project), [project])
  const { loading, data, error } = useApiData(load)
  const selected = value || []
  const candidates = data || []
  const available = candidates.filter((item) => !selected.includes(item.document_id))

  function move(position, offset) {
    const reordered = [...selected]
    ;[reordered[position], reordered[position + offset]] = [reordered[position + offset], reordered[position]]
    onChange(reordered)
  }

  const noun = project ? 'proyecto' : 'artículo'
  return <section aria-label={project ? 'Proyectos del portafolio' : 'Artículos de la landing'}>
    <label>{project ? 'Proyectos del portafolio' : 'Artículos de la landing'}
      <select value={value === null ? 'automatic' : 'manual'}
        onChange={(event) => onChange(event.target.value === 'manual' ? [] : null)}>
        <option value="automatic">{project ? 'Tarjetas del portafolio' : 'Artículos recientes automáticos'}</option>
        <option value="manual">{project ? 'Seleccionar proyectos destacados' : 'Artículos destacados manuales'}</option>
      </select>
    </label>
    {value !== null && <>
      {loading && <p role="status">Cargando publicaciones disponibles…</p>}
      {error && <p role="status">No fue posible consultar las publicaciones disponibles.</p>}
      {selected.length > 0 && <ol>{selected.map((id, position) => {
        const article = candidates.find((item) => item.document_id === id)
        const title = article?.title || (loading || error ? id : 'Publicación sin entrega activa')
        return <li key={id}>
          <span>{title}</span>
          <div className="row-actions">
            <button type="button" className="secondary-button" disabled={position === 0}
              aria-label={`Subir ${title}`} onClick={() => move(position, -1)}>Subir</button>
            <button type="button" className="secondary-button" disabled={position === selected.length - 1}
              aria-label={`Bajar ${title}`} onClick={() => move(position, 1)}>Bajar</button>
            <button type="button" className="secondary-button" aria-label={`Quitar ${title}`}
              onClick={() => onChange(selected.filter((item) => item !== id))}>Quitar</button>
          </div>
        </li>
      })}</ol>}
      {selected.length < 3 && <label>Agregar {noun}
        <select value="" disabled={!available.length} onChange={(event) => onChange([...selected, event.target.value])}>
          <option value="" disabled>Selecciona una publicación</option>
          {available.map((item) => <option key={item.document_id} value={item.document_id}>{item.title} · {item.slug}</option>)}
        </select>
      </label>}
    </>}
  </section>
}

const PROJECT_FIELDS = [
  ['objective', 'Objetivo'], ['problem', 'Problemática'], ['solution', 'Solución desarrollada'], ['results', 'Resultados'],
]

function ProjectFields({ details, onChange }) {
  return <section className="panel editor-card" aria-label="Ficha del proyecto">
    <h2>Ficha del proyecto</h2>
    <label>Descripción del proyecto<input value={details.description} maxLength={350}
      onChange={(event) => onChange('description', event.target.value)} /></label>
    <label>Tecnologías separadas por comas<input value={details.technologies.join(', ')}
      onChange={(event) => onChange('technologies', event.target.value.split(/, ?/))} /></label>
    {PROJECT_FIELDS.map(([key, label]) => <label key={key}>{label}
      <textarea rows={3} maxLength={4000} value={details[key]}
        onChange={(event) => onChange(key, event.target.value)} />
    </label>)}
    <label>Repositorio en GitHub (opcional)<input type="url" value={details.github || ''}
      onChange={(event) => onChange('github', event.target.value || null)} /></label>
    <label>URL de demostración (opcional)<input type="url" value={details.demo || ''}
      onChange={(event) => onChange('demo', event.target.value || null)} /></label>
  </section>
}

function previewBlocks(value) {
  if (!value.projectDetails) return wireBlocks(value.blocks)
  const details = value.projectDetails
  const paragraphs = [
    ['Descripción', details.description], ['Tecnologías', details.technologies.filter(Boolean).join(', ')],
    ...PROJECT_FIELDS.map(([key, label]) => [label, details[key]]),
  ].filter(([, text]) => text.trim())
  return wireBlocks([...paragraphs.flatMap(([text, copy]) => [
    { block_type: 'HEADING', content_payload: { text, level: 2 } },
    { block_type: 'PARAGRAPH', content_payload: { text: copy } },
  ]), ...value.blocks])
}

function wireBlocks(blocks) {
  return blocks.map((block, index) => ({
    block_id: block.block_id, block_type: block.block_type, content_payload: block.content_payload,
    style_config: block.style_config, order_index: index + 1,
  }))
}

function Fields({ block, change, index, onMedia }) {
  const data = block.content_payload
  const id = (key) => `block-${index}-${key}`
  function field(key, label, area = false, inline = false) {
    const Control = area ? 'textarea' : 'input'
    return <label htmlFor={id(key)}>{label}
      <Control id={id(key)} value={data[key] ?? ''} rows={area ? 5 : undefined}
        aria-describedby={inline ? 'paragraph-input-help' : undefined}
        onChange={({ target }) => change(key, inline ? target.value.replace(/\r?\n/g, ' ') : target.value)} />
    </label>
  }
  if (block.block_type === 'HEADING') return <div className="form-grid">
    {field('text', 'Texto')}
    <label>Nivel <select value={data.level} onChange={(event) => change('level', Number(event.target.value))}>
      {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>H{level}</option>)}
    </select></label>
  </div>
  if (block.block_type === 'IMAGE') return <div className="form-grid">
    <button type="button" className="secondary-button media-insert" onClick={onMedia}>Elegir de Multimedia</button>
    {field('url', 'Recurso local (images/…)')}{field('alt', 'Texto alternativo')}{field('caption', 'Pie de imagen')}
    <label className="checkbox-label"><input type="checkbox" checked={data.decorative || false}
      onChange={(event) => change('decorative', event.target.checked)} /> Imagen decorativa</label>
  </div>
  if (block.block_type === 'CODE') return <>{field('code', 'Código', true)}{field('language', 'Lenguaje opcional')}</>
  return block.block_type === 'PARAGRAPH' ? field('text', 'Texto', true, true) : field('markdown', 'Contenido Markdown', true)
}

export function BlockEditor({ document, templates, reviewUrl }) {
  const [current, setCurrent] = useState(document)
  const [history, setHistory] = useState(() => ({ past: [], present: editable(document), future: [] }))
  const [state, setState] = useState({ status: 'Guardado', message: '' })
  const [preferredMode, setMode] = useState('edit')
  const [compact, setCompact] = useState(() => window.matchMedia?.(compactEditorQuery)?.matches ?? false)
  const mode = compact && preferredMode === 'split' ? 'edit' : preferredMode
  const [operation, setOperation] = useState(null)
  const [pendingTemplate, setPendingTemplate] = useState(null)
  const [mediaTarget, setMediaTarget] = useState(null)
  const inFlight = useRef(false)
  const value = history.present
  const frozen = current.status === 'PUBLICADO'
  const landing = current.content_type === 'LANDING'
  const template = frozen ? current.frozen_template : templates.find((item) => item.template_id === value.template_id)
  const contract = template?.metadata_contract
  const layout = template?.layout_structure?.public_layout || null
  const changed = history.present !== history.past[0] && history.past.length > 0
  const legacy = value.blocks[0]?.block_type === 'MARKDOWN_LEGACY'
  const snapshot = useMemo(() => ({
    title: value.title, layout, delta_canvas_blocks: previewBlocks(value),
    delta_metadata_values: buildMetadataValues(contract || [], value.metadata_values).metadata,
    ...(layout ? {} : { cover: value.cover?.alt.trim() ? value.cover : null }),
  }), [value, layout, contract])
  const saving = state.status === 'Guardando'
  const error = state.status === 'Sin guardar'

  useEffect(() => {
    const query = window.matchMedia?.(compactEditorQuery)
    const update = (event) => setCompact(event.matches)
    query?.addEventListener?.('change', update)
    return () => query?.removeEventListener?.('change', update)
  }, [])

  function apply(next) {
    setState({ status: 'Cambios pendientes', message: '' })
    setHistory(({ past, present }) => ({ past: [...past.slice(-49), present], present: next, future: [] }))
  }

  function move(index, offset) {
    const blocks = [...value.blocks]
    ;[blocks[index], blocks[index + offset]] = [blocks[index + offset], blocks[index]]
    apply({ ...value, blocks })
  }

  function changePayload(index, key, next) {
    const blocks = value.blocks.map((block, i) => i === index ? {
      ...block, content_payload: { ...block.content_payload, [key]: next || (key === 'language' ? null : next) },
    } : block)
    apply({ ...value, blocks })
  }

  function selectTemplate(id) {
    const next = templates.find((item) => item.template_id === id)
    const types = new Map(next?.metadata_contract.map((field) => [field.field_key, field.expected_type]) || [])
    const compatible = (contract || []).filter((field) => types.get(field.field_key) === field.expected_type)
      .map((field) => field.field_key)
    const discarded = Object.keys(value.metadata_values).filter((key) => !compatible.includes(key))
    const nextValue = { ...value, template_id: id, metadata_values: Object.fromEntries(
      Object.entries(value.metadata_values).filter(([key]) => compatible.includes(key)),
    ) }
    if (discarded.length) setPendingTemplate({ discarded, nextValue })
    else apply(nextValue)
  }

  function step(back) {
    setState({ status: 'Cambios pendientes', message: '' })
    setHistory(({ past, present, future }) => back
      ? { past: past.slice(0, -1), present: past.at(-1), future: [present, ...future] }
      : { past: [...past, present], present: future[0], future: future.slice(1) })
  }

  // Si se deshace hasta el último guardado, el documento vuelve al estado base.
  const dirty = changed || history.future.length > 0 && history.past.length > 0
  const persist = useRef(null)
  useEffect(() => {
    persist.current = async (manual) => {
      if (!dirty || inFlight.current) return
      const { metadata, errors } = buildMetadataValues(contract || [], value.metadata_values)
      if (!value.title.trim() || !SLUG_PATTERN.test(value.slug) || !template || Object.keys(errors).length) {
        if (manual) setState({ status: 'Sin guardar', message: 'Revisa el título, la ruta, la plantilla y los metadatos.' })
        return
      }
      if (value.cover && !value.cover.alt.trim() || value.blocks.some((block) =>
        ['PARAGRAPH', 'HEADING'].includes(block.block_type) && !block.content_payload.text.trim() ||
        block.block_type === 'IMAGE' && (!block.content_payload.url ||
          (!block.content_payload.decorative && !block.content_payload.alt.trim())))) {
        if (manual) setState({ status: 'Sin guardar', message: 'Completa los campos de los bloques antes de guardar.' })
        return
      }
      if (manual && current.status === 'EN_REVISION' && !window.confirm('Guardar devuelve el documento a borrador. ¿Continuar?')) return
      if (manual && frozen && !window.confirm('¿Guardar los cambios e iniciar una nueva entrega pública?')) return
      const payload = {
        title: value.title.trim(), slug: value.slug, template_id: value.template_id, metadata_values: metadata,
        ...(!landing && value.cover !== (current.cover || null) ? { cover: value.cover } : {}),
        ...(layout === 'professional-v1' && value.featuredArticleIds !== (current.featured_article_ids ?? null)
          ? { featured_article_ids: value.featuredArticleIds } : {}),
        ...(layout === 'professional-v1' && value.featuredProjectIds !== (current.featured_project_ids ?? null)
          ? { featured_project_ids: value.featuredProjectIds } : {}),
        ...(value.projectDetails && value.projectDetails !== current.project_details ? { project_details: {
          ...value.projectDetails, technologies: value.projectDetails.technologies.map((item) => item.trim()).filter(Boolean),
        } } : {}),
        ...(value.blocks.length ? { canvas_blocks: wireBlocks(value.blocks) } : { content: '' }),
      }
      inFlight.current = true
      setState({ status: 'Guardando', message: '' })
      try {
        const saved = await updateDocument(current.document_id, payload, { revision: current.updated_at, idempotent: frozen })
        setCurrent(saved)
        setHistory({ past: [], present: editable(saved), future: [] })
        setState({ status: 'Guardado', message: '' })
        if (saved.operation_id) setOperation(saved.operation_id)
      } catch (failure) {
        setState({ status: 'Sin guardar', message: failure.status === 409 && !failure.retryable
          ? 'La versión guardada cambió. Abre el detalle en otra pestaña antes de volver a cargar.'
          : failure.status === 422 ? 'El Core rechazó los datos. Revisa los valores y la estructura de los bloques.'
            : 'No se confirmó el guardado. Tus cambios siguen en el editor. Puedes reintentar.' })
      } finally { inFlight.current = false }
    }
  }, [current, value, template, contract, dirty, frozen, landing, layout])

  useEffect(() => {
    if (current.status !== 'BORRADOR' || !dirty || error || saving) return
    const timer = setTimeout(() => persist.current?.(false), 1400)
    return () => clearTimeout(timer)
  }, [current.status, dirty, error, saving, value])

  useEffect(() => {
    if (!dirty) return
    function guard(event) { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [dirty])

  return <>
    <div className="editor-commandbar">
      <div className="editor-toolbar">
        <span className="editor-save-status" role="status" data-error={error}>{dirty ? state.status : 'Guardado'} {state.message}</span>
        <div className="editor-actions">
          <button type="button" className="secondary-button icon-button" aria-label="Deshacer" title="Deshacer"
            disabled={!history.past.length || saving} onClick={() => step(true)}><AdminIcon name="undo" /></button>
          <button type="button" className="secondary-button icon-button" aria-label="Rehacer" title="Rehacer"
            disabled={!history.future.length || saving} onClick={() => step(false)}><AdminIcon name="redo" /></button>
          <button type="button" className="primary-button" disabled={!dirty || saving} onClick={() => persist.current?.(true)}>Guardar cambios</button>
          {reviewUrl && !dirty && !saving && <Link className="secondary-button button-link" to={reviewUrl}>
            Revisión y publicación
          </Link>}
        </div>
      </div>
      <div className="filter-bar editor-modes" role="group" aria-label="Modo del editor">
        {[['edit', 'Edición'], ['split', 'Vista dividida'], ['preview', 'Vista previa']]
          .filter(([key]) => !compact || key !== 'split').map(([key, label]) =>
            <button key={key} type="button" className={mode === key ? 'filter-button selected' : 'filter-button'}
              aria-pressed={mode === key} onClick={() => setMode(key)}>{label}</button>)}
      </div>
    </div>
    {current.status === 'EN_REVISION' && <p role="status">Guardar estos cambios devuelve el documento a borrador.</p>}
    {operation && <OperationStatus key={operation} id={operation} />}
    <div className={mode === 'split' ? 'editor-view editor-view-split' : 'editor-view'}>
    <fieldset disabled={saving} className={mode === 'split' ? 'editor-workspace editor-workspace-compact' : 'editor-workspace'}
      hidden={mode === 'preview'}>
      <section className="canvas" aria-label="Lienzo de bloques">
        {value.projectDetails && <ProjectFields details={value.projectDetails}
          onChange={(key, next) => apply({ ...value, projectDetails: { ...value.projectDetails, [key]: next } })} />}
        {!landing && <section className="panel editor-card cover-panel" aria-labelledby="post-cover-title">
          <div className="editor-row"><h2 id="post-cover-title">Portada del artículo</h2>
            <button type="button" className="secondary-button" onClick={() => setMediaTarget('cover')}>
              {value.cover ? 'Cambiar portada' : 'Elegir portada'}
            </button>
          </div>
          {value.cover && <>
            <PrivateImage id={value.cover.media_id} key={value.cover.media_id} alt={value.cover.alt} />
            <label>Texto alternativo de portada<input value={value.cover.alt} maxLength={1000}
              onChange={(event) => apply({ ...value, cover: { ...value.cover, alt: event.target.value } })} /></label>
            <label>Pie de portada<input value={value.cover.caption || ''} maxLength={1000}
              onChange={(event) => apply({ ...value, cover: { ...value.cover, caption: event.target.value } })} /></label>
            <div><button type="button" className="secondary-button" onClick={() => apply({ ...value, cover: null })}>Retirar portada</button></div>
          </>}
        </section>}
        <div className="panel editor-card editor-insert">
          <strong>Insertar bloque</strong>
          <div className="editor-actions" role="group" aria-label="Insertar bloque">
            {Object.entries(KINDS).filter(([kind]) => kind !== 'MARKDOWN_LEGACY' && (!layout || kind !== 'CODE'))
              .map(([kind, [label]]) => <button key={kind} type="button" className="secondary-button insert-button"
                disabled={legacy || value.blocks.length >= 500} onClick={() => apply({ ...value, blocks: [...value.blocks, {
                localKey: crypto.randomUUID(), block_type: kind, content_payload: { ...KINDS[kind][1] },
              }] })}><span aria-hidden="true">+</span> {label}</button>)}
          </div>
          {!legacy && <p className="editor-input-help" id="paragraph-input-help">Para iniciar otro párrafo, inserta un bloque nuevo.</p>}
        </div>
        {legacy && <p>Markdown heredado. Puedes editar su texto o eliminar el bloque de forma explícita para insertar otros.</p>}
        {value.blocks.map((block, index) => <article className="panel editor-card editor-block" key={block.localKey}>
          <div className="editor-row"><h2><span aria-hidden="true">{index + 1}</span>{KINDS[block.block_type]?.[0] || block.block_type}</h2>
            <div className="editor-actions">
              <button type="button" className="secondary-button icon-button" aria-label={`Subir bloque ${index + 1}`} title="Subir bloque"
                disabled={index === 0} onClick={() => move(index, -1)}><AdminIcon name="up" /></button>
              <button type="button" className="secondary-button icon-button" aria-label={`Bajar bloque ${index + 1}`} title="Bajar bloque"
                disabled={index === value.blocks.length - 1} onClick={() => move(index, 1)}><AdminIcon name="down" /></button>
              <button type="button" className="secondary-button icon-button remove-button" aria-label={`Eliminar bloque ${index + 1}`} title="Eliminar bloque"
                onClick={() => {
                  if (!legacy || window.confirm('¿Eliminar el Markdown heredado del lienzo?')) {
                    apply({ ...value, blocks: value.blocks.filter((_, i) => i !== index) })
                  }
                }}><AdminIcon name="trash" /></button>
            </div>
          </div>
          <Fields block={block} index={index} change={(key, next) => changePayload(index, key, next)}
            onMedia={() => setMediaTarget(block.localKey)} />
        </article>)}
        {!value.blocks.length && <p className="panel empty-state">Agrega un bloque para empezar.</p>}
      </section>
      <details className="panel editor-inspector">
        <summary>Configuración del documento</summary>
        <div className="editor-card">
          <label>Título<input value={value.title} onChange={(event) => apply({ ...value, title: event.target.value })} /></label>
          <label>Identificador URL<input disabled={frozen || Boolean(layout)} value={value.slug}
            onChange={(event) => apply({ ...value, slug: event.target.value })} /></label>
          <label>Plantilla<select disabled={frozen} value={value.template_id} onChange={(event) => selectTemplate(event.target.value)}>
            {frozen ? <option value={value.template_id}>Plantilla congelada</option> :
              templates.map((item) => <option key={item.template_id} value={item.template_id}>{item.name}</option>)}
          </select></label>
          {pendingTemplate && <div role="alert">
            <p>Se descartarán estos valores: {pendingTemplate.discarded.join(', ')}.</p>
            <button type="button" onClick={() => { apply(pendingTemplate.nextValue); setPendingTemplate(null) }}>Cambiar plantilla</button>
            <button type="button" onClick={() => setPendingTemplate(null)}>Conservar plantilla</button>
          </div>}
          <MetadataFields contract={contract || []} values={value.metadata_values} errors={{}} isPost={!landing}
            onChange={(key, next) => apply({ ...value, metadata_values: { ...value.metadata_values, [key]: next } })} />
          {layout === 'professional-v1' && <>
            <FeaturedDocuments value={value.featuredArticleIds}
              onChange={(featuredArticleIds) => apply({ ...value, featuredArticleIds })} />
            <FeaturedDocuments project value={value.featuredProjectIds}
              onChange={(featuredProjectIds) => apply({ ...value, featuredProjectIds })} />
          </>}
        </div>
      </details>
    </fieldset>
    {mode !== 'edit' && <LivePreview documentId={current.document_id} snapshot={snapshot} />}
    </div>
    {mediaTarget && <MediaPicker project={current.site_key} onClose={() => setMediaTarget(null)} onSelect={(asset) => {
      if (mediaTarget === 'cover') {
        apply({ ...value, cover: { media_id: asset.media_id, alt: value.cover?.alt || '', caption: value.cover?.caption || '' } })
      } else {
        const blocks = value.blocks.map((block) => block.localKey === mediaTarget
          ? { ...block, content_payload: { ...block.content_payload, url: asset.path } } : block)
        apply({ ...value, blocks })
      }
      setMediaTarget(null)
    }} />}
  </>
}
