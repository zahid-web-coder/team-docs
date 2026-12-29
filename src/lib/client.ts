export class RequestError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}

const TIMEOUT = 10_000;

/** fetch() for our own API: returns the JSON, or throws an error with a message fit for the screen. */
export async function api<T = unknown>(url: string, method = 'GET', body?: object): Promise<T> {
  let response: Response;
  try {
    const isForm = body instanceof FormData;
    response = await fetch(url, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    throw new RequestError(0, 'Could not reach the server. Check your connection.', 'offline');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new RequestError(response.status, data.error ?? 'Something went wrong. Please try again.', data.code ?? 'unknown');
  return data as T;
}
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');
