import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Copy, RefreshCw } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AnimeAvatar } from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { TransactionType } from '../types/platform';

const formatLoginTimestamp = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
};

type AccountSheet =
  | null
  | 'notification'
  | 'gifts'
  | 'coupons'
  | 'statistics'
  | 'transactions'
  | 'depositHistory'
  | 'withdrawHistory'
  | 'language'
  | 'settings'
  | 'feedback'
  | 'announcement'
  | 'support'
  | 'guide'
  | 'about'
  | 'security'
  | 'payment';

export const AccountPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    balance,
    bets,
    transactions,
    boundBkash,
    setBoundBkash,
    language,
    setLanguage,
    claimDemoBonus,
    logoutUser,
    showToast,
  } = usePlatform();

  const [sheet, setSheet] = useState<AccountSheet>(null);
  const [bkashInput, setBkashInput] = useState(boundBkash);
  const [giftCode, setGiftCode] = useState('');
  const [feedbackText, setFeedbackText] = useState('');
  const [notifCount, setNotifCount] = useState(12);
  const [spinning, setSpinning] = useState(false);
  const lastLogin = useMemo(() => formatLoginTimestamp(), []);

  const handleLogout = () => {
    void logoutUser().then(() => navigate('/auth?tab=register', { replace: true }));
  };

  const copyId = () => {
    const idText = user?.id || '872597';
    navigator.clipboard?.writeText(idText).catch(() => {});
    showToast(`Copied User ID: ${idText}`, 'success');
  };

  const handleRefreshBalance = () => {
    setSpinning(true);
    setTimeout(() => setSpinning(false), 600);
    showToast('Balance synced', 'success');
  };

  if (!user) {
    return (
      <AppShell>
        <div className="px-4 py-12 text-center space-y-4">
          <div className="mx-auto flex justify-center">
            <AnimeAvatar size="lg" />
          </div>
          <h2 className="text-lg font-extrabold text-white">Sign in to your account</h2>
          <p className="text-xs text-slate-300 max-w-xs mx-auto">
            Register with your phone number and password to access your account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth?tab=register')}
            className="px-8 py-3 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Register / Login
          </button>
        </div>
      </AppShell>
    );
  }

  const formattedBalance = balance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const totalBetCount = bets.length;
  const totalBetAmount = bets.reduce((acc, b) => acc + b.amount, 0);
  const totalWinAmount = bets.reduce((acc, b) => acc + b.payout, 0);
  const depositHistory = transactions.filter((t) => t.type === TransactionType.DEPOSIT);
  const withdrawHistory = transactions.filter((t) => t.type === TransactionType.WITHDRAW);

  return (
    <AppShell>
      <div className="pb-8 bg-[#060A1F]">
        {/* Red-to-Blue Diagonal Wave Hero Backdrop matching screenshot */}
        <div className="relative overflow-hidden l7-hero-wave px-4 pt-5 pb-16 rounded-b-[26px] text-white">
          {/* Subtle decorative wave arcs */}
          <svg
            viewBox="0 0 400 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
            aria-hidden="true"
          >
            <path d="M-20,160 C80,30 220,10 420,140" fill="none" stroke="#FFFFFF" strokeWidth="42" opacity="0.14" />
            <path d="M40,-20 C160,120 260,140 420,20" fill="none" stroke="#FFFFFF" strokeWidth="26" opacity="0.12" />
          </svg>

          <div className="relative flex items-center gap-3.5">
            <AnimeAvatar size="lg" />

            <div className="flex-1 min-w-0 space-y-1.5">
              {/* Username + Metallic Silver VIP Wing Badge */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[16px] font-bold tracking-wide uppercase truncate drop-shadow-xs">
                  {user.username}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/vip')}
                  className="inline-flex items-center cursor-pointer active:scale-95 transition-transform"
                  aria-label={`VIP Level ${user.vipLevel}`}
                >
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
                  <span className="-ml-2 pl-2.5 pr-2 py-0.5 rounded-r-full bg-gradient-to-r from-[#CBD5E1] to-[#94A3B8] text-[#1E293B] text-[10px] font-black italic tracking-wide shadow border border-white/60">
                    VIP{user.vipLevel}
                  </span>
                </button>
              </div>

              {/* Golden-Amber UID Pill with Copy Icon */}
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4A23E] to-[#E49A48] px-3 py-0.5 text-[12px] font-bold font-mono-num text-white shadow-sm">
                  <span>UID</span>
                  <span className="opacity-75">|</span>
                  <span>{user.id}</span>
                  <button
                    type="button"
                    onClick={copyId}
                    aria-label="Copy User ID"
                    className="p-0.5 rounded hover:bg-white/20 active:scale-90 transition-transform cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
              </div>

              {/* Last login timestamp */}
              <p className="text-[11.5px] font-medium text-white/95 font-mono-num tracking-tight">
                Last login: {lastLogin}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 px-3 -mt-11 space-y-3">
          {/* Overlapping Dark Navy Total Balance & 4 Quick Action Card */}
          <div className="rounded-2xl bg-[#0C1338] px-4 pt-4 pb-4 shadow-[0_8px_24px_rgba(2,5,20,0.65)] border border-[#1D2C73]">
            <div className="space-y-1">
              <div className="text-[13px] font-medium text-[#C5D0F0]">Total balance</div>
              <div className="flex items-center gap-2.5">
                <span className="text-[22px] font-extrabold text-white font-mono-num tracking-tight leading-none">
                  ৳{formattedBalance}
                </span>
                <button
                  type="button"
                  onClick={handleRefreshBalance}
                  aria-label="Refresh balance"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${spinning ? 'animate-spin text-[#38BDF8]' : ''}`} />
                </button>
              </div>
            </div>

            <div className="border-t border-white/10 my-3.5" />

            {/* 4 Quick Action Icons: ARWallet, Deposit, Withdraw, VIP matching WA0028 */}
            <div className="grid grid-cols-4 gap-2 text-center">
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                className="flex flex-col items-center gap-1.5 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#241132] border border-[#FB7185]/70 flex items-center justify-center shadow-[0_4px_14px_rgba(244,63,94,0.32)]">
                  <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                    {/* Top red flap */}
                    <rect x="6" y="7" width="22" height="10" rx="4" fill="#EF4444" />
                    {/* Coral-pink wallet body */}
                    <rect x="6" y="12" width="26" height="20" rx="5.5" fill="#FDA4AF" />
                    {/* Red side clasp */}
                    <rect x="24" y="19" width="10" height="7" rx="3.5" fill="#EF4444" />
                    <circle cx="27.5" cy="22.5" r="1.7" fill="#FFF1F2" />
                  </svg>
                </span>
                <span className="text-[12.5px] font-semibold text-white">ARWallet</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/deposit')}
                className="flex flex-col items-center gap-1.5 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#251828] border border-[#FB923C]/70 flex items-center justify-center shadow-[0_4px_14px_rgba(249,115,22,0.32)]">
                  <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                    {/* Folded bright orange note/flap inside */}
                    <path d="M10 15 L23 7 L31 15 Z" fill="#EA580C" />
                    <path d="M13 15 L26 9 L32 16 Z" fill="#F97316" />
                    {/* Warm gold-peach wallet front */}
                    <path
                      d="M7 16 C7 14.3 8.3 13 10 13 H14.5 C16.2 13 17.5 14.5 20 14.5 C22.5 14.5 23.8 13 25.5 13 H30 C31.7 13 33 14.3 33 16 V26 C33 29.8 29.8 33 26 33 H14 C10.2 33 7 29.8 7 26 Z"
                      fill="#FDBA74"
                    />
                  </svg>
                </span>
                <span className="text-[12.5px] font-semibold text-white">Deposit</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/withdraw')}
                className="flex flex-col items-center gap-1.5 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#0A1D4D] border border-[#38BDF8]/70 flex items-center justify-center shadow-[0_4px_14px_rgba(56,189,248,0.34)]">
                  <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                    {/* Sky-blue ATM card body */}
                    <rect x="6" y="9" width="28" height="22" rx="5" fill="#93C5FD" />
                    {/* Royal-blue top stripe */}
                    <path d="M6 14 C6 11.2 8.2 9 11 9 H29 C31.8 9 34 11.2 34 14 V16 H6 Z" fill="#2563EB" />
                    {/* Crisp white card chip & bars */}
                    <rect x="10" y="21" width="6" height="3.5" rx="1.5" fill="#FFFFFF" opacity="0.9" />
                    <rect x="18" y="21.5" width="4" height="2.5" rx="1.2" fill="#FFFFFF" opacity="0.7" />
                  </svg>
                </span>
                <span className="text-[12.5px] font-semibold text-white">Withdraw</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/vip')}
                className="flex flex-col items-center gap-1.5 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#082534] border border-[#34D399]/70 flex items-center justify-center shadow-[0_4px_14px_rgba(16,185,129,0.34)]">
                  <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
                    {/* Mint-emerald faceted diamond gem */}
                    <polygon points="12,8 28,8 35,17 20,34 5,17" fill="#6EE7B7" />
                    <polygon points="12,8 28,8 31,17 9,17" fill="#A7F3D0" opacity="0.55" />
                    <polygon points="5,17 35,17 20,34" fill="#34D399" opacity="0.5" />
                    {/* Bold deep emerald V */}
                    <path
                      d="M15 14 L20 26 L25 14"
                      fill="none"
                      stroke="#047857"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="text-[12.5px] font-semibold text-white">VIP</span>
              </button>
            </div>
          </div>

          {/* 2x2 Quick History Cards matching user's exact screenshot */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* 1. Game History */}
            <button
              type="button"
              onClick={() => navigate('/game-statistics')}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] px-3 py-3 flex items-center gap-2.5 text-left hover:bg-[#131E54] active:scale-[0.99] transition-all cursor-pointer"
            >
              <img
                src="/assets/icons/acc_game_hist.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white leading-tight">Game History</div>
                <div className="text-[11px] text-[#9BA8D6] mt-0.5 leading-tight">My game history</div>
              </div>
            </button>

            {/* 2. Transaction */}
            <button
              type="button"
              onClick={() => setSheet('transactions')}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] px-3 py-3 flex items-center gap-2.5 text-left hover:bg-[#131E54] active:scale-[0.99] transition-all cursor-pointer"
            >
              <img
                src="/assets/icons/acc_transaction.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white leading-tight">Transaction</div>
                <div className="text-[11px] text-[#9BA8D6] mt-0.5 leading-tight">
                  My transaction history
                </div>
              </div>
            </button>

            {/* 3. Deposit */}
            <button
              type="button"
              onClick={() => navigate('/deposit-history')}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] px-3 py-3 flex items-center gap-2.5 text-left hover:bg-[#131E54] active:scale-[0.99] transition-all cursor-pointer"
            >
              <img
                src="/assets/icons/acc_dep_hist.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white leading-tight">Deposit</div>
                <div className="text-[11px] text-[#9BA8D6] mt-0.5 leading-tight">
                  My deposit history
                </div>
              </div>
            </button>

            {/* 4. Withdraw */}
            <button
              type="button"
              onClick={() => navigate('/withdraw-history')}
              className="rounded-xl bg-[#0C1338] border border-[#1D2C73] px-3 py-3 flex items-center gap-2.5 text-left hover:bg-[#131E54] active:scale-[0.99] transition-all cursor-pointer"
            >
              <img
                src="/assets/icons/acc_wdr_hist.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white leading-tight">Withdraw</div>
                <div className="text-[11px] text-[#9BA8D6] mt-0.5 leading-tight">
                  My withdraw history
                </div>
              </div>
            </button>
          </div>

          {/* 5-Row Menu Card matching user's exact screenshot */}
          <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] divide-y divide-white/10 overflow-hidden">
            {/* 1. Notification */}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/acc_notif.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-6 h-6 rounded object-cover shrink-0"
                />
                <span className="text-[14px] font-medium text-white">Notification</span>
              </div>
              <div className="flex items-center gap-2">
                {notifCount > 0 && (
                  <span className="inline-flex items-center justify-center rounded-full bg-[#EF4444] text-white text-[10px] font-bold px-2 py-0.5 leading-none">
                    {notifCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
              </div>
            </button>

            {/* 2. Gifts */}
            <button
              type="button"
              onClick={() => navigate('/gift')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/acc_gifts.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-6 h-6 rounded object-cover shrink-0"
                />
                <span className="text-[14px] font-medium text-white">Gifts</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
            </button>

            {/* 3. My Top-Up Coupons */}
            <button
              type="button"
              onClick={() => navigate('/coupons')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src="/assets/icons/acc_coupons.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-6 h-6 rounded object-cover shrink-0"
                />
                <span className="text-[14px] font-medium text-white">My Top-Up Coupons</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
            </button>

            {/* 4. Game statistics */}
            <button
              type="button"
              onClick={() => navigate('/game-statistics')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
                  <rect x="4" y="15" width="4.5" height="8.5" rx="2" fill="#22C55E" />
                  <rect x="11.75" y="10" width="4.5" height="13.5" rx="2" fill="#38BDF8" />
                  <rect x="19.5" y="5" width="4.5" height="18.5" rx="2" fill="#F59E0B" />
                </svg>
                <span className="text-[14px] font-medium text-white">Game statistics</span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
            </button>

            {/* 5. Language */}
            <button
              type="button"
              onClick={() => navigate('/language')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
                  <circle cx="14" cy="14" r="10" fill="#0EA5E9" />
                  <ellipse cx="14" cy="14" rx="4.5" ry="10" fill="#6366F1" opacity="0.88" />
                  <line x1="4" y1="10.5" x2="24" y2="10.5" stroke="#BAE6FD" strokeWidth="1.4" />
                  <line x1="4" y1="17.5" x2="24" y2="17.5" stroke="#BAE6FD" strokeWidth="1.4" />
                  <line x1="14" y1="4" x2="14" y2="24" stroke="#FFD13B" strokeWidth="1.3" />
                </svg>
                <span className="text-[14px] font-medium text-white">Language</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#9BA8D6]">
                  {language === 'bn' ? 'বাংলা' : 'English'}
                </span>
                <ChevronRight className="w-4 h-4 text-[#8B98C7]" />
              </div>
            </button>
          </div>

          {/* Service center Card */}
          <div className="rounded-2xl bg-[#0C1338] p-4 border border-[#1D2C73]">
            <h2 className="text-[15px] font-bold text-white mb-4">Service center</h2>

            <div className="grid grid-cols-3 gap-y-5 gap-x-2 text-center">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#38BDF8]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(56,189,248,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <path
                      d="M15.4 5.2C16.2 3.8 19.8 3.8 20.6 5.2L21.5 6.8C22 7.6 23 8 23.9 7.8L25.7 7.4C27.3 7 29.1 8.8 28.7 10.4L28.3 12.2C28.1 13.1 28.5 14.1 29.3 14.6L30.9 15.5C32.3 16.3 32.3 19.9 30.9 20.7L29.3 21.6C28.5 22.1 28.1 23.1 28.3 24L28.7 25.8C29.1 27.4 27.3 29.2 25.7 28.8L23.9 28.4C23 28.2 22 28.6 21.5 29.4L20.6 31C19.8 32.4 16.2 32.4 15.4 31L14.5 29.4C14 28.6 13 28.2 12.1 28.4L10.3 28.8C8.7 29.2 6.9 27.4 7.3 25.8L7.7 24C7.9 23.1 7.5 22.1 6.7 21.6L5.1 20.7C3.7 19.9 3.7 16.3 5.1 15.5L6.7 14.6C7.5 14.1 7.9 13.1 7.7 12.2L7.3 10.4C6.9 8.8 8.7 7 10.3 7.4L12.1 7.8C13 8 14 7.6 14.5 6.8L15.4 5.2Z"
                      fill="#38BDF8"
                    />
                    <circle cx="18" cy="18" r="5" fill="#080D29" stroke="#FFD13B" strokeWidth="1.5" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setSheet('feedback')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#22C55E]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(34,197,94,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <rect x="8" y="6" width="20" height="24" rx="4" fill="#22C55E" />
                    <rect x="13" y="4" width="10" height="5" rx="2" fill="#FACC15" />
                    <rect x="12.5" y="14" width="11" height="2.4" rx="1.2" fill="#062E18" />
                    <rect x="12.5" y="19.5" width="7.5" height="2.4" rx="1.2" fill="#062E18" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">Feedback</span>
              </button>

              <button
                type="button"
                onClick={() => setSheet('announcement')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#FB7185]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(251,113,133,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <path d="M8 14.5H13.5L23.5 8.5V25.5L13.5 19.5H8C6.9 19.5 6 18.6 6 17.5V16.5C6 15.4 6.9 14.5 8 14.5Z" fill="#FB7185" />
                    <path d="M23.5 12.5C26 13.5 27.5 15.2 27.5 17C27.5 18.8 26 20.5 23.5 21.5V12.5Z" fill="#FFD13B" />
                    <rect x="10.5" y="19.5" width="4" height="8" rx="1.8" fill="#F43F5E" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">
                  Announcement
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/customer-service')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#A855F7]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(168,85,247,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <path
                      d="M18 5C10.8 5 5 10.4 5 17C5 23.6 10.8 29 18 29H27.5C28.8 29 29.8 27.9 29.5 26.6L28.7 23.1C30.1 21.3 31 19.2 31 17C31 10.4 25.2 5 18 5Z"
                      fill="#A855F7"
                    />
                    <circle cx="18" cy="17.2" r="8.2" fill="#F3E8FF" />
                    <circle cx="15" cy="16.5" r="1.4" fill="#3B0764" />
                    <circle cx="21" cy="16.5" r="1.4" fill="#3B0764" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">
                  Customer Service
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSheet('guide')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#F59E0B]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(245,158,11,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <path d="M5 10C5 8.9 5.9 8 7 8H17.5V27H7C5.9 27 5 26.1 5 25V10Z" fill="#FEF3C7" />
                    <path d="M18.5 8H29C30.1 8 31 8.9 31 10V25C31 26.1 30.1 27 29 27H18.5V8Z" fill="#F59E0B" />
                    <rect x="8.5" y="13" width="5.5" height="2" rx="1" fill="#78350F" />
                    <rect x="8.5" y="17.5" width="5.5" height="2" rx="1" fill="#F97316" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">
                  Beginner&apos;s Guide
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSheet('about')}
                className="flex flex-col items-center gap-2 py-1 rounded-xl hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-[#080D29] border border-[#14B8A6]/40 flex items-center justify-center shadow-[0_2px_10px_rgba(20,184,166,0.22)]">
                  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                    <polygon points="18,5 30,11.5 18,18 6,11.5" fill="#99F6E4" />
                    <polygon points="6,12.5 17.5,18.8 17.5,31 6,24.5" fill="#14B8A6" />
                    <polygon points="30,12.5 18.5,18.8 18.5,31 30,24.5" fill="#6366F1" />
                    <polygon points="18,9.5 22,11.5 18,13.5 14,11.5" fill="#FFD13B" />
                  </svg>
                </span>
                <span className="text-[12px] font-medium text-[#C5D0F0] leading-tight">About us</span>
              </button>
            </div>
          </div>

          {/* Log out Pill */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 rounded-full border border-[#38BDF8]/60 bg-[#0C1338] text-[#60C5FF] text-[15px] font-medium inline-flex items-center justify-center gap-2.5 hover:bg-[#131E54] active:scale-[0.99] transition-all cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <path d="M12 4V11.5" stroke="#60C5FF" strokeWidth="1.8" strokeLinecap="round" />
                <path
                  d="M7.5 6.8C5.4 8.3 4 10.7 4 13.5C4 17.9 7.6 21.5 12 21.5C16.4 21.5 20 17.9 20 13.5C20 10.7 18.6 8.3 16.5 6.8"
                  stroke="#60C5FF"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <span>{language === 'bn' ? 'লগআউট' : 'Log out'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notification Sheet */}
      <ModalSheet open={sheet === 'notification'} onClose={() => setSheet(null)} title="Notifications">
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#131E54] p-3 border border-[#1D2C73]">
            <div className="font-bold text-[#38BDF8]">Welcome Bonus Credited</div>
            <p className="text-slate-300 mt-1">
              Your LOTTERY7 account is active. Enjoy WinGo, K3, 5D Win &amp; TRX Win lottery rounds.
            </p>
          </div>
          <div className="rounded-xl bg-[#131E54] p-3 border border-[#1D2C73]">
            <div className="font-bold text-white">Deposit Channel Upgrade</div>
            <p className="text-slate-300 mt-1">
              Nagad, bKash and USDT channels are operating normally with fast demo settlement.
            </p>
          </div>
          {notifCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setNotifCount(0);
                showToast('All notifications marked as read', 'success');
                setSheet(null);
              }}
              className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Mark All as Read
            </button>
          )}
        </div>
      </ModalSheet>

      {/* Gifts Sheet */}
      <ModalSheet open={sheet === 'gifts'} onClose={() => setSheet(null)} title="Gift Redemption">
        <div className="space-y-3 text-xs">
          <p className="text-slate-300">
            Enter a demo gift code below (try <span className="font-bold text-[#38BDF8]">L7GIFT</span>) or
            open the Activity page to claim daily attendance bonuses.
          </p>
          <input
            type="text"
            value={giftCode}
            onChange={(e) => setGiftCode(e.target.value)}
            placeholder="Enter gift code (e.g. L7GIFT)"
            className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] px-3 py-2.5 text-sm font-mono-num text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (!giftCode.trim()) {
                  showToast('Enter code L7GIFT first', 'error');
                  return;
                }
                if (claimDemoBonus(50, 'Gift Code Bonus')) {
                  setGiftCode('');
                  setSheet(null);
                }
              }}
              className="py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Redeem Gift
            </button>
            <button
              type="button"
              onClick={() => {
                setSheet(null);
                navigate('/activity');
              }}
              className="py-2.5 rounded-full border border-[#38BDF8]/60 text-[#60C5FF] font-bold cursor-pointer"
            >
              Activity Bonuses
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Top-Up Coupons Sheet */}
      <ModalSheet open={sheet === 'coupons'} onClose={() => setSheet(null)} title="My Top-Up Coupons">
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#131E54] border border-[#1D2C73] p-3.5 flex items-center justify-between">
            <div>
              <div className="text-sm font-extrabold text-[#38BDF8]">+5% Deposit Boost</div>
              <div className="text-slate-300 mt-0.5">Valid for Nagad &amp; bKash demo deposits</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSheet(null);
                navigate('/deposit');
              }}
              className="px-3.5 py-1.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
            >
              Use
            </button>
          </div>
          <div className="rounded-xl bg-[#131E54] border border-[#1D2C73] p-3.5 flex items-center justify-between">
            <div>
              <div className="text-sm font-extrabold text-white">+3% USDT Bonus</div>
              <div className="text-slate-300 mt-0.5">Valid for TRC20 demo deposits</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSheet(null);
                navigate('/deposit');
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#1C8AE6] text-white font-bold cursor-pointer"
            >
              Use
            </button>
          </div>
        </div>
      </ModalSheet>

      {/* Game Statistics Sheet */}
      <ModalSheet
        open={sheet === 'statistics'}
        onClose={() => setSheet(null)}
        title="Game History & Statistics"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#131E54] p-3">
              <div className="text-slate-400">Total Bets</div>
              <div className="text-base font-extrabold text-white font-mono-num mt-0.5">
                {totalBetCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#131E54] p-3">
              <div className="text-slate-400">Bet Amount</div>
              <div className="text-base font-extrabold text-[#38BDF8] font-mono-num mt-0.5">
                ৳{totalBetAmount.toFixed(0)}
              </div>
            </div>
            <div className="rounded-xl bg-[#131E54] p-3">
              <div className="text-slate-400">Won Payout</div>
              <div className="text-base font-extrabold text-[#16B964] font-mono-num mt-0.5">
                ৳{totalWinAmount.toFixed(0)}
              </div>
            </div>
          </div>

          <div className="divide-y divide-white/10 max-h-52 overflow-y-auto">
            {bets.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                No game rounds played yet in this session.
              </div>
            ) : (
              bets.slice(0, 10).map((b) => (
                <div key={b.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">
                      WinGo {b.mode} · {b.selection}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-num">{b.period}</div>
                  </div>
                  <div className="text-right font-mono-num font-bold">
                    <div className={b.status === 'Won' ? 'text-[#25C16F]' : 'text-slate-200'}>
                      {b.status === 'Won' ? `+৳${b.payout.toFixed(2)}` : `৳${b.amount.toFixed(2)}`}
                    </div>
                    <div className="text-[10px] text-slate-400">{b.status}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </ModalSheet>

      {/* Transaction History Sheet */}
      <ModalSheet
        open={sheet === 'transactions'}
        onClose={() => setSheet(null)}
        title="My Transaction History"
      >
        <div className="divide-y divide-white/10 max-h-72 overflow-y-auto text-xs">
          {transactions.map((tx) => (
            <div key={tx.id} className="py-2.5 flex items-center justify-between">
              <div>
                <div className="font-bold text-white">
                  {tx.type} · {tx.method}
                </div>
                <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
              </div>
              <div className="font-mono-num font-bold text-[#38BDF8]">৳{tx.amount.toFixed(2)}</div>
            </div>
          ))}
        </div>
      </ModalSheet>

      {/* Deposit History Sheet */}
      <ModalSheet
        open={sheet === 'depositHistory'}
        onClose={() => setSheet(null)}
        title="My Deposit History"
      >
        <div className="space-y-3 text-xs">
          <div className="divide-y divide-white/10 max-h-60 overflow-y-auto">
            {depositHistory.map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">
                    {tx.method} {tx.channel ? `· ${tx.channel}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                </div>
                <div className="font-mono-num font-bold text-[#25C16F]">+৳{tx.amount.toFixed(2)}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              navigate('/deposit');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
          >
            Go to Deposit
          </button>
        </div>
      </ModalSheet>

      {/* Withdraw History Sheet */}
      <ModalSheet
        open={sheet === 'withdrawHistory'}
        onClose={() => setSheet(null)}
        title="My Withdraw History"
      >
        <div className="space-y-3 text-xs">
          <div className="divide-y divide-white/10 max-h-60 overflow-y-auto">
            {withdrawHistory.map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">
                    {tx.method} {tx.channel ? `· ${tx.channel}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                </div>
                <div className="font-mono-num font-bold text-[#60C5FF]">-৳{tx.amount.toFixed(2)}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              navigate('/withdraw');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
          >
            Go to Withdraw
          </button>
        </div>
      </ModalSheet>

      {/* Language Sheet */}
      <ModalSheet open={sheet === 'language'} onClose={() => setSheet(null)} title="Select Language">
        <div className="space-y-2">
          {[
            { code: 'en' as const, label: 'English' },
            { code: 'bn' as const, label: 'বাংলা (Bengali)' },
          ].map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                setLanguage(lang.code);
                setSheet(null);
                showToast(`Language switched to ${lang.label}`, 'success');
              }}
              className={`w-full px-4 py-3 rounded-xl text-left text-sm font-bold flex items-center justify-between cursor-pointer ${
                language === lang.code
                  ? 'coral-gradient text-white'
                  : 'bg-[#131E54] text-slate-200'
              }`}
            >
              <span>{lang.label}</span>
              {language === lang.code && <span>✓</span>}
            </button>
          ))}
        </div>
      </ModalSheet>

      {/* Settings Sheet */}
      <ModalSheet open={sheet === 'settings'} onClose={() => setSheet(null)} title="Settings">
        <div className="space-y-2.5 text-xs text-slate-300">
          <button
            type="button"
            onClick={() => setSheet('security')}
            className="w-full flex items-center justify-between py-2.5 px-3 rounded-xl bg-[#131E54] cursor-pointer"
          >
            <span className="font-bold text-white">Account Security</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
          <button
            type="button"
            onClick={() => setSheet('payment')}
            className="w-full flex items-center justify-between py-2.5 px-3 rounded-xl bg-[#131E54] cursor-pointer"
          >
            <span className="font-bold text-white">Payment Methods (bKash Demo)</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
          <div className="flex items-center justify-between py-2 px-3">
            <span>Demo Sound &amp; Haptics</span>
            <span className="font-bold text-[#16B964]">Enabled</span>
          </div>
        </div>
      </ModalSheet>

      {/* Security Sheet */}
      <ModalSheet open={sheet === 'security'} onClose={() => setSheet(null)} title="Account Security">
        <div className="space-y-3 text-xs">
          <div className="flex justify-between py-2 border-b border-white/10">
            <span className="text-slate-400">Registered Phone</span>
            <span className="font-bold text-white font-mono-num">{user.phone}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-white/10">
            <span className="text-slate-400">Password Protection</span>
            <span className="font-bold text-[#16B964]">Active (Demo)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              navigate('/auth');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-bold cursor-pointer"
          >
            Register New Demo Account
          </button>
        </div>
      </ModalSheet>

      {/* Payment Methods Sheet */}
      <ModalSheet
        open={sheet === 'payment'}
        onClose={() => setSheet(null)}
        title="Payment Methods (Demo)"
      >
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-300">
            Bound bKash Number (Demo)
          </label>
          <input
            type="text"
            value={bkashInput}
            onChange={(e) => setBkashInput(e.target.value)}
            className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] px-3 py-2 text-sm font-mono-num text-white"
          />
          <button
            type="button"
            onClick={() => {
              setBoundBkash(bkashInput);
              setSheet(null);
              showToast('Demo bKash account updated.', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Save Demo Method
          </button>
        </div>
      </ModalSheet>

      {/* Feedback Sheet */}
      <ModalSheet open={sheet === 'feedback'} onClose={() => setSheet(null)} title="Feedback">
        <div className="space-y-3 text-xs">
          <textarea
            rows={4}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="Share your feedback or suggestions..."
            className="w-full rounded-xl bg-[#080D29] border border-[#1D2C73] p-3 text-sm text-white"
          />
          <button
            type="button"
            onClick={() => {
              setFeedbackText('');
              setSheet(null);
              showToast('Thank you! Feedback submitted (Demo).', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Submit Feedback
          </button>
        </div>
      </ModalSheet>

      {/* Announcement Sheet */}
      <ModalSheet
        open={sheet === 'announcement'}
        onClose={() => setSheet(null)}
        title="Platform Announcement"
      >
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <p className="font-bold text-white">LOTTERY7 Service Notice</p>
          <p>
            WinGo 30Sec, 1Min, 3Min, 5Min, K3, 5D Win and TRX Win rounds run continuously with RNG
            randomized outcomes in demo mode.
          </p>
          <button
            type="button"
            onClick={() => setSheet(null)}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </ModalSheet>

      {/* Customer Service Sheet */}
      <ModalSheet
        open={sheet === 'support'}
        onClose={() => setSheet(null)}
        title="24/7 Customer Service"
      >
        <div className="space-y-3 text-xs text-slate-300">
          <p>
            Need help with your demo wallet, WinGo rules, or VIP benefits? Our simulated support
            desk is ready.
          </p>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              showToast('Support ticket #L7-2026 opened (Demo).', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Start Live Support Chat
          </button>
        </div>
      </ModalSheet>

      {/* Beginner's Guide Sheet */}
      <ModalSheet open={sheet === 'guide'} onClose={() => setSheet(null)} title="Beginner's Guide">
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <p>
            <strong className="text-white">1. Choose Lottery Mode:</strong> Select WinGo, K3, 5D
            Win or TRX Win and pick a round timer (30s / 1m / 3m / 5m).
          </p>
          <p>
            <strong className="text-white">2. Select Prediction:</strong> Predict Green/Red/Violet,
            a specific ball (0–9), or Big/Small before the 5-second lock.
          </p>
          <p>
            <strong className="text-white">3. Instant Result:</strong> Winning demo payouts
            credit automatically at countdown zero.
          </p>
        </div>
      </ModalSheet>

      {/* About Us Sheet */}
      <ModalSheet open={sheet === 'about'} onClose={() => setSheet(null)} title="About Us">
        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <p className="font-bold text-white">LOTTERY7 Interactive Demo Platform</p>
          <p>
            Designed for mobile-first lottery gameplay, instant demo balance simulation, VIP tier
            tracking, and daily activity rewards.
          </p>
          <p className="text-slate-400">Version 7.2.0 (Demo)</p>
        </div>
      </ModalSheet>
    </AppShell>
  );
};
