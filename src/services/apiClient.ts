// Unified client API helper with CSRF header & in-memory Bearer token support
let adminBearerToken: string | null = null;
let userBearerToken: string | null = null;

export function setAdminBearerToken(token: string | null) {
  adminBearerToken = token;
}

export function getAdminBearerToken(): string | null {
  return adminBearerToken;
}

export function setUserBearerToken(token: string | null) {
  userBearerToken = token;
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  options: RequestInit & { authScope?: 'user' | 'admin' | 'none' } = {}
): Promise<T & { ok?: boolean; error?: string }> {
  const { authScope = 'user', headers, ...rest } = options;
  const reqHeaders = new Headers(headers || {});
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  reqHeaders.set('X-Requested-With', 'L7Client');

  if (authScope === 'admin' && adminBearerToken) {
    reqHeaders.set('Authorization', `Bearer ${adminBearerToken}`);
  } else if (authScope === 'user' && userBearerToken) {
    reqHeaders.set('Authorization', `Bearer ${userBearerToken}`);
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
        error: `Server returned status ${res.status}`,
      } as T & { ok?: boolean; error?: string };
    }

    const data = (await res.json()) as T & { ok?: boolean; error?: string };
    return data;
  } catch {
    return {
      ok: false,
      error: 'Connection interrupted. Retrying automatically...',
    } as T & { ok?: boolean; error?: string };
  }
}
