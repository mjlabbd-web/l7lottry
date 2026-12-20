import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Crown,
  History,
  Menu,
  Minus,
  Plus,
  RotateCw,
  Trophy,
  Volume2,
  VolumeX,
  Wallet,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameLaunchLoader } from '../components/GameLaunchLoader';
import { ModalSheet } from '../components/ModalSheet';
import { SuperAceCardTile } from '../components/SuperAceCards';
import { usePlatform } from '../context/PlatformContext';
import {
  FREE_SPIN_MULTIPLIERS,
  NORMAL_MULTIPLIERS,
  SUPER_ACE_BET_OPTIONS,
  SUPER_ACE_PAYTABLE,
  SuperAceCell,
  SuperAcePacingState,
  cascadeSuperAceBoardControlled,
  countScatters,
  createInitialPacingState,
  createShowcaseBoard,
  evaluateSuperAceWays,
  loadSuperAcePacing,
  pickRandomSymbol,
  planNextSuperAceSpin,
  saveSuperAcePacing,
} from '../services/superAceService';

interface SpinRecord {
  id: string;
  txId: string;
  bet: number;
  win: number;
  combos: number;
  time: string;
}

function makeL7TxId(): string {
  const a = Math.floor(10000 + Math.random() * 89999);
  const b = Math.floor(100000 + Math.random() * 899999);
  const c = Math.floor(10000000 + Math.random() * 89999999);
  return `${a}-${b}-${c}`;
}

export const SuperAcePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    balance,
    hasDeposited,
    placeSlotBet,
    settleSlotWin,
    showToast,
  } = usePlatform();

  const [isLaunching, setIsLaunching] = useState<boolean>(true);
  const [board, setBoard] = useState<SuperAceCell[][]>(() => createShowcaseBoard());
  const [reelStrips] = useState<SuperAceCell[][]>(() =>
    Array.from({ length: 5 }, (_, col) =>
      Array.from({ length: 4 }, () => pickRandomSymbol(col, false, false))
    )
  );
  const [bet, setBet] = useState<number>(2);
  const [winDisplay, setWinDisplay] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [spinningCols, setSpinningCols] = useState<boolean[]>([false, false, false, false, false]);
  const [reelStopTicks, setReelStopTicks] = useState<number[]>([0, 0, 0, 0, 0]);
  const [anticipationCol, setAnticipationCol] = useState<number | null>(null);
  const [cascadeAnimKey, setCascadeAnimKey] = useState<number>(0);

  const [comboStep, setComboStep] = useState<number>(0);
  const [comboPopup, setComboPopup] = useState<{ step: number; amount: number } | null>(null);
  const [winningCoords, setWinningCoords] = useState<Set<string>>(new Set());

  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(0);
  const [turboMode, setTurboMode] = useState<boolean>(false);
  const [autoplayLeft, setAutoplayLeft] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [lastTxId, setLastTxId] = useState<string>(() => makeL7TxId());

  const [betModalOpen, setBetModalOpen] = useState(false);
  const [autoplayModalOpen, setAutoplayModalOpen] = useState(false);
  const [buyBonusModalOpen, setBuyBonusModalOpen] = useState(false);
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [spinHistory, setSpinHistory] = useState<SpinRecord[]>([]);

  const isSpinningRef = useRef(false);
  const mountedRef = useRef(true);
  const pendingUnmountPayoutRef = useRef<{ payout: number; detail: string } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);

  const soundRef = useRef(soundEnabled);
  const turboRef = useRef(turboMode);
  const freeSpinsRef = useRef(freeSpinsLeft);
  const betRef = useRef(bet);
  const balanceRef = useRef(balance);
  const userIdRef = useRef<string | null>(user?.id ?? null);
  const pacingRef = useRef<SuperAcePacingState>(createInitialPacingState());

  useEffect(() => {
    const uid = user?.id ?? null;
    userIdRef.current = uid;
    pacingRef.current = loadSuperAcePacing(uid);
  }, [user?.id]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    turboRef.current = turboMode;
  }, [turboMode]);
  useEffect(() => {
    freeSpinsRef.current = freeSpinsLeft;
  }, [freeSpinsLeft]);
  useEffect(() => {
    betRef.current = bet;
  }, [bet]);
  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      if (pendingUnmountPayoutRef.current && pendingUnmountPayoutRef.current.payout > 0) {
        settleSlotWin(
          pendingUnmountPayoutRef.current.payout,
          'L7 Super Ace',
          pendingUnmountPayoutRef.current.detail
        );
        pendingUnmountPayoutRef.current = null;
      }
    };
  }, [settleSlotWin]);

  const playTone = useCallback(
    (freq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.05) => {
      if (!soundRef.current) return;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(gainVal, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // Ignore restricted audio errors
      }
    },
    []
  );

  const waitMs = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

  const stepBet = (dir: -1 | 1) => {
    if (isSpinning) return;
    const idx = SUPER_ACE_BET_OPTIONS.indexOf(bet);
    if (idx === -1) {
      setBet(SUPER_ACE_BET_OPTIONS[2]);
      return;
    }
    const nextIdx = Math.max(0, Math.min(SUPER_ACE_BET_OPTIONS.length - 1, idx + dir));
    setBet(SUPER_ACE_BET_OPTIONS[nextIdx]);
  };

  const runSpin = useCallback(
    async (options?: { buyBonus?: boolean }) => {
      if (isSpinningRef.current) return;

      const currentBet = betRef.current;
      const isBuyBonus = Boolean(options?.buyBonus);
      const isUsingFreeSpin = !isBuyBonus && freeSpinsRef.current > 0;
      const cost = isBuyBonus ? Number((currentBet * 50).toFixed(2)) : isUsingFreeSpin ? 0 : currentBet;
      const balanceBeforeSpin = balanceRef.current;

      if (cost > 0) {
        const res = placeSlotBet(
          cost,
          'L7 Super Ace',
          isBuyBonus
            ? `Buy Bonus Free Games (Bet ৳${currentBet})`
            : `Spin Bet ৳${currentBet}`
        );
        if (!res.ok) {
          setAutoplayLeft(0);
          if (res.needsDeposit) {
            setDepositModalOpen(true);
          } else if (res.error) {
            showToast(res.error, 'error');
          }
          return;
        }
      }

      if (isUsingFreeSpin) {
        setFreeSpinsLeft((prev) => Math.max(0, prev - 1));
      }

      isSpinningRef.current = true;
      setIsSpinning(true);
      setWinDisplay(0);
      setComboStep(0);
      setComboPopup(null);
      setWinningCoords(new Set());
      setAnticipationCol(null);
      const txId = makeL7TxId();
      setLastTxId(txId);

      // Authentic crisp start sound
      playTone(320, 0.08, 'sine', 0.05);

      const turbo = turboRef.current;
      const planned = planNextSuperAceSpin({
        pacing: pacingRef.current,
        bet: currentBet,
        balanceBeforeSpin,
        isBuyBonus,
        isUsingFreeSpin,
      });
      pacingRef.current = planned.nextPacing;
      saveSuperAcePacing(userIdRef.current, planned.nextPacing);
      const workingBoard = planned.board;

      // Start all 5 vertical reels scrolling smoothly downward
      setSpinningCols([true, true, true, true, true]);
      await waitMs(turbo ? 190 : 480);
      if (!mountedRef.current) {
        isSpinningRef.current = false;
        return;
      }

      // Stop reels left-to-right with bouncy settle & scatter anticipation
      let scattersLanded = 0;
      for (let col = 0; col < 5; col++) {
        if (!mountedRef.current) break;

        if (!turbo && scattersLanded >= 2) {
          setAnticipationCol(col);
          playTone(540 + col * 40, 0.2, 'sine', 0.04);
          await waitMs(460);
          if (!mountedRef.current) break;
        }

        const colHasScatter = workingBoard[col].some((c) => c.symbol === 'scatter');
        if (colHasScatter) scattersLanded += 1;

        setBoard((prev) => prev.map((c, idx) => (idx === col ? workingBoard[col] : c)));
        setSpinningCols((prev) => prev.map((v, idx) => (idx <= col ? false : v)));
        setReelStopTicks((prev) => prev.map((t, idx) => (idx === col ? t + 1 : t)));
        setAnticipationCol(null);

        // Satisfying JILI reel slam thud + scatter chime
        playTone(colHasScatter ? 620 : 175 + col * 24, colHasScatter ? 0.14 : 0.06, 'triangle', 0.05);
        await waitMs(turbo ? 45 : 120);
      }

      const inFreeGame = isBuyBonus || isUsingFreeSpin;
      const multLadder = inFreeGame ? FREE_SPIN_MULTIPLIERS : NORMAL_MULTIPLIERS;

      interface CascadeFrame {
        beforeBoard: SuperAceCell[][];
        afterBoard: SuperAceCell[][];
        winningCoords: Set<string>;
        stepWin: number;
        mult: number;
        stepNumber: number;
      }

      const frames: CascadeFrame[] = [];
      let totalSpinWin = 0;
      let remainingWinBudget = Math.max(0, Number(planned.hardCapWin.toFixed(2)));
      let simBoard = workingBoard;
      let stepIdx = 0;

      while (stepIdx < 8 && remainingWinBudget > 0) {
        const evalRes = evaluateSuperAceWays(simBoard, currentBet);
        if (evalRes.totalBaseWin <= 0 || evalRes.winningCoords.size === 0) {
          break;
        }
        const mult = multLadder[Math.min(stepIdx, multLadder.length - 1)];
        const rawStepWin = Number((evalRes.totalBaseWin * mult).toFixed(2));
        if (stepIdx > 0 && rawStepWin > remainingWinBudget) {
          break;
        }
        const stepWin = Number(Math.min(rawStepWin, remainingWinBudget).toFixed(2));
        if (stepWin <= 0) break;
        totalSpinWin = Number((totalSpinWin + stepWin).toFixed(2));
        remainingWinBudget = Math.max(0, Number((remainingWinBudget - stepWin).toFixed(2)));
        const collapsed = cascadeSuperAceBoardControlled(
          simBoard,
          evalRes.winningCoords,
          currentBet,
          remainingWinBudget
        );

        frames.push({
          beforeBoard: simBoard,
          afterBoard: collapsed,
          winningCoords: evalRes.winningCoords,
          stepWin,
          mult,
          stepNumber: stepIdx + 1,
        });

        simBoard = collapsed;
        stepIdx += 1;
      }

      const scatterCount = countScatters(workingBoard);
      const triggeredFreeGames = isBuyBonus
        ? 10
        : planned.allowFreeTrigger && scatterCount >= 3
          ? 10
          : 0;

      if (totalSpinWin > 0) {
        pendingUnmountPayoutRef.current = {
          payout: totalSpinWin,
          detail: `L7 Super Ace Combo Win (Bet ৳${currentBet})`,
        };
      }

      let creditedSoFar = 0;
      for (let i = 0; i < frames.length; i++) {
        if (!mountedRef.current) break;
        const frame = frames[i];
        setBoard(frame.beforeBoard);
        setWinningCoords(frame.winningCoords);
        setComboStep(Math.min(i, 3));
        setComboPopup({ step: frame.stepNumber, amount: frame.stepWin });

        creditedSoFar = Number((creditedSoFar + frame.stepWin).toFixed(2));
        setWinDisplay(creditedSoFar);

        settleSlotWin(
          frame.stepWin,
          'L7 Super Ace',
          `Combo ${frame.stepNumber} (×${frame.mult}) · Bet ৳${currentBet}`
        );
        if (pendingUnmountPayoutRef.current) {
          const rem = Number((totalSpinWin - creditedSoFar).toFixed(2));
          pendingUnmountPayoutRef.current =
            rem > 0 ? { payout: rem, detail: pendingUnmountPayoutRef.current.detail } : null;
        }

        playTone(480 + i * 95, 0.16, 'triangle', 0.065);
        await waitMs(turbo ? 380 : 720);
        if (!mountedRef.current) break;

        setWinningCoords(new Set());
        setComboPopup(null);
        setCascadeAnimKey((k) => k + 1);
        setBoard(frame.afterBoard);
        playTone(250, 0.07, 'sine', 0.04);
        await waitMs(turbo ? 170 : 320);
      }

      if (mountedRef.current) {
        if (triggeredFreeGames > 0) {
          setFreeSpinsLeft((prev) => prev + triggeredFreeGames);
          showToast(`SCATTER! ${triggeredFreeGames} Free Games awarded!`, 'success');
          playTone(720, 0.25, 'triangle', 0.08);
        }

        setSpinHistory((prev) => [
          {
            id: `hist-${Date.now()}`,
            txId,
            bet: cost,
            win: totalSpinWin,
            combos: frames.length,
            time: new Date().toTimeString().slice(0, 5),
          },
          ...prev.slice(0, 29),
        ]);

        setIsSpinning(false);
        isSpinningRef.current = false;
      } else {
        isSpinningRef.current = false;
      }
    },
    [placeSlotBet, playTone, settleSlotWin, showToast]
  );

  useEffect(() => {
    if (autoplayLeft <= 0 || isSpinning) return;
    const timer = window.setTimeout(() => {
      if (!isSpinningRef.current && autoplayLeft > 0) {
        setAutoplayLeft((n) => Math.max(0, n - 1));
        runSpin();
      }
    }, turboMode ? 240 : 520);
    return () => window.clearTimeout(timer);
  }, [autoplayLeft, isSpinning, runSpin, turboMode]);

  const handleHoldPointerDown = () => {
    holdTriggeredRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      setMenuModalOpen(true);
    }, 520);
  };

  const handleHoldPointerUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!holdTriggeredRef.current) {
      setTurboMode((v) => !v);
    }
  };

  const activeMultipliers = freeSpinsLeft > 0 ? FREE_SPIN_MULTIPLIERS : NORMAL_MULTIPLIERS;
  const buyBonusCost = Number((bet * 50).toFixed(2));

  // Pre-build doubled strips for smooth seamless vertical loop during spin
  const doubledStrips = useMemo(
    () => reelStrips.map((strip) => [...strip, ...strip]),
    [reelStrips]
  );

  return (
    <div
      className="min-h-screen text-white flex flex-col items-center select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 0%, #0B3394 0%, #05164E 48%, #020926 100%)',
      }}
    >
      <div className="w-full max-w-md min-h-screen flex flex-col justify-between relative overflow-hidden shadow-2xl">
        {isLaunching && (
          <GameLaunchLoader
            variant="jili"
            durationMs={2600}
            onComplete={() => setIsLaunching(false)}
          />
        )}
        {/* Tiled Subtle Suit Watermark + Electric Blue Side Beams + Crimson Wing Under-glow matching Reference Image */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 24%, rgba(56,189,248,0.55) 0%, transparent 42%), radial-gradient(circle at 88% 24%, rgba(56,189,248,0.55) 0%, transparent 42%), radial-gradient(circle at 10% 78%, rgba(220,38,38,0.55) 0%, transparent 35%), radial-gradient(circle at 90% 78%, rgba(220,38,38,0.55) 0%, transparent 35%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 flex items-center justify-around text-5xl font-serif text-[#04113D]/55 overflow-hidden"
        >
          <span>♥</span>
          <span>♦</span>
          <span>♣</span>
          <span>♠</span>
        </div>

        {/* ================= TOP STAGE HEADER (Back + L7 Crown + BUY BONUS + Winged L7 SuperAce + x1 x2 x3 x5) ================= */}
        <div className="relative z-10 pt-2 pb-1.5 px-2.5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="l7-back-btn mt-0.5"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
              </button>

              {/* L7 Golden Crown Brand (top-left matching image) */}
              <div className="flex flex-col items-center leading-none pt-0.5">
                <Crown className="w-4 h-4 text-[#FDE047] fill-[#F59E0B] -mb-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                <span
                  className="text-[26px] font-black tracking-tight leading-none"
                  style={{
                    background: 'linear-gradient(180deg, #FEF9C3 0%, #FACC15 48%, #B45309 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.85))',
                  }}
                >
                  L7
                </span>
              </div>
            </div>

            {/* Top-Right Crimson BUY BONUS Badge */}
            <button
              type="button"
              onClick={() => setBuyBonusModalOpen(true)}
              className="relative w-[64px] h-[54px] rounded-full bg-gradient-to-b from-[#EF4444] via-[#B91C1C] to-[#7F1D1D] border-[2.5px] border-[#FDE047] shadow-[0_0_16px_rgba(239,68,68,0.65)] flex flex-col items-center justify-center leading-none cursor-pointer active:scale-95 transition-transform"
            >
              <span className="absolute -top-2 w-5 h-2.5 rounded-t-full bg-[#EF4444] border border-[#FDE047]" />
              <span className="text-[14px] font-black tracking-tight text-white drop-shadow-[0_1px_2px_#000]">
                BUY
              </span>
              <span className="text-[11px] font-black tracking-tight text-[#FDE047] drop-shadow-[0_1px_2px_#000]">
                BONUS
              </span>
            </button>
          </div>

          {/* Center Winged Crown + L7 SuperAce Plaque */}
          <div className="relative -mt-3 flex flex-col items-center">
            {freeSpinsLeft > 0 && (
              <div className="mb-1 rounded-full bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#B45309] border border-[#FEF9C3] px-3 py-0.5 text-[10.5px] font-black text-slate-950 shadow-md">
                FREE GAMES LEFT: {freeSpinsLeft}
              </div>
            )}

            <div className="relative flex items-center justify-center">
              <svg
                viewBox="0 0 320 76"
                className="w-[300px] sm:w-[324px] h-[68px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
              >
                <defs>
                  <linearGradient id="saGoldWingL7" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#92400E" />
                  </linearGradient>
                  <linearGradient id="saPlaqueL7" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F2D7A" />
                    <stop offset="100%" stopColor="#061238" />
                  </linearGradient>
                </defs>
                {/* Left Wing */}
                <path
                  d="M62 34 L8 17 L21 29 L14 36 L27 43 L22 50 L64 54 Z"
                  fill="url(#saGoldWingL7)"
                  stroke="#78350F"
                  strokeWidth="1.5"
                />
                {/* Right Wing */}
                <path
                  d="M258 34 L312 17 L299 29 L306 36 L293 43 L298 50 L256 54 Z"
                  fill="url(#saGoldWingL7)"
                  stroke="#78350F"
                  strokeWidth="1.5"
                />
                {/* Top Crown */}
                <path
                  d="M135 23 L130 7 L147 16 L160 3 L173 16 L190 7 L185 23 Z"
                  fill="url(#saGoldWingL7)"
                  stroke="#78350F"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <circle cx="130" cy="6" r="2.6" fill="#FEF9C3" />
                <circle cx="160" cy="2" r="3" fill="#FEF9C3" />
                <circle cx="190" cy="6" r="2.6" fill="#FEF9C3" />
                {/* Beveled Royal Blue Plaque */}
                <rect
                  x="50"
                  y="21"
                  width="220"
                  height="42"
                  rx="10"
                  fill="url(#saPlaqueL7)"
                  stroke="url(#saGoldWingL7)"
                  strokeWidth="3"
                />
              </svg>

              {/* L7 SuperAce Title inside Plaque */}
              <h1
                className="absolute top-[25px] text-[27px] sm:text-[30px] font-black italic tracking-tight leading-none flex items-center gap-1"
                style={{ textShadow: '0 3px 6px rgba(0,0,0,0.9)' }}
              >
                <span
                  className="text-[22px] sm:text-[24px] px-1 rounded bg-[#B91C1C]/90 border border-[#FDE047]/80 text-[#FEF08A] not-italic"
                  style={{ textShadow: '0 1px 2px #000' }}
                >
                  L7
                </span>
                <span
                  style={{
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #CBD5E1 60%, #93C5FD 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Super
                </span>
                <span
                  style={{
                    background: 'linear-gradient(180deg, #FEF08A 0%, #FACC15 50%, #EA580C 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  Ace
                </span>
              </h1>
            </div>

            {/* Golden Multiplier Pill Bar (×1 ×2 ×3 ×5) */}
            <div className="relative -mt-2 z-10 w-[268px] rounded-full bg-gradient-to-b from-[#FEF9C3] via-[#D97706] to-[#78350F] p-[3px] shadow-[0_6px_18px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.6)]">
              <div className="relative grid grid-cols-4 gap-1 rounded-full bg-gradient-to-b from-[#F59E0B] via-[#D97706] to-[#92400E] p-1 overflow-hidden">
                <div className="pointer-events-none absolute inset-x-3 top-0.5 h-2 rounded-full bg-white/30 blur-[1px]" />
                {activeMultipliers.map((multVal, idx) => {
                  const isActive = idx === comboStep;
                  return (
                    <div
                      key={multVal}
                      className={`relative h-8 rounded-full flex items-center justify-center font-black text-[19px] leading-none transition-all ${
                        isActive
                          ? 'bg-gradient-to-b from-[#F87171] via-[#DC2626] to-[#7F1D1D] text-white border-2 border-[#FEF08A] shadow-[0_0_14px_rgba(239,68,68,0.95),inset_0_2px_2px_rgba(255,255,255,0.35)] scale-[1.04]'
                          : 'bg-gradient-to-b from-[#FDE68A]/90 via-[#F59E0B]/85 to-[#B45309]/90 text-[#3B1805] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]'
                      }`}
                    >
                      ×{multVal}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Metallic Card-Shoe Lip + True Vertical-Scrolling 5x4 Reel Grid */}
        <div className="relative z-10 px-1.5 flex-1 flex flex-col justify-center">
          {/* 5 Brushed-Steel Card-Shoe Slots with stacked card edges */}
          <div className="grid grid-cols-5 gap-1.5 px-2.5 mb-[1px]">
            {[0, 1, 2, 3, 4].map((slot) => (
              <div
                key={`shoe-${slot}`}
                className="relative h-3 rounded-t-[5px] bg-gradient-to-b from-[#F1F5F9] via-[#94A3B8] to-[#334155] border border-[#E2E8F0]/75 border-b-0 shadow-[0_-1px_4px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.85)] overflow-hidden flex flex-col justify-end pb-[2px] px-1"
              >
                <div className="h-[1.5px] w-full rounded-full bg-white/80 mb-[1px]" />
                <div className="h-[1.5px] w-full rounded-full bg-slate-200/65 mb-[1px]" />
                <div className="h-[1.5px] w-full rounded-full bg-slate-900/45" />
              </div>
            ))}
          </div>

          {/* 5x4 Card Grid Cabinet Frame with brushed gold bevel, corner rivets & inner glass sheen */}
          <div className="rounded-[14px] p-[2.5px] bg-gradient-to-b from-[#FEF08A] via-[#D97706] to-[#78350F] shadow-[0_8px_28px_rgba(0,0,0,0.85),0_0_20px_rgba(245,158,11,0.22)] relative">
            {/* Corner Brass Rivets */}
            <span className="pointer-events-none z-20 absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-[#FEF9C3] border border-[#78350F]/80 shadow-sm" />
            <span className="pointer-events-none z-20 absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FEF9C3] border border-[#78350F]/80 shadow-sm" />
            <span className="pointer-events-none z-20 absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-[#FEF9C3] border border-[#78350F]/80 shadow-sm" />
            <span className="pointer-events-none z-20 absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FEF9C3] border border-[#78350F]/80 shadow-sm" />

            <div className="rounded-[11.5px] bg-gradient-to-b from-[#04103B] via-[#071A5C] to-[#030C2E] p-1.5 shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)] relative overflow-hidden">
              {/* Subtle Glass Cabinet Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-20"
                style={{
                  background:
                    'linear-gradient(125deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 22%, transparent 45%, rgba(147,197,253,0.08) 100%)',
                }}
              />
              <div className="grid grid-cols-5 gap-1 relative z-[2]">
              {board.map((colCells, colIdx) => {
                const colSpinning = spinningCols[colIdx];
                const isAnticipating = anticipationCol === colIdx;
                return (
                  <div
                    key={`reel-${colIdx}`}
                    className={`relative overflow-hidden rounded-md ${
                      isAnticipating
                        ? 'ring-2 ring-[#FACC15] shadow-[0_0_16px_rgba(250,204,21,0.9)]'
                        : ''
                    }`}
                  >
                    {/* Height keeper matching 4 stacked cards */}
                    {colSpinning ? (
                      <div className="relative w-full">
                        {/* Invisible 4-card sizer so column keeps exact aspect height */}
                        <div className="flex flex-col gap-1 opacity-0 pointer-events-none">
                          {colCells.map((c) => (
                            <div key={`sz-${c.id}`} className="w-full aspect-[4/4.55]" />
                          ))}
                        </div>

                        {/* Moving vertical strip scrolling continuously downward */}
                        <div className="absolute inset-x-0 top-0 sa-reel-spinning flex flex-col gap-1">
                          {doubledStrips[colIdx].map((stripCell, sIdx) => (
                            <div
                              key={`strip-${colIdx}-${sIdx}`}
                              className="w-full aspect-[4/4.55] shrink-0"
                            >
                              <SuperAceCardTile cell={stripCell} />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div
                        key={`stop-${colIdx}-${reelStopTicks[colIdx]}`}
                        className={`flex flex-col gap-1 ${
                          reelStopTicks[colIdx] > 0 ? 'sa-reel-stopped' : ''
                        }`}
                      >
                        {colCells.map((cell, rowIdx) => {
                          const coord = `${colIdx}-${rowIdx}`;
                          const cellWinning = winningCoords.has(coord);
                          return (
                            <div
                              key={`${cell.id}-${cascadeAnimKey}`}
                              className={`w-full aspect-[4/4.55] ${
                                cascadeAnimKey > 0 && !cell.isWildFromGold ? 'sa-card-drop' : ''
                              }`}
                            >
                              <SuperAceCardTile cell={cell} isWinning={cellWinning} />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Center COMBO Win Burst */}
            {comboPopup && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center z-20">
                <div className="sa-combo-pop px-4 py-1 text-center">
                  <div
                    className="text-[24px] font-black italic tracking-wider uppercase leading-none"
                    style={{
                      color: '#FDE047',
                      WebkitTextStroke: '1.3px #7C2D12',
                      textShadow: '0 2px 12px rgba(250,204,21,0.9)',
                    }}
                  >
                    COMBO {comboPopup.step}
                  </div>
                  <div
                    className="text-[42px] font-black leading-none mt-1"
                    style={{
                      color: '#FEF08A',
                      WebkitTextStroke: '2px #9A3412',
                      textShadow: '0 4px 16px rgba(0,0,0,0.85)',
                    }}
                  >
                    {comboPopup.amount.toFixed(2).replace(/\.00$/, '')}
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>

        {/* ================= BOTTOM ROYAL BLUE & GOLD ARCADE CONTROL DECK ================= */}
        <div className="relative z-10 pt-2 pb-2.5 px-2 bg-gradient-to-b from-[#04103B] via-[#061854] to-[#020A29] border-t-[2.5px] border-[#F59E0B]/85 shadow-[0_-6px_22px_rgba(0,0,0,0.65)] mt-1.5">
          {/* Center WIN Pill */}
          <div className="flex justify-center -mt-4 mb-2">
            <div className="w-[244px] rounded-full bg-gradient-to-b from-[#0D2B7F] via-[#071952] to-[#030C2E] border-[2.5px] border-[#FDE047] px-5 py-1 shadow-[0_4px_14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-center gap-3">
              <span className="text-[15px] font-black tracking-wide text-[#FACC15]">WIN</span>
              <span className="text-[16px] font-extrabold text-white">
                {winDisplay.toFixed(2)}
              </span>
            </div>
          </div>

          {/* 5-Element Control Bar: MENU | BET(-/+) | SPIN | AUTO PLAY | HOLD FOR SETTING */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            {/* 1. MENU */}
            <button
              type="button"
              onClick={() => setMenuModalOpen(true)}
              className="w-[56px] h-[64px] rounded-full bg-gradient-to-b from-[#1D4ED8] to-[#0B226B] border-2 border-[#FACC15] shadow-md flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Menu className="w-6 h-6 text-[#FDE047] stroke-[2.8]" />
              <span className="text-[9.5px] font-black text-[#FDE047] tracking-tight leading-none">
                MENU
              </span>
            </button>

            {/* 2. BET Box with - / + Steppers */}
            <div className="flex-1 max-w-[94px] h-[68px] rounded-2xl bg-gradient-to-b from-[#0C2673] to-[#051242] border-2 border-[#FACC15] px-1.5 py-1 shadow-md flex flex-col items-center justify-between">
              <div className="text-[9.5px] font-black text-[#FDE047] tracking-wider leading-none">
                — BET —
              </div>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => setBetModalOpen(true)}
                className="text-[13px] font-black text-white leading-none cursor-pointer disabled:opacity-70"
              >
                ৳{bet.toFixed(2)}
              </button>
              <div className="w-full flex items-center justify-between gap-1 px-0.5">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => stepBet(-1)}
                  aria-label="Decrease bet"
                  className="w-6 h-6 rounded-full bg-gradient-to-b from-[#2563EB] to-[#1E3A8A] border border-[#FACC15]/80 flex items-center justify-center text-white cursor-pointer disabled:opacity-50"
                >
                  <Minus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => stepBet(1)}
                  aria-label="Increase bet"
                  className="w-6 h-6 rounded-full bg-gradient-to-b from-[#2563EB] to-[#1E3A8A] border border-[#FACC15]/80 flex items-center justify-center text-white cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            </div>

            {/* 3. Giant Center Golden SPIN Button */}
            <button
              type="button"
              onClick={() => runSpin()}
              disabled={isSpinning}
              aria-label="Spin L7 Super Ace"
              className="relative w-[78px] h-[78px] shrink-0 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#92400E] p-[4px] shadow-[0_0_20px_rgba(250,204,21,0.65)] active:scale-95 transition-transform cursor-pointer disabled:cursor-wait"
            >
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#F59E0B] via-[#D97706] to-[#92400E] border-2 border-[#FEF9C3] flex items-center justify-center relative">
                <RotateCw
                  className={`w-14 h-14 text-[#FEF08A]/75 stroke-[2.2] ${
                    isSpinning ? 'animate-spin' : ''
                  }`}
                />
                <span
                  className="absolute text-[16px] font-black tracking-wide text-white"
                  style={{
                    WebkitTextStroke: '0.8px #78350F',
                    textShadow: '0 2px 4px rgba(0,0,0,0.85)',
                  }}
                >
                  SPIN
                </span>
              </div>
            </button>

            {/* 4. AUTO PLAY */}
            <button
              type="button"
              onClick={() => {
                if (autoplayLeft > 0) {
                  setAutoplayLeft(0);
                  showToast('Autoplay stopped', 'info');
                } else {
                  setAutoplayModalOpen(true);
                }
              }}
              className={`w-[58px] h-[64px] rounded-full border-2 shadow-md flex flex-col items-center justify-center leading-tight cursor-pointer active:scale-95 transition-transform ${
                autoplayLeft > 0
                  ? 'bg-gradient-to-b from-[#F59E0B] to-[#B45309] border-[#FEF9C3] text-slate-950'
                  : 'bg-gradient-to-b from-[#1D4ED8] to-[#0B226B] border-[#FACC15] text-white'
              }`}
            >
              {autoplayLeft > 0 ? (
                <>
                  <span className="text-[10px] font-black">STOP</span>
                  <span className="text-[11px] font-black">({autoplayLeft})</span>
                </>
              ) : (
                <>
                  <span className="text-[10.5px] font-black tracking-tight">AUTO</span>
                  <span className="text-[10.5px] font-black tracking-tight">PLAY</span>
                </>
              )}
            </button>

            {/* 5. HOLD FOR SETTING (Turbo Lightning) */}
            <button
              type="button"
              onPointerDown={handleHoldPointerDown}
              onPointerUp={handleHoldPointerUp}
              onPointerCancel={() => {
                if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              }}
              className={`w-[58px] h-[64px] rounded-full border-2 shadow-md flex flex-col items-center justify-center px-1 cursor-pointer active:scale-95 transition-transform ${
                turboMode
                  ? 'bg-gradient-to-b from-[#C026D3] to-[#6B21A8] border-[#FEF08A]'
                  : 'bg-gradient-to-b from-[#9333EA] to-[#4C1D95] border-[#E879F9]/80'
              }`}
            >
              <Zap className="w-5 h-5 text-[#FDE047] fill-[#FDE047]" />
              <span className="text-[7.5px] font-black text-white text-center leading-[1.05] mt-0.5">
                {turboMode ? 'TURBO ON' : 'HOLD FOR\nSETTING'}
              </span>
            </button>
          </div>

          {/* Bottom Balance & Total Bet Footer Bar */}
          <div className="mt-2.5 pt-2 border-t border-[#FACC15]/30 flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => navigate('/deposit')}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              <Wallet className="w-6 h-6 text-[#FACC15] fill-[#F59E0B]/30 shrink-0" />
              <div className="leading-tight">
                <div className="text-[10.5px] font-bold text-[#FACC15]">Balance</div>
                <div className="text-[13.5px] font-extrabold text-white">
                  ৳{balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 text-left">
              <Trophy className="w-6 h-6 text-[#FACC15] fill-[#F59E0B]/30 shrink-0" />
              <div className="leading-tight">
                <div className="text-[10.5px] font-bold text-[#FACC15]">Total Bet</div>
                <div className="text-[13.5px] font-extrabold text-white">
                  ৳{bet.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bet Amount Selector Modal */}
      <ModalSheet open={betModalOpen} onClose={() => setBetModalOpen(false)} title="Select Bet (৳)">
        <div className="grid grid-cols-3 gap-2.5">
          {SUPER_ACE_BET_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setBet(opt);
                setBetModalOpen(false);
              }}
              className={`py-2.5 rounded-xl font-extrabold text-sm border cursor-pointer transition-colors ${
                bet === opt
                  ? 'bg-gradient-to-b from-[#FACC15] to-[#D97706] border-[#FEF08A] text-slate-950'
                  : 'bg-[#0C1338] border-[#1D2C73] text-white hover:border-[#38BDF8]'
              }`}
            >
              ৳{opt}
            </button>
          ))}
        </div>
      </ModalSheet>

      {/* Autoplay Count Modal */}
      <ModalSheet
        open={autoplayModalOpen}
        onClose={() => setAutoplayModalOpen(false)}
        title="Autoplay Spins"
      >
        <div className="grid grid-cols-4 gap-2.5">
          {[10, 25, 50, 100].map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => {
                setAutoplayLeft(cnt);
                setAutoplayModalOpen(false);
              }}
              className="py-3 rounded-xl bg-[#0C1338] border border-[#1D2C73] hover:border-[#FACC15] text-white font-extrabold text-sm cursor-pointer"
            >
              {cnt}
            </button>
          ))}
        </div>
      </ModalSheet>

      {/* Buy Bonus Modal */}
      <ModalSheet
        open={buyBonusModalOpen}
        onClose={() => setBuyBonusModalOpen(false)}
        title="L7 Super Ace · Buy Bonus"
      >
        <div className="space-y-4 text-xs text-slate-200">
          <div className="rounded-xl bg-[#0C1B54] border border-[#F59E0B]/60 p-3.5 text-center space-y-1">
            <div className="text-sm font-black text-[#FDE047]">10 FREE GAMES</div>
            <p className="text-slate-200">
              Guarantees 3+ SCATTER coins with upgraded combo multipliers (×2, ×4, ×6, ×10)!
            </p>
            <div className="pt-1 text-base font-extrabold text-white">
              Cost: ৳{buyBonusCost.toFixed(2)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setBuyBonusModalOpen(false)}
              className="py-2.5 rounded-full bg-[#1C234B] text-slate-200 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setBuyBonusModalOpen(false);
                runSpin({ buyBonus: true });
              }}
              className="py-2.5 rounded-full bg-gradient-to-b from-[#EF4444] to-[#991B1B] border border-[#FDE047]/60 text-white font-extrabold cursor-pointer"
            >
              Buy Now
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Menu / Settings / Paytable Modal */}
      <ModalSheet
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title="L7 Super Ace Menu & Paytable"
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5">
            <span className="font-semibold text-white flex items-center gap-2">
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              Sound Effects
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                soundEnabled ? 'bg-[#22C55E] text-white' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5">
            <span className="font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#FACC15]" />
              Turbo Spin
            </span>
            <button
              type="button"
              onClick={() => setTurboMode((t) => !t)}
              className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                turboMode ? 'bg-[#F59E0B] text-slate-950' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {turboMode ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMenuModalOpen(false);
              setHistoryModalOpen(true);
            }}
            className="w-full flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-2.5 text-white font-semibold cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#38BDF8]" />
              Spin History
            </span>
            <span className="text-[#FACC15]">{spinHistory.length} spins</span>
          </button>

          <div className="rounded-xl bg-[#080D29] border border-[#1D2C73] p-3 space-y-1.5">
            <div className="font-bold text-[#FACC15] mb-1">
              1024 Ways Paytable (3 / 4 / 5 Reels × Bet)
            </div>
            {(Object.keys(SUPER_ACE_PAYTABLE) as Array<keyof typeof SUPER_ACE_PAYTABLE>).map(
              (sym) => {
                const [p3, p4, p5] = SUPER_ACE_PAYTABLE[sym];
                return (
                  <div
                    key={sym}
                    className="flex items-center justify-between text-slate-200 border-b border-white/5 pb-1"
                  >
                    <span className="font-bold uppercase">{sym}</span>
                    <span>
                      ×{p3} / ×{p4} / ×{p5}
                    </span>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </ModalSheet>

      {/* Spin History Modal */}
      <ModalSheet
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="L7 Super Ace History"
      >
        <div className="space-y-2 text-xs">
          {spinHistory.length === 0 ? (
            <div className="py-6 text-center text-slate-400">
              No spins recorded yet. Tap SPIN to play!
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {spinHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3 py-2"
                >
                  <div>
                    <div className="font-bold text-white">Bet ৳{item.bet.toFixed(2)}</div>
                    <div className="text-[10px] text-slate-400">
                      {item.time} · {item.combos} combo{item.combos === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div
                    className={`font-extrabold ${
                      item.win > 0 ? 'text-[#4ADE80]' : 'text-slate-400'
                    }`}
                  >
                    {item.win > 0 ? `+৳${item.win.toFixed(2)}` : '৳0.00'}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="text-[10px] text-slate-500 text-center pt-1">
            Last TX: {lastTxId}
          </div>
        </div>
      </ModalSheet>

      {/* Deposit Required Modal */}
      <ModalSheet
        open={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        title="Deposit Required"
      >
        <div className="space-y-4 text-xs text-slate-300">
          <p className="leading-relaxed">
            {!hasDeposited
              ? 'Please make a deposit first before playing L7 Super Ace.'
              : 'Your account balance is insufficient for this bet. Deposit funds to continue.'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDepositModalOpen(false)}
              className="py-2.5 rounded-full bg-[#242F73] text-slate-200 font-bold cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setDepositModalOpen(false);
                navigate('/deposit');
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Go to Deposit
            </button>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
