import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, HelpCircle, RefreshCw, Shuffle, Wallet } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AnnouncementTicker } from '../components/AnnouncementTicker';
import { ModalSheet } from '../components/ModalSheet';
import { WinGoBottomTabs } from '../components/WinGoBottomTabs';
import { WinGoResultPopup } from '../components/WinGoResultPopup';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import {
  calculateWinGoNetPayout,
  calculateWinGoWinFee,
  createInitialHistory,
  evaluateSelectionWin,
  getPeriodId,
  getRemainingSeconds,
  MODE_LABELS,
  simulateDrawResult,
} from '../services/gameService';
import { WinGoMode, WinGoResult } from '../types/platform';

const MULTIPLIERS = [1, 5, 10, 20, 50, 100];
const BASE_AMOUNTS = [1, 10, 100, 500];

function getBallClass(num: number): string {
  if (num === 0) return 'wingo-ball-0';
  if (num === 5) return 'wingo-ball-5';
  if ([1, 3, 7, 9].includes(num)) return 'wingo-ball-green';
  return 'wingo-ball-red';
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
  const [baseAmount, setBaseAmount] = useState<number>(10);
  const [slipMultiplier, setSlipMultiplier] = useState<number>(1);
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

  // Merge authoritative real-time results broadcast from Admin/Server
  useEffect(() => {
    const serverList = recentServerWingoResults[mode];
    if (!serverList || serverList.length === 0) return;
    setHistoryByMode((prev) => {
      const existing = prev[mode] || [];
      const seen = new Set(serverList.map((r) => r.period));
      const merged = [...serverList, ...existing.filter((r) => !seen.has(r.period))]
        .sort((a, b) => b.period.localeCompare(a.period))
        .slice(0, 50);
      return { ...prev, [mode]: merged };
    });
  }, [mode, recentServerWingoResults]);

  useEffect(() => {
    let active = true;
    const isWinGoBet = (selection: string) =>
      !selection.startsWith('K3:') &&
      !selection.startsWith('5D:') &&
      !selection.startsWith('TRX:');

    const fetchAndSettle = (finishedPeriod: string, attempt: number) => {
      void apiRequest<{ result?: WinGoResult }>(
        `/api/wingo/result?mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
        { authScope: 'none' }
      )
        .then((res) => {
          if (!active) return;
          if (!res.ok || !res.result) {
            if (attempt < 2) {
              window.setTimeout(() => fetchAndSettle(finishedPeriod, attempt + 1), 1200);
            } else {
              const fallback = simulateDrawResult(finishedPeriod);
              setHistoryByMode((prev) => ({
                ...prev,
                [mode]: [fallback, ...prev[mode].filter((r) => r.period !== fallback.period)].slice(0, 50),
              }));
              void refreshSessionUser();
            }
            return;
          }
          const result = res.result;
          setHistoryByMode((prev) => ({
            ...prev,
            [mode]: [result, ...prev[mode].filter((r) => r.period !== result.period)].slice(0, 50),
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
              [mode]: [fallback, ...prev[mode].filter((r) => r.period !== fallback.period)].slice(0, 50),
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
    const totalAmount = baseAmount * slipMultiplier;
    const res = placeDemoBet({
      mode,
      period: periodId,
      selection: slipSelection,
      multiplier: slipMultiplier,
      amount: totalAmount,
    });
    if (!res.ok) {
      showToast(res.error || 'Unable to place demo entry', 'error');
      return;
    }
    showToast(`Placed demo entry: ${slipSelection} · ৳${totalAmount}`, 'success');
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
          <div className="grid grid-cols-4 gap-2 bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200">
            {modeTabs.map((item) => {
              const active = mode === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMode(item.key)}
                  className={`rounded-xl py-2 px-1 flex flex-col items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'l7-cta-gradient text-white shadow-sm'
                      : 'text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <Clock className={`w-5 h-5 mb-1 ${active ? 'text-white' : 'text-slate-400'}`} />
                  <span className="text-[11px] font-bold leading-tight">{item.line1}</span>
                  <span className="text-[11px] font-bold leading-tight">{item.line2}</span>
                </button>
              );
            })}
          </div>

          {/* Countdown & Period Card */}
          <div className="coral-gradient rounded-2xl p-3.5 text-white shadow-md relative overflow-hidden border-b-2 border-[#E60012]">
            <div className="grid grid-cols-2 gap-3 items-center">
              <div className="space-y-2 border-r border-white/25 pr-2">
                <button
                  type="button"
                  onClick={() => setHowToPlayOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/20 cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>How to play</span>
                </button>
                <div className="text-sm font-extrabold">{MODE_LABELS[mode]}</div>
                <div className="flex items-center gap-1.5">
                  {lastFive.map((res) => (
                    <span
                      key={res.period}
                      className={`wingo-ball ${getBallClass(res.number)} w-6 h-6 text-[11px]`}
                    >
                      {res.number}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-right space-y-1.5 pl-1">
                <div className="text-xs font-semibold text-white/95">Time remaining</div>
                <div className="flex items-center justify-end gap-1 font-mono-num">
                  <span className="w-6 h-7 rounded bg-white text-[#061852] font-extrabold text-base flex items-center justify-center shadow-sm">
                    {mins[0]}
                  </span>
                  <span className="w-6 h-7 rounded bg-white text-[#061852] font-extrabold text-base flex items-center justify-center shadow-sm">
                    {mins[1]}
                  </span>
                  <span className="text-white font-extrabold text-base px-0.5">:</span>
                  <span className="w-6 h-7 rounded bg-white text-[#061852] font-extrabold text-base flex items-center justify-center shadow-sm">
                    {secs[0]}
                  </span>
                  <span className="w-6 h-7 rounded bg-white text-[#061852] font-extrabold text-base flex items-center justify-center shadow-sm">
                    {secs[1]}
                  </span>
                </div>
                <div className="text-[11px] font-bold font-mono-num tracking-tight text-white/95">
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
                className="py-2.5 rounded-tr-xl rounded-bl-xl rounded-tl-md rounded-br-md bg-[#16B964] text-white text-sm font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Green
              </button>
              <button
                type="button"
                onClick={() => openSlip('Violet')}
                className="py-2.5 rounded-lg bg-[#9B51E0] text-white text-sm font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Violet
              </button>
              <button
                type="button"
                onClick={() => openSlip('Red')}
                className="py-2.5 rounded-tl-xl rounded-br-xl rounded-tr-md rounded-bl-md bg-[#F64444] text-white text-sm font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                Red
              </button>
            </div>

            {/* 0 - 9 Number Balls Grid */}
            <div className="rounded-2xl bg-[#F3F6FB] border border-slate-200 p-3 grid grid-cols-5 gap-y-3 gap-x-2 justify-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => openSlip(String(num))}
                  className={`wingo-ball ${getBallClass(num)} w-12 h-12 text-lg transition-transform active:scale-90 cursor-pointer ${
                    highlightedNum === num ? 'ring-4 ring-[#E60012]/50 scale-110' : 'hover:scale-105'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            {/* Random + Multipliers */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={handleRandomPick}
                className="px-2.5 py-1.5 rounded-lg border border-[#E60012] text-[#E60012] text-xs font-bold shrink-0 inline-flex items-center gap-1 hover:bg-rose-50 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>Random</span>
              </button>
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMultiplier(m)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                    multiplier === m
                      ? 'bg-[#16B964] text-white'
                      : 'bg-[#F3F6FB] text-[#061852] border border-slate-200 hover:bg-slate-200/70'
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
                className="py-2.5 bg-[#FFA11B] text-white text-sm font-extrabold active:opacity-90 cursor-pointer"
              >
                Big
              </button>
              <button
                type="button"
                onClick={() => openSlip('Small')}
                className="py-2.5 bg-[#47A2FF] text-white text-sm font-extrabold active:opacity-90 cursor-pointer"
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
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'l7-cta-gradient text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200'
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

      {/* Betting Slip Modal */}
      <ModalSheet
        open={Boolean(slipSelection)}
        onClose={() => setSlipSelection(null)}
        title={`WinGo ${mode} · Select ${slipSelection ?? ''}`}
        tone="light"
      >
        <div className="space-y-4">
          <div>
            <div className="text-xs font-semibold text-slate-600 mb-2">Balance Unit (Demo)</div>
            <div className="grid grid-cols-4 gap-2">
              {BASE_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBaseAmount(amt)}
                  className={`py-2 rounded-lg text-xs font-bold font-mono-num cursor-pointer ${
                    baseAmount === amt
                      ? 'coral-gradient text-white'
                      : 'bg-[#F3F6FB] text-[#061852] border border-slate-200'
                  }`}
                >
                  ৳{amt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-600 mb-2">Multiplier</div>
            <div className="grid grid-cols-6 gap-1.5">
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSlipMultiplier(m)}
                  className={`py-2 rounded-lg text-xs font-bold font-mono-num cursor-pointer ${
                    slipMultiplier === m
                      ? 'bg-[#16B964] text-white'
                      : 'bg-[#F3F6FB] text-[#061852] border border-slate-200'
                  }`}
                >
                  X{m}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 flex items-center justify-between text-xs">
            <span className="text-slate-600">Simulated Entry Total</span>
            <span className="text-base font-extrabold text-[#E60012] font-mono-num">
              ৳{(baseAmount * slipMultiplier).toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSlipSelection(null)}
              className="py-2.5 rounded-full bg-slate-100 text-[#061852] text-sm font-bold cursor-pointer hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDemoBet}
              className="py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
            >
              Confirm Demo
            </button>
          </div>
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
