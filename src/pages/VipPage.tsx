import React, { useRef, useState } from 'react';
import { Check, ChevronLeft, Crown, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimeAvatar } from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

interface VipCardConfig {
  level: number;
  name: string;
  targetExp: number;
  maintenanceExp?: number;
  gradient: string;
  badgeImg: string;
  levelUpWallet: number;
  levelUpDiamond: number;
  monthlyWallet: number;
  monthlyDiamond: number;
  safePct: string;
  rebatePct: string;
}

const VIP_CARDS: VipCardConfig[] = [
  {
    level: 1,
    name: 'VIP1',
    targetExp: 1000,
    maintenanceExp: 5000,
    gradient: 'from-[#A5B5CD] via-[#8E9EB8] to-[#7486A3]',
    badgeImg: '/assets/icons/vip_badge_1.png',
    levelUpWallet: 30,
    levelUpDiamond: 1,
    monthlyWallet: 0,
    monthlyDiamond: 2,
    safePct: '0.1%',
    rebatePct: '0.6%',
  },
  {
    level: 2,
    name: 'VIP2',
    targetExp: 50000,
    gradient: 'from-[#F1B27A] via-[#DF9759] to-[#CC7D3F]',
    badgeImg: '/assets/icons/vip_badge_2.png',
    levelUpWallet: 60,
    levelUpDiamond: 2,
    monthlyWallet: 0,
    monthlyDiamond: 5,
    safePct: '0.1%',
    rebatePct: '0.6%',
  },
  {
    level: 3,
    name: 'VIP3',
    targetExp: 200000,
    gradient: 'from-[#FF8F8E] via-[#F67676] to-[#E55E64]',
    badgeImg: '/assets/icons/vip_badge_3.png',
    levelUpWallet: 120,
    levelUpDiamond: 4,
    monthlyWallet: 360,
    monthlyDiamond: 10,
    safePct: '0.15%',
    rebatePct: '0.6%',
  },
  {
    level: 4,
    name: 'VIP4',
    targetExp: 500000,
    gradient: 'from-[#65C9FF] via-[#45AFF9] to-[#2792EB]',
    badgeImg: '/assets/icons/vip_badge_4.png',
    levelUpWallet: 580,
    levelUpDiamond: 8,
    monthlyWallet: 900,
    monthlyDiamond: 25,
    safePct: '0.2%',
    rebatePct: '0.65%',
  },
];

export const VipPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, bets, claimDemoBonus, showToast } = usePlatform();
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [bottomTab, setBottomTab] = useState<'history' | 'rules'>('history');
  const [receivedLevels, setReceivedLevels] = useState<number[]>([]);
  const [rebateDetailsOpen, setRebateDetailsOpen] = useState(false);

  const currentExp = user?.exp ?? 13990;
  const currentVipLevel = user?.vipLevel ?? 1;
  const activeTier = VIP_CARDS.find((c) => c.level === selectedLevel) || VIP_CARDS[0];

  const handleSelectCard = (level: number, idx: number) => {
    setSelectedLevel(level);
    const el = carouselRef.current?.children[idx] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const handleClaimLevelUp = () => {
    if (receivedLevels.includes(activeTier.level)) {
      showToast(`${activeTier.name} level up reward already received.`, 'info');
      return;
    }
    if (activeTier.level > currentVipLevel && currentExp < activeTier.targetExp) {
      showToast(`Reach ${activeTier.targetExp.toLocaleString()} EXP to unlock ${activeTier.name}!`, 'error');
      return;
    }
    const ok = claimDemoBonus(activeTier.levelUpWallet, `${activeTier.name} Level up rewards`);
    if (ok) {
      setReceivedLevels((prev) => [...prev, activeTier.level]);
    }
  };

  const isReceived = receivedLevels.includes(activeTier.level);

  return (
    <div className="min-h-screen bg-[#060A1F] text-white pb-8">
      {/* Top Royal Blue Header Bar matching LOTTERY7 theme */}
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
                  VIP{currentVipLevel}
                </span>
              </div>

              <div className="text-[15px] font-medium tracking-wide text-white">
                {user?.username || 'sohag'}
              </div>
            </div>
          </div>
        </div>

        {/* Overlapping EXP & Payout Time Cards */}
        <div className="px-3.5 -mt-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-3 text-center shadow-[0_6px_18px_rgba(4,9,30,0.45)]">
              <div className="text-[16px] font-bold text-[#FFD13B] font-mono-num">
                {currentExp} EXP
              </div>
              <div className="text-[12px] text-[#9BA8D6] mt-0.5">My experience</div>
            </div>
            <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] py-3 px-3 text-center shadow-[0_6px_18px_rgba(4,9,30,0.45)]">
              <div className="text-[16px] font-bold text-white font-mono-num">
                16 <span className="text-[12px] font-normal text-[#9BA8D6]">Days</span>
              </div>
              <div className="text-[12px] text-[#9BA8D6] mt-0.5">Payout time</div>
            </div>
          </div>

          {/* Monthly Settlement Notice */}
          <div className="rounded-lg bg-[#0C1338] border border-[#1D2C73] px-3 py-2 text-center text-[11.5px] text-[#9BA8D6]">
            VIP level rewards are settled at 2:00 am on the 1st of every month
          </div>

          {/* Swipeable VIP1 - VIP4 Cards Carousel */}
          <div
            ref={carouselRef}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 no-scrollbar"
          >
            {VIP_CARDS.map((card, idx) => {
              const achieved = card.level <= currentVipLevel || currentExp >= card.targetExp;
              const isSelected = card.level === selectedLevel;
              const remaining = Math.max(0, card.targetExp - currentExp);
              const pct = achieved
                ? 100
                : Math.min(100, Math.max(3, Math.round((currentExp / card.targetExp) * 100)));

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
                            <span>Achieved</span>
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
                        <div className="inline-block rounded-md border border-white/50 px-2 py-0.5 text-[11px] font-medium text-white/95">
                          Dear {card.name} customer
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="text-[12px] text-white/95 leading-snug">
                            Upgrading {card.name} requires
                            <br />
                            <span className="font-mono-num font-semibold">{remaining}EXP</span>
                          </div>
                          <div className="inline-block rounded-md border border-white/55 px-2 py-0.5 text-[11px] font-medium text-white">
                            Bet ৳1=1EXP
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Cropped VIP Star Emblem */}
                    <img
                      src={card.badgeImg}
                      alt={card.name}
                      draggable={false}
                      className="w-20 h-20 rounded-full object-contain shrink-0 drop-shadow-md"
                    />
                  </div>

                  {/* Card Progress Footer */}
                  <div className="mt-3 space-y-1">
                    {achieved ? (
                      <>
                        <div className="text-[11px] text-white/90">Level maintenance</div>
                        <div className="flex items-center justify-between text-[11px] font-mono-num">
                          <span className="bg-white/20 px-1.5 py-0.5 rounded">
                            {card.targetExp}/{card.targetExp}
                          </span>
                          <span>100% Completed</span>
                        </div>
                        <div className="h-2 rounded-full bg-black/15 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FFE082] to-[#FBBF24]"
                            style={{ width: '100%' }}
                          />
                        </div>
                        <div className="text-[10.5px] text-white/90 leading-tight pt-0.5">
                          Incomplete will be deducted by the system
                          <br />
                          [{card.maintenanceExp || 5000}EXP]
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-right text-[11px] font-semibold font-mono-num text-white/95">
                          {card.name}
                        </div>
                        <div className="h-2 rounded-full bg-black/20 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FDE047] to-[#F59E0B]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono-num pt-0.5">
                          <span className="bg-black/20 px-1.5 py-0.5 rounded">
                            {currentExp}/{card.targetExp}
                          </span>
                          <span>{card.targetExp} EXP can be leveled up</span>
                        </div>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* VIP{N} Benefits Level Card */}
          <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] p-3.5 shadow-[0_6px_18px_rgba(4,9,30,0.45)] space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <span className="text-[#38BDF8] text-lg">💎</span>
              <h2 className="text-[15px] font-bold text-white">
                {activeTier.name} Benefits level
              </h2>
            </div>

            <div className="space-y-3.5">
              {/* Row 1: Level up rewards */}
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
                    <div className="text-[14px] font-medium text-white">Level up rewards</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Each account can only receive 1 time
                    </div>
                  </div>
                </div>
                <div className="space-y-1 shrink-0">
                  <div className="w-20 py-0.5 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between">
                    <span>👛</span>
                    <span>{activeTier.levelUpWallet}</span>
                  </div>
                  <div className="w-20 py-0.5 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between">
                    <span>🪙</span>
                    <span>{activeTier.levelUpDiamond}</span>
                  </div>
                </div>
              </div>

              {/* Row 2: Monthly reward */}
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
                    <div className="text-[14px] font-medium text-white">Monthly reward</div>
                    <div className="text-[11.5px] text-[#8B97C6] leading-tight">
                      Each account can only receive 1 time per month
                    </div>
                  </div>
                </div>
                <div className="space-y-1 shrink-0">
                  <div className="w-20 py-0.5 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between">
                    <span>👛</span>
                    <span>{activeTier.monthlyWallet}</span>
                  </div>
                  <div className="w-20 py-0.5 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between">
                    <span>🪙</span>
                    <span>{activeTier.monthlyDiamond}</span>
                  </div>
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
                <div className="w-20 py-1 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between shrink-0">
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
                <div className="w-20 py-1 px-2 rounded bg-[#080D29] border border-[#1D2C73] text-[#FFD13B] text-[12px] font-semibold font-mono-num flex items-center justify-between shrink-0">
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
              {/* Benefit Card 1: Level up rewards */}
              <div className="space-y-2">
                <div className="rounded-xl overflow-hidden bg-[#080D29] border border-[#1D2C73]">
                  <img
                    src="/assets/icons/vip_benefit_levelup.png"
                    alt="Level up rewards"
                    draggable={false}
                    className="w-full h-24 object-cover"
                  />
                  <div className="p-2.5 space-y-1">
                    <div className="text-[13.5px] font-medium text-white">Level up rewards</div>
                    <div className="text-[11px] text-[#9BA8D6] leading-snug">
                      Each account can only receive 1 time
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClaimLevelUp}
                  className={`w-full py-1.5 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                    isReceived
                      ? 'bg-[#131E54] border border-[#1D2C73] text-[#9BA8D6]'
                      : 'l7-cta-gradient text-white shadow-md hover:opacity-95'
                  }`}
                >
                  {isReceived ? 'Received' : 'Receive'}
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
                        Experience Bonus
                      </div>
                      <div className="text-[11.5px] text-[#8B97C6] mt-0.5">Betting EXP</div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="font-bold text-[#25C16F]">+{currentExp} EXP</div>
                      <div className="text-[11px] text-[#8B97C6]">VIP{currentVipLevel}</div>
                    </div>
                  </div>
                ) : (
                  bets.slice(0, 6).map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-[13px] font-semibold text-[#38BDF8]">
                          Experience Bonus
                        </div>
                        <div className="text-[11px] text-[#8B97C6]">
                          Betting EXP · WinGo {b.mode}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="font-bold text-[#25C16F]">
                          +{Math.round(b.amount * 10)} EXP
                        </div>
                        <div className="text-[11px] text-[#8B97C6]">{b.timestamp || 'Today'}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="p-4 space-y-2 text-xs text-[#CBD5F5] leading-relaxed">
                <p>
                  <strong className="text-white">1. Promotion Standard:</strong> Bet ৳1 = 1 EXP.
                  Higher EXP unlocks VIP1 through VIP4 rewards automatically.
                </p>
                <p>
                  <strong className="text-white">2. Monthly Settlement:</strong> VIP level rewards
                  are settled at 2:00 am on the 1st of every month.
                </p>
                <p>
                  <strong className="text-white">3. Deposit Requirement:</strong> Make a deposit
                  first to unlock claiming VIP level rewards.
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
              <span className="font-bold text-white">{c.name}</span>
              <span className="font-mono-num font-bold text-[#FBBF24]">
                Rebate {c.rebatePct} · Safe {c.safePct}
              </span>
            </div>
          ))}
        </div>
      </ModalSheet>
    </div>
  );
};
