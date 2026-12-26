import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __l7DeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

function getGlobalPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === 'undefined') return null;
  return window.__l7DeferredPrompt || null;
}

function detectStandaloneInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const isInIframe = window.self !== window.top;
    if (isInIframe) return false;
  } catch {
    return false;
  }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
}

function detectAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /android/.test(window.navigator.userAgent.toLowerCase());
}

function detectInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line\/|Telegram|Twitter|Snapchat|MicroMessenger|; wv\)/i.test(ua);
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getGlobalPrompt()
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneInstalled());
  const [isIOS] = useState<boolean>(() => detectIOS());
  const [isAndroid] = useState<boolean>(() => detectAndroid());
  const [isInAppBrowser] = useState<boolean>(() => detectInAppBrowser());

  useEffect(() => {
    setIsInstalled(detectStandaloneInstalled());

    // Sync any prompt captured before React mounted
    const initial = getGlobalPrompt();
    if (initial) {
      setDeferredPrompt(initial);
    }

    const syncFromGlobal = () => {
      const p = getGlobalPrompt();
      if (p) setDeferredPrompt(p);
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      window.__l7DeferredPrompt = promptEv;
      setDeferredPrompt(promptEv);
    };

    const handleAppInstalled = () => {
      window.__l7DeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('l7:pwa-prompt-ready', syncFromGlobal);
    window.addEventListener('l7:pwa-installed', handleAppInstalled);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('l7:pwa-prompt-ready', syncFromGlobal);
      window.removeEventListener('l7:pwa-installed', handleAppInstalled);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const target = deferredPrompt || getGlobalPrompt();
    if (!target) return 'unavailable';
    try {
      await target.prompt();
      const { outcome } = await target.userChoice;
      window.__l7DeferredPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  const waitForPrompt = useCallback((timeoutMs = 3500): Promise<BeforeInstallPromptEvent | null> => {
    const existing = getGlobalPrompt();
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve) => {
      let done = false;
      const cleanup = () => {
        window.removeEventListener('l7:pwa-prompt-ready', onReady);
        window.removeEventListener('beforeinstallprompt', onNative);
        window.clearTimeout(timer);
      };
      const finish = (p: BeforeInstallPromptEvent | null) => {
        if (done) return;
        done = true;
        cleanup();
        resolve(p);
      };
      const onReady = () => finish(getGlobalPrompt());
      const onNative = (e: Event) => {
        e.preventDefault();
        const ev = e as BeforeInstallPromptEvent;
        window.__l7DeferredPrompt = ev;
        setDeferredPrompt(ev);
        finish(ev);
      };
      const timer = window.setTimeout(() => finish(getGlobalPrompt()), timeoutMs);
      window.addEventListener('l7:pwa-prompt-ready', onReady);
      window.addEventListener('beforeinstallprompt', onNative);
    });
  }, []);

  const openInChromeAndroid = useCallback(() => {
    if (typeof window === 'undefined') return;
    const cleanUrl = window.location.href.replace(/^https?:\/\//i, '');
    const scheme = window.location.protocol === 'https:' ? 'https' : 'http';
    window.location.href = `intent://${cleanUrl}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt || getGlobalPrompt()),
    isInstalled,
    isIOS,
    isAndroid,
    isInAppBrowser,
    install,
    waitForPrompt,
    openInChromeAndroid,
  };
}
