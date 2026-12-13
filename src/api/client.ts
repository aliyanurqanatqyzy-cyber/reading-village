/** A small typed wrapper around fetch, used by every API module. */

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;
  constructor(message: string, status: number, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiClientOptions {
  /** e.g. "/api" or "https://reading-tracker-api.example.com/api" */
  baseUrl: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Called before every request; resolves when requests may be sent (for example, once mocks run). */
  ready?: () => Promise<unknown>;
}

export interface ApiClient {
  get<T>(path: string, parse: (data: unknown) => T): Promise<T>;
  post<T>(path: string, body: unknown, parse: (data: unknown) => T): Promise<T>;
}

const FRIENDLY: Record<number, string> = {
  0: 'Could not reach the server. Check your connection and try again.',
  400: 'The server did not accept that.',
  404: 'That was not found.',
  408: 'The server took too long to answer. Try again.',
  429: 'Too many requests. Wait a moment and try again.',
  500: 'Something went wrong on the server. Try again later.',
};

export function createApiClient({
  baseUrl,
  timeoutMs = 8000,
  fetchImpl = (...args) => fetch(...args),
  ready = () => Promise.resolve(),
}: ApiClientOptions): ApiClient {
  const root = baseUrl.replace(/\/$/, '');

  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    parse: (data: unknown) => T,
  ): Promise<T> {
    await ready();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(`${root}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
    } catch (cause) {
      const timedOut = controller.signal.aborted;
      throw new ApiError(FRIENDLY[timedOut ? 408 : 0] ?? '', timedOut ? 408 : 0, { cause });
    } finally {
      clearTimeout(timer);
    }

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      // Use the server's own message when it sends one
      const serverMessage =
        typeof data === 'object' && data && 'message' in data && typeof data.message === 'string'
          ? data.message
          : null;
      const fallback =
        FRIENDLY[response.status] ?? FRIENDLY[response.status >= 500 ? 500 : 400] ?? '';
      throw new ApiError(serverMessage ?? fallback, response.status);
    }
    try {
      return parse(data);
    } catch (cause) {
      throw new ApiError('The server sent something unexpected.', response.status, { cause });
    }
  }

  return {
    get: (path, parse) => request('GET', path, undefined, parse),
    post: (path, body, parse) => request('POST', path, body, parse),
  };
}
