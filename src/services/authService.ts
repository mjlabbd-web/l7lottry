import { DemoUser } from '../types/platform';

const SESSION_KEY = 'l7_active_user_cache_v2';

/**
 * Demo account fallback has been removed completely.
 * Unauthenticated visitors are sent straight to the Registration page.
 */
export function getInitialSessionUser(): DemoUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoUser;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function cacheSessionUser(user: DemoUser | null): void {
  try {
    if (user) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function logoutDemoSession(): void {
  cacheSessionUser(null);
}

export function updateDemoUserProfile(updated: DemoUser): void {
  cacheSessionUser(updated);
}
