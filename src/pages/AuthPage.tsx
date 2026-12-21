import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { L7_LOGO_URL } from '../components/BrandIllustrations';
import { ModalSheet } from '../components/ModalSheet';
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

const REMEMBER_PHONE_KEY = 'l7_remembered_phone';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { registerUser, loginUser, siteSettings, user, showToast } = usePlatform();

  const initialTab = searchParams.get('tab') === 'login' ? 'login' : 'register';
  const [tab, setTab] = useState<'register' | 'login'>(initialTab);
  const [phone, setPhone] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_PHONE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(
    () => readInviteFromUrl(searchParams) || siteSettings.defaultInviteCode || '97971872597'
  );
  const [rememberPhone, setRememberPhone] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_PHONE_KEY));
    } catch {
      return false;
    }
  });
  const [agreedPrivacy, setAgreedPrivacy] = useState(true);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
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

    if (tab === 'register' && !agreedPrivacy) {
      setError('Please read and agree to the Privacy Agreement.');
      return;
    }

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
      try {
        if (rememberPhone && phone.trim()) {
          window.localStorage.setItem(REMEMBER_PHONE_KEY, phone.trim());
        } else {
          window.localStorage.removeItem(REMEMBER_PHONE_KEY);
        }
      } catch {
        // ignore storage errors
      }
      navigate('/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#001A5C] flex flex-col justify-between">
      {/* Top Swooping Navy + Red Curved Background */}
      <svg
        className="pointer-events-none fixed inset-x-0 top-0 w-full h-[360px] z-0"
        viewBox="0 0 400 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="l7TopNavy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#002A8F" />
            <stop offset="55%" stopColor="#00164E" />
            <stop offset="100%" stopColor="#000D33" />
          </linearGradient>
          <linearGradient id="l7TopRed" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#FF1A1A" />
            <stop offset="100%" stopColor="#B80012" />
          </linearGradient>
        </defs>
        <rect width="400" height="360" fill="url(#l7TopNavy)" />
        {/* Upper left dramatic red swoosh */}
        <path d="M0,0 L165,0 C110,45 45,92 0,132 Z" fill="url(#l7TopRed)" />
        <path d="M0,130 C52,85 118,38 175,0 L190,0 C128,44 58,95 0,148 Z" fill="#FFFFFF" opacity="0.96" />
        {/* Diagonal translucent navy ribbon */}
        <path d="M220,0 L400,0 L400,190 C310,160 250,95 220,0 Z" fill="#0B3494" opacity="0.35" />
        {/* Upper right sweeping red ribbon */}
        <path d="M235,205 C305,175 358,132 400,82 L400,185 C345,212 288,225 225,232 Z" fill="url(#l7TopRed)" />
        <path d="M225,202 C298,170 355,126 400,72 L400,86 C355,138 300,178 232,208 Z" fill="#FFFFFF" />
      </svg>

      {/* Bottom Swooping Navy + Red Curved Background */}
      <svg
        className="pointer-events-none fixed inset-x-0 bottom-0 w-full h-[150px] z-0"
        viewBox="0 0 400 150"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,0 L400,0 L400,150 L0,150 Z" fill="#001242" />
        <path d="M0,45 C120,108 265,112 400,48 L400,150 L0,150 Z" fill="#FFFFFF" />
        <path d="M0,62 C125,122 270,124 400,66 L400,150 L0,150 Z" fill="#001E6C" />
        <path d="M0,98 C135,142 275,132 400,78 L400,150 L0,150 Z" fill="#E60012" />
        <path d="M0,128 C145,155 290,145 400,108 L400,150 L0,150 Z" fill="#001A60" />
      </svg>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-[430px] mx-auto flex-1 flex flex-col pt-6 pb-10">
        {/* Top Brand Header matching screenshots */}
        <div className="px-4 flex flex-col items-center text-center mb-4">
          <div className="flex items-center justify-center gap-3">
            <div className="w-[58px] h-[58px] rounded-[16px] bg-gradient-to-b from-[#FF2A2A] to-[#C80010] border border-white/40 shadow-[0_6px_18px_rgba(255,20,20,0.45)] overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={L7_LOGO_URL}
                alt="LOTTERY 7"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-baseline leading-none tracking-tight select-none">
              <span className="text-[36px] font-black italic text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                LOTTERY
              </span>
              <span className="text-[40px] font-black italic text-[#FF1A1A] ml-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                7
              </span>
            </div>
          </div>
          <p className="text-[13.5px] font-bold italic text-white/95 mt-2 tracking-wide drop-shadow-sm">
            {siteSettings.siteName} - Create Your Account
          </p>
        </div>

        {/* Outer Dark Navy Frame holding Pill Switcher + White Form Card */}
        <div className="mx-3 rounded-t-[30px] rounded-b-[28px] bg-[#001858]/90 border border-[#2256B8]/45 pt-3 shadow-[0_18px_45px_rgba(0,0,0,0.55)] backdrop-blur-[2px]">
          {/* Register / Login Segmented Pill Switcher */}
          <div className="mx-4 mb-3.5 p-[3px] rounded-full bg-[#000F3D] border border-[#2E62D6]/40 grid grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`h-[40px] rounded-full text-[15px] font-extrabold transition-all cursor-pointer ${
                tab === 'register'
                  ? 'bg-gradient-to-r from-[#FF0A1D] via-[#C61A5E] to-[#0A64FF] text-white shadow-[0_3px_12px_rgba(255,10,29,0.4)]'
                  : 'text-white/90 hover:text-white'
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
              className={`h-[40px] rounded-full text-[15px] font-extrabold transition-all cursor-pointer ${
                tab === 'login'
                  ? 'bg-gradient-to-r from-[#FF0A1D] via-[#C61A5E] to-[#0A64FF] text-white shadow-[0_3px_12px_rgba(255,10,29,0.4)]'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              Login
            </button>
          </div>

          {/* Crisp White Form Card */}
          <div className="rounded-[28px] bg-white px-5 pt-5 pb-6 text-[#001D6E] shadow-[0_-6px_24px_rgba(0,0,0,0.18)]">
            {tab === 'register' && !siteSettings.registrationEnabled && (
              <div className="mb-3.5 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800">
                Registration is temporarily paused by administrator.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Phone Number Row (matches both screenshots) */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[15px] font-extrabold text-[#001D6E]">
                  <span
                    className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 ${
                      tab === 'login' ? 'bg-[#001E73] text-white' : 'bg-[#DDE8FF] text-[#001E73]'
                    }`}
                  >
                    {tab === 'login' ? (
                      <Smartphone className="w-[16px] h-[16px] stroke-[2.2]" />
                    ) : (
                      <Phone className="w-[15px] h-[15px] fill-[#001E73]" />
                    )}
                  </span>
                  <span>Phone number</span>
                </label>

                <div className="grid grid-cols-[96px_1fr] gap-2.5">
                  <div className="h-[46px] rounded-[12px] border border-[#DCE3F2] bg-white px-3 flex items-center justify-between text-[15px] font-bold text-[#001D6E] shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)]">
                    <span>+880</span>
                    <ChevronDown className="w-4 h-4 text-[#001D6E] shrink-0" />
                  </div>
                  <input
                    type="tel"
                    required
                    placeholder="Please enter the phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-[46px] w-full rounded-[12px] border border-[#DCE3F2] bg-white px-3.5 text-[14.5px] font-semibold text-[#001D6E] placeholder:text-[#7884A3] shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)] focus:outline-none focus:border-[#0B57D0]"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-[15px] font-extrabold text-[#001D6E]">
                  <span
                    className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 ${
                      tab === 'login' ? 'bg-[#001E73] text-white' : 'bg-[#DDE8FF] text-[#001E73]'
                    }`}
                  >
                    <Lock className="w-[15px] h-[15px] stroke-[2.4]" />
                  </span>
                  <span>{tab === 'register' ? 'Set password' : 'Password'}</span>
                </label>

                <div className="h-[46px] rounded-[12px] border border-[#DCE3F2] bg-white px-3.5 flex items-center gap-2 shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)] focus-within:border-[#0B57D0]">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    placeholder={tab === 'register' ? 'Set password' : 'Password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent text-[14.5px] font-semibold text-[#001D6E] placeholder:text-[#7884A3] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="text-[#001E73] hover:text-[#0B57D0] p-1 cursor-pointer shrink-0"
                  >
                    {showPass ? (
                      <Eye className="w-[20px] h-[20px]" />
                    ) : (
                      <EyeOff className="w-[20px] h-[20px]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Register Extra Fields */}
              {tab === 'register' && (
                <>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-[15px] font-extrabold text-[#001D6E]">
                      <span className="w-[30px] h-[30px] rounded-full bg-[#DDE8FF] text-[#001E73] flex items-center justify-center shrink-0">
                        <Lock className="w-[15px] h-[15px] stroke-[2.4]" />
                      </span>
                      <span>Confirm password</span>
                    </label>
                    <div className="h-[46px] rounded-[12px] border border-[#DCE3F2] bg-white px-3.5 flex items-center gap-2 shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)] focus-within:border-[#0B57D0]">
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        placeholder="Confirm password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full bg-transparent text-[14.5px] font-semibold text-[#001D6E] placeholder:text-[#7884A3] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((v) => !v)}
                        aria-label="Toggle confirm password visibility"
                        className="text-[#001E73] hover:text-[#0B57D0] p-1 cursor-pointer shrink-0"
                      >
                        {showConfirmPass ? (
                          <Eye className="w-[20px] h-[20px]" />
                        ) : (
                          <EyeOff className="w-[20px] h-[20px]" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-[15px] font-extrabold text-[#001D6E]">
                      <span className="w-[30px] h-[30px] rounded-full bg-[#DDE8FF] text-[#001E73] flex items-center justify-center shrink-0">
                        <UserPlus className="w-[16px] h-[16px] stroke-[2.3]" />
                      </span>
                      <span>Invite code</span>
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      className="h-[46px] w-full rounded-[12px] border border-[#DCE3F2] bg-white px-3.5 text-[15px] font-extrabold font-mono-num text-[#001D6E] shadow-[inset_0_1px_3px_rgba(15,23,42,0.04)] focus:outline-none focus:border-[#0B57D0]"
                    />
                  </div>
                </>
              )}

              {/* Remember / Forgot Row (Login) OR Privacy Agreement (Register) */}
              {tab === 'login' ? (
                <div className="flex items-center justify-between pt-1 pb-1">
                  <button
                    type="button"
                    onClick={() => setRememberPhone((v) => !v)}
                    className="flex items-center gap-2 text-[13.5px] font-semibold text-[#001D6E] cursor-pointer"
                  >
                    <span
                      className={`w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center transition-colors ${
                        rememberPhone
                          ? 'bg-[#00349E] border-[#00349E] text-white'
                          : 'border-[#CBD5E1] bg-white'
                      }`}
                    >
                      {rememberPhone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                    <span>Remember password</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'পাসওয়ার্ড ভুলে গেলে Customer Service-এ যোগাযোগ করুন।',
                        'info'
                      )
                    }
                    className="text-[13.5px] font-bold text-[#F00018] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAgreedPrivacy((v) => !v)}
                    aria-label="Agree to privacy agreement"
                    className={`w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                      agreedPrivacy
                        ? 'bg-[#00349E] border-[#00349E] text-white'
                        : 'border-[#CBD5E1] bg-white'
                    }`}
                  >
                    {agreedPrivacy && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                  <span className="text-[12.5px] font-semibold text-[#001D6E]">
                    I have read and agree{' '}
                    <button
                      type="button"
                      onClick={() => setShowPrivacyModal(true)}
                      className="text-[#F00018] font-bold hover:underline cursor-pointer"
                    >
                      【Privacy Agreement】
                    </button>
                  </span>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-300 px-3 py-2 text-[12.5px] font-semibold text-red-700">
                  {error}
                </div>
              )}

              {/* Primary + Secondary Buttons matching both screenshots */}
              {tab === 'login' ? (
                <div className="space-y-3 pt-1.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-[50px] rounded-full bg-gradient-to-r from-[#00288A] via-[#003BB5] to-[#002580] text-white text-[20px] font-extrabold shadow-[0_8px_20px_rgba(0,40,138,0.35)] active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Signing In...' : 'Log in'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTab('register');
                      setError(null);
                    }}
                    className="w-full h-[46px] rounded-full bg-white border-[1.8px] border-[#00B84C] text-[#00B84C] text-[19px] font-extrabold hover:bg-emerald-50 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    Register
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || !siteSettings.registrationEnabled}
                    className="relative w-full h-[50px] rounded-full bg-gradient-to-r from-[#FF0A1D] via-[#B41E72] to-[#0B67F5] text-white text-[21px] font-extrabold shadow-[0_8px_22px_rgba(11,103,245,0.3)] flex items-center justify-center active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-60"
                  >
                    <span>{submitting ? 'Creating...' : 'Register'}</span>
                    <span className="absolute right-3 w-[32px] h-[32px] rounded-full bg-white text-[#0B67F5] flex items-center justify-center shadow-sm">
                      <ArrowRight className="w-[18px] h-[18px] stroke-[3]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setError(null);
                    }}
                    className="w-full h-[46px] rounded-full bg-white border-[1.5px] border-[#00349E] text-[#001D6E] text-[15px] font-semibold hover:bg-blue-50 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    I have an account{' '}
                    <span className="font-extrabold text-[#003BB5] text-[17px] ml-1">Login</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      <ModalSheet
        open={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
        title="Privacy Agreement"
      >
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <p>
            একটি ফোন নম্বর দিয়ে সর্বোচ্চ ৪টি অ্যাকাউন্ট নিবন্ধন করা যাবে।
          </p>
          <p>
            ডিপোজিট এমাউন্টের ২× (2x) টার্নওভার এবং গিফট কোড বোনাসের ১৫× (15x) টার্নওভার সম্পূর্ণ না হওয়া পর্যন্ত উত্তোলন করা যাবে না।
          </p>
          <p>
            ডিপোজিট সম্পূর্ণ না করা পর্যন্ত কোনো বোনাস বা গিফট কোড সংগ্রহ করা যাবে না।
          </p>
        </div>
      </ModalSheet>
    </div>
  );
};
