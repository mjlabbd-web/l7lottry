import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  ChevronLeft,
  MoreHorizontal,
  Plus,
  ThumbsDown,
  ThumbsUp,
  User,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

interface ChatMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
}

const CONCERN_OPTIONS = [
  'Deposit problem',
  'Withdrawal delay',
  'Gift / VIP bonus',
  'Account help',
];

function getSimulatedSupportReply(text: string): string {
  const q = text.toLowerCase();
  if (q.includes('deposit') || q.includes('nagad') || q.includes('bkash') || q.includes('trx')) {
    return 'Please share your Nagad / bKash TrxID and deposit amount. Our billing desk checks transactions within 1-3 minutes.';
  }
  if (q.includes('withdraw') || q.includes('taka') || q.includes('pending')) {
    return 'Withdrawals are processed in queue order. Please verify your bound bKash / Nagad number in the Withdraw page.';
  }
  if (q.includes('vip') || q.includes('gift') || q.includes('bonus')) {
    return 'Make sure you have completed a deposit first, then you can claim VIP level rewards and gift codes anytime.';
  }
  return 'Thank you for contacting support! Please share a few details so our team can assist you right away.';
}

export const LiveChatPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, showToast } = usePlatform();

  const [concern, setConcern] = useState<string>('Deposit problem');
  const [rating, setRating] = useState<'up' | 'down' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'agent',
      text: 'Hello. How may I help you?',
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (customText?: string) => {
    const trimmed = (customText ?? input).trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');
    setQuickOpen(false);

    setTimeout(() => {
      const replyMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'agent',
        text: getSimulatedSupportReply(trimmed),
      };
      setMessages((prev) => [...prev, replyMsg]);
    }, 450);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const handleRate = (value: 'up' | 'down') => {
    setRating(value);
    showToast(
      value === 'up' ? 'Thanks for your positive rating!' : 'Feedback noted. We will improve!',
      'info'
    );
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <div className="sticky top-0 z-20 bg-[#0B1238]/95 backdrop-blur border-b border-[#1D2C73] px-3 pt-3 pb-2 flex items-center justify-between max-w-2xl w-full mx-auto">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back to Customer Service"
          className="l7-back-btn"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
        </button>

        <span className="text-[15px] font-bold text-white tracking-wide">LiveChat Support</span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Chat options"
            className="w-9 h-9 rounded-full bg-[#0C1338] border border-[#1D2C73] hover:bg-[#131E54] flex items-center justify-center text-white cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-44 rounded-xl bg-[#0C1338] border border-[#1D2C73] shadow-xl py-1.5 z-30 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMessages([
                    { id: 'welcome-reset', sender: 'agent', text: 'Hello. How may I help you?' },
                  ]);
                  setMenuOpen(false);
                  showToast('Chat restarted', 'info');
                }}
                className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-white/10 font-medium cursor-pointer"
              >
                Restart conversation
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/customer-service');
                }}
                className="w-full px-3.5 py-2 text-left text-slate-200 hover:bg-white/10 font-medium cursor-pointer"
              >
                Close chat
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Chat Stream */}
      <div className="flex-1 max-w-2xl w-full mx-auto px-4 pt-3 pb-32 space-y-5 overflow-y-auto">
        {/* Centered Support Agent Card */}
        <div className="flex justify-center pt-1">
          <div className="w-full max-w-[270px] rounded-2xl bg-[#0C1338] border border-[#1D2C73] shadow-lg px-5 py-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-11 h-11 rounded-full coral-gradient text-white font-bold text-lg flex items-center justify-center border border-[#38BDF8]/40">
                  L
                </div>
                <span
                  className="absolute -top-0.5 right-0 w-3 h-3 rounded-full bg-[#25C16F] ring-2 ring-[#0C1338]"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-extrabold text-white tracking-tight truncate">
                  L7 SUPPORT 03
                </div>
                <div className="text-[12.5px] text-[#9BA8D6] font-medium">Product Expert</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-8 pt-0.5">
              <button
                type="button"
                onClick={() => handleRate('up')}
                aria-label="Helpful"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  rating === 'up'
                    ? 'text-[#25C16F] bg-[#25C16F]/15'
                    : 'text-[#DCE7FF] hover:bg-white/10'
                }`}
              >
                <ThumbsUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleRate('down')}
                aria-label="Not helpful"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  rating === 'down'
                    ? 'text-rose-400 bg-rose-500/15'
                    : 'text-[#DCE7FF] hover:bg-white/10'
                }`}
              >
                <ThumbsDown className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* User UID & Concern Ticket Card */}
        <div className="flex items-start gap-2.5">
          <div className="w-6 h-6 rounded-full bg-[#1EA3EC] text-white flex items-center justify-center shrink-0 mt-0.5">
            <User className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1 rounded-2xl bg-[#0C1338] border border-[#1D2C73] px-4 py-3.5 space-y-2.5 text-[14px]">
            <div>
              <div className="text-[#9BA8D6] text-[13px] font-medium">UID :</div>
              <div className="text-white font-semibold font-mono-num">
                {user?.id || '1303618'}
              </div>
            </div>
            <div>
              <div className="text-[#9BA8D6] text-[13px] font-medium">CONCERN :</div>
              <div className="text-[#38BDF8] font-medium">{concern}</div>
            </div>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="space-y-3.5">
          {messages.map((msg) =>
            msg.sender === 'agent' ? (
              <div key={msg.id} className="flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-full coral-gradient text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  L
                </div>
                <div className="rounded-2xl bg-[#0C1338] border border-[#1D2C73] px-3.5 py-2.5 text-[14px] text-slate-100 leading-snug max-w-[82%]">
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start justify-end gap-2">
                <div className="rounded-2xl coral-gradient px-3.5 py-2.5 text-[14px] text-white leading-snug max-w-[82%] shadow-sm">
                  {msg.text}
                </div>
              </div>
            )
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Composer Bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-[#0B1238] border-t border-[#1D2C73] px-3 pt-2.5 pb-3">
        <div className="max-w-2xl mx-auto space-y-2">
          {quickOpen && (
            <div className="flex flex-wrap gap-1.5 pb-1">
              {CONCERN_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setConcern(opt);
                    sendMessage(`Need help with: ${opt}`);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    concern === opt
                      ? 'coral-gradient text-white border-[#38BDF8]'
                      : 'bg-[#0C1338] text-[#DCE7FF] border-[#1D2C73] hover:bg-[#131E54]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-full bg-[#060A1F] border border-[#1D2C73] px-3 py-1.5 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              aria-label="Quick concern topics"
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#38BDF8] shrink-0 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 bg-transparent text-[14px] text-white placeholder:text-[#8B98C7] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                input.trim()
                  ? 'l7-cta-gradient text-white'
                  : 'bg-[#131E54] text-slate-400'
              }`}
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#9BA8D6]">
            <span>Powered by</span>
            <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded coral-gradient text-white font-black text-[9px]">
              L
            </span>
            <span className="font-semibold text-white">LiveChat</span>
          </div>
        </div>
      </div>
    </div>
  );
};
