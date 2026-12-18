import React from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';

export const LanguagePage: React.FC = () => {
  const navigate = useNavigate();
  const { language, setLanguage, showToast } = usePlatform();

  const handleSelect = (code: 'en' | 'bn', label: string) => {
    setLanguage(code);
    showToast(`Language switched to ${label}`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#060A1F] text-slate-100">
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
          <h1 className="text-[17px] font-medium text-white">Language</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3.5 pt-4 space-y-2.5">
        {/* English Option */}
        <button
          type="button"
          onClick={() => handleSelect('en', 'English')}
          className={`w-full rounded-xl px-4 py-3.5 flex items-center justify-between transition-all cursor-pointer border ${
            language === 'en'
              ? 'bg-[#131E54] border-[#38BDF8] shadow-md'
              : 'bg-[#0C1338] border-[#1D2C73] hover:bg-[#131E54]'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/icons/flag_us.png"
              alt="English"
              draggable={false}
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <span className="text-[16px] font-normal text-white">English</span>
          </div>

          {language === 'en' ? (
            <span className="w-6 h-6 rounded-full bg-[#1EA3EC] text-white flex items-center justify-center shadow-xs">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          ) : (
            <span className="w-6 h-6 rounded-full border border-[#3B4A99] bg-[#080D29]" />
          )}
        </button>

        {/* Bengali Option */}
        <button
          type="button"
          onClick={() => handleSelect('bn', 'বাংলা')}
          className={`w-full rounded-xl px-4 py-3.5 flex items-center justify-between transition-all cursor-pointer border ${
            language === 'bn'
              ? 'bg-[#131E54] border-[#38BDF8] shadow-md'
              : 'bg-[#0C1338] border-[#1D2C73] hover:bg-[#131E54]'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/icons/flag_bd.png"
              alt="বাংলা"
              draggable={false}
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <span className="text-[16px] font-normal text-white">বাংলা</span>
          </div>

          {language === 'bn' ? (
            <span className="w-6 h-6 rounded-full bg-[#1EA3EC] text-white flex items-center justify-center shadow-xs">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          ) : (
            <span className="w-6 h-6 rounded-full border border-[#3B4A99] bg-[#080D29]" />
          )}
        </button>
      </div>
    </div>
  );
};
