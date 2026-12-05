import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api/http'
import { useApiData } from '../hooks/useApiData'
import { inProject } from '../utils/projects'
import { AdminIcon } from './AdminIcon'
import { DailyVisits, ProjectDwell, VisitsDistribution } from './AudienceCharts'

const counts = new Intl.NumberFormat('es-MX')
const percent = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 2 })
const cards = [
  ['Visitas', 'views_total', (n) => counts.format(n), 'eye'],
  ['Visitantes estimados', 'unique_visitors', (n) => counts.format(n), 'people'],
  ['Permanencia media', 'avg_dwell_time_sec', (n) => counts.format(n) + ' s', 'clock'],
  ['Rebote', 'bounce_rate_bp', (n) => percent.format(n / 10000), 'trend'],
  ['Conversión · clic de acceso', 'conversion_rate_bp', (n) => percent.format(n / 10000), 'target'],
]

const periods = [1, 7, 14, 30, 90]
const publicTitles = { '/': 'Landing profesional', '/posts/': 'Catálogo del blog', '/cms/': 'Landing del CMS' }

function period(days) {
  const today = new Date()
  const asDate = (days) => new Date(today.getTime() + days * 86400000).toISOString().slice(0, 10)
  return { date_from: asDate(1 - days), date_to: asDate(1) }
}

function downloadCsv(data, filters, project, ranking, limit) {
  const rows = [
    ['Tipo', 'Proyecto', 'Documento', 'Fecha o ruta', 'Indicador', 'Valor'],
    ...Object.entries({ ...filters, site_key: project, top: limit, referencia: data.metric_reference_id }).map(([key, value]) =>
      ['Filtro', '', '', '', key, value]),
    ...Object.entries(data.summary).map(([key, value]) => ['Resumen', project, filters.document_id, '', key, value]),
    ...data.daily.map((row) => ['Día', project, filters.document_id, row.date, 'visitas', row.views]),
    ...(data.projects || []).flatMap((row) => [
      ['Proyecto', row.site_key, filters.document_id, '', 'visitas', row.views_total],
      ['Proyecto', row.site_key, filters.document_id, '', 'permanencia (s)', row.avg_dwell_time_sec],
    ]),
    ...ranking.map((row) => ['Ranking', row.site_key, row.document_id, row.path, 'visitas', row.views]),
  ]
  const csv = rows.map((row) => row.map((value) => {
    let cell = String(value ?? '')
    if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(cell)) cell = "'" + cell
    return '"' + cell.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `audiencia-${filters.date_from}-${filters.date_to}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function AudienceResults({ filters, project, documents, limit, setLimit }) {
  const load = useCallback(() => {
    const params = new URLSearchParams(Object.entries({ ...filters, site_key: project }).filter(([, value]) => value))
    return apiRequest('/api/v1/metrics?' + params)
  }, [filters, project])
  const { data, loading, error } = useApiData(load)
  if (loading) return <p role="status">Cargando métricas de audiencia…</p>
  if (error) return <p role="alert">{error.status === 504
    ? 'El servicio analítico tardó demasiado. Vuelve a aplicar el periodo.'
    : [502, 503].includes(error.status) ? 'El proveedor de audiencia no está disponible. Puedes volver a aplicar el periodo.'
      : 'No fue posible consultar la audiencia. Puedes volver a aplicar el periodo.'}</p>
  if (!data?.summary) {
    return <p className="empty-state">No hay observaciones de audiencia para este periodo.</p>
  }
  const names = new Map(documents.map((doc) => [doc.document_id, doc.title]))
  const ranking = data.top.slice(0, limit)
  const max = Math.max(1, ...ranking.map((row) => row.views))
  return <>
    <div className="audience-export">
      <button type="button" className="secondary-button" onClick={() => downloadCsv(data, filters, project, ranking, limit)}>
        <AdminIcon name="download" /> Exportar CSV
      </button>
    </div>
    {data.summary.views_total === null && <p className="empty-state">No hay observaciones de audiencia para este periodo.</p>}
    {data.summary.views_total === 0 && <p className="empty-state">El periodo tiene cobertura y no registró visitas.</p>}
    <div className="metrics-grid">
      {cards.filter(([, key]) => key !== 'unique_visitors' || project || filters.document_id)
        .map(([label, key, format, icon]) => <article className="metric-card" key={key}>
        <span className="metric-icon"><AdminIcon name={icon} /></span>
        <span>{label}</span><strong>{data.summary[key] == null ? 'Sin datos' : format(data.summary[key])}</strong>
      </article>)}
    </div>
    {!project && !filters.document_id && Boolean(data.projects?.length) && <div className="audience-details">
      <VisitsDistribution projects={data.projects} />
      <ProjectDwell projects={data.projects} />
    </div>}
    <div className="audience-details">
      <DailyVisits days={data.daily} />
      <section className="audience-chart">
        <div className="audience-ranking-heading"><h3>Contenido más consultado</h3>
          <label>Mostrar <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
            <option value={5}>Top 5</option><option value={10}>Top 10</option>
          </select></label>
        </div>
        {!ranking.length && <p className="empty-state">No hay rutas en el ranking para este filtro.</p>}
        <ol className="audience-ranking" role="list">{ranking.map((row, index) => {
          const title = names.get(row.document_id) || publicTitles[row.path]
          return <li key={row.site_key + row.path + row.document_id} data-project={row.site_key}>
            <span className="ranking-position" aria-label={`Posición ${index + 1}`}>{index + 1}</span>
            <div className="ranking-title">{row.document_id && names.has(row.document_id)
              ? <Link to={inProject('/contenido/' + row.document_id, row.site_key)}>{title}</Link>
              : <span>{title || row.path}</span>}
              {title && <small>{row.path}</small>}
              <div className="ranking-track" aria-hidden="true"><span style={{ width: row.views / max * 100 + '%' }} /></div>
            </div>
            <strong>{counts.format(row.views)}</strong>
          </li>
        })}</ol>
      </section>
    </div>
  </>
}

export function AudiencePanel({ project, documents, documentId }) {
  const [limit, setLimit] = useState(10)
  const [filters, setFilters] = useState(() => ({ ...period(7), document_id: documentId || '', q: '' }))
  const [applied, setApplied] = useState(() => ({ filters, version: 0 }))
  const eligible = documents.filter((doc) => ['PUBLICADO', 'ARCHIVADO'].includes(doc.status))
  const change = ({ target }) => setFilters((previous) => ({ ...previous, [target.name]: target.value }))
  const apply = (next) => setApplied(({ version }) => ({ filters: { ...next, q: next.q.trim() }, version: version + 1 }))
  const activePeriod = periods.find((days) => {
    const dates = period(days)
    return dates.date_from === applied.filters.date_from && dates.date_to === applied.filters.date_to
  })
  return <section className="panel audience-panel" aria-labelledby="audience-title">
    <div className="panel-heading audience-heading"><h2 id="audience-title">Audiencia pública</h2>
      <span className="period-label"><AdminIcon name="clock" /> {applied.filters.date_from} → {applied.filters.date_to} (UTC)</span>
    </div>
    <div className="filter-bar audience-periods" role="group" aria-label="Periodos rápidos">
      {periods.map((days) => <button type="button" key={days} aria-pressed={activePeriod === days}
        className={activePeriod === days ? 'filter-button selected' : 'filter-button'} onClick={() => {
        const next = { ...filters, ...period(days) }
        setFilters(next)
        apply(next)
      }}>{days} {days === 1 ? 'día' : 'días'}</button>)}
    </div>
    <form className="audience-filters" onSubmit={(event) => {
      event.preventDefault()
      apply(filters)
    }}>
      <label>Desde (UTC)<input name="date_from" type="date" value={filters.date_from} onChange={change} required /></label>
      <label>Hasta (UTC, sin incluir)<input name="date_to" type="date" value={filters.date_to} onChange={change} required /></label>
      {!documentId && <label>Documento<select name="document_id" value={filters.document_id} onChange={change}>
        <option value="">Todos los documentos</option>
        {eligible.map((doc) => <option key={doc.document_id} value={doc.document_id}>{doc.title}</option>)}
      </select></label>}
      <label>Buscar ruta en el ranking<input name="q" type="search" maxLength={120} value={filters.q} onChange={change} /></label>
      <button className="secondary-button" type="submit">Aplicar periodo</button>
    </form>
    <AudienceResults key={applied.version} filters={applied.filters} project={project} documents={documents}
      limit={limit} setLimit={setLimit} />
  </section>
}
