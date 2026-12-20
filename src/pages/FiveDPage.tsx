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

  useEffect(() => {
    const pid = getLotteryPeriodId('5d', mode);
    setPeriodId(pid);
    periodRef.current = pid;
    setRemaining(getLotteryRemainingSeconds(mode));
  }, [mode]);

  useEffect(() => {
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

        void apiRequest<{ result?: FiveDDrawResult }>(
          `/api/lottery/result?game=5d&mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
          { authScope: 'none' }
        ).then((res) => {
          const result: FiveDDrawResult =
            res.ok && res.result && res.result.game === '5d'
              ? res.result
              : createInitialLotteryHistory('5d', mode)[0];
          const normalized: FiveDDrawResult = { ...result, period: finishedPeriod };
          setHistoryByMode((prev) => ({
            ...prev,
            [mode]: [normalized, ...prev[mode].filter((r) => r.period !== finishedPeriod)].slice(0, 30),
          }));

          let totalFee = 0;
          const settlement = settleBetsForPeriod(finishedPeriod, (bet) => {
            if (!bet.selection.startsWith('5D:')) return 0;
            const evalRes = evaluateLotterySelectionPayout(bet.selection, bet.amount, normalized);
            totalFee += evalRes.fee;
            return evalRes.payout;
          });
          if (settlement.hadBets) {
            setResultModal({
              open: true,
              won: settlement.won,
              payout: settlement.totalPayout,
              fee: Number(totalFee.toFixed(2)),
              result: normalized,
            });
            void refreshSessionUser();
          }
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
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
    <div className="min-h-screen bg-[#060A1F] text-white pb-8 max-w-md mx-auto shadow-xl">
      <LotteryGameHeader
        title="5D"
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((v) => !v)}
      />

      <div className="px-3 -mt-8 space-y-3">
        {/* 4 Mode Tabs */}
        <div className="rounded-2xl bg-[#0C1338] p-1.5 grid grid-cols-4 gap-1 shadow-md border border-[#1D2C73]">
          {LOTTERY_INTERVALS.map((item) => {
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setMode(item.key)}
                className={`rounded-xl py-2.5 flex flex-col items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'coral-gradient text-white shadow-sm'
                    : 'text-[#9BA8D6] hover:bg-white/5'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center mb-1 ${
                    active ? 'bg-white/20 text-white' : 'bg-[#080D29] text-[#7988BA]'
                  }`}
                >
                  <Clock className="w-4.5 h-4.5" />
                </div>
                <span className="text-[11px] font-bold leading-tight">5D</span>
                <span className="text-[11px] font-bold leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Latest Lottery Results Strip (A B C D E = SUM) */}
        <div className="rounded-2xl bg-[#0C1338] px-3.5 py-3 shadow-md border border-[#1D2C73] flex items-center justify-between gap-2">
          <div className="text-[11.5px] font-medium text-[#9BA8D6] leading-tight shrink-0">
            Lottery
            <br />
            results
          </div>
          <div className="flex items-center gap-1.5">
            {latestDraw.digits.map((digit, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <span className="w-8 h-8 rounded-full bg-[#080D29] border border-[#243B8A] text-white text-xs font-extrabold font-mono-num flex items-center justify-center">
                  {digit}
                </span>
                <span className="text-[10px] font-semibold text-[#9BA8D6]">{letters[i]}</span>
              </div>
            ))}
            <span className="text-[#9BA8D6] font-bold text-xs -mt-3 px-0.5">=</span>
            <div className="flex flex-col items-center gap-0.5 -mt-3">
              <span className="w-9 h-9 rounded-full coral-gradient text-white text-xs font-black font-mono-num flex items-center justify-center shadow-sm">
                {latestDraw.sum}
              </span>
            </div>
          </div>
        </div>

        {/* Main 5D Card: Period + 5-Reel Stage + A/B/C/D/E/SUM Controls */}
        <div className="rounded-2xl bg-[#0C1338] p-3.5 shadow-md border border-[#1D2C73] space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#9BA8D6]">Period</span>
                <button
                  type="button"
                  onClick={() => setHowToOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/60 bg-[#080D29] px-2.5 py-0.5 text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>How to play</span>
                </button>
              </div>
              <div className="text-[17px] font-extrabold font-mono-num tracking-tight text-white">
                {periodId}
              </div>
            </div>

            <div className="text-right space-y-1.5">
              <div className="text-xs font-medium text-[#9BA8D6]">Time remaining</div>
              <div className="flex items-center justify-end gap-1 font-mono-num">
                <span className="w-6 h-7 rounded bg-[#080D29] border border-[#1D2C73] text-[#38BDF8] font-black text-base flex items-center justify-center">
                  {mins[0]}
                </span>
                <span className="w-6 h-7 rounded bg-[#080D29] border border-[#1D2C73] text-[#38BDF8] font-black text-base flex items-center justify-center">
                  {mins[1]}
                </span>
                <span className="text-[#38BDF8] font-black text-base px-0.5">:</span>
                <span className="w-6 h-7 rounded bg-[#080D29] border border-[#1D2C73] text-white font-black text-base flex items-center justify-center">
                  {secs[0]}
                </span>
                <span className="w-6 h-7 rounded bg-[#080D29] border border-[#1D2C73] text-white font-black text-base flex items-center justify-center">
                  {secs[1]}
                </span>
              </div>
            </div>
          </div>

          {/* 5-Reel Stage harmonized with Royal Navy */}
          <div className="relative rounded-xl bg-gradient-to-r from-[#1EA3EC] via-[#0EA5E9] to-[#16B964] p-2 shadow-inner">
            <div className="rounded-lg bg-[#052B2B] p-1.5 grid grid-cols-5 gap-1.5 relative overflow-hidden">
              {latestDraw.digits.map((digit, i) => {
                const isFirst = i === 0;
                const prevDigit = (digit + 9) % 10;
                const nextDigit = (digit + 1) % 10;
                return (
                  <div
                    key={i}
                    className={`rounded-md bg-[#121D4A] border border-white/10 h-[94px] flex flex-col items-center justify-between py-1 overflow-hidden relative ${
                      spinning ? 'animate-pulse' : ''
                    }`}
                  >
                    <span className="text-[11px] font-bold text-white/35 -mt-2">{prevDigit}</span>
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-[22px] font-black font-mono-num shadow-sm ${
                        isFirst ? 'bg-[#16B964] text-white' : 'bg-[#080D29] border border-[#38BDF8]/40 text-white'
                      }`}
                    >
                      {digit}
                    </span>
                    <span className="text-[11px] font-bold text-white/35 -mb-2">{nextDigit}</span>
                  </div>
                );
              })}

              {isLocked && (
                <div className="absolute inset-0 bg-black/65 backdrop-blur-[1.5px] flex items-center justify-center gap-3 z-10">
                  <span className="w-16 h-20 rounded-xl bg-[#080D29] border border-[#38BDF8]/60 text-[#38BDF8] font-mono-num text-5xl font-black flex items-center justify-center shadow-lg">
                    0
                  </span>
                  <span className="w-16 h-20 rounded-xl bg-[#080D29] border border-[#38BDF8]/60 text-white font-mono-num text-5xl font-black flex items-center justify-center shadow-lg">
                    {remaining}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* A / B / C / D / E / SUM Tabs */}
          <div className="flex items-center gap-1.5 border-b border-white/10 pb-1">
            {POS_TABS.map((t) => {
              const active = posTab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPosTab(t)}
                  className={`px-3.5 py-2 text-sm font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'coral-gradient text-white rounded-t-2xl rounded-b-sm shadow-xs'
                      : 'text-[#9BA8D6] bg-[#080D29] rounded-t-xl border border-b-0 border-[#1D2C73]'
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
              className="py-2 rounded-lg bg-[#FFA745] text-white text-xs font-extrabold shadow-xs active:scale-95 cursor-pointer"
            >
              Big 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Small`, `${posTab} Small 2X`)}
              className="py-2 rounded-lg bg-[#3B82F6] text-white text-xs font-extrabold shadow-xs active:scale-95 cursor-pointer"
            >
              Small 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Odd`, `${posTab} Odd 2X`)}
              className="py-2 rounded-lg bg-[#F43F5E] text-white text-xs font-extrabold shadow-xs active:scale-95 cursor-pointer"
            >
              Odd 2X
            </button>
            <button
              type="button"
              onClick={() => openSlip(`5D:${posTab}:Even`, `${posTab} Even 2X`)}
              className="py-2 rounded-lg bg-[#14B86A] text-white text-xs font-extrabold shadow-xs active:scale-95 cursor-pointer"
            >
              Even 2X
            </button>
          </div>

          {/* 0–9 Number Circles (9X) for A–E positions */}
          {posTab !== 'SUM' && (
            <div className="grid grid-cols-5 gap-y-3 gap-x-2 justify-items-center pt-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => openSlip(`5D:${posTab}:${n}`, `${posTab} Number ${n} (9X)`)}
                  className="flex flex-col items-center active:scale-90 transition-transform cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full border border-[#38BDF8]/50 bg-[#080D29] text-white font-bold text-sm font-mono-num flex items-center justify-center hover:border-[#38BDF8] hover:bg-[#131E54]">
                    {n}
                  </span>
                  <span className="mt-1 text-[10.5px] font-semibold text-[#9BA8D6]">9X</span>
                </button>
              ))}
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
                className={`py-2.5 rounded-xl text-xs font-bold shadow-sm cursor-pointer ${
                  active
                    ? 'coral-gradient text-white'
                    : 'bg-[#0C1338] text-slate-300 border border-[#1D2C73]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* History Table */}
        <div className="rounded-2xl bg-[#0C1338] overflow-hidden shadow-md border border-[#1D2C73]">
          {historyTab === 'history' && (
            <>
              <div className="grid grid-cols-[1.4fr_1.4fr_0.6fr] coral-gradient text-white text-xs font-bold py-2.5 px-3 text-center">
                <span className="text-left">Period</span>
                <span>Result</span>
                <span>Sum</span>
              </div>
              <div className="divide-y divide-white/10">
                {currentHistory.slice(0, 15).map((row) => (
                  <div
                    key={row.period}
                    className="grid grid-cols-[1.4fr_1.4fr_0.6fr] items-center py-2.5 px-3 text-xs text-center"
                  >
                    <span className="text-left font-mono-num font-semibold text-slate-200 truncate">
                      {row.period}
                    </span>
                    <div className="flex items-center justify-center gap-1">
                      {row.digits.map((d, i) => (
                        <span
                          key={i}
                          className="w-5 h-5 rounded-full border border-[#38BDF8]/40 bg-[#080D29] text-[10.5px] font-bold font-mono-num text-white flex items-center justify-center"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                    <span className="w-6 h-6 mx-auto rounded-full coral-gradient text-white text-[11px] font-black font-mono-num flex items-center justify-center">
                      {row.sum}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {historyTab === 'chart' && (
            <div className="p-3 space-y-2 text-xs">
              <div className="font-bold text-white">Recent 5D Sums (Big ≥ 23)</div>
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
            <div className="divide-y divide-white/10">
              {myFiveDBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#9BA8D6] font-semibold">
                  No 5D bets yet.
                </div>
              ) : (
                myFiveDBets.slice(0, 20).map((b) => (
                  <div key={b.id} className="px-3 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-white">
                        {b.selection.replace('5D:', '').replace(':', ' · ')}
                      </div>
                      <div className="font-mono-num text-[10px] text-[#9BA8D6]">{b.period}</div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-extrabold ${
                          b.status === 'Won'
                            ? 'text-emerald-400'
                            : b.status === 'Lost'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {b.status === 'Won'
                          ? `+${formatUsdFromBdt(b.payout)}`
                          : b.status === 'Lost'
                          ? `-${formatUsdFromBdt(b.amount)}`
                          : 'Pending'}
                      </div>
                      <div className="text-[10px] text-[#9BA8D6]">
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
      >
        {resultModal.result && (
          <div className="text-center space-y-3">
            <div className="flex justify-center gap-1.5">
              {resultModal.result.digits.map((d, i) => (
                <span
                  key={i}
                  className="w-9 h-9 rounded-full bg-white text-slate-900 font-black font-mono-num flex items-center justify-center"
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="text-xs text-slate-300">
              Sum: <b className="text-white">{resultModal.result.sum}</b> ({resultModal.result.size} ·{' '}
              {resultModal.result.parity})
            </div>
            {resultModal.won ? (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 p-3">
                <div className="text-xl font-black text-emerald-300 font-mono-num">
                  +{formatUsdFromBdt(resultModal.payout)}
                </div>
                <div className="text-[11px] text-emerald-200/80 mt-0.5">
                  ৳{resultModal.payout.toFixed(2)} credited (2% fee -৳{resultModal.fee.toFixed(2)})
                </div>
              </div>
            ) : (
              <div className="text-sm font-bold text-slate-300">Better luck next draw!</div>
            )}
          </div>
        )}
      </ModalSheet>

      <ModalSheet open={howToOpen} onClose={() => setHowToOpen(false)} title="How to Play 5D">
        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <p>1. Five digits (A, B, C, D, E) from 0 to 9 are drawn every round.</p>
          <p>2. Pick a position (A–E) or SUM and bet Big/Small/Odd/Even (2X) or exact digit (9X).</p>
          <p>3. Balance at top shows USD ($) equivalent. Win payouts deduct a 2% charge (0% on loss).</p>
        </div>
      </ModalSheet>

      <ModalSheet open={depositOpen} onClose={() => setDepositOpen(false)} title="Deposit Required">
        <div className="space-y-3 text-xs text-slate-300">
          <p>Please make a deposit first before placing any 5D bet.</p>
          <button
            type="button"
            onClick={() => {
              setDepositOpen(false);
              navigate('/deposit');
            }}
            className="w-full py-2.5 rounded-full bg-[#F5C52C] text-slate-950 font-extrabold cursor-pointer"
          >
            Go to Deposit
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
