import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  apiRequest,
  setUserBearerToken,
} from '../services/apiClient';
import {
  logoutDemoSession,
  updateDemoUserProfile,
} from '../services/authService';
import {
  CrashAwayOutcome,
  CrashBetPanelState,
  CrashFlightPhase,
  CrashPreviousHand,
  CrashSimPlayer,
  INITIAL_CRASH_MULTIPLIERS,
  MyCrashBetRecord,
  createInitialCrashPanel,
  generateCrashPoint,
  generateRoundSimPlayers,
} from '../services/crashService';
import {
  calculateWinGoNetPayout,
  calculateWinGoWinFee,
  evaluateSelectionWin,
  getPeriodId,
  syncServerClock,
} from '../services/gameService';
import {
  LotteryDrawResult,
  LotteryGameType,
  LotteryInterval,
  evaluateLotterySelectionPayout,
  formatUsdFromBdt,
  getLotteryPeriodId,
  parseLotterySelection,
} from '../services/lotteryGamesService';
import { DEFAULT_DEPOSIT_NUMBERS, INITIAL_GAME_WALLETS } from '../services/paymentService';
import {
  PublicSitePayload,
  SiteSettings,
} from '../types/admin';
import {
  DemoBet,
  DemoUser,
  GameWalletItem,
  TransactionRecord,
  TransactionStatus,
  TransactionType,
  WinGoMode,
  WinGoResult,
} from '../types/platform';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'LOTTERY7',
  announcementText:
    "Dear Valued Member, To make depositing easier and faster, we've upgraded our deposit channels · WinGo, K3, 5D Win, L7 Crash & L7 Super Ace are live.",
  announcementTitle: 'Platform Announcement',
  announcementDetail:
    'Welcome to LOTTERY7! Enjoy live WinGo 30s/1m/3m/5m, L7 Crash, L7 Super Ace, and fast bKash/Nagad/USDT deposits & withdrawals.',
  maintenanceMode: false,
  maintenanceMessage: 'Platform is under scheduled maintenance. Please check back shortly.',
  registrationEnabled: true,
  depositsEnabled: true,
  withdrawalsEnabled: true,
  wingoEnabled: true,
  crashEnabled: true,
  superAceEnabled: true,
  defaultInviteCode: '97971872597',
  minDeposit: 100,
  minWithdraw: 200,
  banners: [
    {
      id: 'banner-1',
      src: '/assets/aistudio/IMG_20261221_154613_354_e2a245d7.jpg',
      alt: 'WinGo Bonus Consecutive 6 Wins Get 250',
      to: '/wingo',
      active: true,
    },
    {
      id: 'banner-2',
      src: '/assets/aistudio/IMG_20261221_154612_840_ad9da0e2.jpg',
      alt: '15% Loss Bonus',
      to: '/activity',
      active: true,
    },
    {
      id: 'banner-3',
      src: '/assets/aistudio/IMG_20261221_154612_843_937894e9.jpg',
      alt: 'ADS Fund Invitation Bonus',
      to: '/promotion',
      active: true,
    },
    {
      id: 'banner-4',
      src: '/assets/aistudio/IMG_20261221_154612_845_c7231704.jpg',
      alt: 'Weekly Bonus Extra Daily Invitation Bonus',
      to: '/promotion',
      active: true,
    },
    {
      id: 'banner-5',
      src: '/assets/aistudio/IMG_20261221_154612_982_7c46db2d.jpg',
      alt: 'Active Downline Salary',
      to: '/promotion',
      active: true,
    },
    {
      id: 'banner-6',
      src: '/assets/aistudio/IMG_20261221_154613_355_1625ab1d.jpg',
      alt: 'Second Recharge Bonus',
      to: '/deposit',
      active: true,
    },
    {
      id: 'banner-7',
      src: '/assets/aistudio/IMG_20261221_154613_299_c3a920ed.jpg',
      alt: 'Weekly Bonus Invitation',
      to: '/promotion',
      active: true,
    },
    {
      id: 'banner-8',
      src: '/assets/aistudio/IMG_20261221_154613_072_54a2b921.jpg',
      alt: 'Invitation Bonus',
      to: '/promotion',
      active: true,
    },
  ],
  depositNumbers: DEFAULT_DEPOSIT_NUMBERS,
  updatedAt: new Date().toISOString(),
};

interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'error' | 'info';
}

export interface CrashEngineSnapshot {
  roundNumber: number;
  phase: CrashFlightPhase;
  multiplier: number;
  waitProgress: number;
  phaseStart: number;
  flightStart: number;
  crashTarget: number;
  rayAngle: number;
  axisShift: number;
}

interface PlatformContextValue {
  user: DemoUser | null;
  authReady: boolean;
  impersonatedByAdmin: boolean;
  siteSettings: SiteSettings;
  recentServerWingoResults: Record<WinGoMode, WinGoResult[]>;
  wingoOverridesActive: Record<WinGoMode, boolean>;
  supabaseLiveConnected: boolean;
  balance: number;
  thirdPartyBalance: number;
  totalDepositAmount: number;
  totalWithdrawAmount: number;
  todayBonus: number;
  totalBonus: number;
  transactions: TransactionRecord[];
  gameWallets: GameWalletItem[];
  bets: DemoBet[];
  boundBkash: string;
  boundNagad: string;
  boundUsdt: string;
  hasDeposited: boolean;
  language: 'en' | 'bn';
  setLanguage: (lang: 'en' | 'bn') => void;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  registerUser: (params: {
    phone: string;
    password: string;
    confirmPassword: string;
    inviteCode?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginUser: (params: { phone: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  logoutUser: () => Promise<void>;
  applyImpersonatedUser: (payload: {
    user: DemoUser;
    token: string;
    transactions?: TransactionRecord[];
    bets?: DemoBet[];
  }) => void;
  exitImpersonation: () => Promise<void>;
  refreshSessionUser: () => Promise<void>;
  simulateDeposit: (amount: number, method: string, channel: string) => void;
  simulateWithdraw: (amount: number, method: string, account: string) => { ok: boolean; error?: string };
  placeDemoBet: (bet: Omit<DemoBet, 'id' | 'status' | 'payout'>) => { ok: boolean; error?: string };
  placeLotteryBet: (bet: {
    game: LotteryGameType;
    mode: LotteryInterval;
    period: string;
    selection: string;
    multiplier: number;
    amount: number;
  }) => { ok: boolean; error?: string };
  placeCrashBet: (amount: number, roundLabel: string) => { ok: boolean; error?: string };
  refundCrashBet: (amount: number, roundLabel: string) => void;
  settleCrashCashout: (payout: number, multiplier: number, roundLabel: string) => void;
  placeSlotBet: (
    amount: number,
    gameName: string,
    detail: string
  ) => { ok: boolean; needsDeposit?: boolean; error?: string };
  settleSlotWin: (payout: number, gameName: string, detail: string) => void;
  crashRoundNumber: number;
  crashPhase: CrashFlightPhase;
  crashHistory: number[];
  crashPanel1: CrashBetPanelState;
  crashPanel2: CrashBetPanelState;
  crashSimPlayers: CrashSimPlayer[];
  crashPreviousHand: CrashPreviousHand;
  crashMyBets: MyCrashBetRecord[];
  crashAwayOutcome: CrashAwayOutcome | null;
  crashCashoutToast: { mult: number; payout: number } | null;
  crashSoundEnabled: boolean;
  setCrashSoundEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setCrashPageMounted: (mounted: boolean) => void;
  stepCrashEngine: (now: number) => CrashEngineSnapshot;
  placeCrashPanelBet: (panelIdx: 1 | 2) => {
    ok: boolean;
    needsDeposit?: boolean;
    error?: string;
    action?: 'bet' | 'cancel' | 'cashout';
  };
  updateCrashPanel: (panelIdx: 1 | 2, updater: (prev: CrashBetPanelState) => CrashBetPanelState) => void;
  clearCrashAwayOutcome: () => void;
  settleBetsForPeriod: (
    period: string,
    payoutCalculator: (bet: DemoBet) => number,
    betFilter?: (bet: DemoBet) => boolean
  ) => { hadBets: boolean; won: boolean; totalPayout: number; totalStaked: number };
  transferAllToMain: () => void;
  claimDemoBonus: (amount: number, label: string) => boolean;
  redeemGiftCode: (code: string) => Promise<{ ok: boolean; amount?: number; error?: string }>;
  refreshBalance: () => void;
  applyServerUserSnapshot: (u: DemoUser) => void;
  setBoundBkash: (num: string) => void;
  setBoundNagad: (num: string) => void;
  setBoundUsdt: (addr: string) => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [impersonatedByAdmin, setImpersonatedByAdmin] = useState<boolean>(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [wingoOverridesActive, setWingoOverridesActive] = useState<Record<WinGoMode, boolean>>({
    [WinGoMode.SEC_30]: false,
    [WinGoMode.MIN_1]: false,
    [WinGoMode.MIN_3]: false,
    [WinGoMode.MIN_5]: false,
  });
  const [recentServerWingoResults, setRecentServerWingoResults] = useState<Record<WinGoMode, WinGoResult[]>>({
    [WinGoMode.SEC_30]: [],
    [WinGoMode.MIN_1]: [],
    [WinGoMode.MIN_3]: [],
    [WinGoMode.MIN_5]: [],
  });
  const [supabaseLiveConnected, setSupabaseLiveConnected] = useState<boolean>(false);

  const [balance, setBalance] = useState<number>(0);
  const [totalDepositAmount, setTotalDepositAmount] = useState<number>(0);
  const [totalWithdrawAmount, setTotalWithdrawAmount] = useState<number>(0);
  const [todayBonus, setTodayBonus] = useState<number>(0);
  const [totalBonus, setTotalBonus] = useState<number>(0);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [gameWallets, setGameWallets] = useState<GameWalletItem[]>(INITIAL_GAME_WALLETS);
  const [bets, setBets] = useState<DemoBet[]>([]);
  const betsRef = React.useRef<DemoBet[]>([]);
  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);
  const [boundBkash, setBoundBkash] = useState<string>('019****150');
  const [boundNagad, setBoundNagad] = useState<string>('013****589');
  const [boundUsdt, setBoundUsdt] = useState<string>('TQn9****8xLp');
  const [hasDeposited, setHasDeposited] = useState<boolean>(false);
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Authoritative refs so background Crash settlement always reads latest wallet & flags
  const balanceRef = React.useRef<number>(balance);
  const hasDepositedRef = React.useRef<boolean>(hasDeposited);
  const userRef = React.useRef<DemoUser | null>(user);
  const crashForcedTargetRef = React.useRef<number | null>(null);
  const crashFetchedRoundRef = React.useRef<number>(-1);
  const crashHardModeRef = React.useRef<boolean>(true);
  const siteSettingsRef = React.useRef<SiteSettings>(siteSettings);
  const slotSyncQueueRef = React.useRef<Promise<void>>(Promise.resolve());
  const pendingSlotSyncCountRef = React.useRef<number>(0);
  const lastLocalSettleAtRef = React.useRef<number>(0);
  const settlingPeriodsRef = React.useRef<Set<string>>(new Set());
  const notifiedPeriodsRef = React.useRef<Set<string>>(new Set());
  const activeRouteGraceRef = React.useRef<Map<string, number>>(new Map());

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    hasDepositedRef.current = hasDeposited;
  }, [hasDeposited]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    siteSettingsRef.current = siteSettings;
  }, [siteSettings]);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2600);
  }, []);

  const applyServerUserSnapshot = useCallback((u: DemoUser) => {
    const prev = userRef.current;
    const merged: DemoUser =
      prev && prev.id === u.id
        ? {
            ...prev,
            ...u,
            bankCards: u.bankCards !== undefined ? u.bankCards : prev.bankCards,
            vipClaims: u.vipClaims !== undefined ? u.vipClaims : prev.vipClaims,
            firstDepositBonus:
              u.firstDepositBonus !== undefined ? u.firstDepositBonus : prev.firstDepositBonus,
            requiredTurnover:
              u.requiredTurnover !== undefined ? u.requiredTurnover : prev.requiredTurnover,
            completedTurnover:
              u.completedTurnover !== undefined ? u.completedTurnover : prev.completedTurnover,
            remainingTurnover:
              u.remainingTurnover !== undefined ? u.remainingTurnover : prev.remainingTurnover,
          }
        : u;
    setUser(merged);
    userRef.current = merged;
    if (typeof merged.balance === 'number') {
      setBalance(Number(merged.balance.toFixed(2)));
      balanceRef.current = Number(merged.balance.toFixed(2));
    }
    if (typeof merged.totalDeposit === 'number') setTotalDepositAmount(merged.totalDeposit);
    if (typeof merged.totalWithdraw === 'number') setTotalWithdrawAmount(merged.totalWithdraw);
    if (typeof merged.hasDeposited === 'boolean') {
      setHasDeposited(merged.hasDeposited);
      hasDepositedRef.current = merged.hasDeposited;
    }
  }, []);

  const applyPublicPayload = useCallback((payload: Partial<PublicSitePayload>) => {
    if (typeof payload.serverTimeMs === 'number') {
      syncServerClock(payload.serverTimeMs);
    }
    if (payload.site) {
      setSiteSettings(payload.site);
      siteSettingsRef.current = payload.site;
    }
    if (payload.wingoOverridesActive) {
      setWingoOverridesActive(payload.wingoOverridesActive);
    }
    if (payload.crashControl && typeof payload.crashControl.hardMode === 'boolean') {
      crashHardModeRef.current = payload.crashControl.hardMode;
    }
    if (payload.recentResults) {
      setRecentServerWingoResults(payload.recentResults);
    }
    if (typeof payload.supabaseEnabled === 'boolean') {
      setSupabaseLiveConnected(payload.supabaseEnabled);
    }
  }, []);

  const USER_AWAY_TIMEOUT_MS = 5 * 60 * 1000;
  const LEFT_BROWSER_AT_KEY = 'l7_left_browser_at';
  const LAST_ACTIVE_AT_KEY = 'l7_last_active_at';

  const markUserActive = useCallback(() => {
    try {
      window.localStorage.setItem(LAST_ACTIVE_AT_KEY, String(Date.now()));
      window.localStorage.removeItem(LEFT_BROWSER_AT_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const markUserLeftBrowser = useCallback(() => {
    if (!userRef.current) return;
    try {
      const now = String(Date.now());
      window.localStorage.setItem(LEFT_BROWSER_AT_KEY, now);
      window.localStorage.setItem(LAST_ACTIVE_AT_KEY, now);
    } catch {
      // ignore storage errors
    }
  }, []);

  const isAwayExpired = useCallback((): boolean => {
    try {
      const leftAt = Number(window.localStorage.getItem(LEFT_BROWSER_AT_KEY) || 0);
      const lastActive = Number(window.localStorage.getItem(LAST_ACTIVE_AT_KEY) || 0);
      const since = leftAt > 0 ? leftAt : lastActive;
      if (!since || !Number.isFinite(since)) return false;
      return Date.now() - since >= USER_AWAY_TIMEOUT_MS;
    } catch {
      return false;
    }
  }, []);

  const clearUserLocalSession = useCallback(() => {
    setUserBearerToken(null);
    logoutDemoSession();
    try {
      window.localStorage.removeItem(LEFT_BROWSER_AT_KEY);
      window.localStorage.removeItem(LAST_ACTIVE_AT_KEY);
    } catch {
      // ignore storage errors
    }
    setUser(null);
    userRef.current = null;
    setImpersonatedByAdmin(false);
    setBalance(0);
    setHasDeposited(false);
    setTransactions([]);
    setBets([]);
  }, []);

  const refreshSessionUser = useCallback(async () => {
    try {
      if (isAwayExpired()) {
        try {
          await apiRequest('/api/auth/logout', { method: 'POST', authScope: 'user' });
        } catch {
          // ignore
        }
        const hadUser = Boolean(userRef.current);
        clearUserLocalSession();
        if (hadUser) {
          showToast('৫ মিনিট পর ফিরে আসার কারণে নিরাপত্তার জন্য আবার লগইন করুন।', 'info');
        }
        return;
      }

      const res = await apiRequest<{
        user: DemoUser | null;
        impersonatedByAdmin?: boolean;
        transactions?: TransactionRecord[];
        bets?: DemoBet[];
      }>('/api/auth/me', { authScope: 'user' });
      if (res.ok && res.user) {
        if (pendingSlotSyncCountRef.current === 0) {
          applyServerUserSnapshot(res.user);
          if (Array.isArray(res.transactions)) setTransactions(res.transactions);
        }
        setImpersonatedByAdmin(Boolean(res.impersonatedByAdmin));
        if (Array.isArray(res.bets)) {
          const prevPending = betsRef.current.filter((b) => b.status === 'Pending');
          if (prevPending.length > 0 && typeof window !== 'undefined') {
            const path = `${window.location.hash} ${window.location.pathname}`.toLowerCase();
            const isAdmin = path.includes('/admin');
            const onWinGo = path.includes('/wingo') && !path.includes('/trx-wingo');
            const onK3 = path.includes('/k3');
            const on5D = path.includes('/5d');
            const onTrx = path.includes('/trx-wingo');
            if (!isAdmin) {
              const settledById = new Map(res.bets.map((b) => [b.id, b]));
              const settledByComposite = new Map<string, DemoBet>();
              for (const sb of res.bets) {
                if (sb.status === 'Won' || sb.status === 'Lost') {
                  const ck = `${sb.period}|${sb.selection}|${sb.mode}`;
                  if (!settledByComposite.has(ck)) settledByComposite.set(ck, sb);
                }
              }
              const groupStats = new Map<
                string,
                { label: string; won: boolean; payout: number; onSameGame: boolean }
              >();
              for (const pb of prevPending) {
                const match =
                  settledById.get(pb.id) ||
                  settledByComposite.get(`${pb.period}|${pb.selection}|${pb.mode}`);
                if (!match || (match.status !== 'Won' && match.status !== 'Lost')) continue;
                const parsed = parseLotterySelection(pb.selection);
                const key = parsed.game
                  ? `${parsed.game}:${['1m', '3m', '5m', '10m'].includes(pb.mode) ? pb.mode : '1m'}:${pb.period}`
                  : `${['30s', '1m', '3m', '5m'].includes(pb.mode) ? pb.mode : '30s'}:${pb.period}`;
                if (notifiedPeriodsRef.current.has(key)) continue;
                const onSameGame =
                  parsed.game === 'k3'
                    ? onK3
                    : parsed.game === '5d'
                    ? on5D
                    : parsed.game === 'trx'
                    ? onTrx
                    : onWinGo;
                const label = parsed.game
                  ? `${parsed.game.toUpperCase()} ${pb.mode}`
                  : `WinGo ${pb.mode}`;
                const cur = groupStats.get(key) || { label, won: false, payout: 0, onSameGame };
                if (match.status === 'Won') {
                  cur.won = true;
                  cur.payout = Number((cur.payout + (match.payout || 0)).toFixed(2));
                }
                groupStats.set(key, cur);
              }
              for (const [key, stat] of groupStats.entries()) {
                if (stat.onSameGame) continue;
                notifiedPeriodsRef.current.add(key);
                if (stat.won) {
                  const amtText = key.startsWith('k3:') || key.startsWith('5d:') || key.startsWith('trx:')
                    ? formatUsdFromBdt(stat.payout)
                    : `৳${stat.payout.toFixed(2)}`;
                  showToast(`${stat.label} — Won +${amtText}!`, 'success');
                } else {
                  showToast(`${stat.label} — Result settled (Lost).`, 'info');
                }
              }
            }
          }
          setBets(res.bets);
          betsRef.current = res.bets;
        }
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          markUserActive();
        }
      } else if (res.status === 401 || (res.ok && res.user === null)) {
        // ONLY log out on explicit server auth rejection (401) or missing session,
        // NEVER on temporary network drops, timeouts, 429, or 5xx errors!
        clearUserLocalSession();
      }
    } catch {
      // ignore transient network error — keep logged-in user active
    } finally {
      setAuthReady(true);
    }
  }, [applyServerUserSnapshot, clearUserLocalSession, isAwayExpired, markUserActive, showToast]);

  // Initial load: public site settings + active user session
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const siteRes = await apiRequest<PublicSitePayload>('/api/site', { authScope: 'none' });
        if (active && siteRes.ok) applyPublicPayload(siteRes);
      } catch {
        // ignore
      }
      if (active) await refreshSessionUser();
    })();
    return () => {
      active = false;
    };
  }, [applyPublicPayload, refreshSessionUser]);

  const activeUserId = user?.id || null;

  // Real-time Server-Sent Events stream (enabled only on persistent Node server; Workers use Supabase Realtime)
  useEffect(() => {
    let active = true;
    let es: EventSource | null = null;
    (async () => {
      try {
        const cfg = await apiRequest<{ sseEnabled?: boolean }>('/api/config/public', {
          authScope: 'none',
        });
        if (!active || !cfg.sseEnabled) return;
        es = new EventSource('/api/stream');
        es.addEventListener('site', (ev) => {
          try {
            applyPublicPayload(JSON.parse((ev as MessageEvent).data));
          } catch {
            // ignore
          }
        });
        es.addEventListener('user_updated', (ev) => {
          try {
            const data = JSON.parse((ev as MessageEvent).data) as { user?: DemoUser };
            if (data.user && userRef.current?.id === data.user.id) {
              applyServerUserSnapshot(data.user);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('l7:user-sync'));
              }
              if (betsRef.current.some((b) => b.status === 'Pending')) {
                void refreshSessionUser();
              }
              if (data.user.isBanned) {
                showToast('Your account has been banned by admin.', 'error');
              }
            }
          } catch {
            // ignore
          }
        });
        es.addEventListener('wingo_result', (ev) => {
          try {
            const data = JSON.parse((ev as MessageEvent).data) as {
              mode: WinGoMode;
              result: WinGoResult;
            };
            if (data.mode && data.result) {
              setRecentServerWingoResults((prev) => ({
                ...prev,
                [data.mode]: [
                  data.result,
                  ...(prev[data.mode] || []).filter((r) => r.period !== data.result.period),
                ].slice(0, 50),
              }));
            }
          } catch {
            // ignore
          }
        });
      } catch {
        // ignore SSE setup errors
      }
    })();

    return () => {
      active = false;
      if (es) es.close();
    };
  }, [activeUserId, applyPublicPayload, applyServerUserSnapshot, refreshSessionUser, showToast]);

  // Optional direct Supabase Realtime + user session polling + 5-min away guard
  useEffect(() => {
    let supaCleanup: (() => void) | null = null;
    let siteDebounceTimer: number | null = null;
    (async () => {
      try {
        const cfg = await apiRequest<{
          supabaseUrl: string;
          supabaseAnonKey: string;
          realtimeMode: string;
          sseEnabled?: boolean;
        }>('/api/config/public', { authScope: 'none' });
        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          setSupabaseLiveConnected(true);
          const supa = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
          const ch = supa
            .channel('l7-public-realtime')
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'l7_platform_state', filter: 'key=eq.site_settings' },
              () => {
                if (siteDebounceTimer !== null) window.clearTimeout(siteDebounceTimer);
                siteDebounceTimer = window.setTimeout(async () => {
                  siteDebounceTimer = null;
                  const fresh = await apiRequest<PublicSitePayload>('/api/site', { authScope: 'none' });
                  if (fresh.ok) applyPublicPayload(fresh);
                }, 1500);
              }
            )
            .on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'l7_wingo_results' },
              (payload) => {
                const r = payload?.new as Record<string, unknown> | undefined;
                if (!r || !r.mode || !r.period || r.number === undefined) return;
                const mode = String(r.mode) as WinGoMode;
                if (!['30s', '1m', '3m', '5m'].includes(mode)) return;
                const num = Number(r.number);
                if (!Number.isFinite(num) || num < 0 || num > 9) return;
                const fallbackColors: ('green' | 'red' | 'violet')[] =
                  num === 0
                    ? ['red', 'violet']
                    : num === 5
                      ? ['green', 'violet']
                      : num % 2 === 1
                        ? ['green']
                        : ['red'];
                const result: WinGoResult = {
                  period: String(r.period),
                  number: num,
                  size: r.size === 'Big' || r.size === 'Small' ? r.size : num >= 5 ? 'Big' : 'Small',
                  colors: Array.isArray(r.colors)
                    ? (r.colors as ('green' | 'red' | 'violet')[])
                    : fallbackColors,
                  timestamp: r.created_at
                    ? new Date(String(r.created_at)).toLocaleTimeString()
                    : new Date().toLocaleTimeString(),
                };
                setRecentServerWingoResults((prev) => ({
                  ...prev,
                  [mode]: [
                    result,
                    ...(prev[mode] || []).filter((item) => item.period !== result.period),
                  ].slice(0, 50),
                }));
              }
            )
            .subscribe();
          supaCleanup = () => {
            if (siteDebounceTimer !== null) window.clearTimeout(siteDebounceTimer);
            supa.removeChannel(ch);
          };
        }
      } catch {
        // ignore if not configured
      }
    })();

    const userPoll = window.setInterval(() => {
      if (userRef.current && document.visibilityState === 'visible') {
        markUserActive();
        void refreshSessionUser();
      }
    }, 30_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        markUserLeftBrowser();
      } else if (document.visibilityState === 'visible' && userRef.current) {
        if (isAwayExpired()) {
          void apiRequest('/api/auth/logout', { method: 'POST', authScope: 'user' }).catch(() => {});
          clearUserLocalSession();
          showToast('৫ মিনিট পর ফিরে আসার কারণে নিরাপত্তার জন্য আবার লগইন করুন।', 'info');
        } else {
          markUserActive();
          void refreshSessionUser();
        }
      }
    };
    const handlePageHide = () => {
      markUserLeftBrowser();
    };
    const handleUserActivity = () => {
      if (userRef.current && document.visibilityState === 'visible') {
        markUserActive();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pointerdown', handleUserActivity, { passive: true });
    window.addEventListener('keydown', handleUserActivity, { passive: true });

    return () => {
      if (supaCleanup) supaCleanup();
      window.clearInterval(userPoll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pointerdown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
    };
  }, [
    applyPublicPayload,
    clearUserLocalSession,
    isAwayExpired,
    markUserActive,
    markUserLeftBrowser,
    refreshSessionUser,
    showToast,
  ]);

  const registerUser = useCallback(
    async (params: { phone: string; password: string; confirmPassword: string; inviteCode?: string }) => {
      const res = await apiRequest<{ user?: DemoUser; token?: string }>('/api/auth/register', {
        method: 'POST',
        authScope: 'none',
        body: JSON.stringify(params),
      });
      if (res.ok && res.user) {
        if (res.token) setUserBearerToken(res.token);
        markUserActive();
        applyServerUserSnapshot(res.user);
        setTransactions([]);
        setBets([]);
        setImpersonatedByAdmin(false);
        showToast('Registration successful! Make a deposit to start playing.', 'success');
        return { ok: true };
      }
      return { ok: false, error: res.error || 'Registration failed' };
    },
    [applyServerUserSnapshot, markUserActive, showToast]
  );

  const loginUser = useCallback(
    async (params: { phone: string; password: string }) => {
      const res = await apiRequest<{
        user?: DemoUser;
        token?: string;
        transactions?: TransactionRecord[];
        bets?: DemoBet[];
      }>('/api/auth/login', {
        method: 'POST',
        authScope: 'none',
        body: JSON.stringify(params),
      });
      if (res.ok && res.user) {
        if (res.token) setUserBearerToken(res.token);
        markUserActive();
        applyServerUserSnapshot(res.user);
        setTransactions(res.transactions || []);
        setBets(res.bets || []);
        betsRef.current = res.bets || [];
        setImpersonatedByAdmin(false);
        showToast('Signed in successfully.', 'success');
        return { ok: true };
      }
      return { ok: false, error: res.error || 'Login failed' };
    },
    [applyServerUserSnapshot, markUserActive, showToast]
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', authScope: 'user' });
    } catch {
      // ignore
    }
    clearUserLocalSession();
    showToast('Logged out.', 'info');
  }, [clearUserLocalSession, showToast]);

  const applyImpersonatedUser = useCallback(
    (payload: {
      user: DemoUser;
      token: string;
      transactions?: TransactionRecord[];
      bets?: DemoBet[];
    }) => {
      setUserBearerToken(payload.token);
      applyServerUserSnapshot(payload.user);
      setTransactions(payload.transactions || []);
      setBets(payload.bets || []);
      betsRef.current = payload.bets || [];
      setImpersonatedByAdmin(true);
      showToast(`Logged into ${payload.user.username} (ID: ${payload.user.id})`, 'info');
    },
    [applyServerUserSnapshot, showToast]
  );

  const exitImpersonation = useCallback(async () => {
    await logoutUser();
  }, [logoutUser]);

  const formatTxTimestamp = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
      now.getHours()
    )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  };

  const makeOrderNo = (prefix: 'RC' | 'WD') => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(
      now.getHours()
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const tail = Math.floor(10000000 + Math.random() * 89999999);
    return `${prefix}${stamp}${tail}b`;
  };

  const simulateDeposit = useCallback(
    (amount: number, method: string, channel: string) => {
      if (!siteSettingsRef.current.depositsEnabled) {
        showToast('Deposits are temporarily paused by admin.', 'error');
        return;
      }
      const received =
        method.toLowerCase().includes('usdt') ? Number((amount * 1.02).toFixed(2)) : undefined;
      const tempId = makeOrderNo('RC');
      setTransactions((prev) => [
        {
          id: tempId,
          type: TransactionType.DEPOSIT,
          method,
          channel,
          amount,
          receivedAmount: received,
          status: TransactionStatus.PENDING,
          timestamp: formatTxTimestamp(),
          note: `${method} (${channel}) awaiting admin approval`,
        },
        ...prev,
      ]);
      showToast('Deposit submitted! Waiting for admin approval.', 'info');
      void apiRequest<{ user?: DemoUser; transaction?: TransactionRecord }>('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({ amount, method, channel }),
      }).then((res) => {
        if (res.ok) {
          if (res.user) applyServerUserSnapshot(res.user);
          if (res.transaction) {
            setTransactions((prev) =>
              prev.map((t) => (t.id === tempId ? res.transaction! : t))
            );
          }
        } else {
          setTransactions((prev) => prev.filter((t) => t.id !== tempId));
          showToast(res.error || 'Deposit submission failed.', 'error');
        }
      });
    },
    [applyServerUserSnapshot, showToast]
  );

  const simulateWithdraw = useCallback(
    (amount: number, method: string, account: string) => {
      if (!siteSettingsRef.current.withdrawalsEnabled) {
        return { ok: false, error: 'Withdrawals are temporarily paused by admin.' };
      }
      if (amount <= 0 || Number.isNaN(amount)) {
        return { ok: false, error: 'Enter a valid withdrawal amount.' };
      }
      const cards = Array.isArray(userRef.current?.bankCards) ? userRef.current!.bankCards! : [];
      if (cards.length === 0) {
        return {
          ok: false,
          error: 'উত্তোলনের আগে ব্যাংক কার্ড সেটআপ করুন।',
        };
      }
      const reqTurnover = Number(userRef.current?.requiredTurnover ?? 0);
      const compTurnover = Number(userRef.current?.completedTurnover ?? 0);
      const remTurnover = Math.max(
        0,
        Number(userRef.current?.remainingTurnover ?? Math.max(0, reqTurnover - compTurnover))
      );
      if (remTurnover > 0) {
        return {
          ok: false,
          error: `টার্নওভার সম্পূর্ণ হয়নি! (Completed: ৳${compTurnover.toFixed(2)}, Target: ৳${reqTurnover.toFixed(2)}, Remaining: ৳${remTurnover.toFixed(2)})`,
        };
      }
      if (amount > balanceRef.current) {
        return { ok: false, error: 'Insufficient withdrawable balance. Add funds via Deposit first.' };
      }
      setBalance((prev) => {
        const next = Number((prev - amount).toFixed(2));
        balanceRef.current = next;
        return next;
      });
      setTotalWithdrawAmount((prev) => prev + amount);
      const tempId = makeOrderNo('WD');
      setTransactions((prev) => [
        {
          id: tempId,
          type: TransactionType.WITHDRAW,
          method,
          channel: account,
          amount,
          status: TransactionStatus.PENDING,
          timestamp: formatTxTimestamp(),
          note: `${method} withdrawal to ${account}`,
          remark: '',
        },
        ...prev,
      ]);
      void apiRequest<{ user?: DemoUser; transaction?: TransactionRecord }>('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({ amount, method, account }),
      }).then((res) => {
        if (res.ok && res.user) {
          applyServerUserSnapshot(res.user);
          if (res.transaction) {
            setTransactions((prev) =>
              prev.map((t) => (t.id === tempId ? res.transaction! : t))
            );
          }
          showToast(`Withdrawal ৳${amount.toFixed(2)} submitted for approval.`, 'success');
        } else if (!res.ok) {
          showToast(res.error || 'Withdrawal rejected by server.', 'error');
          void refreshSessionUser();
        }
      });
      return { ok: true };
    },
    [applyServerUserSnapshot, refreshSessionUser, showToast]
  );

  const placeDemoBet = useCallback(
    (bet: Omit<DemoBet, 'id' | 'status' | 'payout'>) => {
      if (!siteSettingsRef.current.wingoEnabled) {
        return { ok: false, error: 'WinGo is temporarily paused by admin.' };
      }
      if (user?.isBanned) {
        return { ok: false, error: 'Your account is banned.' };
      }
      if (!hasDeposited) {
        return {
          ok: false,
          error: 'Please make a deposit first before placing any bet.',
        };
      }
      if (bet.amount > balance) {
        return { ok: false, error: 'Insufficient wallet balance. Use Deposit to add funds.' };
      }
      setBalance((prev) => Number((prev - bet.amount).toFixed(2)));
      if (user) {
        const nextUser = { ...user, exp: user.exp + Math.round(bet.amount * 10) };
        setUser(nextUser);
        updateDemoUserProfile(nextUser);
      }
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const formattedTs = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
        now.getHours()
      )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const newBet: DemoBet = {
        ...bet,
        id: `BET-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        status: 'Pending',
        payout: 0,
        timestamp: formattedTs,
      };
      setBets((prev) => {
        const next = [newBet, ...prev];
        betsRef.current = next;
        return next;
      });
      setTransactions((prev) => [
        {
          id: `PLY-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.BET,
          method: `WinGo ${bet.mode}`,
          amount: bet.amount,
          status: TransactionStatus.COMPLETED,
          timestamp: formattedTs,
          note: `Entry on ${bet.selection} (x${bet.multiplier})`,
        },
        ...prev,
      ]);
      const sentAt = Date.now();
      void apiRequest<{ user?: DemoUser }>('/api/bets/wingo', {
        method: 'POST',
        body: JSON.stringify(bet),
      })
        .then((res) => {
          if (lastLocalSettleAtRef.current > sentAt) {
            void refreshSessionUser();
            return;
          }
          if (res.ok && res.user) applyServerUserSnapshot(res.user);
          else if (!res.ok) void refreshSessionUser();
        })
        .catch(() => {
          void refreshSessionUser();
        });
      return { ok: true };
    },
    [applyServerUserSnapshot, balance, hasDeposited, refreshSessionUser, user]
  );

  const placeLotteryBet = useCallback(
    (bet: {
      game: LotteryGameType;
      mode: LotteryInterval;
      period: string;
      selection: string;
      multiplier: number;
      amount: number;
    }) => {
      if (!siteSettingsRef.current.wingoEnabled) {
        return { ok: false, error: 'Lottery games are temporarily paused by admin.' };
      }
      if (user?.isBanned) {
        return { ok: false, error: 'Your account is banned.' };
      }
      if (!hasDeposited) {
        return { ok: false, error: 'Please make a deposit first before placing any bet.' };
      }
      if (bet.amount <= 0 || bet.amount > balance) {
        return { ok: false, error: 'Insufficient wallet balance. Use Deposit to add funds.' };
      }
      setBalance((prev) => Number((prev - bet.amount).toFixed(2)));
      if (user) {
        const nextUser = { ...user, exp: user.exp + Math.round(bet.amount * 10) };
        setUser(nextUser);
        updateDemoUserProfile(nextUser);
      }
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const formattedTs = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
        now.getHours()
      )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const newBet: DemoBet = {
        id: `BET-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        mode: bet.mode as DemoBet['mode'],
        period: bet.period,
        selection: bet.selection,
        multiplier: bet.multiplier,
        amount: bet.amount,
        status: 'Pending',
        payout: 0,
        timestamp: formattedTs,
      };
      setBets((prev) => {
        const next = [newBet, ...prev];
        betsRef.current = next;
        return next;
      });
      setTransactions((prev) => [
        {
          id: `PLY-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.BET,
          method: `${bet.game.toUpperCase()} ${bet.mode}`,
          amount: bet.amount,
          status: TransactionStatus.COMPLETED,
          timestamp: formattedTs,
          note: `Entry on ${bet.selection} (x${bet.multiplier})`,
        },
        ...prev,
      ]);
      const sentAt = Date.now();
      void apiRequest<{ user?: DemoUser }>('/api/bets/lottery', {
        method: 'POST',
        body: JSON.stringify(bet),
      })
        .then((res) => {
          if (lastLocalSettleAtRef.current > sentAt) {
            void refreshSessionUser();
            return;
          }
          if (res.ok && res.user) applyServerUserSnapshot(res.user);
          else if (!res.ok) void refreshSessionUser();
        })
        .catch(() => {
          void refreshSessionUser();
        });
      return { ok: true };
    },
    [applyServerUserSnapshot, balance, hasDeposited, refreshSessionUser, user]
  );

  const placeCrashBet = useCallback(
    (amount: number, roundLabel: string) => {
      if (!hasDepositedRef.current) {
        return {
          ok: false,
          error: 'Please make a deposit first before placing any bet.',
        };
      }
      if (amount <= 0 || Number.isNaN(amount)) {
        return { ok: false, error: 'Enter a valid bet amount.' };
      }
      if (amount > balanceRef.current) {
        return { ok: false, error: 'Insufficient balance. Deposit funds first.' };
      }
      const nextBal = Number((balanceRef.current - amount).toFixed(2));
      balanceRef.current = nextBal;
      setBalance(nextBal);
      if (userRef.current) {
        const nextUser = { ...userRef.current, exp: userRef.current.exp + Math.round(amount * 10) };
        userRef.current = nextUser;
        setUser(nextUser);
        updateDemoUserProfile(nextUser);
      }
      setTransactions((prev) => [
        {
          id: `AVB-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.BET,
          method: 'L7 Crash',
          amount,
          status: TransactionStatus.COMPLETED,
          timestamp: formatTxTimestamp(),
          note: `L7 Crash bet on ${roundLabel}`,
        },
        ...prev,
      ]);
      void apiRequest('/api/bets/sync-tx', {
        method: 'POST',
        body: JSON.stringify({ kind: 'bet', amount, method: 'L7 Crash', note: `L7 Crash bet on ${roundLabel}` }),
      });
      return { ok: true };
    },
    []
  );

  const refundCrashBet = useCallback((amount: number, roundLabel: string) => {
    if (amount <= 0) return;
    const nextBal = Number((balanceRef.current + amount).toFixed(2));
    balanceRef.current = nextBal;
    setBalance(nextBal);
    setTransactions((prev) => [
      {
        id: `AVR-${Math.floor(100000 + Math.random() * 899999)}`,
        type: TransactionType.BONUS,
        method: 'L7 Crash Refund',
        amount,
        status: TransactionStatus.COMPLETED,
        timestamp: formatTxTimestamp(),
        note: `Cancelled L7 Crash bet (${roundLabel})`,
      },
      ...prev,
    ]);
    void apiRequest('/api/bets/sync-tx', {
      method: 'POST',
      body: JSON.stringify({ kind: 'refund', amount, method: 'L7 Crash Refund', note: `Cancelled (${roundLabel})` }),
    });
  }, []);

  const settleCrashCashout = useCallback((payout: number, multiplier: number, roundLabel: string) => {
    if (payout <= 0) return;
    const rounded = Number(payout.toFixed(2));
    const nextBal = Number((balanceRef.current + rounded).toFixed(2));
    balanceRef.current = nextBal;
    setBalance(nextBal);
    setTransactions((prev) => [
      {
        id: `AVW-${Math.floor(100000 + Math.random() * 899999)}`,
        type: TransactionType.WIN,
        method: 'L7 Crash',
        amount: rounded,
        status: TransactionStatus.COMPLETED,
        timestamp: formatTxTimestamp(),
        note: `L7 Crash cashout at ${multiplier.toFixed(2)}x (${roundLabel})`,
      },
      ...prev,
    ]);
    void apiRequest('/api/bets/sync-tx', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'win',
        amount: rounded,
        method: 'L7 Crash',
        note: `Cashout at ${multiplier.toFixed(2)}x (${roundLabel})`,
      }),
    });
  }, []);

  const enqueueSlotSync = useCallback(
    (payload: { kind: 'bet' | 'win'; amount: number; method: string; note: string }) => {
      pendingSlotSyncCountRef.current += 1;
      slotSyncQueueRef.current = slotSyncQueueRef.current
        .then(async () => {
          const res = await apiRequest<{ user?: DemoUser }>('/api/bets/sync-tx', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          if (pendingSlotSyncCountRef.current === 1 && res.ok && res.user) {
            applyServerUserSnapshot(res.user);
          } else if (!res.ok && pendingSlotSyncCountRef.current === 1) {
            void refreshSessionUser();
          }
        })
        .catch(() => {
          if (pendingSlotSyncCountRef.current === 1) {
            void refreshSessionUser();
          }
        })
        .finally(() => {
          pendingSlotSyncCountRef.current = Math.max(0, pendingSlotSyncCountRef.current - 1);
        });
    },
    [applyServerUserSnapshot, refreshSessionUser]
  );

  const placeSlotBet = useCallback(
    (amount: number, gameName: string, detail: string) => {
      if (!siteSettingsRef.current.superAceEnabled) {
        return { ok: false, error: 'L7 Super Ace is temporarily paused by admin.' };
      }
      if (userRef.current?.isBanned) {
        return { ok: false, error: 'Your account is banned.' };
      }
      if (!hasDepositedRef.current) {
        return {
          ok: false,
          needsDeposit: true,
          error: 'Please make a deposit first before playing.',
        };
      }
      if (amount <= 0 || Number.isNaN(amount)) {
        return { ok: false, error: 'Invalid bet amount.' };
      }
      if (amount > balanceRef.current) {
        return {
          ok: false,
          needsDeposit: true,
          error: 'Insufficient balance. Deposit funds first.',
        };
      }
      const rounded = Number(amount.toFixed(2));
      const nextBal = Number((balanceRef.current - rounded).toFixed(2));
      balanceRef.current = nextBal;
      setBalance(nextBal);
      if (userRef.current) {
        const nextUser = { ...userRef.current, exp: userRef.current.exp + Math.max(1, Math.round(rounded * 10)) };
        userRef.current = nextUser;
        setUser(nextUser);
        updateDemoUserProfile(nextUser);
      }
      setTransactions((prev) => [
        {
          id: `SLT-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.BET,
          method: gameName,
          amount: rounded,
          status: TransactionStatus.COMPLETED,
          timestamp: formatTxTimestamp(),
          note: detail,
        },
        ...prev,
      ]);
      enqueueSlotSync({ kind: 'bet', amount: rounded, method: gameName, note: detail });
      return { ok: true };
    },
    [enqueueSlotSync]
  );

  const settleSlotWin = useCallback(
    (payout: number, gameName: string, detail: string) => {
      if (payout <= 0 || Number.isNaN(payout)) return;
      const rounded = Number(payout.toFixed(2));
      const nextBal = Number((balanceRef.current + rounded).toFixed(2));
      balanceRef.current = nextBal;
      setBalance(nextBal);
      setTransactions((prev) => [
        {
          id: `SLW-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.WIN,
          method: gameName,
          amount: rounded,
          status: TransactionStatus.COMPLETED,
          timestamp: formatTxTimestamp(),
          note: detail,
        },
        ...prev,
      ]);
      enqueueSlotSync({ kind: 'win', amount: rounded, method: gameName, note: detail });
    },
    [enqueueSlotSync]
  );

  // --- Global Persistent L7 Crash Engine ---
  const [crashRoundNumber, setCrashRoundNumber] = useState<number>(1043);
  const [crashPhase, setCrashPhase] = useState<CrashFlightPhase>('waiting');
  const [crashHistory, setCrashHistory] = useState<number[]>(INITIAL_CRASH_MULTIPLIERS);
  const [crashPanel1, setCrashPanel1] = useState<CrashBetPanelState>(() => createInitialCrashPanel(1));
  const [crashPanel2, setCrashPanel2] = useState<CrashBetPanelState>(() => createInitialCrashPanel(2));
  const [crashSimPlayers, setCrashSimPlayers] = useState<CrashSimPlayer[]>(() => generateRoundSimPlayers());
  const [crashPreviousHand, setCrashPreviousHand] = useState<CrashPreviousHand>(() => ({
    round: 1042,
    crashPoint: 2.67,
    players: generateRoundSimPlayers().map((p) =>
      p.targetCashout && p.targetCashout < 2.67
        ? { ...p, cashedMult: p.targetCashout, payout: Number((p.bet * p.targetCashout).toFixed(2)) }
        : p
    ),
  }));
  const [crashMyBets, setCrashMyBets] = useState<MyCrashBetRecord[]>([]);
  const [crashAwayOutcome, setCrashAwayOutcome] = useState<CrashAwayOutcome | null>(null);
  const [crashCashoutToast, setCrashCashoutToast] = useState<{ mult: number; payout: number } | null>(null);
  const [crashSoundEnabled, setCrashSoundEnabled] = useState<boolean>(true);

  const crashRuntimeRef = React.useRef<{
    roundNumber: number;
    phase: CrashFlightPhase;
    phaseStart: number;
    flightStart: number;
    crashTarget: number;
    multiplier: number;
    waitProgress: number;
    rayAngle: number;
    axisShift: number;
    panel1: CrashBetPanelState;
    panel2: CrashBetPanelState;
    simPlayers: CrashSimPlayer[];
    isPageMounted: boolean;
    lastRayTime: number;
    recentWinStreak: number;
    lastCrashPoint: number;
  } | null>(null);

  if (crashRuntimeRef.current === null) {
    const nowInit = typeof performance !== 'undefined' ? performance.now() : Date.now();
    crashRuntimeRef.current = {
      roundNumber: 1043,
      phase: 'waiting',
      phaseStart: nowInit,
      flightStart: nowInit,
      crashTarget: generateCrashPoint(),
      multiplier: 1.0,
      waitProgress: 100,
      rayAngle: 0,
      axisShift: 0,
      panel1: crashPanel1,
      panel2: crashPanel2,
      simPlayers: crashSimPlayers,
      isPageMounted: false,
      lastRayTime: nowInit,
      recentWinStreak: 0,
      lastCrashPoint: 2.67,
    };
  }

  const syncCrashPanelsToState = useCallback(() => {
    const rt = crashRuntimeRef.current;
    if (!rt) return;
    setCrashPanel1({ ...rt.panel1 });
    setCrashPanel2({ ...rt.panel2 });
  }, []);

  const triggerCrashCashoutInternal = useCallback(
    (panelIdx: 1 | 2, multOverride?: number): boolean => {
      const rt = crashRuntimeRef.current;
      if (!rt) return false;
      const panel = panelIdx === 1 ? rt.panel1 : rt.panel2;
      if (rt.phase !== 'flying' || !panel.active || panel.cashedOutMult !== null) {
        return false;
      }
      const cashMult = Number((multOverride ?? rt.multiplier).toFixed(2));
      const payout = Number((panel.activeStake * cashMult).toFixed(2));
      const updatedPanel: CrashBetPanelState = {
        ...panel,
        active: false,
        cashedOutMult: cashMult,
        cashedOutPayout: payout,
      };
      if (panelIdx === 1) {
        rt.panel1 = updatedPanel;
        setCrashPanel1(updatedPanel);
      } else {
        rt.panel2 = updatedPanel;
        setCrashPanel2(updatedPanel);
      }
      rt.recentWinStreak += 1;

      settleCrashCashout(payout, cashMult, `Round #${rt.roundNumber}`);
      setCrashCashoutToast({ mult: cashMult, payout });
      setTimeout(() => {
        setCrashCashoutToast((cur) => (cur && cur.mult === cashMult && cur.payout === payout ? null : cur));
      }, 2600);

      const nowStr = new Date().toTimeString().slice(0, 5);
      setCrashMyBets((prev) => [
        {
          id: `my-${Date.now()}-${panelIdx}`,
          round: rt.roundNumber,
          bet: panel.activeStake,
          mult: cashMult,
          payout,
          crashPoint: cashMult,
          time: nowStr,
        },
        ...prev,
      ]);

      if (!rt.isPageMounted) {
        setCrashAwayOutcome({
          id: Date.now() + panelIdx,
          round: rt.roundNumber,
          won: true,
          mult: cashMult,
          bet: panel.activeStake,
          payout,
        });
      }
      return true;
    },
    [settleCrashCashout]
  );

  const stepCrashEngine = useCallback(
    (now: number): CrashEngineSnapshot => {
      const rt = crashRuntimeRef.current!;
      const dt = Math.min(120, Math.max(0, now - rt.lastRayTime));
      rt.lastRayTime = now;
      const frameScale = dt / 16.67;

      const WAIT_MS = 4500;
      const CRASH_PAUSE_MS = 2600;
      const elapsed = now - rt.phaseStart;

      if (rt.phase === 'flying') {
        rt.rayAngle += 0.0028 * frameScale;
        rt.axisShift = (rt.axisShift + 0.55 * frameScale) % 42;
      } else {
        rt.rayAngle += 0.0008 * frameScale;
      }

      if (rt.phase === 'waiting') {
        rt.waitProgress = Math.max(0, (1 - elapsed / WAIT_MS) * 100);
        // Fetch admin forced crash target right before takeoff ONLY when actually on /l7crash
        // so background tabs (like /admin) never steal/consume the locked multiplier!
        if (
          elapsed >= 3000 &&
          crashFetchedRoundRef.current !== rt.roundNumber &&
          typeof window !== 'undefined' &&
          window.location.pathname.includes('l7crash')
        ) {
          crashFetchedRoundRef.current = rt.roundNumber;
          void apiRequest<{ forcedCrashPoint: number | null; hardMode?: boolean }>(
            '/api/crash/next-target',
            { method: 'POST', authScope: 'none' }
          ).then((res) => {
            if (res.ok && res.forcedCrashPoint && res.forcedCrashPoint >= 1.0) {
              crashForcedTargetRef.current = res.forcedCrashPoint;
            }
            if (res.ok && typeof res.hardMode === 'boolean') {
              crashHardModeRef.current = res.hardMode;
            }
          });
        }
        if (elapsed >= WAIT_MS) {
          const activateForTakeoff = (p: CrashBetPanelState): CrashBetPanelState => {
            if (p.queued) {
              return {
                ...p,
                queued: false,
                active: true,
                activeStake: p.activeStake || p.stake,
                cashedOutMult: null,
                cashedOutPayout: 0,
              };
            }
            if (p.autoBet && !p.active) {
              const res = placeCrashBet(p.stake, `Round #${rt.roundNumber}`);
              if (res.ok) {
                return {
                  ...p,
                  queued: false,
                  active: true,
                  activeStake: p.stake,
                  cashedOutMult: null,
                  cashedOutPayout: 0,
                };
              }
            }
            return p;
          };

          rt.panel1 = activateForTakeoff(rt.panel1);
          rt.panel2 = activateForTakeoff(rt.panel2);

          const activePanels = [rt.panel1, rt.panel2].filter((p) => p.active);
          const autoCashoutTargets = activePanels
            .filter((p) => p.autoCashout)
            .map((p) => Number(p.autoTargetInput))
            .filter((v) => !Number.isNaN(v) && v >= 1.02);
          const totalStake = activePanels.reduce((sum, p) => sum + (p.activeStake || p.stake), 0);

          rt.phase = 'flying';
          rt.phaseStart = now;
          rt.flightStart = now;
          const forcedCrash = crashForcedTargetRef.current;
          crashForcedTargetRef.current = null;
          rt.crashTarget =
            forcedCrash && forcedCrash >= 1.0
              ? forcedCrash
              : generateCrashPoint({
                  hasActiveBet: activePanels.length > 0,
                  totalStake,
                  recentWinStreak: rt.recentWinStreak,
                  autoCashoutTargets,
                  lastCrashPoint: rt.lastCrashPoint,
                });
          rt.multiplier = 1.0;

          syncCrashPanelsToState();
          setCrashPhase('flying');
        }
      } else if (rt.phase === 'flying') {
        const flySec = Math.max(0, (now - rt.flightStart) / 1000);
        let liveMult = Number(Math.pow(Math.E, 0.078 * flySec).toFixed(2));
        if (liveMult < 1.0) liveMult = 1.0;

        if (liveMult >= rt.crashTarget) {
          liveMult = rt.crashTarget;
          rt.multiplier = liveMult;
          rt.phase = 'crashed';
          rt.phaseStart = now;
          rt.lastCrashPoint = liveMult;

          const crashedRound = rt.roundNumber;
          const nowStr = new Date().toTimeString().slice(0, 5);
          const lossesToAdd: MyCrashBetRecord[] = [];
          let lastLossBet: { bet: number } | null = null;

          const settlePanelAtCrash = (p: CrashBetPanelState, idx: number): CrashBetPanelState => {
            if (p.active && p.cashedOutMult === null) {
              lossesToAdd.push({
                id: `my-loss-${Date.now()}-${idx}`,
                round: crashedRound,
                bet: p.activeStake,
                mult: null,
                payout: 0,
                crashPoint: liveMult,
                time: nowStr,
              });
              lastLossBet = { bet: p.activeStake };
            }
            return {
              ...p,
              active: false,
              activeStake: p.queued ? p.activeStake : 0,
              cashedOutMult: null,
              cashedOutPayout: 0,
            };
          };

          rt.panel1 = settlePanelAtCrash(rt.panel1, 1);
          rt.panel2 = settlePanelAtCrash(rt.panel2, 2);

          if (lossesToAdd.length > 0) {
            rt.recentWinStreak = 0;
            setCrashMyBets((prev) => [...lossesToAdd, ...prev]);
            if (!rt.isPageMounted && lastLossBet) {
              setCrashAwayOutcome({
                id: Date.now(),
                round: crashedRound,
                won: false,
                mult: liveMult,
                bet: (lastLossBet as { bet: number }).bet,
                payout: 0,
              });
            }
          }

          syncCrashPanelsToState();
          setCrashHistory((prev) => [liveMult, ...prev].slice(0, 30));
          setCrashPreviousHand({
            round: crashedRound,
            crashPoint: liveMult,
            players: rt.simPlayers,
          });
          setCrashPhase('crashed');
        } else {
          rt.multiplier = liveMult;

          // Auto Cashout check for Panel 1 & Panel 2
          const t1 = Number(rt.panel1.autoTargetInput);
          if (rt.panel1.active && rt.panel1.autoCashout && t1 >= 1.01 && liveMult >= t1) {
            triggerCrashCashoutInternal(1, t1);
          }
          const t2 = Number(rt.panel2.autoTargetInput);
          if (rt.panel2.active && rt.panel2.autoCashout && t2 >= 1.01 && liveMult >= t2) {
            triggerCrashCashoutInternal(2, t2);
          }

          // Live simulated player cashouts
          let simChanged = false;
          const nextSims = rt.simPlayers.map((p) => {
            if (p.cashedMult === null && p.targetCashout !== null && liveMult >= p.targetCashout) {
              simChanged = true;
              return {
                ...p,
                cashedMult: p.targetCashout,
                payout: Number((p.bet * p.targetCashout).toFixed(2)),
              };
            }
            return p;
          });
          if (simChanged) {
            rt.simPlayers = nextSims;
            setCrashSimPlayers(nextSims);
          }
        }
      } else if (rt.phase === 'crashed') {
        if (elapsed >= CRASH_PAUSE_MS) {
          rt.phase = 'waiting';
          rt.phaseStart = now;
          rt.multiplier = 1.0;
          rt.waitProgress = 100;
          rt.roundNumber += 1;
          rt.simPlayers = generateRoundSimPlayers();

          setCrashPhase('waiting');
          setCrashRoundNumber(rt.roundNumber);
          setCrashSimPlayers(rt.simPlayers);
        }
      }

      return {
        roundNumber: rt.roundNumber,
        phase: rt.phase,
        multiplier: rt.multiplier,
        waitProgress: rt.waitProgress,
        phaseStart: rt.phaseStart,
        flightStart: rt.flightStart,
        crashTarget: rt.crashTarget,
        rayAngle: rt.rayAngle,
        axisShift: rt.axisShift,
      };
    },
    [placeCrashBet, syncCrashPanelsToState, triggerCrashCashoutInternal]
  );

  // Background heartbeat while user is outside /l7crash so bets settle against account balance
  useEffect(() => {
    const id = window.setInterval(() => {
      const rt = crashRuntimeRef.current;
      if (rt && !rt.isPageMounted) {
        stepCrashEngine(performance.now());
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [stepCrashEngine]);

  const setCrashPageMounted = useCallback((mounted: boolean) => {
    if (crashRuntimeRef.current) {
      crashRuntimeRef.current.isPageMounted = mounted;
      crashRuntimeRef.current.lastRayTime = performance.now();
    }
  }, []);

  const clearCrashAwayOutcome = useCallback(() => {
    setCrashAwayOutcome(null);
  }, []);

  const updateCrashPanel = useCallback(
    (panelIdx: 1 | 2, updater: (prev: CrashBetPanelState) => CrashBetPanelState) => {
      const rt = crashRuntimeRef.current;
      if (!rt) return;
      if (panelIdx === 1) {
        rt.panel1 = updater(rt.panel1);
        setCrashPanel1(rt.panel1);
      } else {
        rt.panel2 = updater(rt.panel2);
        setCrashPanel2(rt.panel2);
      }
    },
    []
  );

  const placeCrashPanelBet = useCallback(
    (
      panelIdx: 1 | 2
    ): { ok: boolean; needsDeposit?: boolean; error?: string; action?: 'bet' | 'cancel' | 'cashout' } => {
      const rt = crashRuntimeRef.current;
      if (!rt) return { ok: false, error: 'Engine unavailable' };
      const panel = panelIdx === 1 ? rt.panel1 : rt.panel2;

      // 1. Flying & active -> Cash Out
      if (rt.phase === 'flying' && panel.active && panel.cashedOutMult === null) {
        const cashed = triggerCrashCashoutInternal(panelIdx);
        return { ok: cashed, action: 'cashout' };
      }

      // 2. Queued -> Cancel & Refund
      if (panel.queued) {
        const refundAmt = panel.activeStake || panel.stake;
        refundCrashBet(refundAmt, `Round #${rt.roundNumber}`);
        const nextPanel: CrashBetPanelState = {
          ...panel,
          queued: false,
          activeStake: 0,
        };
        if (panelIdx === 1) {
          rt.panel1 = nextPanel;
          setCrashPanel1(nextPanel);
        } else {
          rt.panel2 = nextPanel;
          setCrashPanel2(nextPanel);
        }
        showToast('Bet cancelled & refunded', 'info');
        return { ok: true, action: 'cancel' };
      }

      // 3. Place new bet (queues as RED pending until next round takeoff — or if already flying, stays RED pending for next flight!)
      if (!hasDepositedRef.current || balanceRef.current < panel.stake) {
        return {
          ok: false,
          needsDeposit: true,
          error: !hasDepositedRef.current
            ? 'Please make a deposit first before placing any bet.'
            : 'Insufficient balance. Deposit funds first.',
        };
      }

      const targetRound = rt.roundNumber + (rt.phase === 'waiting' ? 0 : 1);
      const res = placeCrashBet(panel.stake, `Round #${targetRound}`);
      if (!res.ok) {
        return {
          ok: false,
          needsDeposit: !hasDepositedRef.current || balanceRef.current < panel.stake,
          error: res.error,
        };
      }

      const nextPanel: CrashBetPanelState = {
        ...panel,
        queued: true,
        activeStake: panel.stake,
        cashedOutMult: null,
        cashedOutPayout: 0,
      };
      if (panelIdx === 1) {
        rt.panel1 = nextPanel;
        setCrashPanel1(nextPanel);
      } else {
        rt.panel2 = nextPanel;
        setCrashPanel2(nextPanel);
      }
      setCrashAwayOutcome(null);
      return { ok: true, action: 'bet' };
    },
    [placeCrashBet, refundCrashBet, showToast, triggerCrashCashoutInternal]
  );

  const settleBetsForPeriod = useCallback(
    (
      period: string,
      payoutCalculator: (bet: DemoBet) => number,
      betFilter?: (bet: DemoBet) => boolean
    ) => {
      const pendingForPeriod = betsRef.current.filter(
        (b) => b.period === period && b.status === 'Pending' && (!betFilter || betFilter(b))
      );

      if (pendingForPeriod.length === 0) {
        return { hadBets: false, won: false, totalPayout: 0, totalStaked: 0 };
      }

      lastLocalSettleAtRef.current = Date.now();

      let totalWinPayout = 0;
      let totalStaked = 0;

      const updatedMap = new Map<string, { status: 'Won' | 'Lost'; payout: number }>();
      for (const bet of pendingForPeriod) {
        totalStaked += bet.amount;
        const winAmount = payoutCalculator(bet);
        if (winAmount > 0) {
          totalWinPayout += winAmount;
          updatedMap.set(bet.id, { status: 'Won', payout: winAmount });
        } else {
          updatedMap.set(bet.id, { status: 'Lost', payout: 0 });
        }
      }

      setBets((prev) => {
        const next = prev.map((bet) => {
          const settled = updatedMap.get(bet.id);
          return settled ? { ...bet, ...settled } : bet;
        });
        betsRef.current = next;
        return next;
      });

      if (totalWinPayout > 0) {
        setBalance((prev) => {
          const next = Number((prev + totalWinPayout).toFixed(2));
          balanceRef.current = next;
          return next;
        });
        setTransactions((prev) => [
          {
            id: `WIN-${Math.floor(100000 + Math.random() * 899999)}`,
            type: TransactionType.WIN,
            method: 'WinGo Demo',
            amount: totalWinPayout,
            status: TransactionStatus.COMPLETED,
            timestamp: 'Just now',
            note: `Simulated WinGo payout for period ${period}`,
          },
          ...prev,
        ]);
      }

      return {
        hadBets: true,
        won: totalWinPayout > 0,
        totalPayout: Number(totalWinPayout.toFixed(2)),
        totalStaked: Number(totalStaked.toFixed(2)),
      };
    },
    []
  );

  // Global background WinGo + K3 + 5D + TrxWinGo settlement watcher (settles even after user clicks Back!)
  useEffect(() => {
    const getRouteGame = (): 'admin' | 'wingo' | 'k3' | '5d' | 'trx' | null => {
      const path = `${window.location.hash} ${window.location.pathname}`.toLowerCase();
      if (path.includes('/admin')) return 'admin';
      if (path.includes('/trx-wingo')) return 'trx';
      if (path.includes('/wingo')) return 'wingo';
      if (path.includes('/k3')) return 'k3';
      if (path.includes('/5d')) return '5d';
      return null;
    };
    const getDurMs = (m: string): number => {
      if (m === '30s') return 30_000;
      if (m === '1m') return 60_000;
      if (m === '3m') return 180_000;
      if (m === '5m') return 300_000;
      if (m === '10m') return 600_000;
      return 30_000;
    };
    const parseTsMs = (ts?: string): number => {
      if (!ts) return 0;
      const iso = ts.includes('T') || ts.includes('Z') ? ts : ts.replace(' ', 'T');
      const ms = Date.parse(iso);
      return Number.isFinite(ms) ? ms : 0;
    };

    const id = window.setInterval(() => {
      const routeGame = getRouteGame();
      if (routeGame === 'admin') return;
      const pending = betsRef.current.filter((b) => b.status === 'Pending');
      if (pending.length === 0) return;

      const nowMs = Date.now();
      const seen = new Set<string>();
      for (const bet of pending) {
        const parsed = parseLotterySelection(bet.selection);
        if (parsed.game) {
          const gameId = parsed.game;
          const lotMode = (['1m', '3m', '5m', '10m'].includes(bet.mode) ? bet.mode : '1m') as LotteryInterval;
          const currentPeriod = getLotteryPeriodId(gameId, lotMode);
          const durMs = getDurMs(lotMode);
          const tsMs = parseTsMs(bet.timestamp);
          const overdue =
            bet.period < currentPeriod ||
            (tsMs > 0 && Math.abs(nowMs - tsMs) < 3_600_000 && nowMs >= Math.floor(tsMs / durMs) * durMs + durMs);
          if (!overdue) continue;

          const key = `${gameId}:${lotMode}:${bet.period}`;
          if (
            seen.has(key) ||
            settlingPeriodsRef.current.has(key) ||
            notifiedPeriodsRef.current.has(key)
          ) {
            continue;
          }
          if (routeGame === gameId) {
            const firstSeen = activeRouteGraceRef.current.get(key) ?? nowMs;
            activeRouteGraceRef.current.set(key, firstSeen);
            if (nowMs - firstSeen < 1800) continue;
          }
          seen.add(key);
          settlingPeriodsRef.current.add(key);

          let retryAllowed = false;
          void apiRequest<{ result?: LotteryDrawResult }>(
            `/api/lottery/result?game=${encodeURIComponent(gameId)}&mode=${encodeURIComponent(lotMode)}&period=${encodeURIComponent(bet.period)}`,
            { authScope: 'none' }
          )
            .then((res) => {
              if (!res.ok || !res.result) {
                retryAllowed = true;
                return;
              }
              const result = res.result;
              let totalFee = 0;
              const prefix = `${gameId.toUpperCase()}:`;
              const settled = settleBetsForPeriod(
                bet.period,
                (b) => {
                  const evalRes = evaluateLotterySelectionPayout(b.selection, b.amount, result);
                  totalFee += evalRes.fee;
                  return evalRes.payout;
                },
                (b) => b.selection.startsWith(prefix)
              );
              if (settled.hadBets && !notifiedPeriodsRef.current.has(key)) {
                notifiedPeriodsRef.current.add(key);
                activeRouteGraceRef.current.delete(key);
                if (getRouteGame() !== 'admin') {
                  if (settled.won) {
                    const feeNote = totalFee > 0 ? ` (2% fee -৳${totalFee.toFixed(2)})` : '';
                    showToast(
                      `${gameId.toUpperCase()} ${lotMode} — Won +${formatUsdFromBdt(settled.totalPayout)}${feeNote}!`,
                      'success'
                    );
                  } else {
                    showToast(`${gameId.toUpperCase()} ${lotMode} — Result settled (Lost).`, 'info');
                  }
                }
                void refreshSessionUser();
              } else if (settled.hadBets) {
                void refreshSessionUser();
              }
            })
            .catch(() => {
              retryAllowed = true;
            })
            .finally(() => {
              if (retryAllowed) {
                window.setTimeout(() => {
                  settlingPeriodsRef.current.delete(key);
                }, 2500);
              } else {
                settlingPeriodsRef.current.delete(key);
              }
            });
          continue;
        }

        const winMode = (['30s', '1m', '3m', '5m'].includes(bet.mode) ? bet.mode : '30s') as WinGoMode;
        const currentPeriod = getPeriodId(winMode);
        const durMs = getDurMs(winMode);
        const tsMs = parseTsMs(bet.timestamp);
        const overdue =
          bet.period < currentPeriod ||
          (tsMs > 0 && Math.abs(nowMs - tsMs) < 3_600_000 && nowMs >= Math.floor(tsMs / durMs) * durMs + durMs);
        if (!overdue) continue;

        const key = `${winMode}:${bet.period}`;
        if (
          seen.has(key) ||
          settlingPeriodsRef.current.has(key) ||
          notifiedPeriodsRef.current.has(key)
        ) {
          continue;
        }
        if (routeGame === 'wingo') {
          const firstSeen = activeRouteGraceRef.current.get(key) ?? nowMs;
          activeRouteGraceRef.current.set(key, firstSeen);
          if (nowMs - firstSeen < 1800) continue;
        }
        seen.add(key);
        settlingPeriodsRef.current.add(key);

        let retryAllowed = false;
        void apiRequest<{ result?: WinGoResult }>(
          `/api/wingo/result?mode=${encodeURIComponent(winMode)}&period=${encodeURIComponent(bet.period)}`,
          { authScope: 'none' }
        )
          .then((res) => {
            if (!res.ok || !res.result) {
              retryAllowed = true;
              return;
            }
            const result = res.result;
            let totalFee = 0;
            const settled = settleBetsForPeriod(
              bet.period,
              (b) => {
                const mult = evaluateSelectionWin(b.selection, result);
                if (mult <= 0) return 0;
                totalFee += calculateWinGoWinFee(b.amount, mult);
                return calculateWinGoNetPayout(b.amount, mult);
              },
              (b) => !parseLotterySelection(b.selection).game
            );
            if (settled.hadBets && !notifiedPeriodsRef.current.has(key)) {
              notifiedPeriodsRef.current.add(key);
              activeRouteGraceRef.current.delete(key);
              if (getRouteGame() !== 'admin') {
                if (settled.won) {
                  const feeNote = totalFee > 0 ? ` (2% fee -৳${totalFee.toFixed(2)})` : '';
                  showToast(
                    `WinGo ${winMode} #${result.number} (${result.size}) — Won +৳${settled.totalPayout.toFixed(2)}${feeNote}!`,
                    'success'
                  );
                } else {
                  showToast(
                    `WinGo ${winMode} #${result.number} (${result.size}) — Result settled (Lost).`,
                    'info'
                  );
                }
              }
              void refreshSessionUser();
            } else if (settled.hadBets) {
              void refreshSessionUser();
            }
          })
          .catch(() => {
            retryAllowed = true;
          })
          .finally(() => {
            if (retryAllowed) {
              window.setTimeout(() => {
                settlingPeriodsRef.current.delete(key);
              }, 2500);
            } else {
              settlingPeriodsRef.current.delete(key);
            }
          });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [refreshSessionUser, settleBetsForPeriod, showToast]);

  const transferAllToMain = useCallback(() => {
    const sum = gameWallets.reduce((acc, g) => acc + g.balance, 0);
    setGameWallets((prev) => prev.map((g) => ({ ...g, balance: 0 })));
    if (sum > 0) {
      setBalance((prev) => Number((prev + sum).toFixed(2)));
    }
    showToast('All game wallets synced to Main Wallet.', 'success');
  }, [gameWallets, showToast]);

  const claimDemoBonus = useCallback(
    (amount: number, label: string): boolean => {
      if (!hasDeposited || totalDepositAmount <= 0) {
        showToast('ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস নেওয়া যাবে না।', 'error');
        return false;
      }
      setBalance((prev) => Number((prev + amount).toFixed(2)));
      setTodayBonus((prev) => Number((prev + amount).toFixed(2)));
      setTotalBonus((prev) => Number((prev + amount).toFixed(2)));
      setTransactions((prev) => [
        {
          id: `BNS-${Math.floor(100000 + Math.random() * 899999)}`,
          type: TransactionType.BONUS,
          method: label,
          amount,
          status: TransactionStatus.COMPLETED,
          timestamp: 'Just now',
          note: `Bonus claim: ${label}`,
        },
        ...prev,
      ]);
      showToast(`Claimed ৳${amount.toFixed(2)} ${label}!`, 'success');
      return true;
    },
    [hasDeposited, totalDepositAmount, showToast]
  );

  const redeemGiftCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; amount?: number; error?: string }> => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return { ok: false, error: 'Please enter a gift code.' };
      const res = await apiRequest<{
        amount?: number;
        turnoverMultiplier?: number;
        addedTurnover?: number;
        user?: DemoUser;
        transaction?: TransactionRecord;
      }>('/api/wallet/gift/redeem', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Failed to redeem gift code.' };
      }
      const reward = Number(res.amount ?? 0);
      const mult =
        typeof res.turnoverMultiplier === 'number' && Number.isFinite(res.turnoverMultiplier)
          ? res.turnoverMultiplier
          : 15;
      const addedTurn =
        typeof res.addedTurnover === 'number' && Number.isFinite(res.addedTurnover)
          ? res.addedTurnover
          : Number((reward * mult).toFixed(2));
      if (res.user) applyServerUserSnapshot(res.user);
      if (res.transaction) {
        setTransactions((prev) => [res.transaction!, ...prev]);
      }
      setTodayBonus((prev) => Number((prev + reward).toFixed(2)));
      setTotalBonus((prev) => Number((prev + reward).toFixed(2)));
      showToast(
        mult > 0
          ? `Gift Code applied! +৳${reward.toFixed(2)} (${mult}x turnover: ৳${addedTurn.toFixed(2)}).`
          : `Gift Code applied! +৳${reward.toFixed(2)} added.`,
        'success'
      );
      return { ok: true, amount: reward };
    },
    [applyServerUserSnapshot, showToast]
  );

  const refreshBalance = useCallback(() => {
    void refreshSessionUser();
    showToast('Wallet balance synced.', 'info');
  }, [refreshSessionUser, showToast]);

  const thirdPartyBalance = gameWallets.reduce((acc, item) => acc + item.balance, 0);

  return (
    <PlatformContext.Provider
      value={{
        user,
        authReady,
        impersonatedByAdmin,
        siteSettings,
        recentServerWingoResults,
        wingoOverridesActive,
        supabaseLiveConnected,
        balance,
        thirdPartyBalance,
        totalDepositAmount,
        totalWithdrawAmount,
        todayBonus,
        totalBonus,
        transactions,
        gameWallets,
        bets,
        boundBkash,
        boundNagad,
        boundUsdt,
        hasDeposited,
        language,
        setLanguage,
        showToast,
        registerUser,
        loginUser,
        logoutUser,
        applyImpersonatedUser,
        exitImpersonation,
        refreshSessionUser,
        simulateDeposit,
        simulateWithdraw,
        placeDemoBet,
        placeLotteryBet,
        placeCrashBet,
        refundCrashBet,
        settleCrashCashout,
        placeSlotBet,
        settleSlotWin,
        crashRoundNumber,
        crashPhase,
        crashHistory,
        crashPanel1,
        crashPanel2,
        crashSimPlayers,
        crashPreviousHand,
        crashMyBets,
        crashAwayOutcome,
        crashCashoutToast,
        crashSoundEnabled,
        setCrashSoundEnabled,
        setCrashPageMounted,
        stepCrashEngine,
        placeCrashPanelBet,
        updateCrashPanel,
        clearCrashAwayOutcome,
        settleBetsForPeriod,
        transferAllToMain,
        claimDemoBonus,
        redeemGiftCode,
        refreshBalance,
        applyServerUserSnapshot,
        setBoundBkash,
        setBoundNagad,
        setBoundUsdt,
      }}
    >
      {children}

      {/* Non-blocking Toast Banner */}
      <div className="pointer-events-none fixed top-16 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2 px-4 w-full max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg transition-all ${
              t.tone === 'error'
                ? 'bg-red-600'
                : t.tone === 'success'
                ? 'bg-emerald-600'
                : 'bg-slate-900/90'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </PlatformContext.Provider>
  );
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
