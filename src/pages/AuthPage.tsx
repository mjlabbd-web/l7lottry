import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, Phone, Ticket } from 'lucide-react';
import { BrandLogo } from '../components/BrandIllustrations';
import { usePlatform } from '../context/PlatformContext';

function readInviteFromUrl(searchParams: URLSearchParams): string {
  const fromHash = searchParams.get('invite') || searchParams.get('ref') || searchParams.get('code');
  if (fromHash) return fromHash.trim();
  if (typeof window !== 'undefined' && window.location.search) {
    const outer = new URLSearchParams(window.location.search);
    const fromOuter = outer.get('invite') || outer.get('ref') || outer.get('code');
    if (fromOuter) return fromOuter.trim();
  }
  return '';
}

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { registerUser, loginUser, siteSettings, user } = usePlatform();

  const initialTab = searchParams.get('tab') === 'login' ? 'login' : 'register';
  const [tab, setTab] = useState<'register' | 'login'>(initialTab);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(
    () => readInviteFromUrl(searchParams) || siteSettings.defaultInviteCode || '97971872597'
  );
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const detected = readInviteFromUrl(searchParams);
    if (detected) {
      setInviteCode(detected);
      setTab('register');
    } else if (!inviteCode && siteSettings.defaultInviteCode) {
      setInviteCode(siteSettings.defaultInviteCode);
    }
  }, [searchParams, siteSettings.defaultInviteCode]);

  useEffect(() => {
    if (user && !user.isBanned) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (tab === 'register') {
        const res = await registerUser({ phone, password, confirmPassword, inviteCode });
        if (!res.ok) {
          setError(res.error || 'Registration failed');
          return;
        }
        navigate('/', { replace: true });
        return;
      }

      const res = await loginUser({ phone, password });
      if (!res.ok) {
        setError(res.error || 'Login failed');
        return;
      }
      navigate('/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A1F] flex flex-col">
      {/* Top Hero Brand Header */}
      <div className="l7-hero-wave pt-8 pb-12 px-4 flex flex-col items-center text-center text-white rounded-b-[32px] shadow-md">
        <BrandLogo variant="white" size="lg" />
        <p className="text-xs font-medium text-white/90 mt-2">
          {siteSettings.siteName} · {tab === 'register' ? 'Create Your Account' : 'Member Sign In'}
        </p>
      </div>

      {/* Form Card */}
      <div className="w-full max-w-md mx-auto px-4 -mt-7 pb-10">
        <div className="rounded-3xl bg-[#0C1338] p-5 shadow-xl border border-[#1D2C73] space-y-5">
          {/* Register / Login Segmented Switch */}
          <div className="grid grid-cols-2 p-1 rounded-full bg-[#080D29]">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'register' ? 'l7-cta-gradient text-white shadow-sm' : 'text-slate-300'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'login' ? 'l7-cta-gradient text-white shadow-sm' : 'text-slate-300'
              }`}
            >
              Login
            </button>
          </div>

          {tab === 'register' && !siteSettings.registrationEnabled && (
            <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 px-3 py-2 text-xs font-semibold text-amber-200">
              Registration is temporarily paused by administrator.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Phone Number */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-200">Phone Number</label>
              <div className="flex items-center gap-2 rounded-xl bg-[#080D29] px-3 py-2.5 border border-[#1D2C73] focus-within:border-[#38BDF8]">
                <Phone className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span className="text-xs font-bold text-slate-300 border-r border-white/15 pr-2">
                  +880
                </span>
                <input
                  type="tel"
                  required
                  placeholder="019XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-200">Password</label>
              <div className="flex items-center gap-2 rounded-xl bg-[#080D29] px-3 py-2.5 border border-[#1D2C73] focus-within:border-[#38BDF8]">
                <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  placeholder="Enter password (min 6 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password (Registration) */}
            {tab === 'register' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200">Confirm Password</label>
                  <div className="flex items-center gap-2 rounded-xl bg-[#080D29] px-3 py-2.5 border border-[#1D2C73] focus-within:border-[#38BDF8]">
                    <Lock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-200">Invitation Code</label>
                  <div className="flex items-center gap-2 rounded-xl bg-[#080D29] px-3 py-2.5 border border-[#1D2C73]">
                    <Ticket className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      className="w-full bg-transparent text-sm font-mono-num font-semibold text-slate-200 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {error && (
              <div className="rounded-xl bg-red-950/60 border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (tab === 'register' && !siteSettings.registrationEnabled)}
              className="w-full py-3 rounded-full l7-cta-gradient text-white text-sm font-extrabold shadow-md active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? tab === 'register'
                  ? 'Creating Account...'
                  : 'Signing In...'
                : tab === 'register'
                  ? 'Register Now'
                  : 'Login'}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400">
            {tab === 'register' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className="text-[#38BDF8] font-bold hover:underline cursor-pointer"
                >
                  Login here
                </button>
              </>
            ) : (
              <>
                New member?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className="text-[#38BDF8] font-bold hover:underline cursor-pointer"
                >
                  Register now
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
