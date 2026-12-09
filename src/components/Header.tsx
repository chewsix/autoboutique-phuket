'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Car, SlidersHorizontal, Globe } from 'lucide-react';

export const Header: React.FC = () => {
  const { language, toggleLanguage, view, setView } = useApp();
  const isTh = language === 'th';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#262626] bg-[#080808]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C5A059]/45 bg-gradient-to-br from-[#161410] to-[#0B0B0B]">
            <span className="font-display text-sm font-semibold tracking-widest text-[#C5A059]">AB</span>
          </div>
          <div>
            <div className="font-display text-base font-semibold tracking-[0.16em] text-[#F5F5F5]">
              AUTOBOUTIQUE <span className="text-[#C5A059]">PHUKET</span>
            </div>
            <p className="text-[10px] tracking-[0.14em] text-[#A3A3A3] uppercase">Premium Car Wash Reservation</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="https://autoboutiqueth.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center rounded-lg border border-[#363636] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:border-[#C5A059] hover:text-[#C5A059]"
          >
            {isTh ? 'กลับหน้าเว็บไซต์หลัก' : 'Main Website'}
          </a>

          <div className="flex items-center rounded-lg bg-[#121212] p-0.5 border border-[#262626]">
            <button
              onClick={() => setView('customer')}
              className={`flex items-center gap-1 rounded-md px-2 sm:px-3 py-1 text-xs font-semibold transition-all ${
                view === 'customer' ? 'bg-[#C5A059] text-[#080808]' : 'text-[#A3A3A3] hover:text-[#F5F5F5]'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              <span>{isTh ? 'จองคิวล้างรถ' : 'Booking'}</span>
            </button>
            <button
              onClick={() => setView('admin')}
              className={`flex items-center gap-1 rounded-md px-2 sm:px-3 py-1 text-xs font-semibold transition-all ${
                view === 'admin' ? 'bg-[#C5A059] text-[#080808]' : 'text-[#A3A3A3] hover:text-[#F5F5F5]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{isTh ? 'สำหรับแอดมิน' : 'Admin'}</span>
            </button>
          </div>

          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1 rounded-lg bg-[#121212] px-2.5 py-1.5 text-xs font-bold text-[#F5F5F5] border border-[#262626] hover:border-[#C5A059] hover:text-[#C5A059]"
            aria-label="Toggle language"
          >
            <Globe className="h-3.5 w-3.5 text-[#C5A059]" />
            <span className={language === 'th' ? 'text-[#C5A059]' : 'text-[#A3A3A3]'}>TH</span>
            <span className="text-[#6B6B6B]">/</span>
            <span className={language === 'en' ? 'text-[#C5A059]' : 'text-[#A3A3A3]'}>EN</span>
          </button>
        </div>
      </div>
    </header>
  );
};
