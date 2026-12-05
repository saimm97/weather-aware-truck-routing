import type { PlanRequest, PlanResponse, Place } from './types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly fields?: Record<string, unknown>

  constructor(message: string, code: string, status: number, fields?: Record<string, unknown>) {
    super(message)
    this.code = code
    this.status = status
    this.fields = fields
  }
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 60_000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  init.signal?.addEventListener('abort', () => controller.abort())
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...init, signal: controller.signal })
    const body = await response.json().catch(() => null)
    if (!response.ok) {
      const error = body?.error
      throw new ApiError(
        error?.message ?? `Request failed (${response.status}).`,
        error?.code ?? 'http_error',
        response.status,
        error?.fields,
      )
    }
    return body as T
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (controller.signal.aborted && !init.signal?.aborted) {
      throw new ApiError('The server took too long to respond. Please retry.', 'timeout', 0)
    }
    throw new ApiError('Cannot reach the server. Check your connection and retry.', 'network', 0)
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  // The free backend host sleeps when idle; the first call may take up to a minute.
  health: () => request<{ status: string }>('/api/health/', {}, 90_000),

  geocode: (query: string, signal?: AbortSignal) =>
    request<{ results: Place[] }>(`/api/geocode/?q=${encodeURIComponent(query)}`, { signal }),

  plan: (body: PlanRequest) =>
    request<PlanResponse>(
      '/api/plan/',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      90_000,
    ),
}
