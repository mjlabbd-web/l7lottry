/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { AccountPage } from './pages/AccountPage';
import { ActivityAwardPage } from './pages/ActivityAwardPage';
import { ActivityPage } from './pages/ActivityPage';
import { AdminPage } from './pages/AdminPage';
import { AttendancePage } from './pages/AttendancePage';
import { AuthPage } from './pages/AuthPage';
import { CouponsPage } from './pages/CouponsPage';
import { CustomerServicePage } from './pages/CustomerServicePage';
import { DepositHistoryPage } from './pages/DepositHistoryPage';
import { DepositPage } from './pages/DepositPage';
import { FiveDPage } from './pages/FiveDPage';
import { GameStatisticsPage } from './pages/GameStatisticsPage';
import { GiftPage } from './pages/GiftPage';
import { HomePage } from './pages/HomePage';
import { K3Page } from './pages/K3Page';
import { L7CrashPage } from './pages/L7CrashPage';
import { LanguagePage } from './pages/LanguagePage';
import { LiveChatPage } from './pages/LiveChatPage';
import { NotificationPage } from './pages/NotificationPage';
import { PromotionPage } from './pages/PromotionPage';
import { RebatePage } from './pages/RebatePage';
import { RebateRatioPage } from './pages/RebateRatioPage';
import { SettingsCenterPage } from './pages/SettingsCenterPage';
import { TransactionHistoryPage } from './pages/TransactionHistoryPage';
import { SuperAcePage } from './pages/SuperAcePage';
import { SuperJackpotPage } from './pages/SuperJackpotPage';
import { TrxWinGoPage } from './pages/TrxWinGoPage';
import { VipPage } from './pages/VipPage';
import { WalletPage } from './pages/WalletPage';
import { WinGoPage } from './pages/WinGoPage';
import { WithdrawHistoryPage } from './pages/WithdrawHistoryPage';
import { WithdrawPage } from './pages/WithdrawPage';
import { BankCardPage } from './pages/BankCardPage';

const AppRouterInner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    authReady,
    impersonatedByAdmin,
    siteSettings,
    exitImpersonation,
    logoutUser,
  } = usePlatform();

  const isAdminRoute = location.pathname.startsWith('/admin');
  const isAuthRoute = location.pathname.startsWith('/auth');

  // Capture outer query-string referral links (e.g. https://site.com/?invite=ABC) and jump straight to Registration
  useEffect(() => {
    if (isAdminRoute) return;
    if (typeof window !== 'undefined' && window.location.search) {
      const outer = new URLSearchParams(window.location.search);
      const code = outer.get('invite') || outer.get('ref') || outer.get('code');
      if (code && !isAuthRoute) {
        navigate(`/auth?tab=register&invite=${encodeURIComponent(code)}`, { replace: true });
      }
    }
  }, [isAdminRoute, isAuthRoute, navigate]);

  // Anti-copy protection across user panel (Admin panel allows full text selection & copy)
  useEffect(() => {
    document.body.classList.toggle('admin-copy-enabled', isAdminRoute);
    if (isAdminRoute) {
      return () => {
        document.body.classList.remove('admin-copy-enabled');
      };
    }

    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const prevent = (e: Event) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    document.addEventListener('copy', prevent);
    document.addEventListener('cut', prevent);
    document.addEventListener('contextmenu', prevent);
    document.addEventListener('dragstart', prevent);
    return () => {
      document.body.classList.remove('admin-copy-enabled');
      document.removeEventListener('copy', prevent);
      document.removeEventListener('cut', prevent);
      document.removeEventListener('contextmenu', prevent);
      document.removeEventListener('dragstart', prevent);
    };
  }, [isAdminRoute]);

  // Wait briefly for initial session check
  if (!authReady && !isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#060A1F] flex items-center justify-center text-sky-300 text-sm font-bold">
        Loading...
      </div>
    );
  }

  // Maintenance mode screen (Admin route stays always accessible!)
  if (siteSettings.maintenanceMode && !isAdminRoute && !impersonatedByAdmin) {
    return (
      <div className="min-h-screen bg-[#060A1F] text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-3xl bg-[#0C1338] border border-amber-400/40 p-6 space-y-3 shadow-2xl">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/20 flex items-center justify-center">
            <Wrench className="w-7 h-7 text-amber-300" />
          </div>
          <h1 className="text-lg font-extrabold">{siteSettings.siteName} Maintenance</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {siteSettings.maintenanceMessage}
          </p>
        </div>
      </div>
    );
  }

  // Banned user gate (Admin impersonation can still inspect)
  if (user?.isBanned && !isAdminRoute && !impersonatedByAdmin) {
    return (
      <div className="min-h-screen bg-[#060A1F] text-white flex items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-3xl bg-[#0C1338] border border-rose-500/50 p-6 space-y-3 shadow-2xl">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/20 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-rose-400" />
          </div>
          <h1 className="text-lg font-extrabold text-rose-200">Account Suspended</h1>
          <p className="text-xs text-slate-300">
            {user.banReason || 'Your account has been banned by the administrator.'}
          </p>
          <button
            type="button"
            onClick={() => {
              void logoutUser().then(() => navigate('/auth?tab=register', { replace: true }));
            }}
            className="w-full py-2.5 rounded-full bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // No demo account fallback: visitors without a registered session land straight on Registration page
  if (!user && !isAdminRoute && !isAuthRoute) {
    const query = location.search ? location.search : '';
    const hasInvite =
      query.includes('invite=') || query.includes('ref=') || query.includes('code=');
    return (
      <Navigate
        to={hasInvite ? `/auth${query.includes('tab=') ? query : `?tab=register&${query.slice(1)}`}` : '/auth?tab=register'}
        replace
      />
    );
  }

  return (
    <>
      {impersonatedByAdmin && !isAdminRoute && (
        <div className="sticky top-0 z-50 bg-gradient-to-r from-[#2563EB] to-[#0891B2] text-white px-3 py-1.5 flex items-center justify-between text-[11px] font-bold shadow-lg">
          <span className="inline-flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            Admin View: {user?.username} (ID: {user?.id})
          </span>
          <button
            type="button"
            onClick={() => {
              void exitImpersonation().then(() => navigate('/admin'));
            }}
            className="shrink-0 ml-2 px-2.5 py-0.5 rounded-full bg-white text-slate-900 font-extrabold cursor-pointer"
          >
            Exit to Admin
          </button>
        </div>
      )}

      <Routes>
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/wingo" element={<WinGoPage />} />
        <Route path="/k3" element={<K3Page />} />
        <Route path="/5d" element={<FiveDPage />} />
        <Route path="/trx" element={<TrxWinGoPage />} />
        <Route path="/l7crash" element={<L7CrashPage />} />
        <Route path="/super-ace" element={<SuperAcePage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/gift" element={<GiftPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/promotion" element={<PromotionPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/deposit" element={<DepositPage />} />
        <Route path="/withdraw" element={<WithdrawPage />} />
        <Route path="/bank-card" element={<BankCardPage />} />
        <Route path="/vip" element={<VipPage />} />
        <Route path="/customer-service" element={<CustomerServicePage />} />
        <Route path="/livechat" element={<LiveChatPage />} />
        <Route path="/language" element={<LanguagePage />} />
        <Route path="/game-statistics" element={<GameStatisticsPage />} />
        <Route path="/coupons" element={<CouponsPage />} />
        <Route path="/deposit-history" element={<DepositHistoryPage />} />
        <Route path="/withdraw-history" element={<WithdrawHistoryPage />} />
        <Route path="/activity-award" element={<ActivityAwardPage />} />
        <Route path="/super-jackpot" element={<SuperJackpotPage />} />
        <Route path="/rebate" element={<RebatePage />} />
        <Route path="/rebate-ratio" element={<RebateRatioPage />} />
        <Route path="/transaction-history" element={<TransactionHistoryPage />} />
        <Route path="/settings" element={<SettingsCenterPage />} />
        <Route path="/notifications" element={<NotificationPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to={user ? '/' : '/auth?tab=register'} replace />} />
      </Routes>
    </>
  );
};

export default function App() {
  return (
    <div>
      <PlatformProvider>
        <HashRouter>
          <AppRouterInner />
        </HashRouter>
      </PlatformProvider>
    </div>
  );
}
