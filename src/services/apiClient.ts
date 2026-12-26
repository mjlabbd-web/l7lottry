// Unified client API helper with CSRF header & persistent user Bearer token fallback
const USER_TOKEN_KEY = 'l7_user_bearer_tok';
let adminBearerToken: string | null = null;
let userBearerToken: string | null = null;

function readStoredUserToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(USER_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setAdminBearerToken(token: string | null) {
  adminBearerToken = token;
}

export function getAdminBearerToken(): string | null {
  return adminBearerToken;
}

export function setUserBearerToken(token: string | null) {
  userBearerToken = token;
  if (typeof window !== 'undefined') {
    try {
      if (token) window.localStorage.setItem(USER_TOKEN_KEY, token);
      else window.localStorage.removeItem(USER_TOKEN_KEY);
    } catch {
      // ignore storage quota errors
    }
  }
}

export function getUserBearerToken(): string | null {
  if (!userBearerToken) {
    userBearerToken = readStoredUserToken();
  }
  return userBearerToken;
}

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'srv';
  const key = 'l7_device_id';
  try {
    let existing = window.localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) return existing;
    const raw = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}|${navigator.language}`;
    let h = 5381;
    for (let i = 0; i < raw.length; i++) h = ((h << 5) + h + raw.charCodeAt(i)) >>> 0;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Math.random().toString(36).slice(2, 18);
    existing = `dev_${h.toString(16)}_${rand}`;
    window.localStorage.setItem(key, existing);
    return existing;
  } catch {
    return 'dev_fallback';
  }
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  options: RequestInit & { authScope?: 'user' | 'admin' | 'none' } = {}
): Promise<T & { ok?: boolean; error?: string; status?: number }> {
  const { authScope = 'user', headers, ...rest } = options;
  const reqHeaders = new Headers(headers || {});
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  reqHeaders.set('X-Requested-With', 'L7Client');
  reqHeaders.set('X-Device-Id', getDeviceId());

  if (authScope === 'admin' && adminBearerToken) {
    reqHeaders.set('Authorization', `Bearer ${adminBearerToken}`);
  } else if (authScope === 'user') {
    const uTok = getUserBearerToken();
    if (uTok) reqHeaders.set('Authorization', `Bearer ${uTok}`);
  }

  try {
    const res = await fetch(url, {
      credentials: 'include',
      ...rest,
      headers: reqHeaders,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 429
            ? 'Server daily request limit reached (429). Please redeploy the updated build or try again shortly.'
            : `Server returned status ${res.status}`,
      } as T & { ok?: boolean; error?: string; status?: number };
    }

    const data = (await res.json()) as T & { ok?: boolean; error?: string; status?: number };
    return { ...data, status: res.status };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Connection interrupted. Retrying automatically...',
    } as T & { ok?: boolean; error?: string; status?: number };
  }
}
