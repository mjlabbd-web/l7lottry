import React, { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type CouponTab = 'Unused' | 'Used' | 'Expired';

export const CouponsPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<CouponTab>('Unused');

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#0B1F5C]">
      <header className="sticky top-0 z-30 coral-gradient text-white border-b-2 border-[#E60012]">
        <div className="max-w-4xl mx-auto h-[50px] px-3 flex items-center justify-between border-b border-white/15">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="l7-back-btn"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.75] text-white -ml-0.5" />
          </button>
          <h1 className="text-[17px] font-medium text-white">My Top-Up Coupons</h1>
          <span className="w-[38px]" aria-hidden="true" />
        </div>

        {/* L7 Navy & Red Tab Strip */}
        <div className="grid grid-cols-3 text-white">
          {(['Unused', 'Used', 'Expired'] as CouponTab[]).map((item) => {
            const active = tab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`relative py-2.5 text-[14.5px] font-medium text-center transition-opacity cursor-pointer ${
                  active ? 'font-bold opacity-100 text-white' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <span>{item}</span>
                {active && (
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[6px] border-b-[#F3F6FB]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-12 flex flex-col items-center justify-center text-center">
        <img
          src="/assets/icons/empty_scroll_grey.png"
          alt="No data"
          draggable={false}
          className="w-56 h-auto object-contain opacity-80"
        />
        <div className="mt-2 text-[14px] text-slate-500 font-medium">No data</div>
      </div>
    </div>
  );
};
