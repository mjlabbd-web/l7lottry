import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  ChevronDown,
  ChevronLeft,
  Eye,
  Folder,
  HelpCircle,
  History,
  Home,
  MessageSquare,
  Minus,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameLaunchLoader } from '../components/GameLaunchLoader';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { crashAudio } from '../services/crashAudioService';
import {
  CrashBetPanelState,
  CrashBetTabMode,
  CrashSimPlayer,
  TOP_CRASH_WINS,
  getCrashMultBadgeClass,
} from '../services/crashService';

type BottomListTab = 'all' | 'my' | 'top';

interface ChatItem {
  id: string;
  user: string;
  text: string;
  time: string;
}

const QUICK_STAKES = [1, 2, 5, 10];

export const L7CrashPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    balance,
    hasDeposited,
    showToast,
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
  } = usePlatform();

  const [isLaunching, setIsLaunching] = useState<boolean>(true);
  const [liveMultiplier, setLiveMultiplier] = useState<number>(1.0);
  const [liveWaitProgress, setLiveWaitProgress] = useState<number>(100);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomListTab>('all');

  const [compactFocus, setCompactFocus] = useState<boolean>(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [fairModalOpen, setFairModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prevHandOpen, setPrevHandOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatItem[]>([
    { id: 'c1', user: 's***1', text: '2.62x nice warm up!', time: '04:01' },
    { id: 'c2', user: 'h***1', text: 'Waiting for 5x+ flight', time: '04:02' },
    { id: 'c3', user: 'o***8', text: 'Good luck everyone on L7 Crash!', time: '04:03' },
  ]);
  const [chatInput, setChatInput] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const betsSectionRef = useRef<HTMLDivElement | null>(null);
  const prevMultRef = useRef<number>(1.0);
  const prevWaitRef = useRef<number>(100);
  const prevPhaseRef = useRef(crashPhase);

  useEffect(() => {
    crashAudio.setEnabled(crashSoundEnabled);
  }, [crashSoundEnabled]);

  // Mark page mounted/unmounted so background timer runs only while away & music plays inside game after launch
  useEffect(() => {
    setCrashPageMounted(true);

    const handleUnlock = () => {
      crashAudio.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      crashAudio.setMounted(false);
      setCrashPageMounted(false);
    };
  }, [setCrashPageMounted]);

  useEffect(() => {
    crashAudio.setMounted(!isLaunching);
  }, [isLaunching]);

  // Play Spribe-style takeoff and crash sound cues on phase transitions
  useEffect(() => {
    if (prevPhaseRef.current !== crashPhase) {
      if (crashPhase === 'flying') {
        crashAudio.playTakeoff();
      } else if (crashPhase === 'crashed') {
        crashAudio.playCrash();
      }
      prevPhaseRef.current = crashPhase;
    }
  }, [crashPhase]);

  // 60fps Canvas Renderer synchronized directly with global persistent L7 Crash engine
  useEffect(() => {
    let rafId = 0;

    const drawPlane = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      tilt: number,
      propPhase: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);

      const glow = ctx.createRadialGradient(-8, 0, 2, -8, 0, 32);
      glow.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-8, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      // Tail stabilizer
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-26, -2);
      ctx.lineTo(-33, -15);
      ctx.lineTo(-22, -14);
      ctx.lineTo(-16, -2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-27, -11);
      ctx.lineTo(-20, -11);
      ctx.stroke();

      // Speed trail streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-36, 1);
      ctx.lineTo(-50, 3);
      ctx.moveTo(-32, 6);
      ctx.lineTo(-43, 8);
      ctx.stroke();

      // Main fuselage
      ctx.fillStyle = '#E50924';
      ctx.beginPath();
      ctx.moveTo(-26, 2);
      ctx.quadraticCurveTo(-8, -8, 22, -2);
      ctx.quadraticCurveTo(30, 1, 22, 6);
      ctx.quadraticCurveTo(-8, 9, -26, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(2, -3, 13, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(7, -4, 5.5, 2.6, 0.1, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.lineTo(12, 2);
      ctx.lineTo(5, 11);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F87171';
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(10, -5);
      ctx.lineTo(14, -10);
      ctx.lineTo(-2, -10);
      ctx.closePath();
      ctx.fill();

      // Propeller nose
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(25, 2, 3.2, 0, Math.PI * 2);
      ctx.fill();

      const bladeLen = 11 + Math.sin(propPhase) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(26, 2 - bladeLen);
      ctx.lineTo(26, 2 + bladeLen);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226,232,240,0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(26, 2, 2.6, 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const tick = (now: number) => {
      const snap = stepCrashEngine(now);

      if (snap.multiplier !== prevMultRef.current) {
        prevMultRef.current = snap.multiplier;
        setLiveMultiplier(snap.multiplier);
      }
      if (Math.abs(snap.waitProgress - prevWaitRef.current) >= 0.4 || snap.waitProgress === 100) {
        prevWaitRef.current = snap.waitProgress;
        setLiveWaitProgress(snap.waitProgress);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(180, Math.floor(rect.height));
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          ctx.fillStyle = '#090A0E';
          ctx.fillRect(0, 0, w, h);

          const ox = 18;
          const oy = h - 18;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(snap.rayAngle);
          const rayCount = 14;
          for (let i = 0; i < rayCount; i++) {
            const a1 = (i * Math.PI * 2) / rayCount;
            const a2 = a1 + Math.PI / (rayCount * 1.45);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, Math.max(w, h) * 1.6, a1, a2);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
            ctx.fill();
          }
          ctx.restore();

          for (let y = h - 42; y >= 22; y -= 34) {
            ctx.fillStyle = '#1D4ED8';
            ctx.beginPath();
            ctx.arc(14, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          for (let x = 44 - (snap.axisShift % 38); x <= w - 16; x += 38) {
            if (x < 22) continue;
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.beginPath();
            ctx.arc(x, h - 12, 2, 0, Math.PI * 2);
            ctx.fill();
          }

          if (snap.phase === 'flying') {
            const flySec = Math.max(0, (now - snap.flightStart) / 1000);
            const progress = Math.min(1, flySec / 5.2);
            const bobX = progress >= 1 ? Math.sin(flySec * 2.2) * 8 : 0;
            const bobY = progress >= 1 ? Math.cos(flySec * 2.8) * 7 : 0;

            const endX = ox + w * 0.72 * progress + bobX;
            const endY = oy - h * 0.66 * Math.pow(progress, 0.88) + bobY;

            const ctrlX = ox + (endX - ox) * 0.52;
            const ctrlY = oy - (oy - endY) * 0.16;

            const areaGrad = ctx.createLinearGradient(0, endY, 0, oy);
            areaGrad.addColorStop(0, 'rgba(229, 9, 36, 0.52)');
            areaGrad.addColorStop(1, 'rgba(229, 9, 36, 0.04)');
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
            ctx.lineTo(endX, oy);
            ctx.closePath();
            ctx.fillStyle = areaGrad;
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
            ctx.strokeStyle = '#E50924';
            ctx.lineWidth = 3.5;
            ctx.lineCap = 'round';
            ctx.stroke();

            drawPlane(ctx, endX + 6, endY - 4, -0.22 + Math.sin(flySec * 3) * 0.03, now * 0.04);
          } else if (snap.phase === 'crashed') {
            const crashElapsed = Math.max(0, (now - snap.phaseStart) / 1000);
            if (crashElapsed < 0.75) {
              const shoot = crashElapsed / 0.75;
              const px = w * 0.74 + shoot * (w * 0.42);
              const py = h * 0.28 - shoot * (h * 0.42);
              drawPlane(ctx, px, py, -0.45, now * 0.05);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stepCrashEngine]);

  const handlePanelBetAction = (panelIdx: 1 | 2) => {
    crashAudio.unlock();
    const res = placeCrashPanelBet(panelIdx);
    if (!res.ok) {
      if (res.needsDeposit) {
        setDepositModalOpen(true);
      } else if (res.error) {
        showToast(res.error, 'error');
      }
      return;
    }

    if (res.action === 'cashout') {
      crashAudio.playCashout();
    } else if (res.action === 'bet') {
      crashAudio.playBetPlace();
    }
  };

  const adjustStake = (panelIdx: 1 | 2, delta: number) => {
    updateCrashPanel(panelIdx, (prev) => {
      if (prev.active || prev.queued) return prev;
      const next = Math.max(1, Math.min(10000, Number((prev.stake + delta).toFixed(2))));
      return { ...prev, stake: next, stakeInput: String(next) };
    });
  };

  const setExactStake = (panelIdx: 1 | 2, val: number) => {
    updateCrashPanel(panelIdx, (prev) => {
      if (prev.active || prev.queued) return prev;
      return { ...prev, stake: val, stakeInput: String(val) };
    });
  };

  const handleStakeTextChange = (panelIdx: 1 | 2, raw: string) => {
    updateCrashPanel(panelIdx, (prev) => {
      if (prev.active || prev.queued) return prev;
      const parsed = Number(raw);
      return {
        ...prev,
        stakeInput: raw,
        stake: !Number.isNaN(parsed) && parsed > 0 ? parsed : prev.stake,
      };
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    const uname = user?.username ? `${user.username.slice(0, 1).toLowerCase()}***` : 'y***u';
    setChatMessages((prev) => [
      ...prev,
      {
        id: `chat-${Date.now()}`,
        user: uname,
        text: trimmed,
        time: new Date().toTimeString().slice(0, 5),
      },
    ]);
    setChatInput('');
  };

  const combinedAllBets = useMemo(() => {
    const mine: CrashSimPlayer[] = [];
    if (crashPanel1.active || crashPanel1.cashedOutMult !== null || crashPanel1.queued) {
      mine.push({
        id: 'me-1',
        user: user?.username ? `${user.username.slice(0, 2)}***` : 'You (1)',
        initial: 'Y',
        color: '#22C55E',
        bet: crashPanel1.activeStake || crashPanel1.stake,
        targetCashout: null,
        cashedMult: crashPanel1.cashedOutMult,
        payout: crashPanel1.cashedOutMult ? crashPanel1.cashedOutPayout : null,
      });
    }
    if (crashPanel2.active || crashPanel2.cashedOutMult !== null || crashPanel2.queued) {
      mine.push({
        id: 'me-2',
        user: user?.username ? `${user.username.slice(0, 2)}***` : 'You (2)',
        initial: 'Y',
        color: '#22C55E',
        bet: crashPanel2.activeStake || crashPanel2.stake,
        targetCashout: null,
        cashedMult: crashPanel2.cashedOutMult,
        payout: crashPanel2.cashedOutMult ? crashPanel2.cashedOutPayout : null,
      });
    }
    return [...mine, ...crashSimPlayers];
  }, [crashPanel1, crashPanel2, crashSimPlayers, user?.username]);

  const cashedCount = combinedAllBets.filter((p) => p.cashedMult !== null).length;
  const cashedTotal = combinedAllBets.reduce((sum, p) => sum + (p.payout || 0), 0);

  const renderBetCard = (panel: CrashBetPanelState, panelIdx: 1 | 2) => {
    const isLocked = panel.active || panel.queued;
    const isFlyingActive =
      crashPhase === 'flying' && panel.active && panel.cashedOutMult === null;
    const liveCashoutVal = (panel.activeStake * liveMultiplier).toFixed(2);

    return (
      <div className="rounded-2xl bg-[#1A1B20] border border-white/10 p-2.5 space-y-2 shadow-lg">
        {/* Top Segmented Bet / Auto Toggle */}
        <div className="flex justify-center">
          <div className="inline-grid grid-cols-2 rounded-full bg-[#111216] p-0.5 border border-white/10 w-full max-w-[144px]">
            {(['bet', 'auto'] as CrashBetTabMode[]).map((t) => {
              const active = panel.tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateCrashPanel(panelIdx, (prev) => ({ ...prev, tab: t }))}
                  className={`py-1 rounded-full text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                    active ? 'bg-[#2C2E36] text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount Stepper Row */}
        <div className="rounded-full bg-[#111216] border border-white/10 px-1.5 py-1 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => adjustStake(panelIdx, -1)}
            disabled={isLocked}
            aria-label="Decrease bet"
            className="w-7 h-7 shrink-0 rounded-full bg-[#24262E] hover:bg-[#323540] disabled:opacity-45 flex items-center justify-center text-white cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <input
            type="number"
            min="1"
            step="1"
            disabled={isLocked}
            value={panel.stakeInput}
            onChange={(e) => handleStakeTextChange(panelIdx, e.target.value)}
            className="w-full min-w-0 text-center bg-transparent text-[14px] font-bold text-white focus:outline-none disabled:opacity-75"
          />

          <button
            type="button"
            onClick={() => adjustStake(panelIdx, 1)}
            disabled={isLocked}
            aria-label="Increase bet"
            className="w-7 h-7 shrink-0 rounded-full bg-[#24262E] hover:bg-[#323540] disabled:opacity-45 flex items-center justify-center text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2x2 Quick Preset Pills: 1.00 / 2.00 / 5.00 / 10.00 */}
        <div className="grid grid-cols-2 gap-1">
          {QUICK_STAKES.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isLocked}
              onClick={() => setExactStake(panelIdx, q)}
              className={`rounded-full py-1 text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-45 ${
                panel.stake === q
                  ? 'bg-[#252730] border-white/30 text-white'
                  : 'bg-[#111216] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {q.toFixed(2)}
            </button>
          ))}
        </div>

        {/* Main BET (Green) / CANCEL (Red Pending) / CASH OUT (Orange) Action Button */}
        <button
          type="button"
          onClick={() => handlePanelBetAction(panelIdx)}
          className={`w-full min-h-[58px] rounded-2xl py-2 px-1.5 flex flex-col items-center justify-center shadow-md active:scale-[0.98] transition-all cursor-pointer border ${
            isFlyingActive
              ? 'bg-gradient-to-b from-[#F59E0B] to-[#D97706] border-[#FCD34D]/60 text-white'
              : panel.queued
              ? 'bg-gradient-to-b from-[#EF4444] to-[#B91C1C] border-[#FCA5A5]/60 text-white'
              : 'bg-gradient-to-b from-[#29B643] to-[#209335] border-[#6EE7B7]/40 text-white'
          }`}
        >
          {isFlyingActive ? (
            <>
              <span className="text-[14px] sm:text-[15px] font-extrabold tracking-wide leading-tight">
                CASH OUT
              </span>
              <span className="text-[11.5px] font-bold mt-0.5">{liveCashoutVal} USD</span>
            </>
          ) : panel.queued ? (
            <>
              <span className="text-[14px] sm:text-[15px] font-extrabold tracking-wide leading-tight">
                CANCEL
              </span>
              <span className="text-[10px] font-semibold text-white/95 mt-0.5 leading-tight text-center">
                {crashPhase === 'flying'
                  ? 'Waiting for next round'
                  : `${(panel.activeStake || panel.stake).toFixed(2)} USD`}
              </span>
            </>
          ) : (
            <>
              <span className="text-[15px] sm:text-[16px] font-extrabold tracking-wide leading-tight">
                BET
              </span>
              <span className="text-[11.5px] font-semibold mt-0.5">{panel.stake.toFixed(2)} USD</span>
            </>
          )}
        </button>

        {/* Auto Tab Settings */}
        {panel.tab === 'auto' && (
          <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5 text-[11px]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={panel.autoBet}
                onChange={(e) =>
                  updateCrashPanel(panelIdx, (prev) => ({ ...prev, autoBet: e.target.checked }))
                }
                className="accent-[#22C55E] w-3.5 h-3.5 rounded cursor-pointer"
              />
              <span>Auto Bet</span>
            </label>

            <div className="flex items-center justify-between gap-1">
              <label className="inline-flex items-center gap-1 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={panel.autoCashout}
                  onChange={(e) =>
                    updateCrashPanel(panelIdx, (prev) => ({
                      ...prev,
                      autoCashout: e.target.checked,
                    }))
                  }
                  className="accent-[#F59E0B] w-3.5 h-3.5 rounded cursor-pointer"
                />
                <span>Auto Cash</span>
              </label>
              <div className="inline-flex items-center rounded-full bg-[#111216] border border-white/15 px-2 py-0.5">
                <input
                  type="number"
                  step="0.1"
                  min="1.01"
                  value={panel.autoTargetInput}
                  onChange={(e) =>
                    updateCrashPanel(panelIdx, (prev) => ({
                      ...prev,
                      autoTargetInput: e.target.value,
                    }))
                  }
                  className="w-10 bg-transparent text-center font-bold text-white focus:outline-none text-[11px]"
                />
                <span className="text-slate-400 text-[10px]">x</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0E0F12] text-white pb-20 flex flex-col">
      {isLaunching && (
        <GameLaunchLoader
          variant="spribe"
          durationMs={2600}
          onComplete={() => setIsLaunching(false)}
        />
      )}
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-[#1B1C20] border-b border-white/10">
        <div className="max-w-2xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="l7-back-btn"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Home"
              className="w-9 h-9 rounded-full bg-[#262830] border border-white/15 hover:bg-[#323540] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHowToPlayOpen(true)}
            className="inline-flex items-center gap-1 text-[16px] font-semibold text-white cursor-pointer"
          >
            <span>L7 Crash</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Game Settings"
            className="w-9 h-9 rounded-full bg-[#262830] border border-white/15 hover:bg-[#323540] flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <Settings className="w-4.5 h-4.5" />
          </button>
        </div>
      </header>

      <div className="max-w-2xl w-full mx-auto px-2.5 pt-2.5 space-y-2.5">
        {/* Sub-header: L7 Crash Logo + Utility Icons + Balance Pill + Deposit + */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[20px] font-black italic tracking-tight text-[#E50924] leading-none">
              L7 Crash
            </span>
            <button
              type="button"
              onClick={() => setHowToPlayOpen(true)}
              aria-label="How to Play"
              className="w-7 h-7 rounded-full bg-[#3A2B0E] border border-[#F59E0B]/60 flex items-center justify-center text-[#FBBF24] cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFairModalOpen(true)}
              aria-label="Provably Fair"
              className="w-7 h-7 rounded-lg bg-[#1D1F25] border border-white/10 flex items-center justify-center text-emerald-400 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCrashSoundEnabled((s) => !s)}
              aria-label={crashSoundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="w-7 h-7 rounded-lg bg-[#1D1F25] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              {crashSoundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="rounded-full bg-[#16171C] border border-white/10 px-3 py-1 flex items-center gap-1.5">
              <span className="text-[14px] font-extrabold text-[#22C55E]">
                {balance.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span className="text-[11px] font-medium text-slate-300">USD</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/deposit')}
              aria-label="Deposit funds"
              className="w-7 h-7 rounded-full bg-[#22C55E] hover:bg-[#16A34A] flex items-center justify-center text-white shadow cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* Away Settlement Result Banner (shown when user returns after a round settled in background) */}
        {crashAwayOutcome && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2 shadow-lg ${
              crashAwayOutcome.won
                ? 'bg-[#0F331E] border-[#22C55E]/50 text-[#86EFAC]'
                : 'bg-[#351118] border-[#EF4444]/50 text-[#FCA5A5]'
            }`}
          >
            <div className="text-xs font-semibold leading-snug">
              {crashAwayOutcome.won ? (
                <>
                  <span className="font-extrabold text-white">Round #{crashAwayOutcome.round} Won! </span>
                  Cashed out at {crashAwayOutcome.mult.toFixed(2)}x · +
                  {crashAwayOutcome.payout.toFixed(2)} USD added to account.
                </>
              ) : (
                <>
                  <span className="font-extrabold text-white">Round #{crashAwayOutcome.round} Lost! </span>
                  Plane flew away at {crashAwayOutcome.mult.toFixed(2)}x · -
                  {crashAwayOutcome.bet.toFixed(2)} USD deducted from account.
                </>
              )}
            </div>
            <button
              type="button"
              onClick={clearCrashAwayOutcome}
              aria-label="Dismiss round outcome"
              className="shrink-0 w-6 h-6 rounded-full bg-black/30 hover:bg-black/50 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Multiplier History Strip */}
        <div className="relative flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {crashHistory.slice(0, 12).map((m, idx) => (
              <span
                key={`${m}-${idx}`}
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold ${getCrashMultBadgeClass(
                  m
                )}`}
              >
                {m.toFixed(2)}x
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHistoryExpanded((v) => !v)}
            aria-label="Toggle round history"
            className="shrink-0 rounded-full bg-[#1B1C22] border border-white/15 px-2.5 py-1 flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${historyExpanded ? 'rotate-180' : ''}`}
            />
          </button>

          {historyExpanded && (
            <div className="absolute top-full left-0 right-0 mt-1.5 z-20 rounded-2xl bg-[#191B20] border border-white/15 p-3 shadow-2xl">
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-2">
                Round History (Last {crashHistory.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {crashHistory.map((m, i) => (
                  <span
                    key={`exp-${m}-${i}`}
                    className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold ${getCrashMultBadgeClass(
                      m
                    )}`}
                  >
                    {m.toFixed(2)}x
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Spribe-Style Flight Canvas */}
        <div
          className={`relative rounded-2xl bg-[#090A0E] border border-white/12 overflow-hidden shadow-xl transition-all ${
            compactFocus ? 'h-[290px]' : 'h-[230px] sm:h-[260px]'
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          <div className="absolute top-2.5 left-3 text-[12px] font-medium text-white/45 pointer-events-none">
            Round #{crashRoundNumber}
          </div>

          {crashCashoutToast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-[#16A34A]/95 border border-[#4ADE80]/60 px-4 py-1.5 shadow-lg text-center whitespace-nowrap">
              <span className="text-xs font-bold text-white">
                You cashed out! {crashCashoutToast.mult.toFixed(2)}x · Win{' '}
                {crashCashoutToast.payout.toFixed(2)} USD
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            {crashPhase === 'waiting' && (
              <div className="space-y-3 w-52">
                <div className="mx-auto w-12 h-12 rounded-full bg-[#E50924]/15 border border-[#E50924]/50 flex items-center justify-center">
                  <svg viewBox="0 0 32 32" className="w-7 h-7 animate-spin" aria-hidden="true">
                    <circle cx="16" cy="16" r="3.5" fill="#E50924" />
                    <path d="M16 3 L18.5 13 L13.5 13 Z" fill="#FFFFFF" />
                    <path d="M16 29 L13.5 19 L18.5 19 Z" fill="#FFFFFF" />
                    <path d="M3 16 L13 13.5 L13 18.5 Z" fill="#E50924" />
                    <path d="M29 16 L19 18.5 L19 13.5 Z" fill="#E50924" />
                  </svg>
                </div>
                <div className="text-[13px] font-bold tracking-wide uppercase text-white/90">
                  Waiting for next round
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#E50924] rounded-full transition-[width] duration-75"
                    style={{ width: `${liveWaitProgress}%` }}
                  />
                </div>
              </div>
            )}

            {crashPhase === 'flying' && (
              <div className="text-[46px] sm:text-[54px] font-black tracking-tight text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.75)] leading-none">
                {liveMultiplier.toFixed(2)}x
              </div>
            )}

            {crashPhase === 'crashed' && (
              <div className="space-y-1">
                <div className="text-[15px] font-bold tracking-wider uppercase text-white/90">
                  FLEW AWAY!
                </div>
                <div className="text-[44px] sm:text-[52px] font-black tracking-tight text-[#EF4444] drop-shadow-[0_2px_12px_rgba(239,68,68,0.45)] leading-none">
                  {liveMultiplier.toFixed(2)}x
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dual Side-by-Side (Pasha-Pashi) Bet Panels like Spribe Aviator */}
        <div className="grid grid-cols-2 gap-2">
          {renderBetCard(crashPanel1, 1)}
          {renderBetCard(crashPanel2, 2)}
        </div>

        {/* Bottom All Bets / My Bets / Top Card */}
        <div
          ref={betsSectionRef}
          className="rounded-2xl bg-[#1A1B20] border border-white/10 p-3 space-y-3 shadow-lg"
        >
          <div className="grid grid-cols-3 rounded-full bg-[#111216] p-1 border border-white/10">
            {[
              { id: 'all' as const, label: 'All Bets' },
              { id: 'my' as const, label: 'My Bets' },
              { id: 'top' as const, label: 'Top' },
            ].map((item) => {
              const active = bottomTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBottomTab(item.id)}
                  className={`py-1.5 rounded-full text-[12.5px] font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-[#2C2E36] text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {bottomTab === 'all' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-white">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span>ALL BETS</span>
                    <span className="text-slate-200">{combinedAllBets.length + 10}</span>
                  </div>
                  <div className="text-[11.5px] text-slate-400 mt-0.5">
                    {cashedCount} cashed out · ${cashedTotal.toFixed(2)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPrevHandOpen(true)}
                  className="rounded-full bg-[#111216] border border-white/15 px-3 py-1.5 flex items-center gap-1.5 text-[12px] font-medium text-slate-200 hover:text-white cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-slate-400" />
                  <span>Previous Hand</span>
                </button>
              </div>

              <div className="grid grid-cols-12 text-[11px] text-slate-400 px-2 pb-1 border-b border-white/10">
                <div className="col-span-4">User</div>
                <div className="col-span-3 text-right">Bet USD</div>
                <div className="col-span-2 text-center">Mult</div>
                <div className="col-span-3 text-right">Cash out</div>
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
                {combinedAllBets.map((row) => {
                  const cashed = row.cashedMult !== null;
                  return (
                    <div
                      key={row.id}
                      className={`grid grid-cols-12 items-center rounded-xl px-2.5 py-2 text-[12.5px] border ${
                        cashed
                          ? 'bg-[#12381F]/80 border-[#22C55E]/35'
                          : 'bg-[#131419] border-white/5'
                      }`}
                    >
                      <div className="col-span-4 flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                          style={{ backgroundColor: row.color }}
                        >
                          {row.initial}
                        </span>
                        <span className="truncate text-slate-200 font-medium">{row.user}</span>
                      </div>
                      <div className="col-span-3 text-right font-semibold text-white">
                        {row.bet.toFixed(2)}
                      </div>
                      <div className="col-span-2 text-center">
                        {cashed && row.cashedMult !== null ? (
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${getCrashMultBadgeClass(
                              row.cashedMult
                            )}`}
                          >
                            {row.cashedMult.toFixed(2)}x
                          </span>
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </div>
                      <div className="col-span-3 text-right font-bold">
                        {cashed && row.payout !== null ? (
                          <span className="text-[#4ADE80]">{row.payout.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {bottomTab === 'my' && (
            <div className="space-y-2">
              <div className="grid grid-cols-12 text-[11px] text-slate-400 px-2 pb-1 border-b border-white/10">
                <div className="col-span-3">Time</div>
                <div className="col-span-3 text-right">Bet USD</div>
                <div className="col-span-3 text-center">Mult</div>
                <div className="col-span-3 text-right">Cash out</div>
              </div>
              {crashMyBets.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No L7 Crash bets placed yet. Tap BET above to join the next flight!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                  {crashMyBets.map((item) => {
                    const won = item.mult !== null;
                    return (
                      <div
                        key={item.id}
                        className={`grid grid-cols-12 items-center rounded-xl px-2.5 py-2 text-[12px] border ${
                          won
                            ? 'bg-[#12381F]/80 border-[#22C55E]/35'
                            : 'bg-[#131419] border-white/5'
                        }`}
                      >
                        <div className="col-span-3 text-slate-300">
                          <div>{item.time}</div>
                          <div className="text-[10px] text-slate-500">#{item.round}</div>
                        </div>
                        <div className="col-span-3 text-right font-semibold text-white">
                          {item.bet.toFixed(2)}
                        </div>
                        <div className="col-span-3 text-center">
                          {won && item.mult !== null ? (
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${getCrashMultBadgeClass(
                                item.mult
                              )}`}
                            >
                              {item.mult.toFixed(2)}x
                            </span>
                          ) : (
                            <span className="text-rose-400 text-[11px]">
                              @{item.crashPoint.toFixed(2)}x
                            </span>
                          )}
                        </div>
                        <div className="col-span-3 text-right font-bold">
                          {won ? (
                            <span className="text-[#4ADE80]">{item.payout.toFixed(2)}</span>
                          ) : (
                            <span className="text-slate-500">0.00</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {bottomTab === 'top' && (
            <div className="space-y-2">
              {TOP_CRASH_WINS.map((t, i) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-[#131419] border border-white/10 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-slate-400 font-bold w-4">#{i + 1}</span>
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white"
                      style={{ backgroundColor: t.color }}
                    >
                      {t.initial}
                    </span>
                    <div>
                      <div className="font-semibold text-white">{t.user}</div>
                      <div className="text-[10.5px] text-slate-400">Bet: {t.bet.toFixed(2)} USD</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-[#4ADE80]">{t.payout.toFixed(2)} USD</div>
                    <span
                      className={`inline-block mt-0.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${getCrashMultBadgeClass(
                        t.mult
                      )}`}
                    >
                      {t.mult.toFixed(2)}x
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky Utility Bar */}
      <nav
        aria-label="L7 Crash controls"
        className="fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#16171B] border-t border-white/10"
      >
        <div className="max-w-2xl mx-auto h-full grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="Open player chat"
            className="h-full flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
          >
            <MessageSquare className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setCompactFocus((v) => !v)}
            aria-label="Toggle flight chart zoom"
            className={`h-full flex items-center justify-center cursor-pointer ${
              compactFocus ? 'text-[#38BDF8]' : 'text-[#60A5FA]'
            }`}
          >
            <Eye className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setBottomTab('my');
              betsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}
            aria-label="My bets"
            className={`h-full flex items-center justify-center cursor-pointer ${
              bottomTab === 'my' ? 'text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Folder className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setBottomTab('top');
              betsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}
            aria-label="Top wins"
            className={`h-full flex items-center justify-center cursor-pointer ${
              bottomTab === 'top' ? 'text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BarChart2 className="w-5 h-5" />
          </button>
        </div>
      </nav>

      {/* How to Play Modal */}
      <ModalSheet
        open={howToPlayOpen}
        onClose={() => setHowToPlayOpen(false)}
        title="How to Play L7 Crash"
      >
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <p>1. Place one or two bets before the plane takes off (or queue for the next flight).</p>
          <p>2. Watch the multiplier climb as the red L7 Crash plane ascends.</p>
          <p>3. Tap CASH OUT before the plane flies away to lock in your bet × multiplier.</p>
          <p>4. Use the Auto tab for automatic bets and target multiplier auto-cashout.</p>
        </div>
      </ModalSheet>

      {/* Provably Fair Modal */}
      <ModalSheet
        open={fairModalOpen}
        onClose={() => setFairModalOpen(false)}
        title="Provably Fair Settings"
      >
        <div className="space-y-3 text-xs text-slate-300">
          <div className="rounded-xl bg-[#080D29] border border-[#1D2C73] p-3">
            <div className="text-slate-400">Current Round Seed</div>
            <div className="font-mono-num text-[#38BDF8] mt-1 break-all">
              L7-{crashRoundNumber}-e94f82c10a77b3d9f41e820c
            </div>
          </div>
          <p>
            Every round crash multiplier is generated before takeoff using transparent randomized seeds.
          </p>
        </div>
      </ModalSheet>

      {/* Settings Modal */}
      <ModalSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Game Settings">
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-3">
            <span className="font-semibold text-white">Sound Effects</span>
            <button
              type="button"
              onClick={() => setCrashSoundEnabled((s) => !s)}
              className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                crashSoundEnabled ? 'bg-[#22C55E] text-white' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {crashSoundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#080D29] border border-[#1D2C73] px-3.5 py-3">
            <span className="font-semibold text-white">Expanded Flight View</span>
            <button
              type="button"
              onClick={() => setCompactFocus((v) => !v)}
              className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                compactFocus ? 'bg-[#38BDF8] text-slate-950' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {compactFocus ? 'LARGE' : 'NORMAL'}
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Previous Hand Modal */}
      <ModalSheet
        open={prevHandOpen}
        onClose={() => setPrevHandOpen(false)}
        title={`Previous Hand (Round #${crashPreviousHand.round})`}
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#080D29] border border-[#1D2C73] p-3 flex items-center justify-between">
            <span className="text-slate-300 font-semibold">Round Result</span>
            <span
              className={`rounded-full border px-3 py-0.5 text-sm font-extrabold ${getCrashMultBadgeClass(
                crashPreviousHand.crashPoint
              )}`}
            >
              {crashPreviousHand.crashPoint.toFixed(2)}x
            </span>
          </div>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {crashPreviousHand.players.slice(0, 8).map((p) => (
              <div
                key={`prev-${p.id}`}
                className="flex items-center justify-between rounded-lg bg-[#080D29] px-3 py-2"
              >
                <span className="text-white font-medium">{p.user}</span>
                <span className="text-slate-300">{p.bet.toFixed(2)} USD</span>
                <span className={p.cashedMult ? 'text-[#4ADE80] font-bold' : 'text-slate-500'}>
                  {p.cashedMult ? `${p.cashedMult.toFixed(2)}x` : '-'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </ModalSheet>

      {/* Live Chat Modal */}
      <ModalSheet open={chatOpen} onClose={() => setChatOpen(false)} title="L7 Crash Chat">
        <div className="space-y-3 text-xs">
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {chatMessages.map((m) => (
              <div key={m.id} className="rounded-xl bg-[#080D29] border border-[#1D2C73] px-3 py-2">
                <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                  <span className="font-bold text-[#38BDF8]">{m.user}</span>
                  <span>{m.time}</span>
                </div>
                <p className="text-slate-200 mt-0.5">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 rounded-full bg-[#080D29] border border-[#1D2C73] px-3.5 py-2 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#22C55E] flex items-center justify-center text-white cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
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
              ? 'Please make a deposit first before placing bets in L7 Crash.'
              : 'Your balance is lower than the selected bet amount. Please deposit funds to continue.'}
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
