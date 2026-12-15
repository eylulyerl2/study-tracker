// The one place that talks to the API. Every path is relative (/api/...): the client never contains
// a host name or a port. In development Vite forwards /api to the API, in production nginx does.

// An error with the server's own message, the HTTP status and the details list of the error body.
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  if (!path.startsWith('/api/')) {
    throw new Error(`API paths must start with /api/, got "${path}".`);
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    // A cancelled request is not an error the user has to see.
    if (err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Could not reach the server. Please try again.', 0);
  }

  if (response.status === 204) {
    return null;
  }

  // Every API answer is JSON; something else (for example a proxy's HTML error page) becomes null.
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.error?.message ?? `The request failed with status ${response.status}.`;
    throw new ApiError(message, response.status, data?.error?.details ?? []);
  }
  return data;
}