import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Clock, HelpCircle, Minus, Plus, RefreshCw, Shuffle, Wallet } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AnnouncementTicker } from '../components/AnnouncementTicker';
import { ModalSheet } from '../components/ModalSheet';
import { WinGoBottomTabs } from '../components/WinGoBottomTabs';
import { WinGoResultPopup } from '../components/WinGoResultPopup';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import {
  buildSerialWinGoHistory,
  calculateWinGoNetPayout,
  calculateWinGoWinFee,
  createInitialHistory,
  evaluateSelectionWin,
  getPeriodId,
  getRemainingSeconds,
  MODE_LABELS,
  simulateDrawResult,
  syncServerClock,
} from '../services/gameService';
import { WinGoMode, WinGoResult } from '../types/platform';

const MULTIPLIERS = [1, 5, 10, 20, 50, 100];
const BASE_AMOUNTS = [1, 10, 100, 1000];

interface SlipTheme {
  accentClass: string;
  headerClass: string;
}

function getWinGoSlipTheme(selection: string | null): SlipTheme {
  const sel = String(selection || '').trim();
  if (sel === '0') {
    return {
      accentClass: 'bg-gradient-to-br from-[#FF2438] to-[#C8001A]',
      headerClass: 'bg-[linear-gradient(166deg,#E60012_0%,#FF2E43_49.6%,#8B1DF0_50.4%,#6D00C7_100%)]',
    };
  }
  if (sel === '5') {
    return {
      accentClass: 'bg-gradient-to-br from-[#08C42B] to-[#008A18]',
      headerClass: 'bg-[linear-gradient(166deg,#00A82D_0%,#08C42B_49.6%,#8B1DF0_50.4%,#6D00C7_100%)]',
    };
  }
  if (sel === 'Small') {
    return {
      accentClass: 'bg-gradient-to-br from-[#0A7FFF] to-[#061852]',
      headerClass: 'bg-[linear-gradient(135deg,#061852_0%,#0047B3_52%,#0FA3FF_100%)]',
    };
  }
  if (sel === 'Big') {
    return {
      accentClass: 'bg-gradient-to-br from-[#FFBF1A] to-[#D97706]',
      headerClass: 'bg-[linear-gradient(135deg,#B45309_0%,#E69500_55%,#FFBF1A_100%)]',
    };
  }
  if (sel === 'Green' || ['1', '3', '7', '9'].includes(sel)) {
    return {
      accentClass: 'bg-gradient-to-br from-[#08D22E] to-[#008F1A]',
      headerClass: 'bg-[linear-gradient(135deg,#064E2B_0%,#00A82D_60%,#08D22E_100%)]',
    };
  }
  if (sel === 'Violet') {
    return {
      accentClass: 'bg-gradient-to-br from-[#A529FF] to-[#6D00C7]',
      headerClass: 'bg-[linear-gradient(135deg,#061852_0%,#6D00C7_55%,#A529FF_100%)]',
    };
  }
  return {
    accentClass: 'bg-gradient-to-br from-[#FF2A3D] to-[#C8001A]',
    headerClass: 'bg-[linear-gradient(135deg,#061852_0%,#C8001A_58%,#FF2A3D_100%)]',
  };
}

function getBallClass(num: number): string {
  if ([0, 3, 6, 8].includes(num)) return 'l7-gold-ball-green';
  if ([1, 5, 9].includes(num)) return 'l7-gold-ball-violet';
  return 'l7-gold-ball-red';
}

function getRecentBallClass(num: number): string {
  if (num === 0) return 'l7-gold-ball-blue';
  if ([4, 9, 3, 6].includes(num)) return 'l7-gold-ball-green';
  if ([1, 5].includes(num)) return 'l7-gold-ball-violet';
  return 'l7-gold-ball-red';
}

export const WinGoPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialModeParam = searchParams.get('mode') as WinGoMode | null;
  const gameTitleParam = searchParams.get('game');

  const {
    balance,
    bets,
    hasDeposited,
    recentServerWingoResults,
    placeDemoBet,
    settleBetsForPeriod,
    refreshBalance,
    refreshSessionUser,
    showToast,
  } = usePlatform();

  const [mode, setMode] = useState<WinGoMode>(
    initialModeParam && Object.values(WinGoMode).includes(initialModeParam)
      ? initialModeParam
      : WinGoMode.SEC_30
  );
  const [remaining, setRemaining] = useState<number>(() => getRemainingSeconds(mode));
  const [periodId, setPeriodId] = useState<string>(() => getPeriodId(mode));
  const [historyByMode, setHistoryByMode] = useState<Record<WinGoMode, WinGoResult[]>>(() => ({
    [WinGoMode.SEC_30]: createInitialHistory(WinGoMode.SEC_30),
    [WinGoMode.MIN_1]: createInitialHistory(WinGoMode.MIN_1),
    [WinGoMode.MIN_3]: createInitialHistory(WinGoMode.MIN_3),
    [WinGoMode.MIN_5]: createInitialHistory(WinGoMode.MIN_5),
  }));
  const [multiplier, setMultiplier] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'history' | 'chart' | 'myhistory'>('history');
  const [highlightedNum, setHighlightedNum] = useState<number | null>(null);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [depositRequiredOpen, setDepositRequiredOpen] = useState(false);

  const [slipSelection, setSlipSelection] = useState<string | null>(null);
  const [baseAmount, setBaseAmount] = useState<number>(1);
  const [slipMultiplier, setSlipMultiplier] = useState<number>(1);
  const [agreedRules, setAgreedRules] = useState<boolean>(true);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [resultPopup, setResultPopup] = useState<{
    open: boolean;
    won: boolean;
    payout: number;
    staked: number;
    fee: number;
    result: WinGoResult | null;
  }>({
    open: false,
    won: false,
    payout: 0,
    staked: 0,
    fee: 0,
    result: null,
  });

  const currentHistory = historyByMode[mode];
  const lastFive = useMemo(() => currentHistory.slice(0, 5), [currentHistory]);
  const activePeriodBets = useMemo(
    () =>
      bets.filter(
        (b) =>
          b.period === periodId &&
          b.status === 'Pending' &&
          !b.selection.startsWith('K3:') &&
          !b.selection.startsWith('5D:') &&
          !b.selection.startsWith('TRX:')
      ),
    [bets, periodId]
  );

  const periodRef = useRef<string>(periodId);
  const lastSeenBetsByPeriodRef = useRef<Map<string, typeof activePeriodBets>>(new Map());
  useEffect(() => {
    if (activePeriodBets.length > 0) {
      lastSeenBetsByPeriodRef.current.set(periodId, activePeriodBets);
    }
  }, [activePeriodBets, periodId]);

  useEffect(() => {
    const rem = getRemainingSeconds(mode);
    const pid = getPeriodId(mode);
    setRemaining(rem);
    periodRef.current = pid;
    setPeriodId(pid);
  }, [mode]);

  // Merge authoritative real-time results broadcast from Admin/Server in strict serial order
  useEffect(() => {
    setHistoryByMode((prev) => ({
      ...prev,
      [mode]: buildSerialWinGoHistory(mode, recentServerWingoResults[mode] || [], prev[mode] || []),
    }));
  }, [mode, recentServerWingoResults]);

  useEffect(() => {
    let active = true;
    const isWinGoBet = (selection: string) =>
      !selection.startsWith('K3:') &&
      !selection.startsWith('5D:') &&
      !selection.startsWith('TRX:');

    const fetchAndSettle = (finishedPeriod: string, attempt: number) => {
      void apiRequest<{ result?: WinGoResult; pending?: boolean; serverTimeMs?: number }>(
        `/api/wingo/result?mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
        { authScope: 'none' }
      )
        .then((res) => {
          if (!active) return;
          if (typeof res.serverTimeMs === 'number') {
            syncServerClock(res.serverTimeMs);
          }
          if (!res.ok || !res.result) {
            const maxAttempts = res.pending ? 6 : 3;
            if (attempt < maxAttempts) {
              window.setTimeout(
                () => fetchAndSettle(finishedPeriod, attempt + 1),
                res.pending ? 700 : 1100
              );
            } else if (!res.pending) {
              const fallback = simulateDrawResult(finishedPeriod);
              setHistoryByMode((prev) => ({
                ...prev,
                [mode]: buildSerialWinGoHistory(mode, [fallback], prev[mode] || []),
              }));
              void refreshSessionUser();
            }
            return;
          }
          const result = res.result;
          setHistoryByMode((prev) => ({
            ...prev,
            [mode]: buildSerialWinGoHistory(mode, [result], prev[mode] || []),
          }));

          let totalFee = 0;
          const settlement = settleBetsForPeriod(
            finishedPeriod,
            (bet) => {
              const mult = evaluateSelectionWin(bet.selection, result);
              if (mult <= 0) return 0;
              totalFee += calculateWinGoWinFee(bet.amount, mult);
              return calculateWinGoNetPayout(bet.amount, mult);
            },
            (bet) => isWinGoBet(bet.selection)
          );
          if (settlement.hadBets) {
            lastSeenBetsByPeriodRef.current.delete(finishedPeriod);
            setResultPopup({
              open: true,
              won: settlement.won,
              payout: settlement.totalPayout,
              staked: settlement.totalStaked,
              fee: Number(totalFee.toFixed(2)),
              result,
            });
            void refreshSessionUser();
          } else {
            const cachedBets = lastSeenBetsByPeriodRef.current.get(finishedPeriod);
            if (cachedBets && cachedBets.length > 0) {
              lastSeenBetsByPeriodRef.current.delete(finishedPeriod);
              let payoutSum = 0;
              let stakedSum = 0;
              let feeSum = 0;
              for (const b of cachedBets) {
                stakedSum += b.amount;
                const mult = evaluateSelectionWin(b.selection, result);
                if (mult > 0) {
                  feeSum += calculateWinGoWinFee(b.amount, mult);
                  payoutSum += calculateWinGoNetPayout(b.amount, mult);
                }
              }
              setResultPopup({
                open: true,
                won: payoutSum > 0,
                payout: Number(payoutSum.toFixed(2)),
                staked: Number(stakedSum.toFixed(2)),
                fee: Number(feeSum.toFixed(2)),
                result,
              });
              void refreshSessionUser();
            }
          }
        })
        .catch(() => {
          if (!active) return;
          if (attempt < 2) {
            window.setTimeout(() => fetchAndSettle(finishedPeriod, attempt + 1), 1200);
          } else {
            const fallback = simulateDrawResult(finishedPeriod);
            setHistoryByMode((prev) => ({
              ...prev,
              [mode]: buildSerialWinGoHistory(mode, [fallback], prev[mode] || []),
            }));
            void refreshSessionUser();
          }
        });
    };

    const timer = setInterval(() => {
      const nextRem = getRemainingSeconds(mode);
      const nextPeriod = getPeriodId(mode);
      setRemaining(nextRem);

      if (nextPeriod !== periodRef.current) {
        const finishedPeriod = periodRef.current;
        periodRef.current = nextPeriod;
        setPeriodId(nextPeriod);
        setHistoryByMode((prev) => ({
          ...prev,
          [mode]: buildSerialWinGoHistory(mode, [], prev[mode] || []),
        }));
        fetchAndSettle(finishedPeriod, 0);
      }
    }, 1000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mode, refreshSessionUser, settleBetsForPeriod]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  const isLocked = remaining <= 5;

  const openSlip = (selection: string) => {
    if (!hasDeposited) {
      showToast('Please deposit first before placing any bet.', 'error');
      setDepositRequiredOpen(true);
      return;
    }
    if (isLocked) {
      showToast('Period closing in 5 seconds. Wait for next draw.', 'info');
      return;
    }
    setSlipSelection(selection);
    setSlipMultiplier(multiplier);
    setAgreedRules(true);
  };

  const handleRandomPick = () => {
    if (!hasDeposited) {
      showToast('Please deposit first before placing any bet.', 'error');
      setDepositRequiredOpen(true);
      return;
    }
    const rand = Math.floor(Math.random() * 10);
    setHighlightedNum(rand);
    setTimeout(() => {
      openSlip(String(rand));
    }, 220);
  };

  const confirmDemoBet = () => {
    if (!slipSelection) return;
    if (!agreedRules) {
      showToast('Please agree to 《Pre-sale rules》 first.', 'error');
      return;
    }
    const safeQty = Math.max(1, Math.min(10000, Math.floor(Number(slipMultiplier) || 1)));
    const totalAmount = Number((baseAmount * safeQty).toFixed(2));
    const res = placeDemoBet({
      mode,
      period: periodId,
      selection: slipSelection,
      multiplier: safeQty,
      amount: totalAmount,
    });
    if (!res.ok) {
      showToast(res.error || 'Unable to place demo entry', 'error');
      return;
    }
    showToast(`Placed entry: ${slipSelection} · ৳${totalAmount.toFixed(2)}`, 'success');
    setSlipSelection(null);
  };

  const modeTabs = [
    { key: WinGoMode.SEC_30, line1: 'WinGo', line2: '30sec' },
    { key: WinGoMode.MIN_1, line1: 'WinGo', line2: '1Min' },
    { key: WinGoMode.MIN_3, line1: 'WinGo', line2: '3Min' },
    { key: WinGoMode.MIN_5, line1: 'WinGo', line2: '5Min' },
  ];

  return (
    <AppShell showBack>
      <div className="relative pb-8 bg-[#F3F6FB] text-[#0B1F5C]">
        {/* Navy & Red Top Curve Backdrop */}
        <div className="coral-gradient h-28 rounded-b-[28px] px-3 pt-2 border-b-2 border-[#E60012]" />

        <div className="px-3 -mt-24 space-y-3">
          {/* Wallet Summary Card */}
          <div className="rounded-2xl bg-white p-4 shadow-md border border-slate-200 text-center space-y-3">
            <div>
              <div className="flex items-center justify-center gap-2">
                <span className="text-2xl font-extrabold text-[#061852] font-mono-num">
                  ৳{balance.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={refreshBalance}
                  aria-label="Refresh balance"
                  className="p-1 text-slate-400 hover:text-[#E60012] cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 mt-0.5">
                <Wallet className="w-3.5 h-3.5 text-[#E60012]" />
                <span>Wallet balance</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => navigate('/withdraw')}
                className="py-2 rounded-full bg-[#061852] text-white text-sm font-bold shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
              >
                Withdraw
              </button>
              <button
                type="button"
                onClick={() => navigate('/deposit')}
                className="py-2 rounded-full l7-cta-gradient text-white text-sm font-bold shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
              >
                Deposit
              </button>
            </div>
          </div>

          {/* Announcement */}
          <AnnouncementTicker compact />

          {gameTitleParam && (
            <div className="text-center text-xs font-semibold text-[#E60012]">
              {gameTitleParam} Arena · Demo Mode Simulation
            </div>
          )}

          {/* 4 Game Mode Selector Cards */}
          <div className="grid grid-cols-4 gap-1.5 bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200/80">
            {modeTabs.map((item) => {
              const active = mode === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMode(item.key)}
                  className={`rounded-xl py-2.5 px-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'l7-red-blue-grad text-white shadow-md'
                      : 'text-[#1E3A5F] hover:bg-slate-50'
                  }`}
                >
                  <Clock className={`w-6 h-6 mb-1 ${active ? 'text-white' : 'text-[#6A86B5]'}`} />
                  <span className="text-[11px] font-extrabold leading-tight">{item.line1}</span>
                  <span className="text-[11px] font-extrabold leading-tight">{item.line2}</span>
                </button>
              );
            })}
          </div>

          {/* Countdown & Period Card */}
          <div className="l7-navy-red-card rounded-2xl p-3.5 text-white relative overflow-hidden">
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="space-y-2 border-r border-white/25 pr-2">
                <button
                  type="button"
                  onClick={() => setHowToPlayOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/75 bg-white/10 px-3 py-1 text-[11px] font-bold hover:bg-white/20 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>How to play</span>
                </button>
                <div className="text-[15px] font-extrabold tracking-tight">{MODE_LABELS[mode]}</div>
                <div className="flex items-center gap-1.5">
                  {lastFive.map((res) => (
                    <span
                      key={res.period}
                      className={`l7-gold-ball ${getRecentBallClass(res.number)} w-7 h-7 text-[12px] !border-[1.5px]`}
                    >
                      <span className="relative z-10">{res.number}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-right space-y-2 pl-1">
                <div className="text-[13px] font-bold text-white">Time remaining</div>
                <div className="flex items-center justify-end gap-1 font-mono-num">
                  <span className="w-7 h-8 rounded-md bg-white text-[#061852] font-black text-lg flex items-center justify-center shadow-sm">
                    {mins[0]}
                  </span>
                  <span className="w-7 h-8 rounded-md bg-white text-[#061852] font-black text-lg flex items-center justify-center shadow-sm">
                    {mins[1]}
                  </span>
                  <span className="text-white font-black text-lg px-0.5">:</span>
                  <span className="w-7 h-8 rounded-md bg-white text-[#061852] font-black text-lg flex items-center justify-center shadow-sm">
                    {secs[0]}
                  </span>
                  <span className="w-7 h-8 rounded-md bg-white text-[#061852] font-black text-lg flex items-center justify-center shadow-sm">
                    {secs[1]}
                  </span>
                </div>
                <div className="text-[12px] font-bold font-mono-num tracking-tight text-white">
                  {periodId}
                </div>
              </div>
            </div>
          </div>

          {/* Betting Controls Card with 5-second big countdown overlay */}
          <div className="relative rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3 overflow-hidden">
            {isLocked && (
              <div className="absolute inset-0 z-30 bg-[#061852]/70 backdrop-blur-[1.5px] flex items-center justify-center gap-4">
                <div className="w-28 h-36 rounded-2xl bg-white border-2 border-[#E60012] shadow-xl flex items-center justify-center text-[84px] font-black text-[#E60012] font-mono-num leading-none">
                  0
                </div>
                <div className="w-28 h-36 rounded-2xl bg-white border-2 border-[#E60012] shadow-xl flex items-center justify-center text-[84px] font-black text-[#061852] font-mono-num leading-none">
                  {remaining}
                </div>
              </div>
            )}

            {/* Green / Violet / Red */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => openSlip('Green')}
                className="py-2.5 rounded-xl bg-gradient-to-b from-[#08D22E] to-[#00AA1D] text-white text-[15px] font-extrabold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Green
              </button>
              <button
                type="button"
                onClick={() => openSlip('Violet')}
                className="py-2.5 rounded-xl bg-gradient-to-b from-[#A529FF] to-[#8100EC] text-white text-[15px] font-extrabold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Violet
              </button>
              <button
                type="button"
                onClick={() => openSlip('Red')}
                className="py-2.5 rounded-xl bg-gradient-to-b from-[#FF2A3D] to-[#E60012] text-white text-[15px] font-extrabold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Red
              </button>
            </div>

            {/* 0 - 9 Gold-Rimmed Glossy 3D Balls Grid */}
            <div className="rounded-2xl bg-[#EBF0FA] border border-[#DCE5F7] p-3 grid grid-cols-5 gap-y-3 gap-x-2 justify-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => openSlip(String(num))}
                  className={`l7-gold-ball ${getBallClass(num)} w-[52px] h-[52px] text-[24px] transition-transform active:scale-90 cursor-pointer ${
                    highlightedNum === num ? 'ring-4 ring-[#E60012]/50 scale-110' : 'hover:scale-105'
                  }`}
                >
                  <span className="relative z-10">{num}</span>
                </button>
              ))}
            </div>

            {/* Random + Multipliers */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={handleRandomPick}
                className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#FF1226] bg-white text-[#FF1226] text-[13px] font-extrabold shrink-0 inline-flex items-center gap-1 hover:bg-rose-50 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Random</span>
              </button>
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMultiplier(m)}
                  className={`px-3 py-1.5 rounded-xl text-[13px] font-extrabold shrink-0 transition-colors cursor-pointer ${
                    multiplier === m
                      ? 'bg-[#00C833] text-white shadow-xs'
                      : 'bg-white text-[#061852] border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  X{m}
                </button>
              ))}
            </div>

            {/* Big / Small Split Button */}
            <div className="grid grid-cols-2 rounded-full overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => openSlip('Big')}
                className="py-2.5 bg-gradient-to-b from-[#FFBF1A] to-[#FFA200] text-white text-[15px] font-extrabold active:opacity-90 cursor-pointer"
              >
                Big
              </button>
              <button
                type="button"
                onClick={() => openSlip('Small')}
                className="py-2.5 bg-gradient-to-b from-[#0FA3FF] to-[#0082EC] text-white text-[15px] font-extrabold active:opacity-90 cursor-pointer"
              >
                Small
              </button>
            </div>
          </div>

          {/* Live Active Bet Strip for Current Period */}
          {activePeriodBets.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E60012]/40 p-3 shadow-sm space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#061852]">
                  Active Bet · Period {periodId}
                </span>
                <span className="font-mono-num font-bold text-[#E60012]">
                  Draw in {mins}:{secs}
                </span>
              </div>
              <div className="space-y-1.5">
                {activePeriodBets.map((bet) => {
                  const sideColor =
                    bet.selection === 'Big'
                      ? 'bg-[#FFA11B] text-white'
                      : bet.selection === 'Small'
                      ? 'bg-[#47A2FF] text-white'
                      : bet.selection === 'Green'
                      ? 'bg-[#16B964] text-white'
                      : bet.selection === 'Red'
                      ? 'bg-[#F64444] text-white'
                      : bet.selection === 'Violet'
                      ? 'bg-[#9B51E0] text-white'
                      : 'bg-[#061852] text-white';
                  return (
                    <div
                      key={bet.id}
                      className="rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-md font-extrabold ${sideColor}`}>
                          {bet.selection}
                        </span>
                        <span className="text-slate-500 font-mono-num">X{bet.multiplier}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-extrabold text-[#061852]">
                          ৳{bet.amount.toFixed(2)}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-700 text-[10px] font-bold">
                          Pending
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tabs: Game history / Chart / My History */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'history', label: 'Game history' },
              { id: 'chart', label: 'Chart' },
              {
                id: 'myhistory',
                label: bets.length > 0 ? `My History (${bets.length})` : 'My History',
              },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`py-2.5 px-2 rounded-xl text-[13px] font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'l7-red-blue-grad text-white shadow-md'
                      : 'bg-white text-[#061852] border border-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <WinGoBottomTabs activeTab={activeTab} history={currentHistory} bets={bets} />
        </div>
      </div>

      {/* WinGo Trade Amount Bottom-Sheet Popup */}
      {slipSelection && (() => {
        const theme = getWinGoSlipTheme(slipSelection);
        const safeQty = Math.max(1, Math.min(10000, Math.floor(Number(slipMultiplier) || 1)));
        const totalAmount = Number((baseAmount * safeQty).toFixed(2));
        const modeTitle =
          mode === WinGoMode.SEC_30
            ? 'WinGo 30sec'
            : mode === WinGoMode.MIN_1
              ? 'WinGo 1 Min'
              : mode === WinGoMode.MIN_3
                ? 'WinGo 3 Min'
                : 'WinGo 5 Min';

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[1px]"
            onClick={() => setSlipSelection(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${modeTitle} Select ${slipSelection}`}
          >
            <div
              className="w-full max-w-[480px] rounded-t-[20px] bg-white overflow-hidden shadow-[0_-10px_40px_rgba(6,24,82,0.28)]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* V-Notch Colored Header */}
              <div
                className={`relative px-6 pt-3.5 pb-9 text-center [clip-path:polygon(0_0,100%_0,100%_72%,50%_100%,0_72%)] ${theme.headerClass}`}
              >
                <div className="text-[17px] font-bold text-white tracking-wide drop-shadow-sm">
                  {modeTitle}
                </div>
                <div className="mt-2.5 mx-auto w-[84%] rounded-lg bg-white py-1.5 px-4 shadow-sm">
                  <span className="text-[15px] font-extrabold text-[#061852]">
                    Select {slipSelection}
                  </span>
                </div>
              </div>

              {/* Body Controls */}
              <div className="px-5 pt-4 pb-4 space-y-4">
                {/* Balance Unit Row */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[17px] font-bold text-[#061852] shrink-0">Balance</span>
                  <div className="flex items-center gap-2">
                    {BASE_AMOUNTS.map((amt) => {
                      const active = baseAmount === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setBaseAmount(amt)}
                          className={`min-w-[42px] h-[34px] px-2.5 rounded-md text-[14px] font-bold font-mono-num transition-all cursor-pointer active:scale-95 ${
                            active
                              ? `${theme.accentClass} text-white shadow-sm`
                              : 'bg-[#F1F4FA] text-[#5B6B8C] hover:bg-[#E5EBF5]'
                          }`}
                        >
                          {amt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quantity Row */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[17px] font-bold text-[#061852] shrink-0">Quantity</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSlipMultiplier((prev) => Math.max(1, prev - 1))}
                      aria-label="Decrease quantity"
                      className={`w-[34px] h-[34px] rounded-md ${theme.accentClass} text-white flex items-center justify-center shadow-sm active:scale-95 cursor-pointer`}
                    >
                      <Minus className="w-4 h-4 stroke-[3]" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      inputMode="numeric"
                      value={slipMultiplier}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setSlipMultiplier(1);
                          return;
                        }
                        const parsed = Math.floor(Number(raw));
                        if (Number.isFinite(parsed)) {
                          setSlipMultiplier(Math.max(1, Math.min(10000, parsed)));
                        }
                      }}
                      className="w-[96px] h-[34px] rounded-md bg-[#F1F4FA] border border-[#DCE5F7] text-center text-[16px] font-extrabold font-mono-num text-[#061852] focus:outline-none focus:ring-2 focus:ring-[#061852]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setSlipMultiplier((prev) => Math.min(10000, prev + 1))}
                      aria-label="Increase quantity"
                      className={`w-[34px] h-[34px] rounded-md ${theme.accentClass} text-white flex items-center justify-center shadow-sm active:scale-95 cursor-pointer`}
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                    </button>
                  </div>
                </div>

                {/* Multiplier Quick Pills */}
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                  {MULTIPLIERS.map((m) => {
                    const active = slipMultiplier === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSlipMultiplier(m)}
                        className={`min-w-[46px] h-[32px] px-2 rounded-md text-[13px] font-bold font-mono-num transition-all cursor-pointer active:scale-95 ${
                          active
                            ? `${theme.accentClass} text-white shadow-sm`
                            : 'bg-[#F1F4FA] text-[#5B6B8C] hover:bg-[#E5EBF5]'
                        }`}
                      >
                        X{m}
                      </button>
                    );
                  })}
                </div>

                {/* I Agree Pre-sale rules */}
                <div className="flex items-center gap-2 pt-0.5 text-[13.5px]">
                  <button
                    type="button"
                    onClick={() => setAgreedRules((prev) => !prev)}
                    aria-pressed={agreedRules}
                    className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      agreedRules
                        ? 'bg-[#F5B800] text-white shadow-xs'
                        : 'bg-white border-2 border-slate-300 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgreedRules((prev) => !prev)}
                    className="text-[#5B6B8C] font-medium cursor-pointer"
                  >
                    I agree
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    className="text-[#E60012] font-semibold hover:underline cursor-pointer"
                  >
                    《Pre-sale rules》
                  </button>
                </div>
              </div>

              {/* Bottom Split Action Bar: Cancel | Total amount */}
              <div className="grid grid-cols-12 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSlipSelection(null)}
                  className="col-span-4 h-[48px] bg-[#F1F4FA] text-[#5B6B8C] text-[15px] font-semibold hover:bg-[#E5EBF5] active:opacity-90 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDemoBet}
                  className={`col-span-8 h-[48px] ${theme.accentClass} text-white text-[15.5px] font-bold font-mono-num tracking-wide hover:brightness-105 active:opacity-95 transition-all cursor-pointer`}
                >
                  Total amount ৳{totalAmount.toFixed(2)}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Pre-sale Rules Modal */}
      <ModalSheet
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title="《Pre-sale rules》"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <p>
            1. In order to protect legitimate rights and interests of users participating in the
            pre-sale and maintain the normal operating order of the pre-sale, these rules are
            formulated.
          </p>
          <p>
            2. A 2% service charge applies to winning payouts. Once an entry is confirmed before the
            final 5-second lock window, it cannot be cancelled.
          </p>
          <p>
            3. Results are settled automatically when the period countdown reaches 00:00.
          </p>
          <button
            type="button"
            onClick={() => setRulesOpen(false)}
            className="mt-2 w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
          >
            I know
          </button>
        </div>
      </ModalSheet>

      {/* How to Play Modal */}
      <ModalSheet
        open={howToPlayOpen}
        onClose={() => setHowToPlayOpen(false)}
        title="How to Play WinGo (Demo)"
        tone="light"
      >
        <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
          <p>1. Choose a countdown interval: 30sec, 1Min, 3Min, or 5Min.</p>
          <p>2. Pick Green, Red, Violet, an exact number (0–9), or Big (5–9) / Small (0–4).</p>
          <p>3. When the countdown timer reaches 00:00, a simulated result is drawn for the period.</p>
          <p className="text-[#E60012] font-semibold">
            Note: All draws and balances in this UI are simulated demo credits.
          </p>
        </div>
      </ModalSheet>

      {/* Deposit Required Modal */}
      <ModalSheet
        open={depositRequiredOpen}
        onClose={() => setDepositRequiredOpen(false)}
        title="Deposit Required"
        tone="light"
      >
        <div className="space-y-4 text-xs text-slate-600">
          <p className="leading-relaxed">
            You must make a deposit first before placing bets or claiming bonuses.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDepositRequiredOpen(false)}
              className="py-2.5 rounded-full bg-slate-100 text-[#061852] font-bold cursor-pointer hover:bg-slate-200"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setDepositRequiredOpen(false);
                navigate('/deposit');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Go to Deposit
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Win / Losser Result Notification Popup */}
      <WinGoResultPopup
        open={resultPopup.open}
        won={resultPopup.won}
        payout={resultPopup.payout}
        staked={resultPopup.staked}
        fee={resultPopup.fee}
        modeLabel={MODE_LABELS[mode]}
        result={resultPopup.result}
        onClose={() => setResultPopup((prev) => ({ ...prev, open: false }))}
      />
    </AppShell>
  );
};
