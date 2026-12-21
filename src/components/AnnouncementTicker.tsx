import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { ModalSheet } from './ModalSheet';

export const AnnouncementTicker: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { siteSettings } = usePlatform();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        className={`flex items-center justify-between gap-2 rounded-full bg-white shadow-sm border border-slate-200 ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Volume2 className="w-4 h-4 text-[#E60012] shrink-0" />
          <div className="overflow-hidden flex-1">
            <div className="animate-ticker text-[12px] font-semibold text-[#0B1F5C]">
              <span className="pr-10">{siteSettings.announcementText}</span>
              <span className="pr-10">{siteSettings.announcementText}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center justify-center rounded-full l7-cta-gradient text-white text-[11px] font-bold px-4 py-1.5 shrink-0 active:scale-95 transition-transform cursor-pointer shadow-xs"
        >
          <span>Detail</span>
        </button>
      </div>

      <ModalSheet
        open={open}
        onClose={() => setOpen(false)}
        title={siteSettings.announcementTitle || 'Platform Announcement'}
        tone="light"
      >
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p className="font-bold text-[#0B1F5C]">{siteSettings.siteName}</p>
          <p>{siteSettings.announcementDetail || siteSettings.announcementText}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full py-2.5 rounded-full l7-cta-gradient text-white font-semibold text-sm cursor-pointer"
          >
            Got it
          </button>
        </div>
      </ModalSheet>
    </>
  );
};
