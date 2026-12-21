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

/* User's Exact Cropped 3D Glossy Bottom Nav Icons from screenshots */
const DockHomeIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_home.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-8 h-8 rounded-lg object-cover drop-shadow-[0_2px_6px_rgba(30,144,255,0.45)]"
  />
);

const DockActivityIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_activity.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-8 h-8 rounded-lg object-cover drop-shadow-[0_2px_6px_rgba(30,144,255,0.45)]"
  />
);

const DockPromotionOrb: React.FC = () => (
  <img
    src="/assets/icons/nav_promotion.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-full h-full rounded-full object-cover"
  />
);

const DockWalletIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_wallet.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-8 h-8 rounded-lg object-cover drop-shadow-[0_2px_6px_rgba(30,144,255,0.45)]"
  />
);

const DockAccountIcon: React.FC = () => (
  <img
    src="/assets/icons/nav_account.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-8 h-8 rounded-lg object-cover drop-shadow-[0_2px_6px_rgba(30,144,255,0.45)]"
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

      {/* Fixed Crisp White + Navy + Red Bottom Navigation Bar (Mobile / Tablet) */}
      <nav
        aria-label="Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[66px] bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(6,24,82,0.08)]"
      >
        {/* Top subtle navy-red accent line */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#061852] via-[#E60012] to-[#061852] opacity-85"
          aria-hidden="true"
        />

        <div className="max-w-md mx-auto h-full grid grid-cols-5 items-center px-1 relative">
          {navItems.map((item) => {
            if (item.isCenter) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="flex flex-col items-center justify-center -mt-4 cursor-pointer relative"
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`w-[58px] h-[58px] rounded-full overflow-hidden bg-gradient-to-b from-[#FF2A3D] via-[#E60012] to-[#061852] flex items-center justify-center text-white border-[3px] border-white shadow-[0_6px_18px_rgba(230,0,18,0.38)] transition-transform ${
                          isActive ? 'scale-105' : ''
                        }`}
                      >
                        <DockPromotionOrb />
                      </span>
                      <span
                        className={`text-[11px] font-bold mt-0.5 leading-tight ${
                          isActive ? 'text-[#E60012]' : 'text-[#0B1F5C]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className="flex flex-col items-center justify-center h-full min-h-[44px]"
              >
                {({ isActive }) => (
                  <>
                    <span className={`transition-transform ${isActive ? 'scale-105' : 'opacity-90'}`}>
                      {item.dockIcon}
                    </span>
                    <span
                      className={`text-[11px] font-bold mt-0.5 leading-tight ${
                        isActive ? 'text-[#E60012]' : 'text-[#0B1F5C]/80'
                      }`}
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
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
