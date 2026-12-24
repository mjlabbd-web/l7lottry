import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, HelpCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  ChipBall,
  K3DiceFace,
  LotteryBetSlipModal,
  LotteryGameHeader,
} from '../components/LotteryGameHeader';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import {
  K3DrawResult,
  K3_TOTAL_ODDS,
  LOTTERY_INTERVALS,
  LotteryInterval,
  createInitialLotteryHistory,
  evaluateLotterySelectionPayout,
  formatUsdFromBdt,
  getLotteryPeriodId,
  getLotteryRemainingSeconds,
} from '../services/lotteryGamesService';

type K3BetTab = 'total' | '2same' | '3same' | 'different';
type K3HistoryTab = 'history' | 'chart' | 'myhistory';

const K3_SUMS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

export const K3Page: React.FC = () => {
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
  const [periodId, setPeriodId] = useState<string>(() => getLotteryPeriodId('k3', '1m'));
  const [historyByMode, setHistoryByMode] = useState<Record<LotteryInterval, K3DrawResult[]>>(() => ({
    '1m': createInitialLotteryHistory('k3', '1m'),
    '3m': createInitialLotteryHistory('k3', '3m'),
    '5m': createInitialLotteryHistory('k3', '5m'),
    '10m': createInitialLotteryHistory('k3', '10m'),
  }));
  const [betTab, setBetTab] = useState<K3BetTab>('total');
  const [historyTab, setHistoryTab] = useState<K3HistoryTab>('history');
  const [soundOn, setSoundOn] = useState(true);
  const [howToOpen, setHowToOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [diffPicks, setDiffPicks] = useState<number[]>([]);
  const [slip, setSlip] = useState<{ selection: string; label: string } | null>(null);
  const [resultModal, setResultModal] = useState<{
    open: boolean;
    won: boolean;
    payout: number;
    fee: number;
    result: K3DrawResult | null;
  }>({ open: false, won: false, payout: 0, fee: 0, result: null });

  const periodRef = useRef(periodId);
  const currentHistory = historyByMode[mode];
  const latestDraw = currentHistory[0];

  const myK3Bets = useMemo(
    () => bets.filter((b) => b.selection.startsWith('K3:')),
    [bets]
  );

  const lastSeenK3ByPeriodRef = useRef<Map<string, typeof myK3Bets>>(new Map());
  useEffect(() => {
    const active = myK3Bets.filter((b) => b.period === periodId && b.status === 'Pending');
    if (active.length > 0) lastSeenK3ByPeriodRef.current.set(periodId, active);
  }, [myK3Bets, periodId]);

  useEffect(() => {
    const pid = getLotteryPeriodId('k3', mode);
    setPeriodId(pid);
    periodRef.current = pid;
    setRemaining(getLotteryRemainingSeconds(mode));
  }, [mode]);

  useEffect(() => {
    let active = true;
    const fetchAndSettle = (finishedPeriod: string, attempt: number) => {
      void apiRequest<{ result?: K3DrawResult }>(
        `/api/lottery/result?game=k3&mode=${encodeURIComponent(mode)}&period=${encodeURIComponent(finishedPeriod)}`,
        { authScope: 'none' }
      )
        .then((res) => {
          if (!active) return;
          if (!res.ok || !res.result || res.result.game !== 'k3') {
            if (attempt < 2) {
              window.setTimeout(() => fetchAndSettle(finishedPeriod, attempt + 1), 1200);
            } else {
              const fallback = createInitialLotteryHistory('k3', mode)[0];
              setHistoryByMode((prev) => ({
                ...prev,
                [mode]: [{ ...fallback, period: finishedPeriod }, ...prev[mode].filter((r) => r.period !== finishedPeriod)].slice(0, 30),
              }));
              void refreshSessionUser();
            }
            return;
          }
          const normalized: K3DrawResult = { ...res.result, period: finishedPeriod };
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
            (bet) => bet.selection.startsWith('K3:')
          );
          if (settlement.hadBets) {
            lastSeenK3ByPeriodRef.current.delete(finishedPeriod);
            setResultModal({
              open: true,
              won: settlement.won,
              payout: settlement.totalPayout,
              fee: Number(totalFee.toFixed(2)),
              result: normalized,
            });
            void refreshSessionUser();
          } else {
            const cached = lastSeenK3ByPeriodRef.current.get(finishedPeriod);
            if (cached && cached.length > 0) {
              lastSeenK3ByPeriodRef.current.delete(finishedPeriod);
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
      const nextPeriod = getLotteryPeriodId('k3', mode);
      setRemaining(nextRem);

      if (nextPeriod !== periodRef.current) {
        const finishedPeriod = periodRef.current;
        periodRef.current = nextPeriod;
        setPeriodId(nextPeriod);
        setRolling(true);
        window.setTimeout(() => setRolling(false), 1200);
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
      game: 'k3',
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
    showToast(`K3 bet placed: ${slip.label} · ${formatUsdFromBdt(bdtAmount)}`, 'success');
    setSlip(null);
  };

  const toggleDiffPick = (d: number) => {
    setDiffPicks((prev) => {
      if (prev.includes(d)) return prev.filter((x) => x !== d);
      if (prev.length >= 3) return prev;
      return [...prev, d].sort((a, b) => a - b);
    });
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8 max-w-md mx-auto shadow-xl">
      <LotteryGameHeader
        title="K3"
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((v) => !v)}
      />

      <div className="px-3 -mt-8 space-y-3">
        {/* 4 Clock Mode Tabs */}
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
                <span className="text-[11px] font-extrabold leading-tight">K3</span>
                <span className="text-[11px] font-extrabold leading-tight">{item.label}</span>
              </button>
            );
          })}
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

        {/* Dice Stage + Betting Area */}
        <div className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 space-y-3.5">
          {/* 3-Dice Stage harmonized with Royal Navy + Crimson Red */}
          <div className="relative rounded-xl bg-gradient-to-r from-[#002285] via-[#061C6E] to-[#C8001A] p-2 shadow-inner">
            <div className="rounded-lg bg-[#05123D] h-[104px] flex items-center justify-center gap-4 relative overflow-hidden">
              <span
                aria-hidden="true"
                className="w-0 h-0 border-y-[10px] border-y-transparent border-l-[14px] border-l-[#061852] absolute left-0"
              />
              <span
                aria-hidden="true"
                className="w-0 h-0 border-y-[10px] border-y-transparent border-r-[14px] border-r-[#E60012] absolute right-0"
              />

              {latestDraw.dice.map((d, i) => (
                <K3DiceFace key={i} value={d} size="lg" rolling={rolling} />
              ))}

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

          {/* 4 Betting Category Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-[#EBF0FA] border border-[#DCE5F7] p-1 rounded-xl">
            {(
              [
                { id: 'total', label: 'Total' },
                { id: '2same', label: '2 same' },
                { id: '3same', label: '3 same' },
                { id: 'different', label: 'Different' },
              ] as { id: K3BetTab; label: string }[]
            ).map((t) => {
              const active = betTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBetTab(t.id)}
                  className={`py-2.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'l7-red-blue-grad text-white shadow-sm'
                      : 'text-[#061852] hover:bg-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          {betTab === 'total' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#EBF0FA] border border-[#DCE5F7] p-3 grid grid-cols-4 gap-y-3 gap-x-2 justify-items-center">
                {K3_SUMS.map((num) => (
                  <ChipBall
                    key={num}
                    value={num}
                    variant={num % 3 === 0 ? 'green' : num % 3 === 1 ? 'violet' : 'red'}
                    size="md"
                    subLabel={`${K3_TOTAL_ODDS[num]}X`}
                    onClick={() => openSlip(`K3:Total:${num}`, `Total ${num} (${K3_TOTAL_ODDS[num]}X)`)}
                  />
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openSlip('K3:Small', 'Small 2X')}
                  className="py-2 rounded-xl bg-gradient-to-b from-[#0FA3FF] to-[#0082EC] text-white text-center shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="text-[13px] font-extrabold leading-tight">Small</div>
                  <div className="text-[11px] font-bold opacity-95">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('K3:Big', 'Big 2X')}
                  className="py-2 rounded-xl bg-gradient-to-b from-[#FFBF1A] to-[#FFA200] text-white text-center shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="text-[13px] font-extrabold leading-tight">Big</div>
                  <div className="text-[11px] font-bold opacity-95">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('K3:Even', 'Even 2X')}
                  className="py-2 rounded-xl bg-gradient-to-b from-[#08D22E] to-[#00AA1D] text-white text-center shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="text-[13px] font-extrabold leading-tight">Even</div>
                  <div className="text-[11px] font-bold opacity-95">2X</div>
                </button>
                <button
                  type="button"
                  onClick={() => openSlip('K3:Odd', 'Odd 2X')}
                  className="py-2 rounded-xl bg-gradient-to-b from-[#FF2A3D] to-[#E60012] text-white text-center shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  <div className="text-[13px] font-extrabold leading-tight">Odd</div>
                  <div className="text-[11px] font-bold opacity-95">2X</div>
                </button>
              </div>
            </div>
          )}

          {betTab === '2same' && (
            <div className="space-y-3 py-1">
              <div className="text-xs font-bold text-[#061852]">
                2 matching numbers <span className="text-[#E60012]">(13.83X)</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => openSlip(`K3:2Same:${d}`, `Pair ${d}${d} (13.83X)`)}
                    className="py-2.5 rounded-lg bg-purple-50 border border-purple-300 text-purple-800 text-sm font-black font-mono-num active:scale-95 cursor-pointer hover:bg-purple-100"
                  >
                    {d}{d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {betTab === '3same' && (
            <div className="space-y-3 py-1">
              <div className="text-xs font-bold text-[#061852]">
                3 matching numbers <span className="text-[#E60012]">(207.36X)</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => openSlip(`K3:3Same:${d}`, `Triple ${d}${d}${d} (207.36X)`)}
                    className="py-2.5 rounded-lg bg-purple-50 border border-purple-300 text-purple-800 text-xs font-black font-mono-num active:scale-95 cursor-pointer hover:bg-purple-100"
                  >
                    {d}{d}{d}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openSlip('K3:Any3Same', 'Any 3 Same (34.56X)')}
                className="w-full py-2.5 rounded-xl bg-[#E60012] hover:bg-[#FF1A2D] text-white text-xs font-extrabold shadow-xs active:scale-[0.99] cursor-pointer"
              >
                Any 3 same numbers (34.56X)
              </button>
            </div>
          )}

          {betTab === 'different' && (
            <div className="space-y-3 py-1">
              <div className="text-xs font-bold text-[#061852]">
                Pick 3 different numbers <span className="text-[#E60012]">(34.56X)</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((d) => {
                  const selected = diffPicks.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDiffPick(d)}
                      className={`py-2.5 rounded-lg text-sm font-black font-mono-num cursor-pointer border ${
                        selected
                          ? 'bg-[#E60012] text-white border-[#E60012]'
                          : 'bg-purple-50 text-purple-800 border-purple-300 hover:bg-purple-100'
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openSlip('K3:3Consecutive', '3 Consecutive (8.64X)')}
                  className="py-2.5 rounded-xl bg-[#E60012] hover:bg-[#FF1A2D] text-white text-xs font-extrabold cursor-pointer"
                >
                  3 continuous (8.64X)
                </button>
                <button
                  type="button"
                  disabled={diffPicks.length !== 3}
                  onClick={() =>
                    openSlip(
                      `K3:Diff3:${diffPicks.join(',')}`,
                      `Diff ${diffPicks.join('-')} (34.56X)`
                    )
                  }
                  className="py-2.5 rounded-xl bg-[#14B86A] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                >
                  Bet ({diffPicks.length}/3)
                </button>
              </div>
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
            ] as { id: K3HistoryTab; label: string }[]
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

        {/* Table Content */}
        <div className="rounded-2xl bg-white overflow-hidden shadow-sm border border-slate-200">
          {historyTab === 'history' && (
            <>
              <div className="grid grid-cols-[1.5fr_0.9fr_1fr] coral-gradient text-white text-xs font-bold py-2.5 px-3 text-center">
                <span className="text-left">Period</span>
                <span>Sum</span>
                <span>Results</span>
              </div>
              <div className="divide-y divide-slate-100">
                {currentHistory.slice(0, 15).map((row) => (
                  <div
                    key={row.period}
                    className="grid grid-cols-[1.5fr_0.9fr_1fr] items-center py-2.5 px-3 text-xs text-center"
                  >
                    <span className="text-left font-mono-num font-semibold text-[#061852] truncate">
                      {row.period}
                    </span>
                    <div className="text-[11px] font-bold text-[#E60012]">
                      {row.sum} · {row.size} · {row.parity}
                    </div>
                    <div className="flex items-center justify-center gap-1">
                      {row.dice.map((d, i) => (
                        <K3DiceFace key={i} value={d} size="xs" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {historyTab === 'chart' && (
            <div className="p-3 space-y-2 text-xs">
              <div className="font-bold text-[#061852]">Recent K3 Sums</div>
              <div className="flex flex-wrap gap-1.5">
                {currentHistory.slice(0, 18).map((row) => (
                  <span
                    key={row.period}
                    className={`px-2 py-1 rounded-lg font-mono-num font-bold text-white ${
                      row.sum >= 11 ? 'bg-[#FFA11B]' : 'bg-[#47A2FF]'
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
              {myK3Bets.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 font-semibold">
                  No K3 bets yet.
                </div>
              ) : (
                myK3Bets.slice(0, 20).map((b) => (
                  <div key={b.id} className="px-3 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#061852]">
                        {b.selection.replace('K3:', '')}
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
        title={`K3 ${mode}`}
        selectionLabel={slip?.label || ''}
        onClose={() => setSlip(null)}
        onConfirm={handleConfirmBet}
      />

      {/* Result Notification Popup */}
      <ModalSheet
        open={resultModal.open}
        onClose={() => setResultModal((p) => ({ ...p, open: false }))}
        title={resultModal.won ? 'Congratulations!' : 'Result Settled'}
        tone="light"
      >
        {resultModal.result && (
          <div className="text-center space-y-3">
            <div className="flex justify-center gap-2">
              {resultModal.result.dice.map((d, i) => (
                <K3DiceFace key={i} value={d} size="md" />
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
        title="How to Play K3"
        tone="light"
      >
        <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <p>1. Three dice roll each round (sum 3–18). Small: 3–10, Big: 11–18.</p>
          <p>2. Bet on Total sum, Big/Small/Odd/Even, 2 Same, 3 Same, or 3 Different dice.</p>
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
          <p>Please make a deposit first before placing any K3 bet.</p>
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
