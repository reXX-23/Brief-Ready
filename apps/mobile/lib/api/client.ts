import Constants from 'expo-constants';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
// Accept both a deployed origin and an explicit versioned API base URL.
const configuredBase =
  configuredUrl && new URL(configuredUrl).pathname === '/'
    ? `${configuredUrl}/api/v1`
    : configuredUrl;
const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
export const API_BASE_URL = (
  configuredBase || (__DEV__ ? `http://${metroHost || 'localhost'}:8000/api/v1` : '')
).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter = 0
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    token?: string;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  if (!API_BASE_URL) throw new ApiError(0, 'The API address has not been configured.');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener('abort', cancel, { once: true });
  if (options.signal?.aborted) controller.abort();
  const timeout = setTimeout(cancel, path === '/auth/account' ? 125_000 : 60_000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      credentials: 'omit',
    });
    if (response.status === 204) return undefined as T;
    let validJson = true;
    const data = await response.json().catch(() => {
      validJson = false;
      return null;
    });
    if (!response.ok) {
      const detail = data?.detail;
      const message =
        typeof detail === 'string'
          ? detail
          : typeof detail?.message === 'string'
            ? detail.message
            : response.status === 422
              ? 'Please check your details and try again.'
              : 'The request could not be completed. Please try again.';
      const retry = Number(response.headers.get('Retry-After') || detail?.retry_after || 0);
      throw new ApiError(
        response.status,
        message,
        Number.isFinite(retry) ? Math.min(3600, Math.max(0, retry)) : 60
      );
    }
    if (!validJson) throw new ApiError(502, 'The server returned an invalid response.');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted)
      throw new ApiError(0, 'The request timed out. Please try again.');
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', cancel);
  }
}
