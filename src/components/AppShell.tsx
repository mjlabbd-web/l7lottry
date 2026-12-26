import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Crown,
  Download,
  Gamepad2,
  Gift,
  Headphones,
  Home,
  Bell,
  User,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  LogIn,
  Share,
} from 'lucide-react';
import { BrandLogo } from './BrandIllustrations';
import { usePlatform } from '../context/PlatformContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalSheet } from './ModalSheet';

interface AppShellProps {
  children: React.ReactNode;
  showBack?: boolean;
  headerTitle?: string;
  headerRight?: React.ReactNode;
  hideTopActions?: boolean;
  showAppDownload?: boolean;
}

/* User's Exact Cropped 3D Glossy Bottom Nav Icons from provided design */
const DockHomeIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_home_v2.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-9 h-9 object-contain drop-shadow-[0_2px_5px_rgba(0,60,180,0.3)]"
  />
);

const DockActivityIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_activity_v2.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-9 h-9 object-contain drop-shadow-[0_2px_5px_rgba(0,60,180,0.3)]"
  />
);

const DockPromotionOrb: React.FC = () => (
  <img
    src="/assets/icons/nav_promotion_v2.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-full h-full rounded-full object-cover"
  />
);

const DockWalletIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_wallet_v2.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-9 h-9 object-contain drop-shadow-[0_2px_5px_rgba(0,60,180,0.3)]"
  />
);

const DockAccountIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_account_v2.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-9 h-9 object-contain drop-shadow-[0_2px_5px_rgba(0,60,180,0.3)]"
  />
);

export const AppShell: React.FC<AppShellProps> = ({
  children,
  showBack = false,
  headerTitle,
  headerRight,
  hideTopActions = false,
  showAppDownload = false,
}) => {
  const navigate = useNavigate();
  const { user, balance, showToast } = usePlatform();
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isInAppBrowser,
    install,
    waitForPrompt,
    openInChromeAndroid,
  } = usePWAInstall();
  const [notifOpen, setNotifOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [dlPhase, setDlPhase] = useState<'downloading' | 'ready' | 'installed'>('downloading');
  const [dlProgress, setDlProgress] = useState(0);
  const [promptReadyNow, setPromptReadyNow] = useState(false);
  const dlTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (dlTimerRef.current) window.clearInterval(dlTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (isInstallable) setPromptReadyNow(true);
  }, [isInstallable]);

  const triggerNativeInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      setDownloadOpen(true);
      setDlPhase('installed');
      setDlProgress(100);
      showToast('App installed! Open a9pay from your home screen.', 'success');
      window.setTimeout(() => setDownloadOpen(false), 1600);
      return true;
    }
    if (outcome === 'dismissed') {
      setDownloadOpen(false);
      return true;
    }
    return false;
  };

  const handleCopyInstallLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link copied! Open it in Chrome to install.', 'success');
    } catch {
      showToast('Open this website in Chrome to install.', 'info');
    }
  };

  const handleAppDownloadClick = () => {
    if (dlTimerRef.current) {
      window.clearInterval(dlTimerRef.current);
      dlTimerRef.current = null;
    }

    // Best path: preserve user gesture and launch the real OS Install prompt IMMEDIATELY
    if (isInstallable) {
      void triggerNativeInstall();
      return;
    }

    setDownloadOpen(true);
    setDlPhase('downloading');
    setDlProgress(20);
    setPromptReadyNow(false);

    // Ensure SW & manifest are active so browsers fire beforeinstallprompt ASAP
    try {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      }
      void Promise.allSettled([
        fetch('/manifest.webmanifest', { cache: 'reload' }),
        fetch('/pwa-192x192.png'),
        fetch('/pwa-512x512.png'),
        fetch('/apple-touch-icon.png'),
      ]);
    } catch {
      // ignore prefetch errors
    }

    let pct = 20;
    dlTimerRef.current = window.setInterval(() => {
      pct = Math.min(95, pct + (pct < 70 ? 20 : 8));
      setDlProgress(pct);
    }, 180);

    void waitForPrompt(2800).then((promptEv) => {
      if (dlTimerRef.current) {
        window.clearInterval(dlTimerRef.current);
        dlTimerRef.current = null;
      }
      setDlProgress(100);
      setPromptReadyNow(Boolean(promptEv));
      setDlPhase('ready');
    });
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home, dockIcon: <DockHomeIcon /> },
    { to: '/activity', label: 'Activity', icon: Gift, dockIcon: <DockActivityIcon /> },
    { to: '/promotion', label: 'Promotion', isCenter: true },
    { to: '/wallet', label: 'Wallet', icon: Wallet, dockIcon: <DockWalletIcon /> },
    { to: '/account', label: 'Account', icon: User, dockIcon: <DockAccountIcon /> },
  ];

  const desktopExtraLinks = [
    { to: '/wingo', label: 'WinGo Lottery', icon: Gamepad2 },
    { to: '/deposit', label: 'Deposit Funds', icon: ArrowDownCircle },
    { to: '/withdraw', label: 'Withdraw', icon: ArrowUpCircle },
    { to: '/vip', label: 'VIP Club', icon: Crown },
    { to: '/customer-service', label: 'Customer Service', icon: Headphones },
  ];

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30 shadow-sm">
        <div className="coral-gradient px-5 py-5 flex items-center justify-between border-b-2 border-[#E60012]">
          <button type="button" onClick={() => navigate('/')} className="cursor-pointer">
            <BrandLogo variant="white" size="md" />
          </button>
        </div>

        {/* User Wallet Summary */}
        <div className="p-4 border-b border-slate-200">
          {user ? (
            <div className="rounded-xl bg-[#F3F6FB] p-3.5 space-y-2 border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0B1F5C] truncate">{user.username}</span>
                <span className="text-[11px] font-extrabold text-[#E60012]">VIP{user.vipLevel}</span>
              </div>
              <div className="text-xl font-extrabold text-[#061852] font-mono-num">
                ৳{balance.toFixed(2)}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/deposit')}
                  className="py-1.5 rounded-lg bg-[#E60012] text-white text-xs font-bold cursor-pointer hover:bg-[#c80010] transition-colors"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/withdraw')}
                  className="py-1.5 rounded-lg bg-[#061852] text-white text-xs font-bold cursor-pointer hover:bg-[#0b2478] transition-colors"
                >
                  Withdraw
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="w-full py-2.5 rounded-xl l7-cta-gradient text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              Login / Register
            </button>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-1 text-[11px] font-bold text-slate-400">Main Menu</div>
          {navItems.map((item) => {
            const Icon = item.icon || Crown;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#061852]/8 text-[#E60012]'
                      : 'text-[#0B1F5C]/80 hover:bg-slate-100 hover:text-[#061852]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="px-3 pt-4 pb-1 text-[11px] font-bold text-slate-400">Games &amp; Wallet</div>
          {desktopExtraLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#061852]/8 text-[#E60012]'
                      : 'text-[#0B1F5C]/80 hover:bg-slate-100 hover:text-[#061852]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-[11px] font-medium text-slate-500">
          LOTTERY7 Official
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-24 lg:pb-8">
        {/* Top Header */}
        {headerTitle ? (
          <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012] shadow-sm">
            <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="l7-back-btn"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
              </button>
              <h1 className="text-[16px] font-semibold text-white tracking-wide">{headerTitle}</h1>
              {headerRight ? (
                <div className="flex items-center justify-end">{headerRight}</div>
              ) : (
                <span className="w-[38px]" aria-hidden="true" />
              )}
            </div>
          </header>
        ) : (
          <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012] shadow-sm">
            <div className="max-w-4xl mx-auto h-[54px] px-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {showBack ? (
                  <button
                    type="button"
                    onClick={() => navigate(-1)}
                    aria-label="Go back"
                    className="l7-back-btn"
                  >
                    <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex items-center cursor-pointer"
                >
                  <BrandLogo variant="white" size="sm" />
                </button>
              </div>

              {!hideTopActions ? (
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => navigate(user ? '/vip' : '/auth')}
                    className="mr-1 px-2.5 py-1 flex items-center gap-1 rounded-full bg-white/18 border border-white/15 text-[11px] font-bold hover:bg-white/25 transition-colors cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#FFD13B]" />
                    <span>{user ? `VIP${user.vipLevel}` : 'VIP2'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/notifications')}
                    aria-label="Notifications"
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Bell className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/customer-service')}
                    aria-label="Customer Service"
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Headphones className="w-[18px] h-[18px]" />
                  </button>
                </div>
              ) : showAppDownload ? (
                <button
                  type="button"
                  onClick={handleAppDownloadClick}
                  aria-label="App Download"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#FF2E43] via-[#E60012] to-[#B80012] border-2 border-[#FFD13B] px-3.5 py-1.5 text-[12px] font-black text-white tracking-tight shadow-[0_0_12px_rgba(255,209,59,0.55),0_2px_8px_rgba(0,0,0,0.35)] hover:brightness-110 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                >
                  <span className="w-5 h-5 rounded-full bg-[#FFD13B] text-[#061852] flex items-center justify-center shrink-0 shadow-xs">
                    <Download className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                  <span>{isInstalled ? 'Get App' : 'App Download'}</span>
                </button>
              ) : null}
            </div>
          </header>
        )}

        {/* Page Container */}
        <main className="flex-1 w-full max-w-4xl mx-auto">{children}</main>
      </div>

      {/* Fixed Floating Gold-Bordered Bottom Navigation Bar (Mobile / Tablet) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-1.5 left-1.5 right-1.5 z-40 pointer-events-none"
      >
        <div className="max-w-md mx-auto relative pointer-events-auto">
          {/* Glowing royal blue top trim line matching reference */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 -top-[3px] h-[2px] rounded-full bg-gradient-to-r from-[#0057FF]/0 via-[#0057FF] to-[#0057FF]/0 opacity-85"
          />

          <div className="l7-bottom-pill h-[66px] rounded-[34px] grid grid-cols-5 items-center px-1 relative">
            {navItems.map((item, idx) => {
              if (item.isCenter) {
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="flex flex-col items-center justify-end h-full pb-1 -mt-5 cursor-pointer relative z-10"
                  >
                    {({ isActive }) => (
                      <div className="relative flex flex-col items-center">
                        {/* Gold Crown above Promotion Orb */}
                        <svg
                          viewBox="0 0 40 22"
                          aria-hidden="true"
                          className="w-7 h-4 -mb-1.5 z-20 drop-shadow-[0_2px_3px_rgba(180,100,0,0.45)]"
                        >
                          <defs>
                            <linearGradient id="navCrownGold" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#FFF29A" />
                              <stop offset="55%" stopColor="#FFBA14" />
                              <stop offset="100%" stopColor="#C97900" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M4 18 L2 6 L12 12 L20 3 L28 12 L38 6 L36 18 Z"
                            fill="url(#navCrownGold)"
                            stroke="#9E5E00"
                            strokeWidth="1.2"
                            strokeLinejoin="round"
                          />
                          <circle cx="2" cy="5.5" r="2" fill="#FFE866" stroke="#9E5E00" strokeWidth="0.9" />
                          <circle cx="20" cy="2.8" r="2.2" fill="#FFE866" stroke="#9E5E00" strokeWidth="0.9" />
                          <circle cx="38" cy="5.5" r="2" fill="#FFE866" stroke="#9E5E00" strokeWidth="0.9" />
                        </svg>
                        <span
                          className={`w-[58px] h-[58px] rounded-full overflow-hidden flex items-center justify-center shadow-[0_4px_14px_rgba(0,60,180,0.38)] transition-transform ${
                            isActive ? 'scale-105' : ''
                          }`}
                        >
                          <DockPromotionOrb />
                        </span>
                        {/* Golden Ribbon Banner for Promotion label */}
                        <span className="l7-promo-ribbon -mt-2.5 z-20 px-2.5 py-[2px] rounded-[5px] text-[10.5px] font-extrabold text-[#061852] leading-tight whitespace-nowrap tracking-tight">
                          {item.label}
                        </span>
                      </div>
                    )}
                  </NavLink>
                );
              }

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className="relative flex flex-col items-center justify-center h-full min-h-[44px]"
                >
                  {({ isActive }) => (
                    <>
                      {/* Subtle divider line matching reference */}
                      {idx === 1 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-0 top-3.5 bottom-3.5 w-px bg-slate-300/65"
                        />
                      )}
                      {idx === 3 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-0 top-3.5 bottom-3.5 w-px bg-slate-300/65"
                        />
                      )}
                      <span className={`transition-transform ${isActive ? 'scale-105' : ''}`}>
                        {item.dockIcon}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold leading-tight mt-[1px] ${
                          isActive ? 'text-[#E60012]' : 'text-[#061852]'
                        }`}
                      >
                        {item.label}
                      </span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="mt-[1px] w-7 h-[2.5px] rounded-full bg-[#FF1226]"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Notifications Sheet */}
      <ModalSheet open={notifOpen} onClose={() => setNotifOpen(false)} title="Notifications" tone="light">
        <div className="space-y-3">
          <div className="rounded-xl bg-[#F3F6FB] p-3.5 border border-slate-200">
            <p className="text-xs font-bold text-[#E60012]">Welcome Bonus Active</p>
            <p className="text-xs text-slate-600 mt-1">
              Register with your phone number &amp; password to unlock first deposit bonus rewards.
            </p>
          </div>
          <div className="rounded-xl bg-[#F3F6FB] p-3.5 border border-slate-200">
            <p className="text-xs font-bold text-[#0B1F5C]">VIP Monthly Settlement</p>
            <p className="text-xs text-slate-600 mt-1">
              VIP level rewards are settled at 2:00 am on the 1st of every month.
            </p>
          </div>
        </div>
      </ModalSheet>

      {/* App Download / Auto-Install Sheet */}
      <ModalSheet
        open={downloadOpen}
        onClose={() => {
          if (dlTimerRef.current) {
            window.clearInterval(dlTimerRef.current);
            dlTimerRef.current = null;
          }
          setDownloadOpen(false);
        }}
        title="a9pay App Download"
        tone="light"
      >
        <div className="space-y-4 text-center">
          <div className="relative mx-auto w-16 h-16">
            <img
              src="/pwa-192x192.png"
              alt="a9pay App Icon"
              className="w-16 h-16 rounded-2xl shadow-md border-2 border-[#FFD13B] object-cover"
            />
            {dlPhase === 'downloading' && (
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#E60012] border-2 border-white text-white flex items-center justify-center shadow-sm">
                <Download className="w-3 h-3 animate-bounce" />
              </span>
            )}
          </div>

          {dlPhase === 'downloading' && (
            <div className="space-y-2.5">
              <div className="text-sm font-extrabold text-[#061852]">
                Downloading a9pay App... {dlProgress}%
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF1A2D] via-[#E60012] to-[#061852] transition-all duration-150"
                  style={{ width: `${dlProgress}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                Preparing verified app package for your device...
              </p>
            </div>
          )}

          {dlPhase === 'installed' && (
            <div className="space-y-2">
              <div className="text-sm font-extrabold text-emerald-600">
                App Installed Successfully!
              </div>
              <p className="text-xs text-slate-600">
                Open <strong>a9pay</strong> directly from your phone home screen.
              </p>
            </div>
          )}

          {dlPhase === 'ready' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-[#061852]">
                  {isInstallable || promptReadyNow
                    ? 'Ready to Install'
                    : isIOS
                      ? 'Add to iPhone Home Screen'
                      : isInAppBrowser && isAndroid
                        ? 'Open in Chrome to Install'
                        : 'Install a9pay App'}
                </div>
                <p className="text-xs text-slate-600">
                  {isInstallable || promptReadyNow
                    ? 'Tap Install App below to open the official install dialog.'
                    : 'Install directly onto your home screen with zero warnings.'}
                </p>
              </div>

              {isInstallable || promptReadyNow ? (
                <button
                  type="button"
                  onClick={() => void triggerNativeInstall()}
                  className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md active:scale-95 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#FFD13B]" />
                  <span>Install App</span>
                </button>
              ) : isIOS ? (
                <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 text-left text-xs text-[#0B1F5C] space-y-1.5">
                  <div className="flex items-center gap-2 font-bold">
                    <Share className="w-4 h-4 text-[#E60012] shrink-0" />
                    <span>Install on iPhone / iPad (Safari):</span>
                  </div>
                  <p className="text-slate-600">
                    1. Tap the <strong>Share</strong> icon in Safari.<br />
                    2. Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.
                  </p>
                </div>
              ) : isInAppBrowser && isAndroid ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 text-left text-xs text-[#0B1F5C] space-y-1.5">
                    <p className="text-slate-600">
                      This in-app browser blocks direct installs. Tap below to open in Chrome and install immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openInChromeAndroid}
                    className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md active:scale-95 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#FFD13B]" />
                    <span>Open in Chrome &amp; Install</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyInstallLink()}
                    className="w-full py-2 rounded-full bg-slate-100 text-[#061852] text-xs font-bold hover:bg-slate-200 cursor-pointer"
                  >
                    Copy Website Link
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 p-3 text-left text-xs text-[#0B1F5C] space-y-1.5">
                    <div className="flex items-center gap-2 font-bold">
                      <Download className="w-4 h-4 text-[#E60012] shrink-0" />
                      <span>Direct Install in Browser:</span>
                    </div>
                    <p className="text-slate-600">
                      1. Tap browser menu (<strong>⋮</strong>) at the top right.<br />
                      2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> → <strong>Install</strong>.
                    </p>
                  </div>
                  {isAndroid && (
                    <button
                      type="button"
                      onClick={openInChromeAndroid}
                      className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md active:scale-95 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#FFD13B]" />
                      <span>Open in Chrome</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (dlTimerRef.current) {
                window.clearInterval(dlTimerRef.current);
                dlTimerRef.current = null;
              }
              setDownloadOpen(false);
            }}
            className="w-full py-2 rounded-full bg-slate-100 text-[#061852] text-xs font-bold hover:bg-slate-200 cursor-pointer"
          >
            Close
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
