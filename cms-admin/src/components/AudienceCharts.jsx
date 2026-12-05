export const projectLabels = {
  'personal-landing': 'Landing profesional',
  'personal-blog': 'Blog personal',
  'cms-product': 'Landing del CMS',
}

const shortLabels = {
  'personal-landing': 'Portafolio',
  'personal-blog': 'Blog',
  'cms-product': 'CMS',
}

const number = new Intl.NumberFormat('es-MX')
const share = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 1 })
const dateLabel = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatDate = (value) => dateLabel.format(new Date(value + 'T00:00:00Z'))
const hasValue = (value) => value != null

export function VisitsDistribution({ projects }) {
  const total = projects.reduce((sum, row) => sum + (row.views_total ?? 0), 0)
  const known = projects.some((row) => hasValue(row.views_total))
  let offset = 0
  const slices = projects.filter((row) => row.views_total > 0).map((row) => {
    const length = row.views_total / total * 100
    const slice = { key: row.site_key, offset, length }
    offset += length
    return slice
  })
  return <section className="audience-chart">
    <h3>Distribución de visitas</h3>
    <div className="donut-layout">
      <div className="donut">
        <svg viewBox="0 0 124 124" aria-hidden="true">
          <circle className="donut-track" cx="62" cy="62" r="50" />
          {slices.map((slice) => <circle key={slice.key} data-project={slice.key} cx="62" cy="62" r="50"
            pathLength="100" strokeDasharray={slice.length + ' ' + (100 - slice.length)}
            strokeDashoffset={-slice.offset} transform="rotate(-90 62 62)" />)}
        </svg>
        <div><strong>{known ? number.format(total) : '—'}</strong><span>Visitas</span></div>
      </div>
      <ul className="chart-legend">
        {projects.map((row) => <li key={row.site_key} data-project={row.site_key}>
          <i aria-hidden="true" /><span>{projectLabels[row.site_key]}</span>
          {hasValue(row.views_total) ? <strong>{number.format(row.views_total)}
            {total > 0 && <small> · {share.format(row.views_total / total)}</small>}
          </strong> : <small>Sin datos</small>}
        </li>)}
      </ul>
    </div>
  </section>
}

function axis(maximum) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, maximum) / 4))
  const unit = Math.max(1, magnitude * Math.ceil(maximum / (4 * magnitude)))
  return [0, unit, unit * 2, unit * 3, unit * 4]
}

export function ProjectDwell({ projects }) {
  const observed = projects.filter((row) => hasValue(row.avg_dwell_time_sec))
  const ticks = axis(Math.max(0, ...observed.map((row) => row.avg_dwell_time_sec)))
  const max = ticks.at(-1)
  return <section className="audience-chart">
    <h3>Permanencia por proyecto</h3>
    {observed.length === 0 ? <p className="chart-empty">Sin mediciones de permanencia para el periodo.</p> :
      <div className="column-chart">
        <div className="column-axis" aria-hidden="true">{[...ticks].reverse().map((tick) =>
          <span key={tick}>{number.format(tick)} s</span>)}</div>
        <ul>{projects.map((row) => {
          const value = row.avg_dwell_time_sec
          return <li key={row.site_key} data-project={row.site_key}>
            <div className="column-track">
              {hasValue(value) ? <div className="column-fill" style={{ height: value / max * 100 + '%' }}>
                <strong>{number.format(value)} s</strong>
              </div> : <span className="column-missing">Sin datos</span>}
            </div>
            <span className="column-name">{shortLabels[row.site_key]}</span>
          </li>
        })}</ul>
      </div>}
  </section>
}

export function DailyVisits({ days }) {
  const observed = days.filter((row) => hasValue(row.views))
  const ticks = axis(Math.max(0, ...observed.map((row) => row.views)))
  const max = ticks.at(-1)
  const x = (index) => days.length === 1 ? 316 : 55 + index / (days.length - 1) * 525
  const y = (value) => 154 - value / max * 132
  const segments = []
  let segment = []
  days.forEach((row, index) => {
    if (hasValue(row.views)) {
      segment.push({ ...row, x: x(index), y: y(row.views) })
    } else if (segment.length) {
      segments.push(segment)
      segment = []
    }
  })
  if (segment.length) segments.push(segment)
  const marks = [...new Set(Array.from({ length: Math.min(4, days.length) }, (_, i) =>
    Math.round(i * (days.length - 1) / Math.max(1, Math.min(4, days.length) - 1))))]
  return <section className="audience-chart">
    <h3>Visitas por día</h3>
    {observed.length === 0 ? <p className="chart-empty">Sin cobertura de visitas para esas fechas.</p> : <>
      <svg className="daily-chart" viewBox="0 0 620 194" role="img" aria-label="Serie diaria de visitas con intervalo UTC">
        {ticks.map((tick) => <g key={tick}>
          <line x1="55" x2="580" y1={y(tick)} y2={y(tick)} />
          <text x="45" y={y(tick) + 5} textAnchor="end">{number.format(tick)}</text>
        </g>)}
        <path className="daily-axis" d="M55 22V154H580" />
        {marks.map((index) => <text key={days[index].date} x={x(index)} y="181" textAnchor="middle">
          {formatDate(days[index].date)}
        </text>)}
        {segments.map((items) => <g key={items[0].date}>
          <polyline points={items.map((point) => point.x + ',' + point.y).join(' ')} />
          {items.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="4">
            <title>{formatDate(point.date)} · {number.format(point.views)} visitas</title>
          </circle>)}
        </g>)}
      </svg>
      {observed.length < days.length && <p className="chart-note">Los espacios indican fechas sin cobertura.</p>}
      <ul className="chart-accessible-data">{days.map((day) => <li key={day.date}>
        {formatDate(day.date)} · {hasValue(day.views) ? number.format(day.views) + ' visitas' : 'Sin cobertura'}
      </li>)}</ul>
    </>}
  </section>
}
