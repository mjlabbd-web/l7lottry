import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Mail, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { TransactionType } from '../types/platform';

interface NotificationItem {
  id: string;
  tab: 'Notification' | 'Information';
  title: string;
  time: string;
  body: string;
  amount?: string;
}

const INFO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'i1',
    tab: 'Information',
    title: 'LOTTERY7 Platform Notice',
    time: '2026-12-11 12:00:00',
    body: 'Welcome to LOTTERY7! Make a deposit first to unlock daily attendance rewards, gift codes, and WinGo lottery rounds.',
  },
];

function parseNotifTime(ts: string): number {
  if (!ts) return 0;
  const iso = ts.includes('T') ? ts : ts.replace(' ', 'T');
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function loadDismissedIds(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const NotificationPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, transactions, showToast } = usePlatform();

  const storageKey = user?.id ? `l7_dismissed_notifs_${user.id}` : 'l7_dismissed_notifs_guest';
  const [tab, setTab] = useState<'Notification' | 'Information'>('Notification');
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => loadDismissedIds(storageKey));

  useEffect(() => {
    setDismissedIds(loadDismissedIds(storageKey));
  }, [storageKey]);

  const realNotifications = useMemo<NotificationItem[]>(() => {
    if (!user) return [];

    const derived: NotificationItem[] = [];
    for (const tx of transactions) {
      if (tx.type !== TransactionType.DEPOSIT && tx.type !== TransactionType.WITHDRAW) {
        continue;
      }

      const rawStatus = String(tx.status || '').toLowerCase();
      const isPending = rawStatus.includes('pending');
      const isRejected = rawStatus.includes('reject') || rawStatus.includes('fail');
      const statusKey = isPending ? 'pending' : isRejected ? 'rejected' : 'completed';

      const amt = Number(
        tx.type === TransactionType.DEPOSIT && tx.receivedAmount != null
          ? tx.receivedAmount
          : tx.amount
      );
      const formattedAmt = Number.isFinite(amt) ? `৳${amt.toFixed(2)}` : undefined;
      const remark = tx.remark ? tx.remark.trim() : '';

      if (tx.type === TransactionType.DEPOSIT) {
        if (isPending) {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Apply for recharge',
            time: tx.timestamp,
            body: 'Your recharge request has been submitted and is pending review. ',
            amount: formattedAmt,
          });
        } else if (isRejected) {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Recharge request rejected',
            time: tx.timestamp,
            body: `Your recharge request could not be approved.${remark ? ` Reason: ${remark}` : ''} `,
            amount: formattedAmt,
          });
        } else {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Recharge Arrival Notification',
            time: tx.timestamp,
            body: 'Your account has arrived ',
            amount: formattedAmt,
          });
        }
      } else {
        if (isPending) {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Apply for withdrawal',
            time: tx.timestamp,
            body: 'Your withdrawal request has been sent. ',
            amount: formattedAmt,
          });
        } else if (isRejected) {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Withdrawal request rejected',
            time: tx.timestamp,
            body: `Your withdrawal request was rejected and the amount has been refunded.${remark ? ` Reason: ${remark}` : ''} `,
            amount: formattedAmt,
          });
        } else {
          derived.push({
            id: `tx-${tx.id}-${statusKey}`,
            tab: 'Notification',
            title: 'Notification of cash withdrawal',
            time: tx.timestamp,
            body: 'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays. ',
            amount: formattedAmt,
          });
        }
      }
    }

    derived.sort((a, b) => parseNotifTime(b.time) - parseNotifTime(a.time));
    return derived;
  }, [user, transactions]);

  const dismissedSet = useMemo(() => new Set(dismissedIds), [dismissedIds]);

  const visibleItems = (tab === 'Notification' ? realNotifications : INFO_NOTIFICATIONS).filter(
    (it) => !dismissedSet.has(it.id)
  );

  const handleDelete = (id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    showToast('Notification deleted', 'info');
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8">
      <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012]">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-medium text-white">Notification</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-3 space-y-3">
        {/* Top 2-Tab Bar */}
        <div className="rounded-xl bg-white border border-slate-200 p-1 grid grid-cols-2 shadow-sm">
          {(['Notification', 'Information'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`py-2 rounded-lg text-[14.5px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'l7-cta-gradient text-white font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-[#061852]'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        {/* Message Cards */}
        {visibleItems.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 p-10 text-center space-y-2 shadow-sm">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No notifications"
              className="w-44 mx-auto object-contain opacity-80"
            />
            <div className="text-xs text-slate-500">No messages</div>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#061852] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <div className="text-[15.5px] font-bold text-[#061852] truncate">
                      {item.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete notification"
                    className="p-1 text-[#E60012] hover:bg-rose-50 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-[12.5px] text-slate-500 font-mono-num">{item.time}</div>

                <p className="text-[13.5px] text-slate-600 leading-snug pt-0.5">
                  {item.body}
                  {item.amount && (
                    <span className="font-mono-num font-semibold text-[#059669]">
                      {item.amount}
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
