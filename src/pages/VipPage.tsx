import React, { useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, Crown, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimeAvatar } from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../services/apiClient';
import { DemoUser } from '../types/platform';

const VIP_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

interface VipCardConfig {
  level: number;
  name: string;
  targetBet: number;
  bonus: number;
  gradient: string;
  badgeImg: string;
  safePct: string;
  rebatePct: string;
}

const VIP_CARDS: VipCardConfig[] = [
  {
    level: 1,
    name: 'VIP1',
    targetBet: 1000,
    bonus: 20,
    gradient: 'from-[#A5B5CD] via-[#8E9EB8] to-[#7486A3]',
    badgeImg: '/assets/icons/vip_badge_1.png',
    safePct: '0.1%',
    rebatePct: '0.6%',
  },
  {
    level: 2,
    name: 'VIP2',
    targetBet: 50000,
    bonus: 60,
    gradient: 'from-[#F1B27A] via-[#DF9759] to-[#CC7D3F]',
    badgeImg: '/assets/icons/vip_badge_2.png',
    safePct: '0.1%',
    rebatePct: '0.6%',
  },
  {
    level: 3,
    name: 'VIP3',
    targetBet: 200000,
    bonus: 120,
    gradient: 'from-[#FF8F8E] via-[#F67676] to-[#E55E64]',
    badgeImg: '/assets/icons/vip_badge_3.png',
    safePct: '0.15%',
    rebatePct: '0.6%',
  },
  {
    level: 4,
    name: 'VIP4',
    targetBet: 500000,
    bonus: 580,
    gradient: 'from-[#65C9FF] via-[#45AFF9] to-[#2792EB]',
    badgeImg: '/assets/icons/vip_badge_4.png',
    safePct: '0.2%',
    rebatePct: '0.65%',
  },
];

function getRemainingDays(lastClaimAt?: number): number {
  if (!lastClaimAt || !Number.isFinite(lastClaimAt)) return 0;
  const diff = lastClaimAt + VIP_COOLDOWN_MS - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export const VipPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, bets, applyServerUserSnapshot, showToast } = usePlatform();
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [bottomTab, setBottomTab] = useState<'history' | 'rules'>('history');
  const [claiming, setClaiming] = useState(false);
  const [rebateDetailsOpen, setRebateDetailsOpen] = useState(false);

  // Authoritative real betting total from server (starts at 0 on registration!)
  const totalBetting = Math.max(0, Number(user?.completedTurnover ?? 0));
  const vipClaims = useMemo(() => user?.vipClaims || {}, [user?.vipClaims]);

  // Derived achieved VIP level based strictly on real betting volume
  const achievedVipLevel = useMemo(() => {
    let lv = 0;
    for (const c of VIP_CARDS) {
      if (totalBetting >= c.targetBet) lv = c.level;
    }
    return lv;
  }, [totalBetting]);

  const activeTier = VIP_CARDS.find((c) => c.level === selectedLevel) || VIP_CARDS[0];
  const activeAchieved = totalBetting >= activeTier.targetBet;
  const activeLastClaim = Number(vipClaims[String(activeTier.level)] || 0);
  const activeCooldownDays = getRemainingDays(activeLastClaim);
  const canCollectActive = activeAchieved && activeCooldownDays === 0;

  // Top "Payout time" countdown card: shows exact days remaining for the active tier's next monthly collect
  const payoutDaysLabel = useMemo(() => {
    if (activeCooldownDays > 0) return `${activeCooldownDays}`;
    const anyClaimedDays = VIP_CARDS.map((c) => getRemainingDays(Number(vipClaims[String(c.level)] || 0)))
      .filter((d) => d > 0);
    if (anyClaimedDays.length > 0 && !canCollectActive) {
      return `${Math.min(...anyClaimedDays)}`;
    }
    return canCollectActive ? '0' : '30';
  }, [activeCooldownDays, canCollectActive, vipClaims]);

  const handleSelectCard = (level: number, idx: number) => {
    setSelectedLevel(level);
    const el = carouselRef.current?.children[idx] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const handleClaimLevelBonus = async () => {
    if (!activeAchieved) {
      showToast(
        `${activeTier.name} আনলক করতে মোট ৳${activeTier.targetBet.toLocaleString()} বেটিং সম্পূর্ণ করুন।`,
        'error'
      );
      return;
    }
    if (activeCooldownDays > 0) {
      showToast(
        `${activeTier.name} বোনাস আবার কালেক্ট করতে ${activeCooldownDays} দিন বাকি আছে।`,
        'info'
      );
      return;
    }
    setClaiming(true);
    try {
      const res = await apiRequest<{ user?: DemoUser; bonus?: number }>('/api/vip/claim', {
        method: 'POST',
        body: JSON.stringify({ level: activeTier.level }),
      });
      if (!res.ok) {
        showToast(res.error || 'VIP বোনাস কালেক্ট করা যায়নি।', 'error');
        return;
      }
      if (res.user) {
        applyServerUserSnapshot(res.user);
      }
      showToast(
        `${activeTier.name} বোনাস ৳${res.bonus ?? activeTier.bonus} সফলভাবে কালেক্ট হয়েছে! আবার ৩০ দিন পর কালেক্ট করতে পারবেন।`,
        'success'
      );
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-white pb-8">
      {/* Top Royal Blue Header Bar */}
      <header className="sticky top-0 z-30 bg-[#1EA3EC] text-white">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-medium tracking-wide text-white">VIP</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto">
        {/* Royal Blue VIP User Banner */}
        <div className="coral-gradient px-4 pt-2 pb-12 text-white">
          <div className="flex items-center gap-3.5">
            <AnimeAvatar size="lg" />
            <div className="space-y-1.5">
              {/* Metallic Silver VIP Badge */}
              <div className="inline-flex items-center">
                <span className="relative z-10 w-6 h-6 rounded-full bg-gradient-to-b from-[#F8FAFC] via-[#CBD5E1] to-[#94A3B8] border border-white shadow flex items-center justify-center">
                  <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" aria-hidden="true">
                    <polygon
                      points="10,2 12.4,7 18,7.7 13.8,11.5 14.9,17 10,14.2 5.1,17 6.2,11.5 2,7.7 7.6,7"
                      fill="#64748B"
                      stroke="#F8FAFC"
                      strokeWidth="0.9"
                    />
                  </svg>
                </span>
                <span className="-ml-2 pl-2.5 pr-2.5 py-0.5 rounded-r-full bg-gradient-to-r from-[#CBD5E1] to-[#94A3B8] text-white text-[10px] font-black italic tracking-wide shadow border border-white/70">
                  VIP{achievedVipLevel}
                </span>
              </div>

              <div className="text-[15px] font-medium tracking-wide text-white">
                {user?.username || 'User'}
              </div>
            </div>
          </div>
        </div>

        {/* Overlapping Betting Progress & Monthly Days Left Cards */}
        <div className="px-3.5 -mt-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-3 text-center shadow-[0_6px_18px_rgba(4,9,30,0.45)]">
              <div className="text-[16px] font-bold text-[#FFD13B] font-mono-num">
                ৳{totalBetting.toFixed(0)} BET
              </div>
              <div className="text-[12px] text-[#9BA8D6] mt-0.5">Total Betting</div>
            </div>
            <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-3 text-center shadow-[0_6px_18px_rgba(4,9,30,0.45)]">
              <div className="text-[16px] font-bold text-white font-mono-num">
                {payoutDaysLabel}{' '}
                <span className="text-[12px] font-normal text-[#9BA8D6]">
                  {canCollectActive ? 'Ready' : 'Days Left'}
                </span>
              </div>
              <div className="text-[12px] text-[#9BA8D6] mt-0.5">Next Collect Time</div>
            </div>
          </div>

          {/* Monthly Cycle Notice */}
          <div className="rounded-lg bg-[#0C1338] border border-[#1D2C73] px-3 py-2 text-center text-[11.5px] text-[#9BA8D6]">
            লেভেল সম্পূর্ণ হলে বোনাস কালেক্ট করা যাবে · কালেক্ট করার ৩০ দিন পর আবার কালেক্ট করতে পারবেন
          </div>

          {/* Swipeable VIP1 - VIP4 Cards Carousel */}
          <div
            ref={carouselRef}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 no-scrollbar"
          >
            {VIP_CARDS.map((card, idx) => {
              const achieved = totalBetting >= card.targetBet;
              const isSelected = card.level === selectedLevel;
              const remaining = Math.max(0, card.targetBet - totalBetting);
              const rawPct = card.targetBet > 0 ? Math.floor((totalBetting / card.targetBet) * 100) : 0;
              const pct = achieved ? 100 : Math.min(99, Math.max(0, rawPct));
              const cooldownDays = getRemainingDays(Number(vipClaims[String(card.level)] || 0));

              return (
                <button
                  key={card.level}
                  type="button"
                  onClick={() => handleSelectCard(card.level, idx)}
                  className={`snap-center shrink-0 w-[88%] sm:w-[340px] rounded-2xl bg-gradient-to-br ${card.gradient} p-3.5 text-white text-left shadow-md relative overflow-hidden transition-transform cursor-pointer ${
                    isSelected ? 'ring-2 ring-[#38BDF8]' : 'opacity-90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Crown className="w-5 h-5 text-white/95" />
                        <span className="text-[20px] font-black italic tracking-tight leading-none">
                          {card.name}
                        </span>
                        {achieved ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-white">
                            <span className="w-4 h-4 rounded-full bg-[#38C65B] flex items-center justify-center">
                              <Check className="w-3 h-3 text-white stroke-[3]" />
                            </span>
                            <span>Complete</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-white/95">
                            <span className="w-4 h-4 rounded-full bg-[#EF4444] flex items-center justify-center">
                              <Lock className="w-2.5 h-2.5 text-white" />
                            </span>
                            <span>Not open yet</span>
                          </span>
                        )}
                      </div>

                      {achieved ? (
                        <div className="inline-block rounded-md border border-white/50 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {cooldownDays > 0
                            ? `Next collect in ${cooldownDays} days`
                            : `Bonus ৳${card.bonus} Ready to Collect!`}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="text-[12px] text-white/95 leading-snug">
                            Upgrading {card.name} requires
                            <br />
                            <span className="font-mono-num font-semibold">
                              ৳{remaining.toLocaleString()} BET
                            </span>
                          </div>
                          <div className="inline-block rounded-md border border-white/55 px-2 py-0.5 text-[11px] font-medium text-white">
                            Bonus: ৳{card.bonus}
                          </div>
                        </div>
                      )}
                    </div>

                    <img
                      src={card.badgeImg}
                      alt={card.name}
                      draggable={false}
                      className="w-20 h-20 rounded-full object-contain shrink-0 drop-shadow-md"
                    />
                  </div>

                  {/* Card Progress Footer */}
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="bg-black/20 px-1.5 py-0.5 rounded">
                        ৳{Math.min(totalBetting, card.targetBet).toFixed(0)} / ৳{card.targetBet.toLocaleString()}
                      </span>
                      <span className="font-bold">{pct}% Completed</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* VIP{N} Benefits Level Card */}
          <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-3.5 shadow-[0_6px_18px_rgba(4,9,30,0.45)] space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-[#38BDF8] text-lg">💎</span>
                <h2 className="text-[15px] font-bold text-white">
                  {activeTier.name} Benefits level
                </h2>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  activeAchieved
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-slate-700/60 text-slate-300'
                }`}
              >
                {activeAchieved ? 'Complete' : '0%' === `${Math.floor((totalBetting / activeTier.targetBet) * 100)}%` ? '0% Complete' : `${Math.min(99, Math.floor((totalBetting / activeTier.targetBet) * 100))}%`}
              </span>
            </div>

            <div className="space-y-3.5">
              {/* Row 1: Level up / Monthly Collect bonus */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/assets/icons/vip_row_levelup.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-11 h-11 rounded-xl border border-[#F59E0B]/45 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">VIP Level Bonus</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Bet ৳{activeTier.targetBet.toLocaleString()} · Collect every 30 days
                    </div>
                  </div>
                </div>
                <div className="space-y-1 shrink-0">
                  <div className="w-24 py-1 px-2.5 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[13px] font-bold font-mono-num flex items-center justify-between">
                    <span>৳</span>
                    <span>{activeTier.bonus}</span>
                  </div>
                </div>
              </div>

              {/* Row 2: Monthly cooldown */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/assets/icons/vip_row_monthly.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-11 h-11 rounded-xl border border-[#EC4899]/45 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">Monthly Reward Reset</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Collect again after 1 month (30 days)
                    </div>
                  </div>
                </div>
                <div className="w-24 py-1 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-sky-300 text-[11.5px] font-bold font-mono-num text-center shrink-0">
                  {activeCooldownDays > 0 ? `${activeCooldownDays} Days` : activeAchieved ? 'Ready' : 'Locked'}
                </div>
              </div>

              {/* Row 3: Safe */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/assets/icons/vip_row_safe.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-11 h-11 rounded-xl border border-[#10B981]/45 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">Safe</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Increase the extra income of the safe
                    </div>
                  </div>
                </div>
                <div className="w-24 py-1 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between shrink-0">
                  <span>🔐</span>
                  <span>{activeTier.safePct}</span>
                </div>
              </div>

              {/* Row 4: Rebate rate */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/assets/icons/vip_row_rebate.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-11 h-11 rounded-xl border border-[#38BDF8]/45 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-white">Rebate rate</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Increase income of rebate
                    </div>
                  </div>
                </div>
                <div className="w-24 py-1 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between shrink-0">
                  <span>🪙</span>
                  <span>{activeTier.rebatePct}</span>
                </div>
              </div>
            </div>
          </div>

          {/* My benefits Grid */}
          <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-3.5 shadow-[0_6px_18px_rgba(4,9,30,0.45)] space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#FFD13B] fill-[#FFD13B]" />
              <h2 className="text-[15px] font-bold text-white">My benefits</h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Benefit Card 1: Collect VIP Bonus */}
              <div className="space-y-2">
                <div className="rounded-xl overflow-hidden bg-[#080D29] border border-[#1D2C73]">
                  <img
                    src="/assets/icons/vip_benefit_levelup.png"
                    alt="Level up rewards"
                    draggable={false}
                    className="w-full h-24 object-cover"
                  />
                  <div className="p-2.5 space-y-1">
                    <div className="text-[13.5px] font-medium text-white">
                      {activeTier.name} Bonus (৳{activeTier.bonus})
                    </div>
                    <div className="text-[11px] text-[#9BA8D6] leading-snug">
                      {activeCooldownDays > 0
                        ? `আবার কালেক্ট করতে ${activeCooldownDays} দিন বাকি`
                        : activeAchieved
                          ? 'লেভেল সম্পূর্ণ! বোনাস কালেক্ট করুন'
                          : `৳${activeTier.targetBet.toLocaleString()} বেটিং প্রয়োজন`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={claiming || !canCollectActive}
                  onClick={() => void handleClaimLevelBonus()}
                  className={`w-full py-2 rounded-full text-[13px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                    canCollectActive
                      ? 'l7-cta-gradient text-white shadow-md hover:opacity-95'
                      : 'bg-[#131E54] border border-[#1D2C73] text-[#9BA8D6]'
                  }`}
                >
                  {claiming
                    ? 'Collecting...'
                    : activeCooldownDays > 0
                      ? `${activeCooldownDays} Days Left`
                      : activeAchieved
                        ? `Collect ৳${activeTier.bonus}`
                        : `Locked (৳${activeTier.bonus})`}
                </button>
              </div>

              {/* Benefit Card 2: Safe */}
              <div className="rounded-xl overflow-hidden bg-[#080D29] border border-[#1D2C73] self-start">
                <img
                  src="/assets/icons/vip_benefit_safe.png"
                  alt="Safe"
                  draggable={false}
                  className="w-full h-24 object-cover"
                />
                <div className="p-2.5 space-y-1">
                  <div className="text-[13.5px] font-medium text-white">Safe</div>
                  <div className="text-[11px] text-[#9BA8D6] leading-snug">
                    Increase the extra income of the safe
                  </div>
                </div>
              </div>

              {/* Benefit Card 3: Rebate rate */}
              <div className="rounded-xl overflow-hidden bg-[#080D29] border border-[#1D2C73]">
                <img
                  src="/assets/icons/vip_benefit_rebate.png"
                  alt="Rebate rate"
                  draggable={false}
                  className="w-full h-24 object-cover"
                />
                <div className="p-2.5 space-y-2">
                  <div className="text-[13.5px] font-medium text-white">Rebate rate</div>
                  <div className="text-[11px] text-[#9BA8D6] leading-snug">
                    Increase income of rebate
                  </div>
                  <button
                    type="button"
                    onClick={() => setRebateDetailsOpen(true)}
                    className="w-full py-1.5 rounded-full border border-[#38BDF8]/60 text-[#60C5FF] text-[12px] font-semibold hover:bg-white/10 cursor-pointer"
                  >
                    Check the details
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom History / Rules Tabs */}
          <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] shadow-[0_6px_18px_rgba(4,9,30,0.45)] overflow-hidden">
            <div className="grid grid-cols-2 border-b border-white/10">
              <button
                type="button"
                onClick={() => setBottomTab('history')}
                className={`py-3 text-[14px] font-semibold relative cursor-pointer ${
                  bottomTab === 'history' ? 'text-[#38BDF8]' : 'text-[#9BA8D6]'
                }`}
              >
                History
                {bottomTab === 'history' && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-[#38BDF8] rounded-full" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('rules')}
                className={`py-3 text-[14px] font-semibold relative cursor-pointer ${
                  bottomTab === 'rules' ? 'text-[#38BDF8]' : 'text-[#9BA8D6]'
                }`}
              >
                Rules
                {bottomTab === 'rules' && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-[#38BDF8] rounded-full" />
                )}
              </button>
            </div>

            {bottomTab === 'history' ? (
              <div className="p-3.5 divide-y divide-white/10 text-xs">
                {bets.length === 0 ? (
                  <div className="py-3 flex items-center justify-between">
                    <div>
                      <div className="text-[13.5px] font-semibold text-[#38BDF8]">
                        Total Betting Progress
                      </div>
                      <div className="text-[11.5px] text-[#8B97C6] mt-0.5">
                        Start betting to unlock VIP1 (৳1,000)
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="font-bold text-[#FFD13B]">৳{totalBetting.toFixed(0)}</div>
                      <div className="text-[11px] text-[#8B97C6]">VIP{achievedVipLevel}</div>
                    </div>
                  </div>
                ) : (
                  bets.slice(0, 6).map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-[13px] font-semibold text-[#38BDF8]">
                          Betting Progress
                        </div>
                        <div className="text-[11px] text-[#8B97C6]">
                          WinGo {b.mode} · {b.selection}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="font-bold text-[#25C16F]">+৳{Number(b.amount).toFixed(2)}</div>
                        <div className="text-[11px] text-[#8B97C6]">{b.timestamp || 'Today'}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="p-4 space-y-2 text-xs text-[#CBD5F5] leading-relaxed">
                <p>
                  <strong className="text-white">1. VIP Level Requirements:</strong> রেজিস্ট্রেশনের পর সব লেভেল ০% থাকে। VIP1 (৳১,০০০ বেটিং → ৳২০ বোনাস), VIP2 (৳৫০,০০০ বেটিং → ৳৬০ বোনাস), VIP3 (৳২,০০,০০০ বেটিং → ৳১২০ বোনাস), VIP4 (৳৫,০০,০০০ বেটিং → ৳৫৮০ বোনাস)।
                </p>
                <p>
                  <strong className="text-white">2. Monthly Bonus Cycle:</strong> যেকোনো লেভেল সম্পূর্ণ করে বোনাস কালেক্ট করলে ঠিক ১ মাস (৩০ দিন) পর আবার সেই লেভেলের বোনাস কালেক্ট করা যাবে। উপরে কতদিন বাকি আছে তা দেখা যাবে।
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rebate Details Modal */}
      <ModalSheet
        open={rebateDetailsOpen}
        onClose={() => setRebateDetailsOpen(false)}
        title="VIP Rebate Rate Details"
      >
        <div className="space-y-2 text-xs text-slate-300">
          {VIP_CARDS.map((c) => (
            <div
              key={c.level}
              className="flex items-center justify-between rounded-xl bg-[#131E54] px-3 py-2.5 border border-[#1D2C73]"
            >
              <span className="font-bold text-white">
                {c.name} (৳{c.targetBet.toLocaleString()} BET)
              </span>
              <span className="font-mono-num font-bold text-[#FBBF24]">
                Bonus ৳{c.bonus} · Rebate {c.rebatePct}
              </span>
            </div>
          ))}
        </div>
      </ModalSheet>
    </div>
  );
};
