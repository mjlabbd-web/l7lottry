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
} from 'lucide-react';
import { BrandLogo } from './BrandIllustrations';
import { usePlatform } from '../context/PlatformContext';
import { ModalSheet } from './ModalSheet';

interface AppShellProps {
  children: React.ReactNode;
  showBack?: boolean;
  headerTitle?: string;
  headerRight?: React.ReactNode;
  hideTopActions?: boolean;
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
}) => {
  const navigate = useNavigate();
  const { user, balance, showToast } = usePlatform();
  const [notifOpen, setNotifOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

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

              {!hideTopActions && (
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
              )}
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

      {/* Download Sheet */}
      <ModalSheet open={downloadOpen} onClose={() => setDownloadOpen(false)} title="LOTTERY7 Mobile Web App" tone="light">
        <div className="space-y-3 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl coral-gradient flex items-center justify-center text-white shadow-md">
            <Download className="w-7 h-7" />
          </div>
          <p className="text-sm font-bold text-[#0B1F5C]">Add LOTTERY7 to Desktop / Home</p>
          <p className="text-xs text-slate-600">
            Install LOTTERY7 for fast access to WinGo, K3, 5D Win, TRX Win, and Wallet.
          </p>
          <button
            type="button"
            onClick={() => {
              setDownloadOpen(false);
              showToast('LOTTERY7 shortcut ready! Use browser menu -> Add to Home Screen.', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-semibold cursor-pointer"
          >
            Add to Desktop
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
