import React, { useState } from 'react';
import { ChevronLeft, Mail, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';

interface NotificationItem {
  id: string;
  tab: 'Notification' | 'Information';
  title: string;
  time: string;
  body: string;
  amount?: string;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    tab: 'Notification',
    title: 'Notification of cash withdrawal',
    time: '2026-12-11 23:14:23',
    body: 'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays',
  },
  {
    id: 'n2',
    tab: 'Notification',
    title: 'Apply for withdrawal',
    time: '2026-12-11 23:03:08',
    body: 'Your withdrawal request has been sent',
  },
  {
    id: 'n3',
    tab: 'Notification',
    title: '"Daily Reward" reward to claim 🎁',
    time: '2026-12-11 22:51:54',
    body: 'Your "Daily Reward" reward is ready to claim. Go to the activity page to claim it.',
  },
  {
    id: 'n4',
    tab: 'Notification',
    title: 'Recharge Arrival Notification',
    time: '2026-12-11 22:42:00',
    body: 'Your account has arrived ',
    amount: '৳110.00',
  },
  {
    id: 'n5',
    tab: 'Notification',
    title: 'Recharge Arrival Notification',
    time: '2026-12-11 00:56:15',
    body: 'Your account has arrived ',
    amount: '৳200.00',
  },
  {
    id: 'n6',
    tab: 'Notification',
    title: 'Notification of cash withdrawal',
    time: '2026-12-10 01:21:21',
    body: 'Your withdrawal has been approved and the funds have been transferred. Please check this. The arrival of funds will be delayed on public holidays',
  },
  {
    id: 'i1',
    tab: 'Information',
    title: 'LOTTERY7 Platform Notice',
    time: '2026-12-11 12:00:00',
    body: 'Welcome to LOTTERY7! Make a deposit first to unlock daily attendance rewards, gift codes, and WinGo lottery rounds.',
  },
];

export const NotificationPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = usePlatform();

  const [tab, setTab] = useState<'Notification' | 'Information'>('Notification');
  const [items, setItems] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const visibleItems = items.filter((it) => it.tab === tab);

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    showToast('Notification deleted', 'info');
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-white pb-8">
      <header className="sticky top-0 z-30 bg-[#0B1238] text-white border-b border-[#1D2C73]">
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
        <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] p-1 grid grid-cols-2 shadow-sm">
          {(['Notification', 'Information'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`py-2 rounded-lg text-[14.5px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'coral-gradient text-white font-semibold shadow-sm'
                    : 'text-[#9BA8D6] hover:text-white'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        {/* Message Cards */}
        {visibleItems.length === 0 ? (
          <div className="rounded-xl bg-[#0C1338] border border-[#1D2C73] p-10 text-center space-y-2">
            <img
              src="/assets/icons/empty_scroll_grey.png"
              alt="No notifications"
              className="w-44 mx-auto object-contain opacity-75"
            />
            <div className="text-xs text-[#9BA8D6]">No messages</div>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#0C1338] border border-[#1D2C73] p-4 shadow-[0_6px_18px_rgba(4,9,30,0.45)] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#1EA3EC] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <div className="text-[15.5px] font-bold text-white truncate">
                      {item.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete notification"
                    className="p-1 text-[#38BDF8] hover:bg-white/10 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-[12.5px] text-[#8B97C6] font-mono-num">{item.time}</div>

                <p className="text-[13.5px] text-[#CBD5F5] leading-snug pt-0.5">
                  {item.body}
                  {item.amount && (
                    <span className="font-mono-num font-semibold text-[#FFD13B]">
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
