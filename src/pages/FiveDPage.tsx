import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, HelpCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  LotteryBetSlipModal,
  LotteryGameHeader,
} from '../components/LotteryGameHeader';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import {
  FiveDDrawResult,
  LOTTERY_INTERVALS,
  LotteryInterval,
  createInitialLotteryHistory,
  evaluateLotterySelectionPayout,
  formatUsdFromBdt,
  getLotteryPeriodId,
  getLotteryRemainingSeconds,
} from '../services/lotteryGamesService';

type FiveDPosTab = 'A' | 'B' | 'C' | 'D' | 'E' | 'SUM';
type FiveDHistoryTab = 'history' | 'chart' | 'myhistory';

const POS_TABS: FiveDPosTab[] = ['A', 'B', 'C', 'D', 'E', 'SUM'];

export const FiveDPage: React.FC = () => {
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
  const [periodId, setPeriodId] = useState<string>(() => getLotteryPeriodId('5d', '1m'));
  const [historyByMode, setHistoryByMode] = useState<Record<LotteryInterval, FiveDDrawResult[]>>(() => ({
    '1m': createInitialLotteryHistory('5d', '1m'),
    '3m': createInitialLotteryHistory('5d', '3m'),
    '5m': createInitialLotteryHistory('5d', '5m'),
    '10m': createInitialLotteryHistory('5d', '10m'),
  }));
  const [posTab, setPosTab] = useState<FiveDPosTab>('A');
  const [historyTab, setHistoryTab] = useState<FiveDHistoryTab>('history');
  const [soundOn, setSoundOn] = useState(true);
  const [howToOpen, setHowToOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [slip, setSlip] = useState<{ selection: string; label: string } | null>(null);
  const [resultModal, setResultModal] = useState<{
    open: boolean;
    won: boolean;
    payout: number;
    fee: number;
    result: FiveDDrawResult | null;
  }>({ open: false, won: false, payout: 0, fee: 0, result: null });

  const periodRef = useRef(periodId);
  const currentHistory = historyByMode[mode];
  const latestDraw = currentHistory[0];

  const myFiveDBets = useMemo(
    () => bets.filter((b) => b.selection.startsWith('5D:')),
    [bets]
  );

  const lastSeen5DByPeriodRef = useRef<Map<string, typeof myFiveDBets>>(new Map());
  useEffect(() => {
    const active = myFiveDBets.filter((b) => b.period === periodId && b.status === 'Pending');
    if (active.length > 0) lastSeen5DByPeriodRef.current.set(periodId, active);
  }, [myFiveDBets, periodId]);

  useEffect(() => {
    const pid = getLotteryPeriodId('5d', mode);
    setPeriodId(pid);
    periodRef.current = pid;
    setRemaining(getLotteryRemainingSeconds(mode));
  }, [mode]);

  useEffect(() => {
    let active = true;
    const fetchAndSettle = (finishedPeriod: string, attempt: number) => {
      void apiRequest<{ result?: FiveDDrawResult }>(
        `/api/lottery/result?game=5d&mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
        { authScope: 'none' }
      )
        .then((res) => {
          if (!active) return;
          if (!res.ok || !res.result || res.result.game !== '5d') {
            if (attempt < 2) {
              window.setTimeout(() => fetchAndSettle(finishedPeriod, attempt + 1), 1200);
            } else {
              const fallback = createInitialLotteryHistory('5d', mode)[0];
              setHistoryByMode((prev) => ({
                ...prev,
                [mode]: [{ ...fallback, period: finishedPeriod }, ...prev[mode].filter((r) => r.period !== finishedPeriod)].slice(0, 30),
              }));
              void refreshSessionUser();
            }
            return;
          }
          const normalized: FiveDDrawResult = { ...res.result, period: finishedPeriod };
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
            (bet) => bet.selection.startsWith('5D:')
          );
          if (settlement.hadBets) {
            lastSeen5DByPeriodRef.current.delete(finishedPeriod);
            setResultModal({
              open: true,
              won: settlement.won,
              payout: settlement.totalPayout,
              fee: Number(totalFee.toFixed(2)),
              result: normalized,
            });
            void refreshSessionUser();
          } else {
            const cached = lastSeen5DByPeriodRef.current.get(finishedPeriod);
            if (cached && cached.length > 0) {
              lastSeen5DByPeriodRef.current.delete(finishedPeriod);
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
      const nextPeriod = getLotteryPeriodId('5d', mode);
      setRemaining(nextRem);

      if (nextPeriod !== periodRef.current) {
        const finishedPeriod = periodRef.current;
        periodRef.current = nextPeriod;
        setPeriodId(nextPeriod);
        setSpinning(true);
        window.setTimeout(() => setSpinning(false), 1200);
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

  const handleConfirmBet = (bdtAmount: number, multiplier: number) => {
    if (!slip) return;
    const res = placeLotteryBet({
      game: '5d',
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
    showToast(`5D bet placed: ${slip.label} · ${formatUsdFromBdt(bdtAmount)}`, 'success');
    setSlip(null);
  };

  const letters = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8 max-w-md mx-auto shadow-xl">
      <LotteryGameHeader
        title="5D"
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((v) => !v)}
      />

      <div className="px-3 -mt-8 space-y-3">
        {/* 4 Mode Tabs */}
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
                <span className="text-[11px] font-extrabold leading-tight">5D</span>
                <span className="text-[11px] font-extrabold leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Latest Lottery Results Strip (A B C D E = SUM) */}
        <div className="rounded-2xl bg-white px-3.5 py-3 shadow-sm border border-slate-200 flex items-center justify-between gap-2">
          <div className="text-[11.5px] font-bold text-[#061852]/75 leading-tight shrink-0">
            Lottery
            <br />
            results
          </div>
          <div className="flex items-center gap-1.5">
            {latestDraw.digits.map((digit, i) => {
              const cls = [0, 3, 6, 8].includes(digit)
                ? 'l7-gold-ball-green'
                : [1, 5, 9].includes(digit)
                ? 'l7-gold-ball-violet'
                : 'l7-gold-ball-red';
              return (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  <span className={`l7-gold-ball ${cls} w-8 h-8 text-xs !border-2 font-mono-num`}>
                    <span className="relative z-10">{digit}</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">{letters[i]}</span>
                </div>
              );
            })}
            <span className="text-slate-400 font-bold text-xs -mt-3 px-0.5">=</span>
            <div className="flex flex-col items-center gap-0.5 -mt-3">
              <span className="w-9 h-9 rounded-full l7-red-blue-grad text-white text-xs font-black font-mono-num flex items-center justify-center shadow-sm border-2 border-[#f7c948]">
                {latestDraw.sum}
              </span>
            </div>
          </div>
        </div>

        {/* Navy & Red Period & Countdown Card matching WinGo reference */}
        <div className="l7-navy-red-card rounded-2xl p-3.5 text-white">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white/85">Period</span>
                <button
                  type="button"
                  onClick={() => setHowToOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/75 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white cursor-pointer hover:bg-white/20"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>How to play</span>
                </button>
              </div>
              <div className="text-[16px] font-extrabold font-mono-num tracking-tight text-white">
                {periodId}
              </div>
            </div>

            <div className="text-right space-y-1.5">
              <div className="text-xs font-bold text-white">Time remaining</div>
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
            </div>
          </div>
        </div>

        {/* Main 5D Card: 5-Reel Stage + A/B/C/D/E/SUM Controls */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3.5">
          {/* 5-Reel Stage harmonized with Royal Navy + Crimson Red */}
          <div className="relative rounded-xl bg-gradient-to-r from-[#002285] via-[#061C6E] to-[#C8001A] p-2 shadow-inner">
            <div className="rounded-lg bg-[#05123D] p-1.5 grid grid-cols-5 gap-1.5 relative overflow-hidden">
              {latestDraw.digits.map((digit, i) => {
                const isFirst = i === 0;
                const prevDigit = (digit + 9) % 10;
                const nextDigit = (digit + 1) % 10;
                return (
                  <div
                    key={i}
                    className={`rounded-md bg-[#0B1E59] border border-white/15 h-[94px] flex flex-col items-center justify-between py-1 overflow-hidden relative ${
                      spinning ? 'animate-pulse' : ''
                    }`}
                  >
                    <span className="text-[11px] font-bold text-white/35 -mt-2">{prevDigit}</span>
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-[22px] font-black font-mono-num shadow-sm ${
                        isFirst ? 'bg-[#E60012] text-white' : 'bg-white text-[#061852]'
                      }`}
                    >
                      {digit}
                    </span>
                    <span className="text-[11px] font-bold text-white/35 -mb-2">{nextDigit}</span>
                  </div>
                );
              })}

              {isLocked && (
                <div className="absolute inset-0 bg-[#061852]/75 backdrop-blur-[1.5px] flex items-center justify-center gap-3 z-10">
                  <span className="w-16 h-20 rounded-xl bg-white border-2 border-[#E60012] text-[#E60012] font-mono-num text-5xl font-black flex items-center justify-center shadow-lg">
                    0
                  </span>
                  <span className="w-16 h-20 rounded-xl bg-white border-2 border-[#E60012] text-[#061852] font-mono-num text-5xl font-black flex items-center justify-center shadow-lg">
                    {remaining}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* A / B / C / D / E / SUM Tabs */}
          <div className="flex items-center gap-1.5 border-b border-slate-200 pb-1">
            {POS_TABS.map((t) => {
              const active = posTab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPosTab(t)}
                  className={`px-3.5 py-2 text-sm font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'l7-red-blue-grad text-white rounded-t-2xl rounded-b-sm shadow-sm'
                      : 'text-slate-600 bg-[#EBF0FA] rounded-t-xl border border-b-0 border-[#DCE5F7]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {/* Big / Small / Odd / Even Row */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Big`, `${posTab} Big 2X`)}
              className="py-2 rounded-xl bg-gradient-to-b from-[#FFBF1A] to-[#FFA200] text-white text-xs font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Big 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Small`, `${posTab} Small 2X`)}
              className="py-2 rounded-xl bg-gradient-to-b from-[#0FA3FF] to-[#0082EC] text-white text-xs font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Small 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Odd`, `${posTab} Odd 2X`)}
              className="py-2 rounded-xl bg-gradient-to-b from-[#FF2A3D] to-[#E60012] text-white text-xs font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Odd 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Even`, `${posTab} Even 2X`)}
              className="py-2 rounded-xl bg-gradient-to-b from-[#08D22E] to-[#00AA1D] text-white text-xs font-extrabold shadow-sm active:scale-95 cursor-pointer"
            >
              Even 2X
            </button>
          </div>

          {/* 0–9 Gold-Rimmed Glossy Balls (9X) for A–E positions */}
          {posTab !== 'SUM' && (
            <div className="rounded-2xl bg-[#EBF0FA] border border-[#DCE5F7] p-3 grid grid-cols-5 gap-y-3 gap-x-2 justify-items-center">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                const cls = [0, 3, 6, 8].includes(n)
                  ? 'l7-gold-ball-green'
                  : [1, 5, 9].includes(n)
                  ? 'l7-gold-ball-violet'
                  : 'l7-gold-ball-red';
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => openSlip(`5D:${posTab}:${n}`, `${posTab} Number ${n} (9X)`)}
                    className="flex flex-col items-center active:scale-90 transition-transform cursor-pointer"
                  >
                    <span className={`l7-gold-ball ${cls} w-12 h-12 text-[22px] font-mono-num`}>
                      <span className="relative z-10">{n}</span>
                    </span>
                    <span className="mt-1 text-[10.5px] font-bold text-[#061852]/75">9X</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* History Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'history', label: 'Game history' },
              { id: 'chart', label: 'Chart' },
              { id: 'myhistory', label: 'My history' },
            ] as { id: FiveDHistoryTab; label: string }[]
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
              <div className="grid grid-cols-[1.4fr_1.4fr_0.6fr] coral-gradient text-white text-xs font-bold py-2.5 px-3 text-center">
                <span className="text-left">Period</span>
                <span>Result</span>
                <span>Sum</span>
              </div>
              <div className="divide-y divide-slate-100">
                {currentHistory.slice(0, 15).map((row) => (
                  <div
                    key={row.period}
                    className="grid grid-cols-[1.4fr_1.4fr_0.6fr] items-center py-2.5 px-3 text-xs text-center"
                  >
                    <span className="text-left font-mono-num font-semibold text-[#061852] truncate">
                      {row.period}
                    </span>
                    <div className="flex items-center justify-center gap-1">
                      {row.digits.map((d, i) => (
                        <span
                          key={i}
                          className="w-5 h-5 rounded-full border border-slate-300 bg-[#F3F6FB] text-[10.5px] font-bold font-mono-num text-[#061852] flex items-center justify-center"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                    <span className="w-6 h-6 mx-auto rounded-full l7-cta-gradient text-white text-[11px] font-black font-mono-num flex items-center justify-center">
                      {row.sum}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {historyTab === 'chart' && (
            <div className="p-3 space-y-2 text-xs">
              <div className="font-bold text-[#061852]">Recent 5D Sums (Big ≥ 23)</div>
              <div className="flex flex-wrap gap-1.5">
                {currentHistory.slice(0, 18).map((row) => (
                  <span
                    key={row.period}
                    className={`px-2 py-1 rounded-lg font-mono-num font-bold text-white ${
                      row.sum >= 23 ? 'bg-[#FFA11B]' : 'bg-[#47A2FF]'
                    }`}
                  >
                    {row.sum}
                  </span>
                ))}
              </div>
            </div>
          )}

          {historyTab === 'myhistory' && (
            <div className="divide-y divide-slate-100">
              {myFiveDBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 font-semibold">
                  No 5D bets yet.
                </div>
              ) : (
                myFiveDBets.slice(0, 20).map((b) => (
                  <div key={b.id} className="px-3 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#061852]">
                        {b.selection.replace('5D:', '').replace(':', ' · ')}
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
        title={`5D ${mode}`}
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
            <div className="flex justify-center gap-1.5">
              {resultModal.result.digits.map((d, i) => (
                <span
                  key={i}
                  className="w-9 h-9 rounded-full bg-[#061852] text-white font-black font-mono-num flex items-center justify-center"
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="text-xs text-slate-600">
              Sum: <b className="text-[#061852]">{resultModal.result.sum}</b> ({resultModal.result.size} ·{' '}
              {resultModal.result.parity})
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
        open={howToOpen}
        onClose={() => setHowToOpen(false)}
        title="How to Play 5D"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <p>1. Five digits (A, B, C, D, E) from 0 to 9 are drawn every round.</p>
          <p>2. Pick a position (A–E) or SUM and bet Big/Small/Odd/Even (2X) or exact digit (9X).</p>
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
          <p>Please make a deposit first before placing any 5D bet.</p>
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
