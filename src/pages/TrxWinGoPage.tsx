import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, HelpCircle, Search, Shuffle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  ChipBall,
  LotteryBetSlipModal,
  LotteryGameHeader,
} from '../components/LotteryGameHeader';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import {
  LOTTERY_INTERVALS,
  LotteryInterval,
  TrxDrawResult,
  buildLocalTrxDraw,
  createInitialLotteryHistory,
  evaluateLotterySelectionPayout,
  formatUsdFromBdt,
  getLotteryPeriodId,
  getLotteryRemainingSeconds,
} from '../services/lotteryGamesService';

type TrxHistoryTab = 'history' | 'chart' | 'myhistory';
const MULTIPLIERS = [1, 5, 10, 20, 50, 100];

function getTrxBallVariant(num: number): 'red' | 'green' | 'violet' | 'blue' {
  if ([0, 3, 6, 8].includes(num)) return 'green';
  if ([1, 5, 9].includes(num)) return 'violet';
  return 'red';
}

export const TrxWinGoPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    bets,
    hasDeposited,
    placeLotteryBet,
    settleBetsForPeriod,
    refreshSessionUser,
    showToast,
  } = usePlatform();

  const [mode, setMode] = useState<LotteryInterval>('1m');
  const [remaining, setRemaining] = useState<number>(() => getLotteryRemainingSeconds('1m'));
  const [periodId, setPeriodId] = useState<string>(() => getLotteryPeriodId('trx', '1m'));
  const [historyByMode, setHistoryByMode] = useState<Record<LotteryInterval, TrxDrawResult[]>>(() => ({
    '1m': createInitialLotteryHistory('trx', '1m'),
    '3m': createInitialLotteryHistory('trx', '3m'),
    '5m': createInitialLotteryHistory('trx', '5m'),
    '10m': createInitialLotteryHistory('trx', '10m'),
  }));
  const [historyTab, setHistoryTab] = useState<TrxHistoryTab>('history');
  const [soundOn, setSoundOn] = useState(true);
  const [howToOpen, setHowToOpen] = useState(false);
  const [chainOpen, setChainOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [quickMult, setQuickMult] = useState<number>(1);
  const [slip, setSlip] = useState<{ selection: string; label: string } | null>(null);
  const [resultModal, setResultModal] = useState<{
    open: boolean;
    won: boolean;
    payout: number;
    fee: number;
    result: TrxDrawResult | null;
  }>({ open: false, won: false, payout: 0, fee: 0, result: null });

  const periodRef = useRef(periodId);
  const currentHistory = historyByMode[mode];
  const lastFive = useMemo(() => currentHistory.slice(0, 5), [currentHistory]);

  const myTrxBets = useMemo(
    () => bets.filter((b) => b.selection.startsWith('TRX:')),
    [bets]
  );

  const lastSeenTrxByPeriodRef = useRef<Map<string, typeof myTrxBets>>(new Map());
  useEffect(() => {
    const active = myTrxBets.filter((b) => b.period === periodId && b.status === 'Pending');
    if (active.length > 0) lastSeenTrxByPeriodRef.current.set(periodId, active);
  }, [myTrxBets, periodId]);

  useEffect(() => {
    const pid = getLotteryPeriodId('trx', mode);
    setPeriodId(pid);
    periodRef.current = pid;
    setRemaining(getLotteryRemainingSeconds(mode));
  }, [mode]);

  useEffect(() => {
    let active = true;
    const fetchAndSettle = (finishedPeriod: string, attempt: number) => {
      void apiRequest<{ result?: TrxDrawResult }>(
        `/api/lottery/result?game=trx&mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
        { authScope: 'none' }
      )
        .then((res) => {
          if (!active) return;
          if (!res.ok || !res.result || res.result.game !== 'trx') {
            if (attempt < 2) {
              window.setTimeout(() => fetchAndSettle(finishedPeriod, attempt + 1), 1200);
            } else {
              const fallback = buildLocalTrxDraw(finishedPeriod, mode);
              setHistoryByMode((prev) => ({
                ...prev,
                [mode]: [{ ...fallback, period: finishedPeriod }, ...prev[mode].filter((r) => r.period !== finishedPeriod)].slice(0, 30),
              }));
              void refreshSessionUser();
            }
            return;
          }
          const normalized: TrxDrawResult = { ...res.result, period: finishedPeriod };
          setHistoryByMode((prev) => ({
            ...prev,
            [mode]: [normalized, ...prev[mode].filter((r) => r.period !== finishedPeriod)].slice(0, 30),
          }));

          let totalFee = 0;
          const settlement = settleBetsForPeriod(
            finishedPeriod,
            (bet) => {
              const evalRes = evaluateLotterySelectionPayout(bet.selection, bet.amount, normalized);
              totalFee += evalRes.fee;
              return evalRes.payout;
            },
            (bet) => bet.selection.startsWith('TRX:')
          );
          if (settlement.hadBets) {
            lastSeenTrxByPeriodRef.current.delete(finishedPeriod);
            setResultModal({
              open: true,
              won: settlement.won,
              payout: settlement.totalPayout,
              fee: Number(totalFee.toFixed(2)),
              result: normalized,
            });
            void refreshSessionUser();
          } else {
            const cached = lastSeenTrxByPeriodRef.current.get(finishedPeriod);
            if (cached && cached.length > 0) {
              lastSeenTrxByPeriodRef.current.delete(finishedPeriod);
              let payoutSum = 0;
              let feeSum = 0;
              for (const b of cached) {
                const ev = evaluateLotterySelectionPayout(b.selection, b.amount, normalized);
                payoutSum += ev.payout;
                feeSum += ev.fee;
              }
              setResultModal({
                open: true,
                won: payoutSum > 0,
                payout: Number(payoutSum.toFixed(2)),
                fee: Number(feeSum.toFixed(2)),
                result: normalized,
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
            void refreshSessionUser();
          }
        });
    };

    const timer = window.setInterval(() => {
      const nextRem = getLotteryRemainingSeconds(mode);
      const nextPeriod = getLotteryPeriodId('trx', mode);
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
      window.clearInterval(timer);
    };
  }, [mode, refreshSessionUser, settleBetsForPeriod]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  const isLocked = remaining <= 5;

  const openSlip = (selection: string, label: string) => {
    if (!hasDeposited) {
      showToast('Please deposit first before placing any bet.', 'error');
      setDepositOpen(true);
      return;
    }
    if (isLocked) {
      showToast('Period closing in 5 seconds. Wait for next draw.', 'info');
      return;
    }
    setSlip({ selection, label });
  };

  const handleRandom = () => {
    if (!hasDeposited) {
      showToast('Please deposit first before placing any bet.', 'error');
      setDepositOpen(true);
      return;
    }
    const rand = Math.floor(Math.random() * 10);
    setHighlighted(rand);
    window.setTimeout(() => {
      setHighlighted(null);
      openSlip(`TRX:${rand}`, `Number ${rand}`);
    }, 240);
  };

  const handleConfirmBet = (bdtAmount: number, multiplier: number) => {
    if (!slip) return;
    const res = placeLotteryBet({
      game: 'trx',
      mode,
      period: periodId,
      selection: slip.selection,
      multiplier,
      amount: bdtAmount,
    });
    if (!res.ok) {
      showToast(res.error || 'Unable to place bet', 'error');
      return;
    }
    showToast(`TrxWinGo bet placed: ${slip.label} · ${formatUsdFromBdt(bdtAmount)}`, 'success');
    setSlip(null);
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8 max-w-md mx-auto shadow-xl">
      <LotteryGameHeader
        title="TrxWinGo"
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((v) => !v)}
      />

      <div className="px-3 -mt-8 space-y-3">
        {/* Mode Strip */}
        <div className="rounded-2xl bg-white p-1.5 grid grid-cols-4 gap-1.5 shadow-sm border border-slate-200/80">
          {LOTTERY_INTERVALS.map((item) => {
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
                <span className="text-[10.5px] font-extrabold leading-tight">TrxWinGo</span>
                <span className="text-[10.5px] font-extrabold leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Navy & Red Ticket Draw Card */}
        <div className="relative rounded-2xl l7-navy-red-card p-3.5 text-white overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="rounded-md border border-white/60 px-2 py-0.5 text-[11px] font-bold">
                Period
              </span>
              <button
                type="button"
                onClick={() => setHowToOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/35 text-white px-2.5 py-0.5 text-[11px] font-bold cursor-pointer hover:bg-white/25"
              >
                <HelpCircle className="w-3 h-3" />
                <span>How to play</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setChainOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-[#E60012] border border-white/25 text-white px-2.5 py-0.5 text-[11px] font-bold cursor-pointer hover:bg-[#FF1A2D]"
            >
              <Search className="w-3 h-3" />
              <span>Public Chain Query</span>
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="text-[15.5px] font-extrabold font-mono-num tracking-tight">
              {periodId}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-bold">Draw time</span>
              <div className="flex items-center gap-0.5 font-mono-num">
                <span className="w-5.5 h-6.5 rounded bg-white text-[#061852] font-black text-sm flex items-center justify-center">
                  {mins[0]}
                </span>
                <span className="w-5.5 h-6.5 rounded bg-white text-[#061852] font-black text-sm flex items-center justify-center">
                  {mins[1]}
                </span>
                <span className="font-black text-sm">:</span>
                <span className="w-5.5 h-6.5 rounded bg-white text-[#E60012] font-black text-sm flex items-center justify-center">
                  {secs[0]}
                </span>
                <span className="w-5.5 h-6.5 rounded bg-white text-[#E60012] font-black text-sm flex items-center justify-center">
                  {secs[1]}
                </span>
              </div>
            </div>
          </div>

          {/* Ticket perforated line */}
          <div className="my-3.5 border-t border-dashed border-white/40" />

          {/* 5 Glossy Result Balls */}
          <div className="flex items-center justify-between px-1 pb-2">
            {lastFive.map((item) => (
              <ChipBall
                key={item.period}
                value={item.number}
                variant={item.number === 0 ? 'blue' : getTrxBallVariant(item.number)}
                size="lg"
              />
            ))}
          </div>

          {/* Scalloped Bottom Dots matched to page BG */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-2 flex justify-around"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="w-3.5 h-3.5 rounded-full bg-[#F3F6FB]" />
            ))}
          </div>
        </div>

        {/* Betting Controls Card */}
        <div className="relative rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3 overflow-hidden">
          {isLocked && (
            <div className="absolute inset-0 z-20 bg-[#061852]/70 backdrop-blur-[1.5px] flex items-center justify-center gap-4">
              <span className="w-24 h-30 rounded-2xl bg-white border-2 border-[#E60012] text-[#E60012] font-mono-num text-7xl font-black flex items-center justify-center shadow-xl">
                0
              </span>
              <span className="w-24 h-30 rounded-2xl bg-white border-2 border-[#E60012] text-[#061852] font-mono-num text-7xl font-black flex items-center justify-center shadow-xl">
                {remaining}
              </span>
            </div>
          )}

          {/* Green / Violet / Red */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => openSlip('TRX:Green', 'Green')}
              className="py-2.5 rounded-xl bg-gradient-to-b from-[#08D22E] to-[#00AA1D] text-white text-[15px] font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Green
            </button>
            <button
              type="button"
              onClick={() => openSlip('TRX:Violet', 'Violet')}
              className="py-2.5 rounded-xl bg-gradient-to-b from-[#A529FF] to-[#8100EC] text-white text-[15px] font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Violet
            </button>
            <button
              type="button"
              onClick={() => openSlip('TRX:Red', 'Red')}
              className="py-2.5 rounded-xl bg-gradient-to-b from-[#FF2A3D] to-[#E60012] text-white text-[15px] font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Red
            </button>
          </div>

          {/* 0–9 Gold-Rimmed Glossy Balls */}
          <div className="rounded-2xl bg-[#EBF0FA] border border-[#DCE5F7] p-3 grid grid-cols-5 gap-y-3 gap-x-2 justify-items-center">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <ChipBall
                key={num}
                value={num}
                variant={getTrxBallVariant(num)}
                size="md"
                highlighted={highlighted === num}
                onClick={() => openSlip(`TRX:${num}`, `Number ${num}`)}
              />
            ))}
          </div>

          {/* Random + Multiplier Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={handleRandom}
              className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#FF1226] bg-white text-[#FF1226] text-[13px] font-extrabold shrink-0 inline-flex items-center gap-1 hover:bg-rose-50 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Random</span>
            </button>
            {MULTIPLIERS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setQuickMult(m)}
                className={`px-3 py-1.5 rounded-xl text-[13px] font-extrabold shrink-0 cursor-pointer ${
                  quickMult === m
                    ? 'bg-[#00C833] text-white shadow-xs'
                    : 'bg-white text-[#061852] border border-slate-200'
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
              onClick={() => openSlip('TRX:Big', 'Big')}
              className="py-2.5 bg-gradient-to-b from-[#FFBF1A] to-[#FFA200] text-white text-[15px] font-extrabold active:opacity-90 cursor-pointer"
            >
              Big
            </button>
            <button
              type="button"
              onClick={() => openSlip('TRX:Small', 'Small')}
              className="py-2.5 bg-gradient-to-b from-[#0FA3FF] to-[#0082EC] text-white text-[15px] font-extrabold active:opacity-90 cursor-pointer"
            >
              Small
            </button>
          </div>
        </div>

        {/* History Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'history', label: 'Game history' },
              { id: 'chart', label: 'Chart' },
              { id: 'myhistory', label: 'My history' },
            ] as { id: TrxHistoryTab; label: string }[]
          ).map((t) => {
            const active = historyTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setHistoryTab(t.id)}
                className={`py-2.5 rounded-xl text-[13px] font-extrabold shadow-sm cursor-pointer ${
                  active
                    ? 'l7-red-blue-grad text-white shadow-md'
                    : 'bg-white text-[#061852] border border-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* History Table */}
        <div className="rounded-2xl bg-white overflow-hidden shadow-sm border border-slate-200">
          {historyTab === 'history' && (
            <>
              <div className="grid grid-cols-[1.3fr_0.9fr_0.8fr_0.9fr_0.7fr] coral-gradient text-white text-[11px] font-bold py-2.5 px-2 text-center items-center">
                <span>Period</span>
                <span>Block height</span>
                <span>Block time</span>
                <span>Hash value</span>
                <span>Result</span>
              </div>
              <div className="divide-y divide-slate-100">
                {currentHistory.slice(0, 15).map((row) => (
                  <div
                    key={row.period}
                    className="grid grid-cols-[1.3fr_0.9fr_0.8fr_0.9fr_0.7fr] items-center py-2.5 px-2 text-[10.5px] text-center"
                  >
                    <span className="font-mono-num font-semibold text-[#061852] truncate">
                      {row.period.slice(0, 4)}**{row.period.slice(-5)}
                    </span>
                    <span className="font-mono-num text-slate-500">{row.blockHeight}</span>
                    <span className="font-mono-num text-slate-500">{row.blockTime}</span>
                    <span className="font-mono-num text-[#E60012] font-semibold truncate">{row.hash}</span>
                    <div className="flex items-center justify-center gap-1">
                      <span
                        className={`w-5 h-5 rounded-full text-white text-[10.5px] font-black flex items-center justify-center ${
                          row.number === 0
                            ? 'bg-gradient-to-br from-[#F44336] to-[#9B51E0]'
                            : row.number === 5
                            ? 'bg-gradient-to-br from-[#16B964] to-[#9B51E0]'
                            : row.colors.includes('green')
                            ? 'bg-[#16B964]'
                            : 'bg-[#F44336]'
                        }`}
                      >
                        {row.number}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {historyTab === 'chart' && (
            <div className="p-3 space-y-2 text-xs">
              <div className="font-bold text-[#061852]">Recent TrxWinGo Numbers</div>
              <div className="flex flex-wrap gap-1.5">
                {currentHistory.slice(0, 20).map((row) => (
                  <ChipBall
                    key={row.period}
                    value={row.number}
                    variant={getTrxBallVariant(row.number)}
                    size="xs"
                  />
                ))}
              </div>
            </div>
          )}

          {historyTab === 'myhistory' && (
            <div className="divide-y divide-slate-100">
              {myTrxBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 font-semibold">
                  No TrxWinGo bets yet.
                </div>
              ) : (
                myTrxBets.slice(0, 20).map((b) => (
                  <div key={b.id} className="px-3 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#061852]">
                        {b.selection.replace('TRX:', '')}
                      </div>
                      <div className="font-mono-num text-[10px] text-slate-500">{b.period}</div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-extrabold ${
                          b.status === 'Won'
                            ? 'text-[#059669]'
                            : b.status === 'Lost'
                            ? 'text-[#E60012]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        {b.status === 'Won'
                          ? `+${formatUsdFromBdt(b.payout)}`
                          : b.status === 'Lost'
                          ? `-${formatUsdFromBdt(b.amount)}`
                          : 'Pending'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatUsdFromBdt(b.amount)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <LotteryBetSlipModal
        open={Boolean(slip)}
        title={`TrxWinGo ${mode}`}
        selectionLabel={slip?.label || ''}
        onClose={() => setSlip(null)}
        onConfirm={handleConfirmBet}
      />

      <ModalSheet
        open={resultModal.open}
        onClose={() => setResultModal((p) => ({ ...p, open: false }))}
        title={resultModal.won ? 'Congratulations!' : 'Result Settled'}
        tone="light"
      >
        {resultModal.result && (
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ChipBall
                value={resultModal.result.number}
                variant={getTrxBallVariant(resultModal.result.number)}
                size="lg"
              />
            </div>
            <div className="text-xs text-slate-600">
              Result: <b className="text-[#061852]">#{resultModal.result.number}</b> ({resultModal.result.size}) ·{' '}
              <span className="font-mono-num">{resultModal.result.hash}</span>
            </div>
            {resultModal.won ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xl font-black text-[#059669] font-mono-num">
                  +{formatUsdFromBdt(resultModal.payout)}
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  ৳{resultModal.payout.toFixed(2)} credited (2% fee -৳{resultModal.fee.toFixed(2)})
                </div>
              </div>
            ) : (
              <div className="text-sm font-bold text-slate-600">Better luck next draw!</div>
            )}
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={chainOpen}
        onClose={() => setChainOpen(false)}
        title="Public Chain Query"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600">
          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 font-mono-num space-y-1">
            <div>Latest Block: <b className="text-[#061852]">{currentHistory[0]?.blockHeight}</b></div>
            <div>Block Time: <b className="text-[#061852]">{currentHistory[0]?.blockTime}</b></div>
            <div>Hash Suffix: <b className="text-[#E60012]">{currentHistory[0]?.hash}</b></div>
            <div>Draw Digit: <b className="text-[#059669]">{currentHistory[0]?.number}</b></div>
          </div>
        </div>
      </ModalSheet>

      <ModalSheet
        open={howToOpen}
        onClose={() => setHowToOpen(false)}
        title="How to Play TrxWinGo"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <p>1. Each draw matches the last numeric digit of the Tron block hash.</p>
          <p>2. Bet on Green/Red/Violet, Big/Small, or exact number (0–9).</p>
          <p>3. Balance at top shows USD ($) equivalent. Win payouts deduct a 2% charge (0% on loss).</p>
        </div>
      </ModalSheet>

      <ModalSheet
        open={depositOpen}
        onClose={() => setDepositOpen(false)}
        title="Deposit Required"
        tone="light"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>Please make a deposit first before placing any TrxWinGo bet.</p>
          <button
            type="button"
            onClick={() => {
              setDepositOpen(false);
              navigate('/deposit');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-extrabold cursor-pointer"
          >
            Go to Deposit
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
