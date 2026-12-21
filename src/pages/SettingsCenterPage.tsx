import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimeAvatar } from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
import { usePlatform } from '../context/PlatformContext';

export const SettingsCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, showToast } = usePlatform();

  const [nickname, setNickname] = useState(user?.username || 'sohag');
  const [boundEmail, setBoundEmail] = useState('');
  const [modal, setModal] = useState<null | 'nickname' | 'password' | 'email'>(null);

  const [nickDraft, setNickDraft] = useState(nickname);
  const [pwdDraft, setPwdDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');

  const uid = user?.id || '1232279';

  const copyUid = () => {
    navigator.clipboard?.writeText(uid).catch(() => {});
    showToast(`Copied UID: ${uid}`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C] pb-8">
      <header className="sticky top-0 z-30 coral-gradient text-white">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-medium tracking-wide text-white">Settings Center</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto">
        {/* Navy & Red Header Arc */}
        <div className="h-24 coral-gradient rounded-b-[26px] border-b-2 border-[#E60012]" />

        <div className="px-3.5 -mt-20 space-y-4">
          {/* White Profile Card */}
          <div className="rounded-2xl bg-white border border-slate-200 px-4 py-4 shadow-sm divide-y divide-slate-100">
            <button
              type="button"
              onClick={() => showToast('Avatar updated (Demo)', 'info')}
              className="w-full pb-3.5 flex items-center justify-between cursor-pointer"
            >
              <AnimeAvatar size="lg" />
              <div className="flex items-center gap-1.5 text-[14px] text-slate-500">
                <span>Change avatar</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setNickDraft(nickname);
                setModal('nickname');
              }}
              className="w-full py-4 flex items-center justify-between cursor-pointer"
            >
              <span className="text-[15px] text-slate-500">Nickname</span>
              <div className="flex items-center gap-1.5 text-[15px] font-semibold text-[#061852]">
                <span>{nickname}</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>

            <div className="w-full pt-4 pb-1 flex items-center justify-between">
              <span className="text-[15px] text-slate-500">UID</span>
              <div className="flex items-center gap-2 text-[15px] font-semibold font-mono-num text-[#061852]">
                <span>{uid}</span>
                <button
                  type="button"
                  onClick={copyUid}
                  aria-label="Copy UID"
                  className="p-1 text-[#E60012] hover:bg-rose-50 rounded cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Security Information Section */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
              <h2 className="text-[16px] font-bold text-[#061852]">Security information</h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setPwdDraft('');
                setModal('password');
              }}
              className="w-full rounded-2xl bg-white border border-slate-200 px-4 py-3.5 shadow-sm flex items-center justify-between cursor-pointer hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3F6FB] border border-amber-200 p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/set_lock_icon.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-[15px] font-medium text-[#061852]">Login password</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-slate-500">
                <span>Edit</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setEmailDraft(boundEmail);
                setModal('email');
              }}
              className="w-full rounded-2xl bg-white border border-slate-200 px-4 py-3.5 shadow-sm flex items-center justify-between cursor-pointer hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3F6FB] border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/set_mail_icon.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-[15px] font-medium text-[#061852]">Bind mailbox</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-slate-500">
                <span>{boundEmail || 'to bind'}</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Edit Nickname Modal */}
      <ModalSheet
        open={modal === 'nickname'}
        onClose={() => setModal(null)}
        title="Edit Nickname"
        tone="light"
      >
        <div className="space-y-3">
          <input
            type="text"
            value={nickDraft}
            onChange={(e) => setNickDraft(e.target.value)}
            placeholder="Enter nickname"
            className="w-full rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2.5 text-sm text-[#061852] placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => {
              if (!nickDraft.trim()) return;
              setNickname(nickDraft.trim());
              setModal(null);
              showToast('Nickname updated (Demo)', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Save Nickname
          </button>
        </div>
      </ModalSheet>

      {/* Edit Login Password Modal */}
      <ModalSheet
        open={modal === 'password'}
        onClose={() => setModal(null)}
        title="Change Login Password"
        tone="light"
      >
        <div className="space-y-3">
          <input
            type="password"
            value={pwdDraft}
            onChange={(e) => setPwdDraft(e.target.value)}
            placeholder="Enter new login password"
            className="w-full rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2.5 text-sm text-[#061852] placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => {
              if (pwdDraft.trim().length < 6) {
                showToast('Enter at least 6 characters', 'error');
                return;
              }
              setModal(null);
              showToast('Login password updated (Demo)', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Update Password
          </button>
        </div>
      </ModalSheet>

      {/* Bind Mailbox Modal */}
      <ModalSheet
        open={modal === 'email'}
        onClose={() => setModal(null)}
        title="Bind Mailbox"
        tone="light"
      >
        <div className="space-y-3">
          <input
            type="email"
            value={emailDraft}
            onChange={(e) => setEmailDraft(e.target.value)}
            placeholder="Enter your email address"
            className="w-full rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2.5 text-sm text-[#061852] placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => {
              if (!emailDraft.includes('@')) {
                showToast('Enter a valid email address', 'error');
                return;
              }
              setBoundEmail(emailDraft.trim());
              setModal(null);
              showToast('Mailbox bound successfully (Demo)', 'success');
            }}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white text-sm font-bold cursor-pointer"
          >
            Confirm Bind
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
