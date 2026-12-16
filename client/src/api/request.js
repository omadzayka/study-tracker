// The only place that calls fetch(). Every URL is relative
// no host and name and no port, so the same build worsk behind Vite's proxy
// in development and behind nginx in production

export class ApiError extends Error {
    constructor(status, message, details = []) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.details = details;
    }
}

export async function request(path, { method = 'GET', body, query } = {}) {
  let url = `/api${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const options = { method, headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) {
    return null;
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    // Use the server's own message when there is one (e.g. "Duplicate value").
    const message =
      data?.error?.message ?? `Request failed with status ${response.status} ${response.statusText}`;
    throw new ApiError(response.status, message, data?.error?.details ?? []);
  }

  return data;
}
