import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DailyVisits, ProjectDwell, VisitsDistribution } from '../components/AudienceCharts'

afterEach(cleanup)

describe('Gráficas de audiencia', () => {
  it('distingue visitas cero de un proyecto sin datos y omite porcentajes sin denominador', () => {
    const { container } = render(<VisitsDistribution projects={[
      { site_key: 'personal-landing', views_total: 0 },
      { site_key: 'personal-blog', views_total: null },
    ]} />)
    const [portfolio, blog] = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(portfolio).toHaveTextContent('0')
    expect(blog).toHaveTextContent('Sin datos')
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    expect(container.querySelectorAll('.donut circle[data-project]')).toHaveLength(0)
  })

  it('mantiene las fechas sin cobertura fuera de los tramos de la serie', () => {
    render(<DailyVisits days={[
      { date: '2026-12-01', views: 3 },
      { date: '2026-12-02', views: null },
      { date: '2026-12-03', views: 0 },
    ]} />)
    const chart = screen.getByRole('img', { name: /serie diaria/iu })
    expect(chart.querySelectorAll('polyline')).toHaveLength(2)
    expect(chart.querySelectorAll('circle')).toHaveLength(2)
    expect(screen.getByText(/Sin cobertura$/u)).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getByText(/0 visitas/u)).toBeInTheDocument()
  })

  it('muestra permanencia cero sin asignar altura a la columna', () => {
    render(<ProjectDwell projects={[
      { site_key: 'personal-landing', avg_dwell_time_sec: 0 },
      { site_key: 'cms-product', avg_dwell_time_sec: null },
    ]} />)
    const [portfolio, cms] = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(within(portfolio).getByText('0 s')).toBeVisible()
    expect(portfolio.querySelector('.column-fill')).toHaveStyle({ height: '0%' })
    expect(cms).toHaveTextContent('Sin datos')
  })
})
