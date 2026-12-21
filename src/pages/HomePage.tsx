import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ShieldAlert, X } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AnnouncementTicker } from '../components/AnnouncementTicker';
import { HomeLiveBoards } from '../components/HomeLiveBoards';
import {
  FiveDBannerArt,
  K3BannerArt,
  L7_LOGO_URL,
  TrxBannerArt,
  WinGoBannerArt,
} from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

const FIRST_DEPOSIT_TIERS = [
  { min: 1000, bonus: 50 },
  { min: 500, bonus: 25 },
  { min: 100, bonus: 5 },
] as const;

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

type HomeCategory = 'all' | 'slots' | 'lottery' | 'sports' | 'casino' | 'crash';

const HOME_BANNERS = [
  {
    src: '/assets/aistudio/IMG_20261221_154613_354_e2a245d7.jpg',
    alt: 'WinGo Bonus Consecutive 6 Wins Get 250',
    to: '/wingo',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154612_840_ad9da0e2.jpg',
    alt: '15% Loss Bonus',
    to: '/activity',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154612_843_937894e9.jpg',
    alt: 'ADS Fund Invitation Bonus',
    to: '/promotion',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154612_845_c7231704.jpg',
    alt: 'Weekly Bonus Extra Daily Invitation Bonus',
    to: '/promotion',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154612_982_7c46db2d.jpg',
    alt: 'Active Downline Salary',
    to: '/promotion',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154613_355_1625ab1d.jpg',
    alt: 'Second Recharge Bonus',
    to: '/deposit',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154613_299_c3a920ed.jpg',
    alt: 'Weekly Bonus Invitation',
    to: '/promotion',
  },
  {
    src: '/assets/aistudio/IMG_20261221_154613_072_54a2b921.jpg',
    alt: 'Invitation Bonus',
    to: '/promotion',
  },
];

function isLegacyDefaultBanners(list: { src: string }[]): boolean {
  if (list.length === 0) return true;
  return list.every(
    (b) =>
      b.src.includes('/assets/banners/home_video_banner.png') ||
      b.src.includes('IMG-20261216-WA0024_4a6a2808.jpg')
  );
}

const L7_CRASH_ICON_URL = '/assets/aistudio/file_0000000081cc8208969eed376b703239_b36c89b1.png';

const CATEGORY_TABS: { id: HomeCategory; label: string; icon: string }[] = [
  { id: 'all', label: 'All', icon: '/assets/icons/cat_all.png' },
  { id: 'slots', label: 'Slots', icon: '/assets/icons/cat_slots.png' },
  { id: 'lottery', label: 'Lottery', icon: '/assets/icons/cat_lottery.png' },
  { id: 'sports', label: 'Sports', icon: '/assets/icons/cat_sports.png' },
  { id: 'casino', label: 'Casino', icon: '/assets/icons/cat_casino.png' },
  { id: 'crash', label: 'Crash', icon: L7_CRASH_ICON_URL },
];

interface ExtraGameItem {
  id: string;
  title: string;
  provider: string;
  subtitle: string;
  image: string;
  category: Exclude<HomeCategory, 'all' | 'lottery' | 'crash'>;
}

const SLOTS_GAMES: ExtraGameItem[] = [
  { id: 'super-ace', title: 'SUPER ACE', provider: 'JILI', subtitle: 'Golden Card Combo · RTP 97%', image: '/assets/games/slots_super_ace.png', category: 'slots' },
  { id: 'go-rush', title: 'GO RUSH', provider: 'JILI', subtitle: 'Crash Rocket Multiplier', image: '/assets/games/slots_go_rush.png', category: 'slots' },
  { id: '7up-7down', title: '7UP 7DOWN', provider: 'JILI', subtitle: 'Extra Pay Dice Classic', image: '/assets/games/slots_7up7down.png', category: 'slots' },
  { id: 'fortune-gems', title: 'FORTUNE GEMS', provider: 'JILI', subtitle: 'Garuda Multiplier up to x15', image: '/assets/games/slots_fortune_gems.png', category: 'slots' },
  { id: 'super-ace-deluxe', title: 'SUPER ACE DELUXE', provider: 'JILI', subtitle: 'Deluxe Golden Card Jackpot', image: '/assets/games/slots_super_ace_deluxe.png', category: 'slots' },
  { id: 'money-coming', title: 'MONEY COMING', provider: 'JILI', subtitle: 'Classic 3-Reel Jackpot Spin', image: '/assets/games/slots_money_coming.png', category: 'slots' },
];

const SPORTS_GAMES: ExtraGameItem[] = [
  { id: 'arbet-sports', title: 'ARBET SPORTS', provider: 'ARBET', subtitle: 'Cricket, Football & Live Odds', image: '/assets/games/sports_arbet.png', category: 'sports' },
  { id: 'cmd-sports', title: 'CMD SPORTS', provider: 'CMD', subtitle: 'Asian Handicap & Live Match', image: '/assets/games/sports_cmd.png', category: 'sports' },
  { id: 'saba-sports', title: 'SABA SPORTS', provider: 'SABA', subtitle: 'Football, Cricket & Esports', image: '/assets/games/sports_saba.png', category: 'sports' },
  { id: 'im-sports', title: 'IM SPORTS', provider: 'IM', subtitle: 'Live Sportsbook & Parlays', image: '/assets/games/sports_im.png', category: 'sports' },
];

const CASINO_GAMES: ExtraGameItem[] = [
  { id: 'dg-sicbo', title: 'SICBO', provider: 'DGCasino', subtitle: 'Live Dealer Classic SicBo', image: '/assets/games/casino_sicbo.png', category: 'casino' },
  { id: 'dg-roulette', title: 'ROULETTE', provider: 'DGCasino', subtitle: 'Live Wheel & Straight Up Bets', image: '/assets/games/casino_roulette.png', category: 'casino' },
  { id: 'dg-fantan', title: 'FAN TAN ROULETTE', provider: 'DGCasino', subtitle: 'Traditional Live Card & Fan Tan', image: '/assets/games/casino_fantan.png', category: 'casino' },
  { id: 'dg-baccarat', title: 'BLOCKCHAIN BACCARAT', provider: 'DGCasino', subtitle: 'Provably Fair Live Baccarat', image: '/assets/games/casino_baccarat.png', category: 'casino' },
  { id: 'dg-three-face', title: 'BLOCKCHAIN THREE FACE', provider: 'DGCasino', subtitle: 'High-Card Three Face Duel', image: '/assets/games/casino_three_face.png', category: 'casino' },
  { id: 'dg-bull-fight', title: 'BLOCKCHIN BULL FIGHT', provider: 'DGCasino', subtitle: 'Fast Live Niu Niu Table', image: '/assets/games/casino_bull_fight.png', category: 'casino' },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasDeposited, siteSettings, showToast } = usePlatform();

  const [activeCategory, setActiveCategory] = useState<HomeCategory>('all');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [selectedGame, setSelectedGame] = useState<ExtraGameItem | null>(null);
  const [showBonusModal, setShowBonusModal] = useState(false);
  const [noRemindToday, setNoRemindToday] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const dismissKey = user?.id ? `l7_first_dep_dismiss_${user.id}` : '';
  const totalDepositVal = Number(user?.totalDeposit ?? 0);

  useEffect(() => {
    if (!user || user.isGuest) {
      setShowBonusModal(false);
      return;
    }
    if (hasDeposited || totalDepositVal > 0 || user.firstDepositBonus) {
      setShowBonusModal(false);
      return;
    }
    try {
      const savedDate = dismissKey ? window.localStorage.getItem(dismissKey) : null;
      if (savedDate === getTodayDateKey()) {
        setShowBonusModal(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    setShowBonusModal(true);
  }, [user, hasDeposited, totalDepositVal, dismissKey]);

  const closeBonusModal = (targetPath?: string) => {
    if (noRemindToday && dismissKey) {
      try {
        window.localStorage.setItem(dismissKey, getTodayDateKey());
      } catch {
        // ignore storage errors
      }
    }
    setShowBonusModal(false);
    if (targetPath) navigate(targetPath);
  };

  const liveBanners = siteSettings.banners.filter((b) => b.active && b.src);
  const bannersToRender =
    liveBanners.length > 0 && !isLegacyDefaultBanners(liveBanners)
      ? liveBanners
      : HOME_BANNERS;

  const goToBanner = (nextIdx: number, dir: 'next' | 'prev') => {
    const total = bannersToRender.length;
    if (total === 0) return;
    setSlideDir(dir);
    setBannerIndex(((nextIdx % total) + total) % total);
  };

  useEffect(() => {
    setBannerIndex((prev) => (prev >= bannersToRender.length ? 0 : prev));
  }, [bannersToRender.length]);

  useEffect(() => {
    if (bannersToRender.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideDir('next');
      setBannerIndex((prev) => (prev + 1) % bannersToRender.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [bannersToRender.length, bannerIndex]);

  const currentBanner = bannersToRender[bannerIndex % bannersToRender.length] || HOME_BANNERS[0];

  const handleSwipeStart = (clientX: number) => {
    swipeStartXRef.current = clientX;
    didSwipeRef.current = false;
  };

  const handleSwipeEnd = (clientX: number) => {
    const startX = swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (startX === null || bannersToRender.length <= 1) return;
    const delta = clientX - startX;
    if (Math.abs(delta) >= 40) {
      didSwipeRef.current = true;
      if (delta < 0) {
        goToBanner(bannerIndex + 1, 'next');
      } else {
        goToBanner(bannerIndex - 1, 'prev');
      }
    }
  };

  const handleExtraGameClick = (game: ExtraGameItem) => {
    if (game.id === 'super-ace') {
      navigate('/super-ace');
      return;
    }
    setSelectedGame(game);
  };

  const renderExtraCategory = (title: string, items: ExtraGameItem[], countLabel?: string) => (
    <section className="pt-1 space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-[#061852]">{title}</h2>
        </div>
        {countLabel && (
          <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-[#0B1F5C] shadow-xs">
            {countLabel}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {items.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => handleExtraGameClick(game)}
            aria-label={game.title}
            className="w-full rounded-xl overflow-hidden shadow-sm border border-slate-200/80 active:scale-[0.97] transition-transform cursor-pointer bg-white"
          >
            <img
              src={game.image}
              alt={game.title}
              draggable={false}
              className="w-full h-auto block select-none"
            />
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <AppShell hideTopActions>
      <div className="px-2.5 pt-2.5 pb-6 space-y-3 bg-[#F3F6FB]">
        {/* Top Hero Banner Carousel (8 Banners, 3s Auto-Slide + Hand Swipe) */}
        <div className="space-y-2.5">
          <div
            className="relative rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-[#061852] aspect-[16/9] touch-pan-y select-none"
            onTouchStart={(e) => {
              if (e.touches[0]) handleSwipeStart(e.touches[0].clientX);
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0]) handleSwipeEnd(e.changedTouches[0].clientX);
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse') handleSwipeStart(e.clientX);
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'mouse') handleSwipeEnd(e.clientX);
            }}
            onPointerCancel={() => {
              swipeStartXRef.current = null;
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (didSwipeRef.current) {
                  didSwipeRef.current = false;
                  return;
                }
                navigate(currentBanner.to);
              }}
              aria-label={currentBanner.alt}
              className="relative w-full h-full block cursor-pointer overflow-hidden"
            >
              <div
                key={`${bannerIndex}-${currentBanner.src}`}
                className={`relative w-full h-full ${
                  slideDir === 'next' ? 'animate-banner-next' : 'animate-banner-prev'
                }`}
              >
                <img
                  src={currentBanner.src}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-45 pointer-events-none"
                />
                <img
                  src={currentBanner.src}
                  alt={currentBanner.alt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="relative z-10 w-full h-full object-contain block pointer-events-none"
                />
              </div>
            </button>

            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-full bg-[#061852]/55 backdrop-blur-xs px-2.5 py-1">
              {bannersToRender.map((b, idx) => (
                <button
                  key={b.src + idx}
                  type="button"
                  onClick={() => goToBanner(idx, idx >= bannerIndex ? 'next' : 'prev')}
                  aria-label={`Show banner ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === bannerIndex ? 'w-4 bg-[#E60012]' : 'w-1.5 bg-white/75 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* 6-Category Strip matched to White + Deep Navy + Red Theme */}
          <div className="rounded-xl bg-white border border-slate-200 px-1.5 py-1.5 grid grid-cols-6 gap-1 shadow-sm">
            {CATEGORY_TABS.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`rounded-xl py-1.5 px-1 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-[#FF1A2D] to-[#061852] text-white shadow-md'
                      : 'bg-transparent text-[#0B1F5C] hover:bg-[#F3F6FB]'
                  }`}
                >
                  <img
                    src={cat.icon}
                    alt={cat.label}
                    draggable={false}
                    className={`w-8 h-8 object-cover rounded-lg transition-transform ${
                      active ? 'scale-105' : ''
                    }`}
                  />
                  <span className="text-[11px] font-bold leading-none">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Announcement Ticker */}
        <AnnouncementTicker />

        {/* | Lottery Section (Win Go, K3, 5D Win, TRX Win) */}
        {(activeCategory === 'all' || activeCategory === 'lottery') && (
          <section className="pt-0.5 space-y-2.5">
            <div className="flex items-center gap-2 px-0.5">
              <span className="w-1.5 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
              <h2 className="text-base font-extrabold text-[#061852]">Lottery</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/wingo')}
                className="w-full rounded-2xl coral-banner-gradient px-4 py-3.5 flex items-center justify-between text-left shadow-md active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-white leading-tight">Win Go</h3>
                  <p className="text-[11px] font-medium text-white/90 leading-snug">
                    Guess Number
                    <br />
                    Green/Red/Violet to win
                  </p>
                </div>
                <WinGoBannerArt />
              </button>

              <button
                type="button"
                onClick={() => navigate('/k3')}
                className="w-full rounded-2xl coral-banner-gradient px-4 py-3.5 flex items-center justify-between text-left shadow-md active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-white leading-tight">K3</h3>
                  <p className="text-[11px] font-medium text-white/90 leading-snug">
                    Guess Number
                    <br />
                    Big/Small/Odd/Even
                  </p>
                </div>
                <K3BannerArt />
              </button>

              <button
                type="button"
                onClick={() => navigate('/5d')}
                className="w-full rounded-2xl coral-banner-gradient px-4 py-3.5 flex items-center justify-between text-left shadow-md active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-white leading-tight">5D Win</h3>
                  <p className="text-[11px] font-medium text-white/90 leading-snug">
                    Guess Number
                    <br />
                    Big/Small/Odd/Even
                  </p>
                </div>
                <FiveDBannerArt />
              </button>

              <button
                type="button"
                onClick={() => navigate('/trx')}
                className="w-full rounded-2xl coral-banner-gradient px-4 py-3.5 flex items-center justify-between text-left shadow-md active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-white leading-tight">TRX Win</h3>
                  <p className="text-[11px] font-medium text-white/90 leading-snug">
                    Guess Number
                    <br />
                    Green/Red/Violet to win
                  </p>
                </div>
                <TrxBannerArt />
              </button>
            </div>
          </section>
        )}

        {/* | Slots Section */}
        {(activeCategory === 'all' || activeCategory === 'slots') &&
          renderExtraCategory('JILI Slots', SLOTS_GAMES, `ALL ${SLOTS_GAMES.length}`)}

        {/* | Sports Section */}
        {(activeCategory === 'all' || activeCategory === 'sports') &&
          renderExtraCategory('Sports', SPORTS_GAMES, `ALL ${SPORTS_GAMES.length}`)}

        {/* | Casino Section */}
        {(activeCategory === 'all' || activeCategory === 'casino') &&
          renderExtraCategory('DGCasino', CASINO_GAMES, `ALL ${CASINO_GAMES.length}`)}

        {/* | Crash (L7 Crash Aviator) Section */}
        {(activeCategory === 'all' || activeCategory === 'crash') && (
          <section className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-full bg-[#061852]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#061852]">Crash</h2>
              </div>
              <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-[#0B1F5C] shadow-xs">
                ALL 1
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/l7crash')}
                aria-label="L7 Crash"
                className="w-full rounded-xl overflow-hidden shadow-sm active:scale-[0.97] transition-transform cursor-pointer bg-white border border-slate-200"
              >
                <img
                  src={L7_CRASH_ICON_URL}
                  alt="L7crash"
                  draggable={false}
                  className="w-full h-auto block select-none"
                />
              </button>
            </div>
          </section>
        )}

        {/* Live Winning Information & Top Players Podium */}
        <HomeLiveBoards />

        {/* Add to Desktop Pill */}
        <div className="pt-1 flex justify-center">
          <button
            type="button"
            onClick={() =>
              showToast('Use browser menu → Add to Home Screen for quick mobile access.', 'info')
            }
            className="inline-flex items-center gap-2 rounded-full l7-cta-gradient px-5 py-2 text-white text-xs font-bold shadow-md cursor-pointer"
          >
            <img
              src={L7_LOGO_URL}
              alt="L7"
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-md object-cover"
            />
            <span>Add to Desktop</span>
          </button>
        </div>
      </div>

      {/* Game Preview / Launch Sheet for Slots, Sports, Casino & PVC */}
      <ModalSheet
        open={Boolean(selectedGame)}
        onClose={() => setSelectedGame(null)}
        title={selectedGame ? `${selectedGame.title} (${selectedGame.provider})` : 'Game Lobby'}
        tone="light"
      >
        {selectedGame && (
          <div className="space-y-4 text-xs text-slate-600">
            <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3.5 flex items-center gap-3">
              <img
                src={selectedGame.image}
                alt={selectedGame.title}
                className="w-12 h-16 rounded-lg object-cover shrink-0 shadow-xs"
              />
              <div>
                <div className="text-sm font-extrabold text-[#061852]">{selectedGame.title}</div>
                <div className="text-slate-600 mt-0.5">{selectedGame.subtitle}</div>
              </div>
            </div>

            {!hasDeposited ? (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 flex items-start gap-2 text-amber-800">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>Please make a deposit first before entering live betting tables.</span>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedGame(null);
                  navigate('/deposit');
                }}
                className="py-2.5 rounded-full border border-[#061852] text-[#061852] font-bold cursor-pointer hover:bg-slate-50"
              >
                Deposit
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!hasDeposited) {
                    showToast('Please make a deposit first before playing.', 'error');
                    setSelectedGame(null);
                    navigate('/deposit');
                    return;
                  }
                  showToast(`${selectedGame.title} Demo Lobby launched!`, 'success');
                  setSelectedGame(null);
                }}
                className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
              >
                Play Now
              </button>
            </div>
          </div>
        )}
      </ModalSheet>
      {/* Extra First Deposit Bonus Modal for Newly Registered / Non-Deposited Users */}
      {showBonusModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="first-deposit-bonus-title"
        >
          <div className="w-full max-w-[356px] rounded-2xl bg-[#F7F8FA] text-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            {/* Header */}
            <div className="bg-white px-4 pt-4 pb-3 text-center border-b border-slate-100 shrink-0">
              <h2
                id="first-deposit-bonus-title"
                className="text-[18px] font-bold text-slate-900 leading-tight"
              >
                Extra first deposit bonus
              </h2>
              <p className="text-[12px] text-slate-500 mt-1">
                Each account can only receive rewards once
              </p>
            </div>

            {/* Only 3 Tiers: 1000 -> 50, 500 -> 25, 100 -> 5 */}
            <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
              {FIRST_DEPOSIT_TIERS.map((tier) => {
                const current = Math.min(totalDepositVal, tier.min);
                const pct = Math.max(0, Math.min(100, (current / tier.min) * 100));
                return (
                  <div
                    key={tier.min}
                    className="rounded-xl bg-white p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)] border border-slate-100"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[15px] font-semibold text-slate-900">
                        First deposit{' '}
                        <span className="text-[#F59E0B] font-bold">{tier.min}</span>
                      </div>
                      <div className="text-[15px] font-bold text-[#F59E0B] shrink-0">
                        + ৳{tier.bonus.toFixed(2)}
                      </div>
                    </div>

                    <p className="text-[12px] leading-snug text-slate-500 mt-1.5">
                      Deposit {tier.min} for the first time and you will receive {tier.bonus} bonus
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2.5">
                      <div className="relative flex-1 h-[20px] rounded-full bg-[#ECEEF2] overflow-hidden">
                        <svg
                          className="absolute inset-0 w-full h-full"
                          viewBox="0 0 100 20"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <rect x="0" y="0" width={pct} height="20" rx="10" fill="#FDBA74" />
                        </svg>
                        <span className="relative z-10 flex items-center justify-center w-full h-full text-[11px] font-semibold text-slate-700 font-mono-num">
                          {Math.floor(current)}/{tier.min}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => closeBonusModal('/deposit')}
                        className="px-5 h-[28px] rounded-md border border-[#F5A66B] text-[#E68A3E] text-[12px] font-semibold bg-white hover:bg-orange-50 active:scale-[0.98] transition-all cursor-pointer shrink-0"
                      >
                        Deposit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="bg-white border-t border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setNoRemindToday((v) => !v)}
                className="flex items-center gap-2 text-[12.5px] text-slate-500 cursor-pointer select-none"
              >
                <span
                  className={`w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
                    noRemindToday
                      ? 'bg-[#F95959] border-[#F95959] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {noRemindToday && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span>No more reminders today</span>
              </button>

              <button
                type="button"
                onClick={() => closeBonusModal('/activity')}
                className="px-7 h-[35px] rounded-full bg-gradient-to-r from-[#FF7B72] to-[#F95959] text-white text-[13.5px] font-bold shadow-sm active:scale-[0.98] transition-all cursor-pointer shrink-0"
              >
                Activity
              </button>
            </div>
          </div>

          {/* Circular Close Button below modal */}
          <button
            type="button"
            onClick={() => closeBonusModal()}
            aria-label="Close first deposit bonus popup"
            className="mt-4 w-9 h-9 rounded-full border-2 border-white text-white flex items-center justify-center bg-black/25 hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[2.2]" />
          </button>
        </div>
      )}
    </AppShell>
  );
};
