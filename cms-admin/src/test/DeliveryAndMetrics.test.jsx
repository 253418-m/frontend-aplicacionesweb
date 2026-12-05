import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudiencePanel } from '../components/AudiencePanel'
import { OperationStatus } from '../pages/EditorialPages'
import { apiRequest } from '../api/http'
import { getOperation, retryOperation } from '../api/editorial'

vi.mock('../api/http', () => ({ apiRequest: vi.fn() }))
vi.mock('../api/editorial', () => ({ getOperation: vi.fn(), retryOperation: vi.fn() }))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('Estados de entrega y audiencia', () => {
  it('reemplaza un fallo por un reintento, sin mostrar pendiente y fallido a la vez', async () => {
    const failed = {
      operation_id: 'old', delivery_state: 'FAILED', retry_available: true,
      error_code: 'generator_http_422', public_revision: 9,
    }
    getOperation.mockImplementation(async (id) => id === 'old' ? failed : ({
      operation_id: 'new', delivery_state: 'LIVE', public_revision: 11,
    }))
    retryOperation.mockResolvedValue({ operation_id: 'new', delivery_state: 'PENDING', public_revision: 9 })
    render(<OperationStatus id="old" initial={failed} />)
    expect(screen.getByRole('status')).toHaveTextContent('Falló la entrega')
    expect(screen.getByRole('status')).not.toHaveTextContent('pendiente')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar entrega' }))
    expect(await screen.findByText('Entrega confirmada')).toBeInTheDocument()
    expect(screen.queryByText('Falló la entrega')).not.toBeInTheDocument()
    expect(retryOperation).toHaveBeenCalledWith('old')
  })

  it('actualiza el retiro automáticamente y detiene las consultas al confirmarlo', async () => {
    vi.useFakeTimers()
    try {
      const pending = { operation_id: 'withdraw', action: 'withdraw', delivery_state: 'PENDING', build_state: 'RUNNING' }
      getOperation.mockResolvedValueOnce(pending)
        .mockRejectedValueOnce({ status: 503 })
        .mockResolvedValue({ ...pending, delivery_state: 'WITHDRAWN', public_revision: 12, delivery_seconds: 4.52 })
      render(<OperationStatus id="withdraw" initial={pending} />)
      await act(async () => {})
      expect(screen.getByRole('status')).toHaveTextContent('Generando el sitio')
      await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
      expect(screen.getByRole('status')).toHaveTextContent('Volveremos a intentarlo')
      await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
      expect(screen.getByRole('status')).toHaveTextContent('Retiro confirmado')
      expect(screen.getByRole('status')).toHaveTextContent('4.52 s')
      await act(async () => { await vi.advanceTimersByTimeAsync(180_000) })
      expect(getOperation).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it.each([
    [9, '9'],
    [0, 'El periodo tiene cobertura y no registró visitas.'],
    [null, 'No hay observaciones de audiencia para este periodo.'],
  ])('distingue total %s según la respuesta del Core', async (views, label) => {
    apiRequest.mockResolvedValue({ summary: { views_total: views }, daily: [], top: [], projects: [] })
    render(<AudiencePanel documents={[]} />)
    const panel = screen.getByRole('region', { name: 'Audiencia pública' })
    expect(await within(panel).findByText(label)).toBeInTheDocument()
    if (views === null) expect(within(panel).queryByText('0')).not.toBeInTheDocument()
  })

  it('muestra el proveedor desconectado como error recuperable', async () => {
    apiRequest.mockRejectedValue({ status: 502 })
    render(<AudiencePanel documents={[]} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('El proveedor de audiencia no está disponible.')
    expect(screen.getByRole('button', { name: 'Aplicar periodo' })).toBeEnabled()
  })
})
