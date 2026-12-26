import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Ban,
  CheckCircle2,
  Copy,
  Database,
  Dices,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, setAdminBearerToken } from '../services/apiClient';
import {
  getColorsForNumber,
  getPeriodId,
  getRemainingSeconds,
  getSizeForNumber,
  syncServerClock,
} from '../services/gameService';
import {
  getLotteryPeriodId,
  getLotteryRemainingSeconds,
  type LotteryGameType,
  type LotteryInterval,
} from '../services/lotteryGamesService';
import {
  AdminOverviewPayload,
  AdminUserRecord,
  DepositNumberItem,
  GiftCodeRecord,
  HomeBannerItem,
  LotteryOverridesMap,
  ServerTransaction,
  SiteSettings,
} from '../types/admin';
import { DemoBet, TransactionRecord, WinGoMode } from '../types/platform';

type AdminTab = 'overview' | 'wingo' | 'finance' | 'games' | 'users' | 'gifts' | 'banners' | 'site' | 'logs';

const WINGO_MODES: { mode: WinGoMode; label: string }[] = [
  { mode: WinGoMode.SEC_30, label: 'WinGo 30s' },
  { mode: WinGoMode.MIN_1, label: 'WinGo 1m' },
  { mode: WinGoMode.MIN_3, label: 'WinGo 3m' },
  { mode: WinGoMode.MIN_5, label: 'WinGo 5m' },
];

function getBallStyle(num: number): string {
  if (num === 0) return 'from-rose-500 via-fuchsia-600 to-purple-700';
  if (num === 5) return 'from-emerald-500 via-teal-500 to-purple-700';
  if ([1, 3, 7, 9].includes(num)) return 'from-emerald-400 to-emerald-700';
  return 'from-rose-500 to-red-700';
}

function renderTxStatusBadge(status: string) {
  if (status === 'Completed' || status === 'Approved') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
        Approved
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-400/40">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/40">
      Pending
    </span>
  );
}

interface MarketBucketItem {
  key: string;
  label: string;
  amount: number;
  count: number;
  tone: string;
}

const MarketBetSummary: React.FC<{
  title: string;
  period: string;
  bets: AdminOverviewPayload['bets'];
  kind: 'wingo' | 'k3' | '5d' | 'trx';
  showAllPending: boolean;
}> = ({ title, period, bets, kind, showAllPending }) => {
  const scoped = useMemo(() => {
    return bets.filter((b) => (showAllPending ? b.status === 'Pending' : b.period === period));
  }, [bets, period, showAllPending]);

  const buckets = useMemo<MarketBucketItem[]>(() => {
    const sum = {
      Big: { amt: 0, cnt: 0 },
      Small: { amt: 0, cnt: 0 },
      Green: { amt: 0, cnt: 0 },
      Red: { amt: 0, cnt: 0 },
      Violet: { amt: 0, cnt: 0 },
      Odd: { amt: 0, cnt: 0 },
      Even: { amt: 0, cnt: 0 },
      Other: { amt: 0, cnt: 0 },
    };
    const nums = Array.from({ length: 10 }, () => ({ amt: 0, cnt: 0 }));

    for (const b of scoped) {
      const amt = Number(b.amount) || 0;
      const raw = String(b.selection || '');
      let token = raw;
      if (kind === 'k3') token = raw.replace(/^K3:/, '');
      if (kind === '5d') {
        const parts = raw.replace(/^5D:/, '').split(':');
        token = parts[parts.length - 1] || raw;
      }
      if (kind === 'trx') token = raw.replace(/^TRX:/, '');

      const low = token.toLowerCase();
      if (low === 'big') {
        sum.Big.amt += amt;
        sum.Big.cnt += 1;
      } else if (low === 'small') {
        sum.Small.amt += amt;
        sum.Small.cnt += 1;
      } else if (low === 'green') {
        sum.Green.amt += amt;
        sum.Green.cnt += 1;
      } else if (low === 'red') {
        sum.Red.amt += amt;
        sum.Red.cnt += 1;
      } else if (low === 'violet') {
        sum.Violet.amt += amt;
        sum.Violet.cnt += 1;
      } else if (low === 'odd') {
        sum.Odd.amt += amt;
        sum.Odd.cnt += 1;
      } else if (low === 'even') {
        sum.Even.amt += amt;
        sum.Even.cnt += 1;
      } else if (/^[0-9]$/.test(token)) {
        const n = Number(token);
        nums[n].amt += amt;
        nums[n].cnt += 1;
      } else {
        sum.Other.amt += amt;
        sum.Other.cnt += 1;
      }
    }

    if (kind === 'wingo' || kind === 'trx') {
      const items: MarketBucketItem[] = [
        { key: 'Big', label: 'Big', amount: sum.Big.amt, count: sum.Big.cnt, tone: 'border-amber-400/40 bg-amber-500/10 text-amber-300' },
        { key: 'Small', label: 'Small', amount: sum.Small.amt, count: sum.Small.cnt, tone: 'border-sky-400/40 bg-sky-500/10 text-sky-300' },
        { key: 'Green', label: 'Green', amount: sum.Green.amt, count: sum.Green.cnt, tone: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300' },
        { key: 'Red', label: 'Red', amount: sum.Red.amt, count: sum.Red.cnt, tone: 'border-rose-400/40 bg-rose-500/10 text-rose-300' },
        { key: 'Violet', label: 'Violet', amount: sum.Violet.amt, count: sum.Violet.cnt, tone: 'border-purple-400/40 bg-purple-500/10 text-purple-300' },
      ];
      nums.forEach((n, idx) => {
        if (n.amt > 0) {
          items.push({
            key: `N${idx}`,
            label: `#${idx}`,
            amount: n.amt,
            count: n.cnt,
            tone: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200',
          });
        }
      });
      return items;
    }

    if (kind === 'k3') {
      return [
        { key: 'Big', label: 'Big', amount: sum.Big.amt, count: sum.Big.cnt, tone: 'border-amber-400/40 bg-amber-500/10 text-amber-300' },
        { key: 'Small', label: 'Small', amount: sum.Small.amt, count: sum.Small.cnt, tone: 'border-sky-400/40 bg-sky-500/10 text-sky-300' },
        { key: 'Odd', label: 'Odd', amount: sum.Odd.amt, count: sum.Odd.cnt, tone: 'border-rose-400/40 bg-rose-500/10 text-rose-300' },
        { key: 'Even', label: 'Even', amount: sum.Even.amt, count: sum.Even.cnt, tone: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300' },
        { key: 'Other', label: 'Totals/Same/Diff', amount: sum.Other.amt, count: sum.Other.cnt, tone: 'border-purple-400/40 bg-purple-500/10 text-purple-300' },
      ];
    }

    const fiveDItems: MarketBucketItem[] = [
      { key: 'Big', label: 'Big', amount: sum.Big.amt, count: sum.Big.cnt, tone: 'border-amber-400/40 bg-amber-500/10 text-amber-300' },
      { key: 'Small', label: 'Small', amount: sum.Small.amt, count: sum.Small.cnt, tone: 'border-sky-400/40 bg-sky-500/10 text-sky-300' },
      { key: 'Odd', label: 'Odd', amount: sum.Odd.amt, count: sum.Odd.cnt, tone: 'border-rose-400/40 bg-rose-500/10 text-rose-300' },
      { key: 'Even', label: 'Even', amount: sum.Even.amt, count: sum.Even.cnt, tone: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300' },
    ];
    nums.forEach((n, idx) => {
      if (n.amt > 0) {
        fiveDItems.push({
          key: `D${idx}`,
          label: `#${idx}`,
          amount: n.amt,
          count: n.cnt,
          tone: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200',
        });
      }
    });
    return fiveDItems;
  }, [scoped, kind]);

  const totalStake = useMemo(
    () => scoped.reduce((acc, b) => acc + (Number(b.amount) || 0), 0),
    [scoped]
  );

  return (
    <div className="rounded-xl bg-[#070D29] border border-[#1B2D73] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-extrabold text-sky-200">
          {title}{' '}
          <span className="font-mono-num text-slate-400 font-semibold">
            ({showAllPending ? 'All Pending' : `Period ${period.slice(-8)}`})
          </span>
        </div>
        <div className="text-[11px] font-bold text-amber-300 font-mono-num">
          Total Pool: ৳{totalStake.toFixed(2)} · {scoped.length} bet{scoped.length === 1 ? '' : 's'}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {buckets.map((item) => (
          <div
            key={item.key}
            className={`rounded-lg border px-2.5 py-2 flex flex-col justify-between ${item.tone}`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase opacity-90">
              <span>{item.label}</span>
              <span className="font-mono-num">{item.count}</span>
            </div>
            <div className="text-sm font-black font-mono-num text-white mt-0.5">
              ৳{item.amount.toFixed(2)}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10 pt-2">
        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
          Bettor User IDs
        </div>
        {scoped.length === 0 ? (
          <div className="text-[11px] text-slate-500 py-1">
            No bets placed on this round yet.
          </div>
        ) : (
          <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
            {scoped.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0C1540] border border-[#1E317A] px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-[#142362] font-mono-num font-bold text-sky-300">
                    ID: {b.userId}
                  </span>
                  <span className="font-semibold text-white truncate">
                    {b.username || 'User'}
                  </span>
                  <span className="font-bold text-amber-300">
                    {b.selection.replace(/^(K3:|5D:|TRX:)/, '')}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num font-black text-emerald-300">
                    ৳{Number(b.amount).toFixed(2)}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      b.status === 'Won'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : b.status === 'Lost'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { applyImpersonatedUser, showToast } = usePlatform();

  // Auth state
  const [statusLoading, setStatusLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // WinGo & Lottery Control state
  const [selectedMode, setSelectedMode] = useState<WinGoMode>(WinGoMode.SEC_30);
  const [tick, setTick] = useState(0);
  const [crashTargetInput, setCrashTargetInput] = useState('');
  const [k3Mode, setK3Mode] = useState<LotteryInterval>('1m');
  const [k3Dice, setK3Dice] = useState<[number, number, number]>([1, 2, 3]);
  const [fiveDMode, setFiveDMode] = useState<LotteryInterval>('1m');
  const [fiveDDigits, setFiveDDigits] = useState<[number, number, number, number, number]>([1, 2, 3, 4, 5]);
  const [trxMode, setTrxMode] = useState<LotteryInterval>('1m');

  // Users search & modals
  const [userSearch, setUserSearch] = useState('');
  const [balanceModalUser, setBalanceModalUser] = useState<AdminUserRecord | null>(null);
  const [balanceOp, setBalanceOp] = useState<'add' | 'deduct' | 'set'>('add');
  const [balanceAmount, setBalanceAmount] = useState('100');
  const [balanceNote, setBalanceNote] = useState('Admin balance adjustment');
  const [countAsDeposit, setCountAsDeposit] = useState(true);

  const [detailUser, setDetailUser] = useState<AdminUserRecord | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editVip, setEditVip] = useState('1');
  const [editExp, setEditExp] = useState('0');
  const [editDeposited, setEditDeposited] = useState(false);
  const [editNewPass, setEditNewPass] = useState('');

  // Draft site settings & banners
  const [siteDraft, setSiteDraft] = useState<SiteSettings | null>(null);
  const [bannersDraft, setBannersDraft] = useState<HomeBannerItem[]>([]);
  const [newBannerSrc, setNewBannerSrc] = useState('');
  const [newBannerAlt, setNewBannerAlt] = useState('');

  // Draft deposit numbers (bKash & Nagad)
  const depInitRef = useRef(false);
  const [depositNumbersDraft, setDepositNumbersDraft] = useState<DepositNumberItem[]>([]);
  const [depFilter, setDepFilter] = useState<'All' | 'bKash' | 'Nagad'>('All');
  const [newDepMethod, setNewDepMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [newDepLabel, setNewDepLabel] = useState('');
  const [newDepNumber, setNewDepNumber] = useState('');
  const [newDepMin, setNewDepMin] = useState('300');
  const [newDepMax, setNewDepMax] = useState('50000');
  const [quickBkashNo, setQuickBkashNo] = useState('');
  const [quickNagadNo, setQuickNagadNo] = useState('');
  const [savingDepositNumbers, setSavingDepositNumbers] = useState(false);

  // Gift Codes state
  const [gcCode, setGcCode] = useState('');
  const [gcAmount, setGcAmount] = useState('50');
  const [gcMaxUses, setGcMaxUses] = useState('1');
  const [gcTurnoverMult, setGcTurnoverMult] = useState('15');
  const [gcNote, setGcNote] = useState('');
  const [gcBusy, setGcBusy] = useState(false);

  // Market bet scope & dedicated tab filters
  const [marketShowAllPending, setMarketShowAllPending] = useState(false);
  const [financeFilter, setFinanceFilter] = useState<'All' | 'Pending' | 'Deposit' | 'Withdraw'>('All');
  const [gameHistoryFilter, setGameHistoryFilter] = useState<'All' | 'Aviator' | 'Slot'>('All');

  // Approve / Reject Note Modal state
  const [txDecision, setTxDecision] = useState<{
    tx: ServerTransaction;
    status: 'Completed' | 'Rejected';
  } | null>(null);
  const [txDecisionNote, setTxDecisionNote] = useState('');
  const [txDecisionBusy, setTxDecisionBusy] = useState(false);

  // Reset all registered users modal state
  const [resetUsersOpen, setResetUsersOpen] = useState(false);
  const [resetUsersInput, setResetUsersInput] = useState('');
  const [resetUsersBusy, setResetUsersBusy] = useState(false);

  const [newBannerTo, setNewBannerTo] = useState('/activity');
  const [savingSite, setSavingSite] = useState(false);

  const fetchOverview = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await apiRequest<AdminOverviewPayload>('/api/admin/overview', {
        authScope: 'admin',
      });
      if (res.ok && res.stats) {
        if (typeof res.serverTimeMs === 'number') {
          syncServerClock(res.serverTimeMs);
        }
        setOverview(res as AdminOverviewPayload);
        setSiteDraft((prev) => prev || res.site);
        setBannersDraft((prev) => (prev.length > 0 ? prev : res.site.banners));
        if (!depInitRef.current && Array.isArray(res.site.depositNumbers)) {
          depInitRef.current = true;
          setDepositNumbersDraft(res.site.depositNumbers);
        }
      } else if (res.error?.toLowerCase().includes('auth')) {
        setAuthenticated(false);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  const checkAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await apiRequest<{
        authenticated: boolean;
        needsSetup: boolean;
        usingEnvPasscode: boolean;
      }>('/api/admin/status', { authScope: 'admin' });
      if (res.ok) {
        setAuthenticated(Boolean(res.authenticated));
        setNeedsSetup(Boolean(res.needsSetup));
        setUsingEnvPasscode(Boolean(res.usingEnvPasscode));
        if (res.authenticated) {
          await fetchOverview();
        }
      }
    } finally {
      setStatusLoading(false);
    }
  }, [fetchOverview]);

  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus]);

  // Live countdown ticker for WinGo control panel
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Real-time SSE + Supabase Realtime + live polling (debounced to prevent Supabase log/egress spikes)
  useEffect(() => {
    if (!authenticated) return;
    let debounceTimer: number | null = null;
    const scheduleOverview = () => {
      if (document.visibilityState !== 'visible') return;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void fetchOverview();
      }, 1500);
    };
    let active = true;
    let es: EventSource | null = null;
    let supaCleanup: (() => void) | null = null;
    (async () => {
      try {
        const cfg = await apiRequest<{
          supabaseUrl: string;
          supabaseAnonKey: string;
          sseEnabled?: boolean;
        }>('/api/config/public', { authScope: 'none' });
        if (!active) return;
        if (cfg.sseEnabled) {
          try {
            es = new EventSource('/api/stream');
            es.addEventListener('admin_refresh', scheduleOverview);
            es.addEventListener('user_updated', scheduleOverview);
          } catch {
            // ignore SSE setup errors
          }
        }
        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          const supa = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
          const ch = supa
            .channel('l7-admin-realtime')
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'l7_platform_state' },
              scheduleOverview
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'l7_bets' },
              scheduleOverview
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'l7_transactions' },
              scheduleOverview
            )
            .subscribe();
          if (!active) {
            supa.removeChannel(ch);
            return;
          }
          supaCleanup = () => {
            supa.removeChannel(ch);
          };
        }
      } catch {
        // ignore if Supabase realtime unavailable
      }
    })();

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchOverview();
      }
    }, 30_000);
    return () => {
      active = false;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      if (es) es.close();
      if (supaCleanup) supaCleanup();
      window.clearInterval(poll);
    };
  }, [authenticated, fetchOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (needsSetup) {
        const res = await apiRequest<{ token?: string }>('/api/admin/setup', {
          method: 'POST',
          authScope: 'none',
          body: JSON.stringify({ password: passwordInput, confirmPassword: confirmInput }),
        });
        if (!res.ok) {
          setAuthError(res.error || 'Setup failed');
          return;
        }
        if (res.token) setAdminBearerToken(res.token);
        setNeedsSetup(false);
        setAuthenticated(true);
        setPasswordInput('');
        setConfirmInput('');
        await fetchOverview();
        showToast('Admin password saved and signed in!', 'success');
      } else {
        const res = await apiRequest<{ token?: string }>('/api/admin/login', {
          method: 'POST',
          authScope: 'none',
          body: JSON.stringify({ password: passwordInput }),
        });
        if (!res.ok) {
          setAuthError(res.error || 'Login failed');
          return;
        }
        if (res.token) setAdminBearerToken(res.token);
        setAuthenticated(true);
        setPasswordInput('');
        await fetchOverview();
        showToast('Admin Panel unlocked.', 'success');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await apiRequest('/api/admin/logout', { method: 'POST', authScope: 'admin' });
    setAdminBearerToken(null);
    setAuthenticated(false);
    setOverview(null);
  };

  // WinGo Override (locked strictly to the exact active period shown to all users)
  const handleSetWingoNumber = async (mode: WinGoMode, num: number | null) => {
    const targetPeriod = num === null ? undefined : getPeriodId(mode, 0);
    const res = await apiRequest<{
      wingoOverrides: AdminOverviewPayload['wingoOverrides'];
      serverTimeMs?: number;
    }>('/api/admin/wingo/override', {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({ mode, number: num, period: targetPeriod }),
    });
    if (!res.ok) {
      showToast(res.error || 'Failed to update WinGo result', 'error');
      return;
    }
    if (typeof res.serverTimeMs === 'number') {
      syncServerClock(res.serverTimeMs);
    }
    const lockedPeriod = res.wingoOverrides?.[mode]?.period || targetPeriod;
    setOverview((prev) => (prev ? { ...prev, wingoOverrides: res.wingoOverrides } : prev));
    showToast(
      num === null
        ? `WinGo ${mode} reset to auto draw`
        : `WinGo ${mode} Period ${lockedPeriod} locked to #${num} (${getSizeForNumber(num)}) for ALL users!`,
      'success'
    );
  };

  // K3 / 5D / TrxWinGo Override
  const handleLotteryOverride = async (
    game: LotteryGameType,
    mode: LotteryInterval,
    payload: {
      dice?: [number, number, number];
      digits?: [number, number, number, number, number];
      number?: number;
      clear?: boolean;
    }
  ) => {
    const res = await apiRequest<{ lotteryOverrides: LotteryOverridesMap }>(
      '/api/admin/lottery/override',
      {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ game, mode, ...payload }),
      }
    );
    if (!res.ok) {
      showToast(res.error || `Failed to update ${game.toUpperCase()} result`, 'error');
      return;
    }
    setOverview((prev) => (prev ? { ...prev, lotteryOverrides: res.lotteryOverrides } : prev));
    if (payload.clear) {
      showToast(`${game.toUpperCase()} ${mode} reset to auto draw`, 'success');
    } else if (game === 'k3' && payload.dice) {
      showToast(
        `K3 ${mode} locked to [${payload.dice.join(', ')}] (Sum ${payload.dice[0] + payload.dice[1] + payload.dice[2]})`,
        'success'
      );
    } else if (game === '5d' && payload.digits) {
      showToast(
        `5D ${mode} locked to [${payload.digits.join(' - ')}] (Sum ${payload.digits.reduce((a, b) => a + b, 0)})`,
        'success'
      );
    } else if (game === 'trx' && typeof payload.number === 'number') {
      showToast(`TrxWinGo ${mode} locked to #${payload.number} (${getSizeForNumber(payload.number)})`, 'success');
    }
  };

  // Crash Control
  const handleSaveCrashControl = async (nextCrashPoint: number | null, hardMode: boolean) => {
    const res = await apiRequest<{ crashControl: AdminOverviewPayload['crashControl'] }>(
      '/api/admin/crash/control',
      {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ nextCrashPoint, hardMode }),
      }
    );
    if (!res.ok) {
      showToast(res.error || 'Failed to update Crash control', 'error');
      return;
    }
    setOverview((prev) => (prev ? { ...prev, crashControl: res.crashControl } : prev));
    setCrashTargetInput('');
    showToast(
      nextCrashPoint === null
        ? 'L7 Crash set to normal hard algorithm'
        : `Next L7 Crash locked at ${nextCrashPoint.toFixed(2)}x`,
      'success'
    );
  };

  // Save Site Settings
  const handleSaveSite = async () => {
    if (!siteDraft) return;
    setSavingSite(true);
    try {
      const { depositNumbers: _omitDepositNumbers, ...siteWithoutDepositNumbers } = siteDraft;
      const res = await apiRequest<{ site: SiteSettings }>('/api/admin/site', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ ...siteWithoutDepositNumbers, banners: bannersDraft }),
      });
      if (!res.ok) {
        showToast(res.error || 'Could not save site settings', 'error');
        return;
      }
      setSiteDraft(res.site);
      setBannersDraft(res.site.banners);
      setOverview((prev) => (prev ? { ...prev, site: res.site } : prev));
      showToast('Site settings pushed LIVE to all users!', 'success');
    } finally {
      setSavingSite(false);
    }
  };

  // Save Banners
  const handleSaveBanners = async () => {
    setSavingSite(true);
    try {
      const res = await apiRequest<{ site: SiteSettings }>('/api/admin/site', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ banners: bannersDraft }),
      });
      if (!res.ok) {
        showToast(res.error || 'Could not update banners', 'error');
        return;
      }
      setSiteDraft(res.site);
      setBannersDraft(res.site.banners);
      setOverview((prev) => (prev ? { ...prev, site: res.site } : prev));
      showToast('Homepage banners updated LIVE!', 'success');
    } finally {
      setSavingSite(false);
    }
  };

  // Deposit Numbers (bKash & Nagad) live save & CRUD
  const saveDepositNumbers = async (nextList: DepositNumberItem[], successMsg: string) => {
    setSavingDepositNumbers(true);
    try {
      const res = await apiRequest<{ site: SiteSettings }>('/api/admin/site', {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ depositNumbers: nextList }),
      });
      if (!res.ok || !res.site) {
        showToast(res.error || 'Could not save deposit numbers.', 'error');
        return false;
      }
      const saved = Array.isArray(res.site.depositNumbers) ? res.site.depositNumbers : nextList;
      depInitRef.current = true;
      setDepositNumbersDraft(saved);
      setSiteDraft(res.site);
      setOverview((prev) => (prev ? { ...prev, site: res.site } : prev));
      showToast(successMsg, 'success');
      return true;
    } finally {
      setSavingDepositNumbers(false);
    }
  };

  const handleAddDepositNumber = async () => {
    const cleanedNo = newDepNumber.replace(/\s+/g, '').trim();
    if (cleanedNo.length < 6) {
      showToast('Enter a valid bKash/Nagad number.', 'error');
      return;
    }
    const min = Math.max(1, Math.floor(Number(newDepMin) || 100));
    const max = Math.max(min, Math.floor(Number(newDepMax) || 50000));
    const label =
      newDepLabel.trim().slice(0, 40) ||
      `${newDepMethod} #${depositNumbersDraft.filter((d) => d.method === newDepMethod).length + 1}`;
    const newItem: DepositNumberItem = {
      id: `dep-${newDepMethod.toLowerCase()}-${Date.now()}`,
      method: newDepMethod,
      label,
      walletNo: cleanedNo,
      min,
      max,
      active: true,
    };
    const nextList = [newItem, ...depositNumbersDraft];
    const ok = await saveDepositNumbers(nextList, `${newDepMethod} number added & pushed LIVE!`);
    if (ok) {
      setNewDepLabel('');
      setNewDepNumber('');
    }
  };

  const handleQuickReplaceMethod = async (target: 'bKash' | 'Nagad', rawNo: string) => {
    const cleanedNo = rawNo.replace(/\s+/g, '').trim();
    if (cleanedNo.length < 6) {
      showToast(`Enter a valid ${target} number first.`, 'error');
      return;
    }
    const hasTarget = depositNumbersDraft.some((d) => d.method === target);
    const nextList: DepositNumberItem[] = hasTarget
      ? depositNumbersDraft.map((d) =>
          d.method === target ? { ...d, walletNo: cleanedNo, active: true } : d
        )
      : [
          {
            id: `dep-${target.toLowerCase()}-${Date.now()}`,
            method: target,
            label: `${target}-Main`,
            walletNo: cleanedNo,
            min: target === 'bKash' ? 300 : 100,
            max: 50000,
            active: true,
          },
          ...depositNumbersDraft,
        ];
    const ok = await saveDepositNumbers(
      nextList,
      `All ${target} numbers updated to ${cleanedNo} LIVE!`
    );
    if (ok) {
      if (target === 'bKash') setQuickBkashNo('');
      else setQuickNagadNo('');
    }
  };

  const handleToggleDepositNumber = async (id: string) => {
    const nextList = depositNumbersDraft.map((d) =>
      d.id === id ? { ...d, active: !d.active } : d
    );
    await saveDepositNumbers(nextList, 'Deposit number status updated LIVE!');
  };

  const handleDeleteDepositNumber = async (id: string) => {
    const nextList = depositNumbersDraft.filter((d) => d.id !== id);
    await saveDepositNumbers(nextList, 'Deposit number removed & synced LIVE!');
  };

  const handleUpdateDepositNumberField = <K extends keyof DepositNumberItem>(
    id: string,
    field: K,
    value: DepositNumberItem[K]
  ) => {
    setDepositNumbersDraft((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  };

  const handleAddBanner = () => {
    if (!newBannerSrc.trim()) {
      showToast('Enter a valid banner image URL.', 'error');
      return;
    }
    setBannersDraft((prev) => [
      ...prev,
      {
        id: `banner-${Date.now()}`,
        src: newBannerSrc.trim(),
        alt: newBannerAlt.trim() || 'Promotional Banner',
        to: newBannerTo.trim() || '/activity',
        active: true,
      },
    ]);
    setNewBannerSrc('');
    setNewBannerAlt('');
  };

  // Balance Adjust
  const handleBalanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceModalUser) return;
    const amt = Number(balanceAmount);
    if (!Number.isFinite(amt) || amt < 0) {
      showToast('Enter a valid amount', 'error');
      return;
    }
    const res = await apiRequest(`/api/admin/users/${balanceModalUser.id}/balance`, {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({
        mode: balanceOp,
        amount: amt,
        note: balanceNote,
        countAsDeposit: balanceOp === 'add' ? countAsDeposit : false,
      }),
    });
    if (!res.ok) {
      showToast(res.error || 'Balance update failed', 'error');
      return;
    }
    showToast(`Updated balance for ${balanceModalUser.username}!`, 'success');
    setBalanceModalUser(null);
    await fetchOverview();
  };

  // Ban / Unban
  const handleToggleBan = async (u: AdminUserRecord) => {
    const nextBan = !u.isBanned;
    const res = await apiRequest(`/api/admin/users/${u.id}/ban`, {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({
        banned: nextBan,
        reason: nextBan ? 'Banned by administrator' : '',
      }),
    });
    if (!res.ok) {
      showToast(res.error || 'Could not update ban status', 'error');
      return;
    }
    showToast(nextBan ? `User #${u.id} banned!` : `User #${u.id} unbanned!`, 'success');
    await fetchOverview();
  };

  // One-click Enter User Account (Auto Login!)
  const handleImpersonate = async (u: AdminUserRecord) => {
    const res = await apiRequest<{
      user: AdminUserRecord;
      token: string;
      transactions: TransactionRecord[];
      bets: DemoBet[];
    }>(`/api/admin/users/${u.id}/impersonate`, {
      method: 'POST',
      authScope: 'admin',
    });
    if (!res.ok || !res.user || !res.token) {
      showToast(res.error || 'Failed to enter user account', 'error');
      return;
    }
    applyImpersonatedUser({
      user: res.user,
      token: res.token,
      transactions: res.transactions,
      bets: res.bets,
    });
    navigate('/account');
  };

  // Open Edit User Modal
  const openUserDetail = (u: AdminUserRecord) => {
    setDetailUser(u);
    setEditUsername(u.username);
    setEditPhone(u.phone);
    setEditVip(String(u.vipLevel));
    setEditExp(String(u.exp));
    setEditDeposited(u.hasDeposited);
    setEditNewPass('');
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailUser) return;
    const res = await apiRequest(`/api/admin/users/${detailUser.id}/update`, {
      method: 'POST',
      authScope: 'admin',
      body: JSON.stringify({
        username: editUsername,
        phone: editPhone,
        vipLevel: Number(editVip),
        exp: Number(editExp),
        hasDeposited: editDeposited,
        newPassword: editNewPass.trim() || undefined,
      }),
    });
    if (!res.ok) {
      showToast(res.error || 'Could not update user', 'error');
      return;
    }
    showToast(`User #${detailUser.id} updated!`, 'success');
    setDetailUser(null);
    await fetchOverview();
  };

  const openTxDecision = (tx: ServerTransaction, status: 'Completed' | 'Rejected') => {
    setTxDecision({ tx, status });
    setTxDecisionNote(tx.remark || '');
  };

  const handleTxStatus = async (
    txId: string,
    status: 'Completed' | 'Rejected',
    note?: string
  ) => {
    setTxDecisionBusy(true);
    try {
      const res = await apiRequest(`/api/admin/transactions/${txId}/status`, {
        method: 'POST',
        authScope: 'admin',
        body: JSON.stringify({ status, note: (note || '').trim() }),
      });
      if (!res.ok) {
        showToast(res.error || 'Failed to update transaction', 'error');
        return;
      }
      showToast(
        note?.trim()
          ? `Transaction marked ${status} with note`
          : `Transaction marked ${status}`,
        'success'
      );
      setTxDecision(null);
      setTxDecisionNote('');
      await fetchOverview();
    } finally {
      setTxDecisionBusy(false);
    }
  };

  const handleGenerateGiftCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(gcAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid gift code amount', 'error');
      return;
    }
    setGcBusy(true);
    try {
      const res = await apiRequest<{ giftCode?: GiftCodeRecord; giftCodes?: GiftCodeRecord[] }>(
        '/api/admin/gift-codes',
        {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({
            code: gcCode.trim() || undefined,
            amount: amt,
            maxUses: Math.max(1, Number(gcMaxUses) || 1),
            turnoverMultiplier:
              gcTurnoverMult.trim() === ''
                ? 15
                : Math.max(0, Math.min(50, Number(gcTurnoverMult) || 0)),
            note: gcNote.trim(),
          }),
        }
      );
      if (!res.ok) {
        showToast(res.error || 'Could not create gift code', 'error');
        return;
      }
      if (res.giftCodes) {
        setOverview((prev) => (prev ? { ...prev, giftCodes: res.giftCodes! } : prev));
      }
      setGcCode('');
      setGcNote('');
      showToast(`Gift code ${res.giftCode?.code || ''} created!`, 'success');
    } finally {
      setGcBusy(false);
    }
  };

  const handleToggleGiftCode = async (id: string) => {
    const res = await apiRequest<{ giftCodes?: GiftCodeRecord[] }>(
      `/api/admin/gift-codes/${id}/toggle`,
      { method: 'POST', authScope: 'admin' }
    );
    if (!res.ok) {
      showToast(res.error || 'Failed to toggle code', 'error');
      return;
    }
    if (res.giftCodes) {
      setOverview((prev) => (prev ? { ...prev, giftCodes: res.giftCodes! } : prev));
    }
  };

  const handleDeleteGiftCode = async (id: string) => {
    const res = await apiRequest<{ giftCodes?: GiftCodeRecord[] }>(
      `/api/admin/gift-codes/${id}`,
      { method: 'DELETE', authScope: 'admin' }
    );
    if (!res.ok) {
      showToast(res.error || 'Failed to delete code', 'error');
      return;
    }
    if (res.giftCodes) {
      setOverview((prev) => (prev ? { ...prev, giftCodes: res.giftCodes! } : prev));
    }
    showToast('Gift code deleted', 'info');
  };

  const handleResetAllUsers = async () => {
    if (resetUsersInput.trim() !== 'DELETE_ALL_USERS') {
      showToast('Type DELETE_ALL_USERS to confirm.', 'error');
      return;
    }
    setResetUsersBusy(true);
    try {
      const res = await apiRequest<{ deletedCount?: number }>(
        '/api/admin/users/reset-all',
        {
          method: 'POST',
          authScope: 'admin',
          body: JSON.stringify({ confirm: 'DELETE_ALL_USERS' }),
        }
      );
      if (!res.ok) {
        showToast(res.error || 'Failed to delete users', 'error');
        return;
      }
      setResetUsersOpen(false);
      setResetUsersInput('');
      showToast(`Deleted ${res.deletedCount ?? 0} registered user(s). Counts reset to 0.`, 'success');
      void fetchOverview();
    } finally {
      setResetUsersBusy(false);
    }
  };

  const filteredUsers = useMemo(() => {
    if (!overview) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return overview.users;
    return overview.users.filter(
      (u) =>
        u.id.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.inviteCode.toLowerCase().includes(q) ||
        (u.referredBy || '').toLowerCase().includes(q)
    );
  }, [overview, userSearch]);

  // Derived active mode period & countdown (rerenders every second via `tick`)
  const activePeriod = useMemo(() => {
    void tick;
    return getPeriodId(selectedMode);
  }, [selectedMode, tick]);

  const activeRemaining = useMemo(() => {
    void tick;
    return getRemainingSeconds(selectedMode);
  }, [selectedMode, tick]);

  // ===================== AUTH GATE =====================
  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#050A21] text-white flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-sky-300 font-semibold">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Loading Admin Panel...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#050A21] text-white flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#0C1540] border border-[#223585] p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] flex items-center justify-center shadow-lg">
              <ShieldCheck className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              {needsSetup ? 'Admin Panel First-Time Setup' : 'L7 Master Admin Controller'}
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              {needsSetup
                ? 'Set your private Admin password to lock and access the real-time website controller. Once saved, it cannot be overwritten without setting ADMIN_PASSCODE in server secrets.'
                : usingEnvPasscode
                  ? 'Enter your configured ADMIN_PASSCODE to control WinGo, Banners, Users & Site settings.'
                  : 'Enter your Admin password to manage the entire website in real time.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-200">
                {needsSetup ? 'Create Admin Password (min 6 chars)' : 'Admin Password'}
              </label>
              <div className="flex items-center gap-2 rounded-xl bg-[#070C27] border border-[#233786] px-3 py-2.5 focus-within:border-[#38BDF8]">
                <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password"
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-200">Confirm Admin Password</label>
                <div className="flex items-center gap-2 rounded-xl bg-[#070C27] border border-[#233786] px-3 py-2.5 focus-within:border-[#38BDF8]">
                  <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {authError && (
              <div className="rounded-xl bg-red-950/60 border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold shadow-md cursor-pointer disabled:opacity-50"
            >
              {authBusy ? 'Please wait...' : needsSetup ? 'Claim Admin Panel' : 'Unlock Admin Panel'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'wingo', label: 'WinGo Live', icon: Dices },
    { id: 'finance', label: 'Deposit & Withdraw', icon: ArrowLeftRight },
    { id: 'games', label: 'Aviator & Slot', icon: Gamepad2 },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'gifts', label: 'Gift Codes', icon: Gift },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
    { id: 'site', label: 'Site A-Z', icon: Sliders },
    { id: 'logs', label: 'All Logs', icon: ReceiptText },
  ];

  const stats = overview?.stats;

  return (
    <div className="min-h-screen bg-[#050A21] text-slate-100 pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B143E]/95 backdrop-blur border-b border-[#213380] px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white truncate">L7 Admin Controller</div>
            <div className="text-[10px] font-semibold flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {overview?.supabaseConfigured ? 'Supabase Realtime Connected' : 'Live Sync Active (SSE)'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void fetchOverview()}
            className="p-2 rounded-xl bg-[#12205C] hover:bg-[#1A2D7A] text-sky-300 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#12205C] hover:bg-[#1A2D7A] text-xs font-bold text-white cursor-pointer"
          >
            Open Site
          </button>
          <button
            type="button"
            onClick={() => void handleAdminLogout()}
            className="p-2 rounded-xl bg-red-950/70 hover:bg-red-900/70 text-red-300 cursor-pointer"
            title="Admin Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Clean Horizontal Tab Strip */}
      <div className="bg-[#081033] border-b border-[#1D2D70] overflow-x-auto">
        <div className="max-w-6xl mx-auto px-2 sm:px-4 flex gap-1 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] text-white shadow-md'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-3 sm:p-5 space-y-5">
        {/* ================= OVERVIEW TAB ================= */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total Users', value: stats?.totalUsers ?? 0, color: 'text-sky-300' },
                { label: 'Deposit Users', value: stats?.totalDepositUsers ?? 0, color: 'text-emerald-300' },
                {
                  label: 'Total Deposits',
                  value: `৳${(stats?.totalDepositAmount ?? 0).toLocaleString()}`,
                  color: 'text-emerald-400',
                },
                {
                  label: 'Total Withdraws',
                  value: `৳${(stats?.totalWithdrawAmount ?? 0).toLocaleString()}`,
                  color: 'text-amber-300',
                },
                {
                  label: 'User Balances',
                  value: `৳${(stats?.totalUserBalances ?? 0).toLocaleString()}`,
                  color: 'text-white',
                },
                { label: 'Total WinGo Bets', value: stats?.totalBetsCount ?? 0, color: 'text-indigo-300' },
                { label: 'Pending Withdraws', value: stats?.pendingWithdrawCount ?? 0, color: 'text-amber-400' },
                { label: 'Banned Users', value: stats?.bannedUsers ?? 0, color: 'text-rose-400' },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-3.5 space-y-1 shadow-md"
                >
                  <div className="text-[11px] font-semibold text-slate-400">{card.label}</div>
                  <div className={`text-xl font-black font-mono-num ${card.color}`}>{card.value}</div>
                </div>
              ))}
            </div>

            {/* Quick Action Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setTab('wingo')}
                className="rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0F2A7A] border border-sky-400/30 p-4 text-left space-y-1.5 cursor-pointer hover:brightness-110 transition"
              >
                <Dices className="w-6 h-6 text-amber-300" />
                <div className="text-sm font-extrabold text-white">WinGo Control</div>
                <div className="text-[11px] text-sky-200">Pick exact winning number live</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('users')}
                className="rounded-2xl bg-gradient-to-br from-[#065F46] to-[#064E3B] border border-emerald-400/30 p-4 text-left space-y-1.5 cursor-pointer hover:brightness-110 transition"
              >
                <Users className="w-6 h-6 text-emerald-300" />
                <div className="text-sm font-extrabold text-white">User Control</div>
                <div className="text-[11px] text-emerald-200">Balance, Ban &amp; Auto-Login</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('banners')}
                className="rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] border border-purple-400/30 p-4 text-left space-y-1.5 cursor-pointer hover:brightness-110 transition"
              >
                <ImageIcon className="w-6 h-6 text-purple-200" />
                <div className="text-sm font-extrabold text-white">Home Banners</div>
                <div className="text-[11px] text-purple-200">Change banners live</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('site')}
                className="rounded-2xl bg-gradient-to-br from-[#B45309] to-[#78350F] border border-amber-400/30 p-4 text-left space-y-1.5 cursor-pointer hover:brightness-110 transition"
              >
                <Sliders className="w-6 h-6 text-amber-200" />
                <div className="text-sm font-extrabold text-white">Site A-Z</div>
                <div className="text-[11px] text-amber-100">Maintenance &amp; Toggles</div>
              </button>
            </div>

            {/* Supabase Real-Time Connection Card */}
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#38BDF8]" />
                  <div>
                    <h2 className="text-sm font-extrabold text-white">Database &amp; Real-Time Sync Status</h2>
                    <p className="text-[11px] text-slate-400">
                      Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in server secrets to sync straight to Supabase.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                    overview?.supabaseConfigured
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  }`}
                >
                  {overview?.supabaseConfigured ? 'Supabase Active' : 'Local Live Server (SSE)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { label: 'SUPABASE_URL', ok: Boolean(overview?.supabaseUrlPresent) },
                  { label: 'SUPABASE_ANON_KEY', ok: Boolean(overview?.supabaseAnonPresent) },
                  { label: 'SUPABASE_SERVICE_ROLE_KEY', ok: Boolean(overview?.supabaseServicePresent) },
                ].map((envItem) => (
                  <div
                    key={envItem.label}
                    className="flex items-center justify-between rounded-xl bg-[#070D29] border border-[#1A2B6E] px-3 py-2"
                  >
                    <span className="font-mono-num text-[11px] text-slate-300">{envItem.label}</span>
                    <span className={`font-bold ${envItem.ok ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {envItem.ok ? 'Connected' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                Run <span className="font-mono-num text-sky-300">supabase_schema.sql</span> once inside your Supabase SQL Editor. Service Role keys stay strictly on the server for safety.
              </p>
            </div>
          </div>
        )}

        {/* ================= WINGO MARKET MANIPULATION TAB ================= */}
        {tab === 'wingo' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-white">WinGo Live Number Control</h2>
                  <p className="text-xs text-slate-400">
                    Pick any number below — EVERY user receives that exact result on the next draw!
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMarketShowAllPending((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                      marketShowAllPending
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : 'bg-[#070D29] border-[#233994] text-slate-300 hover:text-white'
                    }`}
                  >
                    {marketShowAllPending ? 'Showing: All Pending' : 'Showing: Active Period'}
                  </button>
                  <div className="rounded-xl bg-[#070D29] border border-[#233994] px-3.5 py-2 text-right">
                    <div className="text-[10px] font-bold text-slate-400">
                      Period: <span className="font-mono-num text-sky-300">{activePeriod}</span>
                    </div>
                    <div className="text-xl font-black font-mono-num text-amber-300 leading-tight">
                      {String(Math.floor(activeRemaining / 60)).padStart(2, '0')}:
                      {String(activeRemaining % 60).padStart(2, '0')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mode Selector */}
              <div className="grid grid-cols-4 gap-2">
                {WINGO_MODES.map((m) => {
                  const active = selectedMode === m.mode;
                  const locked = overview?.wingoOverrides?.[m.mode];
                  return (
                    <button
                      key={m.mode}
                      type="button"
                      onClick={() => setSelectedMode(m.mode)}
                      className={`relative py-2.5 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] border-sky-300 text-white shadow-md'
                          : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:bg-[#101C52]'
                      }`}
                    >
                      {m.label}
                      {locked && (
                        <span className="block text-[10px] text-amber-300 font-black mt-0.5">
                          Locked: #{locked.number}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Locked Status */}
              {overview?.wingoOverrides?.[selectedMode] ? (
                <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold text-amber-200">
                    Period{' '}
                    <span className="font-mono-num text-white">
                      {overview.wingoOverrides[selectedMode]?.period || activePeriod}
                    </span>{' '}
                    (<span className="text-white">{selectedMode}</span>) is LOCKED to{' '}
                    <span className="text-base font-black text-amber-300 mx-1">
                      #{overview.wingoOverrides[selectedMode]?.number}
                    </span>{' '}
                    ({getSizeForNumber(overview.wingoOverrides[selectedMode]!.number)} ·{' '}
                    {getColorsForNumber(overview.wingoOverrides[selectedMode]!.number).join('/')})
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSetWingoNumber(selectedMode, null)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Clear (Auto Random)
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-[#070D29] border border-[#1E317A] px-4 py-2.5 text-xs text-slate-300">
                  Mode <span className="font-bold text-white">{selectedMode}</span> is currently on{' '}
                  <span className="text-emerald-400 font-bold">Auto Random</span>. Tap a number below to force the next result.
                </div>
              )}

              {/* Big 0-9 Control Balls */}
              <div className="grid grid-cols-5 gap-2.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                  const isLockedHere = overview?.wingoOverrides?.[selectedMode]?.number === num;
                  const sizeLabel = getSizeForNumber(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => void handleSetWingoNumber(selectedMode, num)}
                      className={`rounded-2xl py-3 flex flex-col items-center justify-center gap-1 border-2 transition cursor-pointer active:scale-95 bg-gradient-to-b ${getBallStyle(
                        num
                      )} ${
                        isLockedHere
                          ? 'border-yellow-300 ring-2 ring-yellow-300/70 scale-[1.03]'
                          : 'border-white/20 hover:border-white/60'
                      }`}
                    >
                      <span className="text-2xl font-black text-white drop-shadow">{num}</span>
                      <span className="text-[10px] font-bold text-white/90 uppercase">{sizeLabel}</span>
                    </button>
                  );
                })}
              </div>

              <MarketBetSummary
                title={`WinGo ${selectedMode} Live Bets`}
                period={activePeriod}
                kind="wingo"
                showAllPending={marketShowAllPending}
                bets={(overview?.bets || []).filter((b) => {
                  const s = String(b.selection || '');
                  return (
                    !s.startsWith('K3:') &&
                    !s.startsWith('5D:') &&
                    !s.startsWith('TRX:') &&
                    b.mode === selectedMode
                  );
                })}
              />
            </div>

            {/* K3 Live Dice Control */}
            {(() => {
              const k3Key = `k3:${k3Mode}`;
              const k3Lock = overview?.lotteryOverrides?.[k3Key];
              const k3Period = getLotteryPeriodId('k3', k3Mode);
              const k3Rem = getLotteryRemainingSeconds(k3Mode);
              const k3Sum = k3Dice[0] + k3Dice[1] + k3Dice[2];
              return (
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-white">K3 Live Dice Control</h3>
                      <p className="text-xs text-slate-400">
                        Lock exact 3 dice (1–6) for the next K3 draw across all users.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#070D29] border border-[#233994] px-3 py-1.5 text-right">
                      <div className="text-[10px] font-bold text-slate-400">
                        Period: <span className="font-mono-num text-sky-300">{k3Period.slice(-8)}</span>
                      </div>
                      <div className="text-lg font-black font-mono-num text-amber-300 leading-tight">
                        {String(Math.floor(k3Rem / 60)).padStart(2, '0')}:{String(k3Rem % 60).padStart(2, '0')}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(['1m', '3m', '5m', '10m'] as LotteryInterval[]).map((m) => {
                      const locked = overview?.lotteryOverrides?.[`k3:${m}`];
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setK3Mode(m)}
                          className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            k3Mode === m
                              ? 'bg-[#2563EB] border-sky-300 text-white'
                              : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:bg-[#101C52]'
                          }`}
                        >
                          K3 {m}
                          {locked?.dice && (
                            <span className="block text-[10px] text-amber-300 font-black mt-0.5">
                              Locked: {locked.dice.join('-')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {k3Lock?.dice ? (
                    <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs font-bold text-amber-200">
                      <span>
                        Next K3 {k3Mode} LOCKED to [{k3Lock.dice.join(', ')}] (Sum{' '}
                        {k3Lock.dice[0] + k3Lock.dice[1] + k3Lock.dice[2]})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLotteryOverride('k3', k3Mode, { clear: true })}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Die {idx + 1}</div>
                        <select
                          value={k3Dice[idx]}
                          onChange={(e) => {
                            const next = [...k3Dice] as [number, number, number];
                            next[idx] = Number(e.target.value);
                            setK3Dice(next);
                          }}
                          className="w-16 rounded-xl bg-[#070D29] border border-[#223585] px-2.5 py-2 text-sm font-black font-mono-num text-white"
                        >
                          {[1, 2, 3, 4, 5, 6].map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    <div className="pt-4 flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-sky-300">
                        Sum: {k3Sum} ({k3Sum >= 11 ? 'Big' : 'Small'} · {k3Sum % 2 === 0 ? 'Even' : 'Odd'})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLotteryOverride('k3', k3Mode, { dice: k3Dice })}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Lock K3 Result
                      </button>
                    </div>
                  </div>

                  <MarketBetSummary
                    title={`K3 ${k3Mode} Live Bets`}
                    period={k3Period}
                    kind="k3"
                    showAllPending={marketShowAllPending}
                    bets={(overview?.bets || []).filter(
                      (b) => String(b.selection || '').startsWith('K3:') && String(b.mode) === k3Mode
                    )}
                  />
                </div>
              );
            })()}

            {/* 5D Live 5-Digit Control */}
            {(() => {
              const fdKey = `5d:${fiveDMode}`;
              const fdLock = overview?.lotteryOverrides?.[fdKey];
              const fdPeriod = getLotteryPeriodId('5d', fiveDMode);
              const fdRem = getLotteryRemainingSeconds(fiveDMode);
              const fdSum = fiveDDigits.reduce((a, b) => a + b, 0);
              return (
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-white">5D Live 5-Digit Control</h3>
                      <p className="text-xs text-slate-400">
                        Lock exact digits A–E (0–9) for the next 5D draw across all users.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#070D29] border border-[#233994] px-3 py-1.5 text-right">
                      <div className="text-[10px] font-bold text-slate-400">
                        Period: <span className="font-mono-num text-sky-300">{fdPeriod.slice(-8)}</span>
                      </div>
                      <div className="text-lg font-black font-mono-num text-amber-300 leading-tight">
                        {String(Math.floor(fdRem / 60)).padStart(2, '0')}:{String(fdRem % 60).padStart(2, '0')}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(['1m', '3m', '5m', '10m'] as LotteryInterval[]).map((m) => {
                      const locked = overview?.lotteryOverrides?.[`5d:${m}`];
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setFiveDMode(m)}
                          className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            fiveDMode === m
                              ? 'bg-[#2563EB] border-sky-300 text-white'
                              : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:bg-[#101C52]'
                          }`}
                        >
                          5D {m}
                          {locked?.digits && (
                            <span className="block text-[10px] text-amber-300 font-black mt-0.5">
                              Locked: {locked.digits.join('')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {fdLock?.digits ? (
                    <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs font-bold text-amber-200">
                      <span>
                        Next 5D {fiveDMode} LOCKED to [{fdLock.digits.join(' - ')}] (Sum{' '}
                        {fdLock.digits.reduce((a, b) => a + b, 0)})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLotteryOverride('5d', fiveDMode, { clear: true })}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {(['A', 'B', 'C', 'D', 'E'] as const).map((label, idx) => (
                      <div key={label} className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">{label}</div>
                        <select
                          value={fiveDDigits[idx]}
                          onChange={(e) => {
                            const next = [...fiveDDigits] as [number, number, number, number, number];
                            next[idx] = Number(e.target.value);
                            setFiveDDigits(next);
                          }}
                          className="w-14 rounded-xl bg-[#070D29] border border-[#223585] px-2 py-2 text-sm font-black font-mono-num text-white"
                        >
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    <div className="pt-4 flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-sky-300">
                        Sum: {fdSum} ({fdSum >= 23 ? 'Big' : 'Small'} · {fdSum % 2 === 0 ? 'Even' : 'Odd'})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLotteryOverride('5d', fiveDMode, { digits: fiveDDigits })}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Lock 5D Result
                      </button>
                    </div>
                  </div>

                  <MarketBetSummary
                    title={`5D ${fiveDMode} Live Bets`}
                    period={fdPeriod}
                    kind="5d"
                    showAllPending={marketShowAllPending}
                    bets={(overview?.bets || []).filter(
                      (b) => String(b.selection || '').startsWith('5D:') && String(b.mode) === fiveDMode
                    )}
                  />
                </div>
              );
            })()}

            {/* TrxWinGo Live Number Control */}
            {(() => {
              const trxKey = `trx:${trxMode}`;
              const trxLock = overview?.lotteryOverrides?.[trxKey];
              const trxPeriod = getLotteryPeriodId('trx', trxMode);
              const trxRem = getLotteryRemainingSeconds(trxMode);
              return (
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-white">TrxWinGo Live Number Control</h3>
                      <p className="text-xs text-slate-400">
                        Tap a digit (0–9) to lock the next TrxWinGo draw result across all users.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#070D29] border border-[#233994] px-3 py-1.5 text-right">
                      <div className="text-[10px] font-bold text-slate-400">
                        Period: <span className="font-mono-num text-sky-300">{trxPeriod.slice(-8)}</span>
                      </div>
                      <div className="text-lg font-black font-mono-num text-amber-300 leading-tight">
                        {String(Math.floor(trxRem / 60)).padStart(2, '0')}:{String(trxRem % 60).padStart(2, '0')}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(['1m', '3m', '5m', '10m'] as LotteryInterval[]).map((m) => {
                      const locked = overview?.lotteryOverrides?.[`trx:${m}`];
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTrxMode(m)}
                          className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            trxMode === m
                              ? 'bg-[#2563EB] border-sky-300 text-white'
                              : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:bg-[#101C52]'
                          }`}
                        >
                          TRX {m}
                          {typeof locked?.number === 'number' && (
                            <span className="block text-[10px] text-amber-300 font-black mt-0.5">
                              Locked: #{locked.number}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {typeof trxLock?.number === 'number' ? (
                    <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs font-bold text-amber-200">
                      <span>
                        Next TrxWinGo {trxMode} LOCKED to #{trxLock.number} ({getSizeForNumber(trxLock.number)} ·{' '}
                        {getColorsForNumber(trxLock.number).join('/')})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleLotteryOverride('trx', trxMode, { clear: true })}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-5 gap-2">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                      const isLockedHere = trxLock?.number === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => void handleLotteryOverride('trx', trxMode, { number: num })}
                          className={`rounded-2xl py-2.5 flex flex-col items-center justify-center gap-0.5 border-2 transition cursor-pointer active:scale-95 bg-gradient-to-b ${getBallStyle(
                            num
                          )} ${
                            isLockedHere
                              ? 'border-yellow-300 ring-2 ring-yellow-300/70 scale-[1.03]'
                              : 'border-white/20 hover:border-white/60'
                          }`}
                        >
                          <span className="text-xl font-black text-white drop-shadow">{num}</span>
                          <span className="text-[9px] font-bold text-white/90 uppercase">
                            {getSizeForNumber(num)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <MarketBetSummary
                    title={`TrxWinGo ${trxMode} Live Bets`}
                    period={trxPeriod}
                    kind="trx"
                    showAllPending={marketShowAllPending}
                    bets={(overview?.bets || []).filter(
                      (b) => String(b.selection || '').startsWith('TRX:') && String(b.mode) === trxMode
                    )}
                  />
                </div>
              );
            })()}

            {/* L7 Crash Next Round Override */}
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Rocket className="w-5 h-5 text-rose-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">L7 Crash (Aviator) Next Round Control</h3>
                  <p className="text-[11px] text-slate-400">
                    Optional: lock the exact next crash multiplier (e.g. 1.08 or 1.25). Leave blank for hard Spribe algorithm.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max="500"
                  placeholder="e.g. 1.15"
                  value={crashTargetInput}
                  onChange={(e) => setCrashTargetInput(e.target.value)}
                  className="w-32 rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-sm font-mono-num text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = Number(crashTargetInput);
                    if (!Number.isFinite(val) || val < 1) {
                      showToast('Enter a multiplier >= 1.00', 'error');
                      return;
                    }
                    void handleSaveCrashControl(val, overview?.crashControl.hardMode ?? true);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  Lock Next Crash
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveCrashControl(null, overview?.crashControl.hardMode ?? true)
                  }
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Auto Hard Market
                </button>
                {overview?.crashControl.nextCrashPoint !== null &&
                  overview?.crashControl.nextCrashPoint !== undefined && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-extrabold text-amber-300 ml-1">
                      Next Flight Locked: {overview.crashControl.nextCrashPoint.toFixed(2)}x
                    </span>
                  )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Quick Lock:</span>
                {[1.05, 1.2, 1.5, 2.0, 5.0].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() =>
                      void handleSaveCrashControl(mult, overview?.crashControl.hardMode ?? true)
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#12205C] hover:bg-rose-600/80 border border-[#24398C] text-[11px] font-mono-num font-bold text-sky-200 hover:text-white cursor-pointer transition"
                  >
                    {mult.toFixed(2)}x
                  </button>
                ))}
              </div>
            </div>

            {/* Live Bets Watch Table */}
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-white">Live WinGo Bets (Recent)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">Mode</th>
                      <th className="py-2 pr-3">Period</th>
                      <th className="py-2 pr-3">Pick</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(overview?.bets || []).slice(0, 20).map((b) => (
                      <tr key={b.id}>
                        <td className="py-2 pr-3 font-semibold text-white">{b.username || b.userId}</td>
                        <td className="py-2 pr-3 text-sky-300">{b.mode}</td>
                        <td className="py-2 pr-3 font-mono-num text-slate-300">{b.period.slice(-6)}</td>
                        <td className="py-2 pr-3 font-bold text-amber-300">{b.selection}</td>
                        <td className="py-2 pr-3 font-mono-num text-white">৳{b.amount}</td>
                        <td className="py-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              b.status === 'Won'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : b.status === 'Lost'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!overview?.bets || overview.bets.length === 0) && (
                      <tr>
                        <td colSpan={6} className="py-5 text-center text-slate-400">
                          No WinGo bets placed yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= DEPOSIT & WITHDRAW REQUESTS TAB ================= */}
        {tab === 'finance' && (() => {
          const allFinance = (overview?.transactions || []).filter(
            (t) => t.type === 'Deposit' || t.type === 'Withdraw'
          );
          const filteredFinance = allFinance.filter((t) => {
            if (financeFilter === 'Pending') return t.status === 'Pending';
            if (financeFilter === 'Deposit') return t.type === 'Deposit';
            if (financeFilter === 'Withdraw') return t.type === 'Withdraw';
            return true;
          });
          const pendingDep = allFinance.filter((t) => t.type === 'Deposit' && t.status === 'Pending').length;
          const pendingWdr = allFinance.filter((t) => t.type === 'Withdraw' && t.status === 'Pending').length;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#0C1540] border border-amber-400/30 p-3.5">
                  <div className="text-[11px] font-semibold text-amber-200">Pending Deposits</div>
                  <div className="text-xl font-black font-mono-num text-amber-300">{pendingDep}</div>
                </div>
                <div className="rounded-2xl bg-[#0C1540] border border-amber-400/30 p-3.5">
                  <div className="text-[11px] font-semibold text-amber-200">Pending Withdraws</div>
                  <div className="text-xl font-black font-mono-num text-amber-300">{pendingWdr}</div>
                </div>
                <div className="rounded-2xl bg-[#0C1540] border border-emerald-400/30 p-3.5">
                  <div className="text-[11px] font-semibold text-emerald-200">Approved Requests</div>
                  <div className="text-xl font-black font-mono-num text-emerald-300">
                    {allFinance.filter((t) => t.status === 'Completed').length}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0C1540] border border-rose-400/30 p-3.5">
                  <div className="text-[11px] font-semibold text-rose-200">Rejected Requests</div>
                  <div className="text-xl font-black font-mono-num text-rose-300">
                    {allFinance.filter((t) => t.status === 'Rejected').length}
                  </div>
                </div>
              </div>

              {/* Deposit Numbers Manager (bKash & Nagad) */}
              <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Deposit Numbers (bKash &amp; Nagad)
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        Add, edit, toggle or remove deposit numbers. Saved permanently &amp; updated live for all users.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingDepositNumbers}
                    onClick={() =>
                      void saveDepositNumbers(
                        depositNumbersDraft,
                        'All deposit numbers saved & pushed LIVE!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingDepositNumbers ? 'Saving...' : 'Save All Numbers Live'}</span>
                  </button>
                </div>

                {/* Quick Replace All bKash / Nagad Numbers */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#070D29] border border-pink-500/30 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-pink-300">
                      Quick Update All bKash Numbers
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="tel"
                        value={quickBkashNo}
                        onChange={(e) => setQuickBkashNo(e.target.value)}
                        placeholder="e.g. 017XXXXXXXX"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-pink-400"
                      />
                      <button
                        type="button"
                        disabled={savingDepositNumbers}
                        onClick={() => void handleQuickReplaceMethod('bKash', quickBkashNo)}
                        className="px-3 py-2 rounded-lg bg-pink-600 hover:bg-pink-500 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Apply All
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070D29] border border-orange-500/30 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-orange-300">
                      Quick Update All Nagad Numbers
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="tel"
                        value={quickNagadNo}
                        onChange={(e) => setQuickNagadNo(e.target.value)}
                        placeholder="e.g. 018XXXXXXXX"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-orange-400"
                      />
                      <button
                        type="button"
                        disabled={savingDepositNumbers}
                        onClick={() => void handleQuickReplaceMethod('Nagad', quickNagadNo)}
                        className="px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Apply All
                      </button>
                    </div>
                  </div>
                </div>

                {/* Add New Deposit Number Form */}
                <div className="rounded-xl bg-[#070D29] border border-[#1D2E75] p-3 space-y-2.5">
                  <div className="text-[11px] font-bold text-sky-300">Add New Deposit Number</div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    <select
                      value={newDepMethod}
                      onChange={(e) => setNewDepMethod(e.target.value === 'Nagad' ? 'Nagad' : 'bKash')}
                      className="px-2.5 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-bold text-white outline-none focus:border-sky-400"
                    >
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                    </select>
                    <input
                      type="text"
                      value={newDepLabel}
                      onChange={(e) => setNewDepLabel(e.target.value)}
                      placeholder="Label (e.g. Agent-1)"
                      className="px-2.5 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs text-white outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      inputMode="tel"
                      value={newDepNumber}
                      onChange={(e) => setNewDepNumber(e.target.value)}
                      placeholder="Number (01...)"
                      className="col-span-2 sm:col-span-1 px-2.5 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-sky-400"
                    />
                    <input
                      type="number"
                      min={1}
                      value={newDepMin}
                      onChange={(e) => setNewDepMin(e.target.value)}
                      placeholder="Min"
                      className="px-2.5 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-sky-400"
                    />
                    <input
                      type="number"
                      min={1}
                      value={newDepMax}
                      onChange={(e) => setNewDepMax(e.target.value)}
                      placeholder="Max"
                      className="px-2.5 py-2 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      disabled={savingDepositNumbers}
                      onClick={() => void handleAddDepositNumber()}
                      className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Filter + Saved Numbers List */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-300">
                      Saved Deposit Numbers ({depositNumbersDraft.length})
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['All', 'bKash', 'Nagad'] as const).map((mf) => (
                        <button
                          key={mf}
                          type="button"
                          onClick={() => setDepFilter(mf)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            depFilter === mf
                              ? 'bg-[#2563EB] border-sky-300 text-white'
                              : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:text-white'
                          }`}
                        >
                          {mf}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {depositNumbersDraft
                      .filter((d) => depFilter === 'All' || d.method === depFilter)
                      .map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-2.5 grid grid-cols-2 sm:grid-cols-12 gap-2 items-center ${
                            item.active
                              ? 'bg-[#070D29] border-[#1D2E75]'
                              : 'bg-[#070D29]/50 border-white/10 opacity-70'
                          }`}
                        >
                          <div className="sm:col-span-2 flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                item.method === 'bKash'
                                  ? 'bg-pink-500/20 text-pink-300 border border-pink-400/30'
                                  : 'bg-orange-500/20 text-orange-300 border border-orange-400/30'
                              }`}
                            >
                              {item.method}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) =>
                              handleUpdateDepositNumberField(item.id, 'label', e.target.value)
                            }
                            placeholder="Label"
                            className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs text-white outline-none focus:border-sky-400"
                          />
                          <input
                            type="text"
                            inputMode="tel"
                            value={item.walletNo}
                            onChange={(e) =>
                              handleUpdateDepositNumberField(item.id, 'walletNo', e.target.value)
                            }
                            placeholder="Phone Number"
                            className="col-span-2 sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-xs font-mono-num text-white outline-none focus:border-sky-400"
                          />
                          <div className="col-span-2 sm:col-span-2 flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              value={item.min}
                              onChange={(e) =>
                                handleUpdateDepositNumberField(
                                  item.id,
                                  'min',
                                  Math.max(1, Math.floor(Number(e.target.value) || 1))
                                )
                              }
                              title="Min amount"
                              className="w-1/2 px-2 py-1.5 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-[11px] font-mono-num text-white outline-none"
                            />
                            <input
                              type="number"
                              min={1}
                              value={item.max}
                              onChange={(e) =>
                                handleUpdateDepositNumberField(
                                  item.id,
                                  'max',
                                  Math.max(1, Math.floor(Number(e.target.value) || 1000))
                                )
                              }
                              title="Max amount"
                              className="w-1/2 px-2 py-1.5 rounded-lg bg-[#0C1540] border border-[#1D2E75] text-[11px] font-mono-num text-white outline-none"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-2 flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={savingDepositNumbers}
                              onClick={() => void handleToggleDepositNumber(item.id)}
                              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                item.active
                                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                                  : 'bg-slate-700/40 border-white/15 text-slate-300'
                              }`}
                            >
                              {item.active ? 'Active' : 'Off'}
                            </button>
                            <button
                              type="button"
                              disabled={savingDepositNumbers}
                              onClick={() => void handleDeleteDepositNumber(item.id)}
                              title="Delete number"
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    {depositNumbersDraft.filter((d) => depFilter === 'All' || d.method === depFilter)
                      .length === 0 && (
                      <div className="text-center py-4 text-xs text-slate-400">
                        No deposit numbers added for this filter yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-white">Deposit &amp; Withdraw Requests</h2>
                    <p className="text-[11px] text-slate-400">
                      Approve or reject user Deposit and Withdraw requests. Status syncs live to users.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(['All', 'Pending', 'Deposit', 'Withdraw'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFinanceFilter(f)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          financeFilter === f
                            ? 'bg-[#2563EB] border-sky-300 text-white'
                            : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2 pr-3">User / ID</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3">Method &amp; TrxID</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredFinance.map((t) => (
                        <tr key={t.id}>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-white">{t.username || 'User'}</div>
                            <div className="text-[10px] font-mono-num text-sky-300">
                              ID: {t.userId} {t.phone ? `· ${t.phone}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                t.type === 'Deposit'
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-purple-500/20 text-purple-300'
                              }`}
                            >
                              {t.type}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-300">
                            <div className="font-semibold text-white">{t.method}</div>
                            {t.channel && (
                              <div className="text-[10px] text-amber-300 font-mono-num">{t.channel}</div>
                            )}
                            {t.note && <div className="text-[10px] text-slate-400 max-w-[260px] break-words">{t.note}</div>}
                            {t.remark && (
                              <div className="mt-1 inline-block rounded bg-amber-500/15 border border-amber-400/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 max-w-[260px] break-words">
                                User Note: {t.remark}
                              </div>
                            )}
                            <div className="text-[10px] text-slate-500 font-mono-num">{t.timestamp}</div>
                          </td>
                          <td className="py-2.5 pr-3 font-mono-num font-black text-white">
                            ৳{Number(t.amount).toFixed(2)}
                            {t.receivedAmount && t.receivedAmount !== t.amount && (
                              <div className="text-[10px] text-emerald-400">
                                Credit: ৳{Number(t.receivedAmount).toFixed(2)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">{renderTxStatusBadge(t.status)}</td>
                          <td className="py-2.5">
                            {t.status === 'Pending' ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openTxDecision(t, 'Completed')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-600/40 text-[11px] font-bold cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openTxDecision(t, 'Rejected')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/25 border border-rose-400/40 text-rose-300 hover:bg-rose-600/40 text-[11px] font-bold cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  openTxDecision(t, t.status === 'Rejected' ? 'Rejected' : 'Completed')
                                }
                                className="px-2 py-1 rounded-lg bg-[#070D29] border border-[#1E317A] text-[10px] font-semibold text-sky-300 hover:text-white cursor-pointer"
                              >
                                {t.remark ? 'Edit Note' : 'Add Note'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredFinance.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No Deposit or Withdraw requests found for this filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================= AVIATOR & SLOT HISTORY TAB ================= */}
        {tab === 'games' && (() => {
          const gameRows = (overview?.transactions || []).filter((t) => {
            const m = String(t.method || '').toLowerCase();
            const isAviator = m.includes('crash') || m.includes('aviator');
            const isSlot = m.includes('super ace') || m.includes('slot') || m.includes('spin');
            if (!isAviator && !isSlot) return false;
            if (gameHistoryFilter === 'Aviator') return isAviator;
            if (gameHistoryFilter === 'Slot') return isSlot;
            return true;
          });
          const totalBet = gameRows
            .filter((t) => t.type === 'Game Play')
            .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
          const totalWin = gameRows
            .filter((t) => t.type === 'Game Win')
            .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
          const netHouse = totalBet - totalWin;

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-400">Total Bet / Spin</div>
                  <div className="text-xl font-black font-mono-num text-sky-300">
                    ৳{totalBet.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-400">Total Payout / Win</div>
                  <div className="text-xl font-black font-mono-num text-amber-300">
                    ৳{totalWin.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-400">Net (House)</div>
                  <div
                    className={`text-xl font-black font-mono-num ${
                      netHouse >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {netHouse >= 0 ? '+' : ''}৳{netHouse.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-white">Aviator &amp; Slot History</h2>
                    <p className="text-[11px] text-slate-400">
                      Every user bet, spin, cashout, and win across L7 Crash (Aviator) and L7 Super Ace (Slot).
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['All', 'Aviator', 'Slot'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setGameHistoryFilter(f)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          gameHistoryFilter === f
                            ? 'bg-[#2563EB] border-sky-300 text-white'
                            : 'bg-[#070D29] border-[#1D2E75] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2 pr-3">User / ID</th>
                        <th className="py-2 pr-3">Game</th>
                        <th className="py-2 pr-3">Action</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Details</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {gameRows.map((t) => {
                        const isAviator = String(t.method || '').toLowerCase().includes('crash') ||
                          String(t.method || '').toLowerCase().includes('aviator');
                        return (
                          <tr key={t.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-bold text-white">{t.username || 'User'}</div>
                              <div className="text-[10px] font-mono-num text-sky-300">ID: {t.userId}</div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                  isAviator
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {isAviator ? 'Aviator' : 'Slot'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  t.type === 'Game Win'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-sky-500/20 text-sky-300'
                                }`}
                              >
                                {t.type === 'Game Win'
                                  ? 'Win'
                                  : String(t.method || '').toLowerCase().includes('refund')
                                    ? 'Refund'
                                    : 'Bet / Spin'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-mono-num font-black text-white">
                              ৳{Number(t.amount).toFixed(2)}
                            </td>
                            <td className="py-2.5 pr-3 text-[11px] text-slate-300 max-w-[260px] break-words">
                              {t.note || t.method}
                            </td>
                            <td className="py-2.5 text-[10px] font-mono-num text-slate-400 whitespace-nowrap">
                              {t.timestamp}
                            </td>
                          </tr>
                        );
                      })}
                      {gameRows.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No Aviator or Slot activity recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ================= USERS CONTROL TAB ================= */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user ID, phone, username, invite code..."
                  className="w-full rounded-xl bg-[#0C1540] border border-[#1E317A] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="text-xs font-bold text-slate-300">
                  Showing {filteredUsers.length} / {overview?.users.length ?? 0} users
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetUsersInput('');
                    setResetUsersOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 border border-rose-500/40 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-600/35 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete All Users
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className={`rounded-2xl bg-[#0C1540] border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    u.isBanned ? 'border-rose-500/60 bg-rose-950/20' : 'border-[#1E317A]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-white">{u.username}</span>
                      <span className="px-2 py-0.5 rounded bg-[#142362] text-[10px] font-mono-num font-bold text-sky-300">
                        ID: {u.id}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold text-amber-300">
                        VIP{u.vipLevel}
                      </span>
                      {u.hasDeposited && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                          Deposited
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/30 text-[10px] font-bold text-rose-200">
                          BANNED
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
                      <span>Phone: <b className="text-white">{u.phone}</b></span>
                      <span>Balance: <b className="text-emerald-400 font-mono-num">৳{u.balance.toFixed(2)}</b></span>
                      <span>Deposit: <b className="text-sky-300 font-mono-num">৳{u.totalDeposit.toFixed(2)}</b></span>
                      <span>Ref: <b className="text-slate-200">{u.referredBy || '—'}</b></span>
                      {u.ip && (
                        <span>IP: <b className="text-amber-300 font-mono-num">{u.ip}</b></span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons: User Control + Auto-Login Enter Account Icon Right Next To It! */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setBalanceModalUser(u);
                        setBalanceOp('add');
                        setBalanceAmount('100');
                      }}
                      title="Add / Deduct Balance"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      ±৳
                    </button>

                    <button
                      type="button"
                      onClick={() => openUserDetail(u)}
                      title="User Details & Controls"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/40 text-sky-200 text-xs font-bold cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Control
                    </button>

                    {/* Auto-Login directly into this user's account! */}
                    <button
                      type="button"
                      onClick={() => void handleImpersonate(u)}
                      title="Login directly to this user account"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] hover:brightness-110 text-white text-xs font-extrabold shadow cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Enter
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleBan(u)}
                      title={u.isBanned ? 'Unban User' : 'Ban User'}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
                        u.isBanned
                          ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-300'
                          : 'bg-rose-600/20 border-rose-400/40 text-rose-300 hover:bg-rose-600/35'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {u.isBanned ? 'Unban' : 'Ban'}
                    </button>
                  </div>
                </div>
              ))}

              {filteredUsers.length === 0 && (
                <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-8 text-center text-sm text-slate-400">
                  No registered users found yet. New users appear here immediately when they register!
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= BANNERS TAB ================= */}
        {tab === 'banners' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Homepage Banner Manager</h2>
                  <p className="text-xs text-slate-400">
                    Add, edit, hide, or reorder banners. Changes appear immediately on the live homepage!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSite}
                  onClick={() => void handleSaveBanners()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full l7-cta-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save &amp; Push Live
                </button>
              </div>

              <div className="space-y-3">
                {bannersDraft.map((b, idx) => (
                  <div
                    key={b.id}
                    className="rounded-xl bg-[#070D29] border border-[#1E317A] p-3 grid grid-cols-1 sm:grid-cols-[120px_1fr_auto] gap-3 items-center"
                  >
                    <img
                      src={b.src}
                      alt={b.alt}
                      className="w-full sm:w-[120px] h-16 object-cover rounded-lg bg-[#050A21] border border-white/10"
                    />
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={b.src}
                        onChange={(e) =>
                          setBannersDraft((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, src: e.target.value } : x))
                          )
                        }
                        placeholder="Image URL (https://... or /assets/...)"
                        className="w-full rounded-lg bg-[#0C1540] border border-[#223585] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={b.alt}
                          onChange={(e) =>
                            setBannersDraft((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, alt: e.target.value } : x))
                            )
                          }
                          placeholder="Title / Alt text"
                          className="w-full rounded-lg bg-[#0C1540] border border-[#223585] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                        />
                        <input
                          type="text"
                          value={b.to}
                          onChange={(e) =>
                            setBannersDraft((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, to: e.target.value } : x))
                            )
                          }
                          placeholder="Link route (e.g. /activity)"
                          className="w-full rounded-lg bg-[#0C1540] border border-[#223585] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                        />
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={b.active}
                          onChange={(e) =>
                            setBannersDraft((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, active: e.target.checked } : x))
                            )
                          }
                        />
                        Active
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setBannersDraft((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1.5 rounded bg-[#12205C] text-slate-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === bannersDraft.length - 1}
                          onClick={() =>
                            setBannersDraft((prev) => {
                              const copy = [...prev];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              return copy;
                            })
                          }
                          className="p-1.5 rounded bg-[#12205C] text-slate-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBannersDraft((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded bg-rose-900/60 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add New Banner */}
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-white">Add New Banner</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newBannerSrc}
                  onChange={(e) => setNewBannerSrc(e.target.value)}
                  placeholder="Banner Image URL"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
                <input
                  type="text"
                  value={newBannerAlt}
                  onChange={(e) => setNewBannerAlt(e.target.value)}
                  placeholder="Banner Title"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
                <input
                  type="text"
                  value={newBannerTo}
                  onChange={(e) => setNewBannerTo(e.target.value)}
                  placeholder="Click route (/wingo, /l7crash...)"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                type="button"
                onClick={handleAddBanner}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Banner to List
              </button>
            </div>
          </div>
        )}

        {/* ================= SITE A-Z CONTROLS TAB ================= */}
        {tab === 'site' && siteDraft && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Full Website A-to-Z Control</h2>
                  <p className="text-xs text-slate-400">
                    All switches update every connected user device immediately.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSite}
                  onClick={() => void handleSaveSite()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full l7-cta-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  Save All Changes Live
                </button>
              </div>

              {/* Master Switches */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'maintenanceMode', label: 'Maintenance Mode', danger: true },
                    { key: 'registrationEnabled', label: 'Registration Open' },
                    { key: 'depositsEnabled', label: 'Deposits Enabled' },
                    { key: 'withdrawalsEnabled', label: 'Withdrawals Enabled' },
                    { key: 'wingoEnabled', label: 'WinGo Live' },
                    { key: 'crashEnabled', label: 'L7 Crash Live' },
                    { key: 'superAceEnabled', label: 'L7 Super Ace Live' },
                  ] as { key: keyof SiteSettings; label: string; danger?: boolean }[]
                ).map((sw) => {
                  const val = Boolean(siteDraft[sw.key]);
                  return (
                    <button
                      key={sw.key}
                      type="button"
                      onClick={() =>
                        setSiteDraft((prev) => (prev ? { ...prev, [sw.key]: !val } : prev))
                      }
                      className={`rounded-xl p-3 border text-left transition cursor-pointer ${
                        sw.danger
                          ? val
                            ? 'bg-rose-950/70 border-rose-400 text-rose-100'
                            : 'bg-[#070D29] border-[#1E317A] text-slate-300'
                          : val
                            ? 'bg-emerald-950/50 border-emerald-400/70 text-emerald-100'
                            : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{sw.label}</div>
                      <div className="text-xs font-black mt-1">{val ? 'ON' : 'OFF'}</div>
                    </button>
                  );
                })}
              </div>

              {/* Text & Numeric Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Site Name</label>
                  <input
                    type="text"
                    value={siteDraft.siteName}
                    onChange={(e) => setSiteDraft({ ...siteDraft, siteName: e.target.value })}
                    className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Default Referral Invite Code</label>
                  <input
                    type="text"
                    value={siteDraft.defaultInviteCode}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, defaultInviteCode: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs font-mono-num text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Minimum Deposit (৳)</label>
                  <input
                    type="number"
                    value={siteDraft.minDeposit}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, minDeposit: Number(e.target.value) })
                    }
                    className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs font-mono-num text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">Minimum Withdraw (৳)</label>
                  <input
                    type="number"
                    value={siteDraft.minWithdraw}
                    onChange={(e) =>
                      setSiteDraft({ ...siteDraft, minWithdraw: Number(e.target.value) })
                    }
                    className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs font-mono-num text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Live Announcement Ticker</label>
                <textarea
                  rows={2}
                  value={siteDraft.announcementText}
                  onChange={(e) =>
                    setSiteDraft({ ...siteDraft, announcementText: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Announcement Detail Message</label>
                <textarea
                  rows={3}
                  value={siteDraft.announcementDetail}
                  onChange={(e) =>
                    setSiteDraft({ ...siteDraft, announcementDetail: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Maintenance Message</label>
                <input
                  type="text"
                  value={siteDraft.maintenanceMessage}
                  onChange={(e) =>
                    setSiteDraft({ ...siteDraft, maintenanceMessage: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= GIFT CODES GENERATOR ================= */}
        {tab === 'gifts' && (
          <div className="space-y-4">
            <form
              onSubmit={handleGenerateGiftCode}
              className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                  <Gift className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-white leading-tight">Generate Gift Code</h2>
                  <div className="text-[11px] text-slate-400">
                    Credits user immediately on redeem · Set custom turnover multiplier below
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={gcCode}
                    onChange={(e) => setGcCode(e.target.value.toUpperCase())}
                    placeholder="Auto if empty"
                    className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white font-mono-num uppercase"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setGcCode(`L7${Math.random().toString(36).slice(2, 10).toUpperCase()}`)
                    }
                    className="px-2.5 rounded-xl bg-[#16276D] hover:bg-[#1E3591] text-[11px] font-bold text-sky-300 cursor-pointer shrink-0"
                  >
                    Auto
                  </button>
                </div>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={gcAmount}
                  onChange={(e) => setGcAmount(e.target.value)}
                  placeholder="Amount (৳)"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white font-mono-num"
                />
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={gcMaxUses}
                  onChange={(e) => setGcMaxUses(e.target.value)}
                  placeholder="Max Users"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white font-mono-num"
                />
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="any"
                  value={gcTurnoverMult}
                  onChange={(e) => setGcTurnoverMult(e.target.value)}
                  placeholder="Turnover (×)"
                  title="Turnover multiplier required before withdrawal (e.g. 15 = 15×)"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white font-mono-num"
                />
                <input
                  type="text"
                  value={gcNote}
                  onChange={(e) => setGcNote(e.target.value)}
                  placeholder="Note (optional)"
                  className="rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={gcBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] text-xs font-extrabold text-white cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {gcBusy ? 'Generating...' : 'Generate Gift Code'}
              </button>
            </form>

            <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-white">Active &amp; Used Gift Codes</h3>
              <div className="space-y-2">
                {(overview?.giftCodes || []).map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl bg-[#070D29] border border-[#223585] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-black text-amber-300 text-sm tracking-wider">
                          {g.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(g.code).catch(() => {});
                            showToast(`Copied ${g.code}`, 'success');
                          }}
                          className="p-1 rounded bg-[#16276D] text-sky-300 hover:bg-[#1E3591] cursor-pointer"
                          title="Copy Code"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            g.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {g.active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ৳{Number(g.amount).toFixed(2)} · {g.turnoverMultiplier ?? 15}× Turnover: ৳
                        {(Number(g.amount) * (g.turnoverMultiplier ?? 15)).toFixed(2)} · Used:{' '}
                        {g.usedBy?.length || 0}/{g.maxUses}
                        {g.note ? ` · ${g.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleGiftCode(g.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#16276D] hover:bg-[#1E3591] text-[11px] font-bold text-white cursor-pointer"
                      >
                        {g.active ? 'Pause' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteGiftCode(g.id)}
                        className="p-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 cursor-pointer"
                        title="Delete Code"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {(!overview?.giftCodes || overview.giftCodes.length === 0) && (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No gift codes created yet. Generate one above!
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= REQUESTS & TRANSACTIONS LOG ================= */}
        {tab === 'logs' && (
          <div className="rounded-2xl bg-[#0C1540] border border-[#1E317A] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-white">Deposits, Withdraws &amp; Activity Log</h2>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  Pending Deposits: {overview?.stats.pendingDepositCount || 0}
                </span>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                  Pending Withdraws: {overview?.stats.pendingWithdrawCount || 0}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(overview?.transactions || []).map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-white">{t.username}</div>
                        <div className="text-[10px] text-slate-400">{t.phone}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-sky-300 font-semibold">{t.type}</td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        <div>{t.method}</div>
                        {t.channel && <div className="text-[10px] text-amber-300/90 font-mono-num">{t.channel}</div>}
                        {t.note && <div className="text-[10px] text-slate-500">{t.note}</div>}
                        {t.remark && (
                          <div className="mt-1 inline-block rounded bg-amber-500/15 border border-amber-400/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 max-w-[240px] break-words">
                            User Note: {t.remark}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono-num font-bold text-white">
                        ৳{Number(t.amount).toFixed(2)}
                        {t.receivedAmount && t.receivedAmount !== t.amount && (
                          <div className="text-[10px] text-emerald-400">+Bonus: ৳{Number(t.receivedAmount).toFixed(2)}</div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">{renderTxStatusBadge(t.status)}</td>
                      <td className="py-2.5">
                        {(t.type === 'Withdraw' || t.type === 'Deposit') && t.status === 'Pending' ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openTxDecision(t, 'Completed')}
                              className="p-1.5 rounded bg-emerald-600/25 text-emerald-300 hover:bg-emerald-600/40 cursor-pointer"
                              title={t.type === 'Deposit' ? 'Approve & Credit Balance (with note)' : 'Approve Withdrawal (with note)'}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openTxDecision(t, 'Rejected')}
                              className="p-1.5 rounded bg-rose-600/25 text-rose-300 hover:bg-rose-600/40 cursor-pointer"
                              title={t.type === 'Deposit' ? 'Reject Deposit (with note)' : 'Reject & Refund (with note)'}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : t.type === 'Withdraw' || t.type === 'Deposit' ? (
                          <button
                            type="button"
                            onClick={() =>
                              openTxDecision(t, t.status === 'Rejected' ? 'Rejected' : 'Completed')
                            }
                            className="px-2 py-1 rounded bg-[#070D29] border border-[#1E317A] text-[10px] font-semibold text-sky-300 hover:text-white cursor-pointer"
                          >
                            {t.remark ? 'Edit Note' : 'Note'}
                          </button>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!overview?.transactions || overview.transactions.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ================= BALANCE ADJUST MODAL ================= */}
      {balanceModalUser && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleBalanceSubmit}
            className="w-full max-w-sm rounded-2xl bg-[#0C1540] border border-[#24398C] p-5 space-y-4 shadow-2xl"
          >
            <div>
              <h3 className="text-base font-extrabold text-white">Adjust Balance</h3>
              <p className="text-xs text-slate-300">
                {balanceModalUser.username} (ID: {balanceModalUser.id}) · Current: ৳
                {balanceModalUser.balance.toFixed(2)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['add', 'deduct', 'set'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBalanceOp(m)}
                  className={`py-2 rounded-xl text-xs font-extrabold uppercase cursor-pointer ${
                    balanceOp === m
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#070D29] text-slate-300 border border-[#1E317A]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={balanceAmount}
              onChange={(e) => setBalanceAmount(e.target.value)}
              placeholder="Amount (৳)"
              className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2.5 text-sm font-mono-num text-white"
            />

            <input
              type="text"
              value={balanceNote}
              onChange={(e) => setBalanceNote(e.target.value)}
              placeholder="Reason / Note"
              className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
            />

            {balanceOp === 'add' && (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={countAsDeposit}
                  onChange={(e) => setCountAsDeposit(e.target.checked)}
                />
                Count as real deposit (unlocks betting &amp; bonuses)
              </label>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBalanceModalUser(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl l7-cta-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                Apply Live
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= USER DETAILS & EDIT MODAL ================= */}
      {detailUser && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUserEdit}
            className="w-full max-w-md rounded-2xl bg-[#0C1540] border border-[#24398C] p-5 space-y-3.5 shadow-2xl my-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">User Control · #{detailUser.id}</h3>
                <p className="text-[11px] text-slate-400">
                  Joined: {detailUser.createdAt.slice(0, 10)} · Invite: {detailUser.inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleImpersonate(detailUser)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#06B6D4] text-white text-xs font-extrabold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Enter Account
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">Username</label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">Phone</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">VIP Level</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={editVip}
                  onChange={(e) => setEditVip(e.target.value)}
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs font-mono-num text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">EXP</label>
                <input
                  type="number"
                  min="0"
                  value={editExp}
                  onChange={(e) => setEditExp(e.target.value)}
                  className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs font-mono-num text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-300">
                Reset Password (leave empty to keep current)
              </label>
              <input
                type="text"
                value={editNewPass}
                onChange={(e) => setEditNewPass(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl bg-[#070D29] border border-[#223585] px-3 py-2 text-xs text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={editDeposited}
                onChange={(e) => setEditDeposited(e.target.checked)}
              />
              Has Deposited (allows placing bets &amp; claiming bonuses)
            </label>

            <div className="rounded-xl bg-[#070D29] border border-[#1E317A] p-3 text-[11px] text-slate-300 space-y-1">
              <div>Balance: <b className="text-emerald-400">৳{detailUser.balance.toFixed(2)}</b></div>
              <div>Total Deposit: <b className="text-sky-300">৳{detailUser.totalDeposit.toFixed(2)}</b></div>
              <div>Total Withdraw: <b className="text-amber-300">৳{detailUser.totalWithdraw.toFixed(2)}</b></div>
              <div>Referred By: <b className="text-white">{detailUser.referredBy || 'Direct'}</b></div>
              {detailUser.ip && (
                <div>Tracked IP: <b className="text-amber-300 font-mono-num">{detailUser.ip}</b></div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl l7-cta-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Approve / Reject Deposit & Withdraw Note Modal */}
      {txDecision && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0C1540] border border-[#24398C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">
                {txDecision.tx.status === 'Pending'
                  ? txDecision.status === 'Completed'
                    ? `Approve ${txDecision.tx.type}`
                    : `Reject ${txDecision.tx.type}`
                  : `Admin Note · ${txDecision.tx.type}`}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                  txDecision.status === 'Completed'
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                }`}
              >
                {txDecision.status === 'Completed' ? 'Approve' : 'Reject'}
              </span>
            </div>

            <div className="rounded-xl bg-[#070D29] border border-[#1E317A] p-3 text-xs space-y-1 text-slate-300">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">User</span>
                <span className="font-bold text-white">
                  {txDecision.tx.username || 'User'} ({txDecision.tx.userId})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Order No</span>
                <span className="font-mono-num text-sky-300">{txDecision.tx.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Amount</span>
                <span className="font-mono-num font-black text-white">
                  ৳{Number(txDecision.tx.amount).toFixed(2)}
                </span>
              </div>
              {txDecision.tx.channel && (
                <div className="text-[11px] text-amber-300 font-mono-num break-words pt-1 border-t border-white/5">
                  {txDecision.tx.channel}
                </div>
              )}
            </div>

            {txDecision.tx.status === 'Pending' && (
              <p className="text-[11px] text-slate-300 leading-snug">
                {txDecision.tx.type === 'Deposit' && txDecision.status === 'Completed'
                  ? 'Approve করলে ইউজারের ব্যালেন্স যোগ হবে এবং ডিপোজিট এমাউন্টের সমপরিমাণ (৳' +
                    Number(txDecision.tx.receivedAmount ?? txDecision.tx.amount).toFixed(2) +
                    ') টার্নওভার যোগ হবে।'
                  : txDecision.tx.type === 'Withdraw' && txDecision.status === 'Rejected'
                    ? 'Reject করলে ইউজারের উইথড্র টাকা অটোমেটিক ব্যালেন্সে রিফান্ড হবে।'
                    : 'আপনি নিচে যে নোট লিখবেন তা ইউজারের হিস্ট্রি পেজে সাথে সাথে দেখা যাবে।'}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-sky-200 block">
                Note for User (ইউজারের হিস্ট্রিতে দেখাবে)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={txDecisionNote}
                onChange={(e) => setTxDecisionNote(e.target.value)}
                placeholder={
                  txDecision.status === 'Rejected'
                    ? 'যেমন: TrxID সঠিক নয় / সঠিক তথ্য দিয়ে আবার আবেদন করুন'
                    : 'যেমন: পেমেন্ট যাচাই সম্পন্ন, ব্যালেন্স যোগ করা হয়েছে'
                }
                className="w-full rounded-xl bg-[#070D29] border border-[#24398C] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <div className="flex flex-wrap gap-1.5">
                {(txDecision.status === 'Rejected'
                  ? [
                      'TrxID সঠিক নয়',
                      'পেমেন্ট এখনো আসেনি',
                      'ভুল নাম্বারে টাকা পাঠানো হয়েছে',
                      'অসম্পূর্ণ তথ্য, আবার আবেদন করুন',
                    ]
                  : [
                      'পেমেন্ট সফলভাবে যোগ করা হয়েছে',
                      'উইথড্র টাকা পাঠানো হয়েছে',
                    ]
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTxDecisionNote(preset)}
                    className="px-2 py-1 rounded-lg bg-[#070D29] border border-[#1E317A] text-[10px] text-slate-300 hover:text-white hover:border-sky-400 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={txDecisionBusy}
                onClick={() => {
                  setTxDecision(null);
                  setTxDecisionNote('');
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={txDecisionBusy}
                onClick={() =>
                  void handleTxStatus(
                    txDecision.tx.id,
                    txDecision.status,
                    txDecisionNote
                  )
                }
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                  txDecision.status === 'Completed'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {txDecisionBusy
                  ? 'Saving...'
                  : txDecision.tx.status === 'Pending'
                    ? txDecision.status === 'Completed'
                      ? 'Confirm Approve'
                      : 'Confirm Reject'
                    : 'Save Note'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Users Confirmation Modal */}
      {resetUsersOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0C1540] border border-rose-500/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-300">
              <Trash2 className="w-5 h-5" />
              <h3 className="text-base font-extrabold">Delete All Registered Users</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will permanently delete all registered user accounts, transactions, bets, turnover, and agency commission logs so Registration &amp; Total Deposit counts start fresh from 0. Site settings, banners, admin passcode, and gift codes will be kept.
            </p>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                Type <span className="text-rose-300 font-mono">DELETE_ALL_USERS</span> to confirm
              </label>
              <input
                type="text"
                value={resetUsersInput}
                onChange={(e) => setResetUsersInput(e.target.value)}
                placeholder="DELETE_ALL_USERS"
                className="w-full rounded-xl bg-[#070D29] border border-[#1E317A] px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-rose-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resetUsersBusy}
                onClick={() => setResetUsersOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetUsersBusy || resetUsersInput.trim() !== 'DELETE_ALL_USERS'}
                onClick={() => void handleResetAllUsers()}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-40"
              >
                {resetUsersBusy ? 'Deleting...' : 'Confirm Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
