export function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function fetchFreshCsrfToken(): Promise<string | null> {
  try {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      return data?.csrfToken || getCookieValue('jb_csrf') || getCookieValue('ec_csrf');
    }
  } catch {
    // ignore network failure
  }
  return null;
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCookieValue('jb_csrf') || getCookieValue('ec_csrf');
  if (existing) return existing;
  return fetchFreshCsrfToken();
}

export class ApiError extends Error {
  status: number;
  code?: string;
  missingConfig?: string[];
  constructor(message: string, status: number, code?: string, missingConfig?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.missingConfig = missingConfig;
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('jb_auth_token');
}

export function setStoredAuthToken(token: string | null) {
  if (typeof localStorage === 'undefined') return;
  if (token) {
    localStorage.setItem('jb_auth_token', token);
  } else {
    localStorage.removeItem('jb_auth_token');
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';

  const send = async (csrfOverride?: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers as Record<string, string> | undefined),
    };

    const token = getStoredAuthToken();
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (isMutation) {
      const csrf = csrfOverride !== undefined ? csrfOverride : await ensureCsrfToken();
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }
    }
    return fetch(path, {
      ...options,
      credentials: 'include',
      headers,
    });
  };

  let res = await send();
  let text = await res.text();
  let data: any = {};
  let jsonValid = true;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      jsonValid = false;
      data = { raw: text };
    }
  }

  if (
    res.status === 403 &&
    isMutation &&
    (data?.code === 'CSRF_INVALID' || String(data?.error || '').includes('CSRF'))
  ) {
    const fresh = await fetchFreshCsrfToken();
    if (fresh) {
      res = await send(fresh);
      text = await res.text();
      jsonValid = true;
      data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          jsonValid = false;
          data = { raw: text };
        }
      }
    }
  }

  if (!res.ok) {
    let message = data?.error || data?.message;
    if (!message && typeof data?.raw === 'string' && data.raw.trim()) {
      const titleMatch = data.raw.match(/<title[^>]*>([^<]+)<\/title>/i);
      const snippet = (titleMatch ? titleMatch[1] : data.raw.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      if (snippet) {
        message = `HTTP ${res.status} (${snippet})`;
      }
    }
    throw new ApiError(
      message ||
        (res.status === 403
          ? 'Request blocked (HTTP 403 before reaching the API). Check Vercel Deployment Protection / Firewall or refresh the page.'
          : `Request failed (${res.status})`),
      res.status,
      data?.code,
      data?.missingConfig
    );
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (text && (!jsonValid || contentType.includes('text/html') || text.trimStart().startsWith('<'))) {
    throw new ApiError(
      'API returned an HTML page instead of JSON. Reload the page or open in a standalone tab (and ensure /api/index is deployed on Vercel).',
      res.status || 502,
      'INVALID_API_RESPONSE'
    );
  }

  return data as T;
}
