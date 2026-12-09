import React from 'react';

const GOLD = '#C5A059';

const sizes: Record<string, React.ReactNode> = {
  S: <svg viewBox="0 0 140 48" fill="none"><path d="M22 33H18C16 33 15 31 15 29V26C15 24 17 22 20 21L34 19L48 11C52 9 58 8 65 8H86C93 8 98 11 102 16L109 22L120 24C123 25 125 27 125 29V31C125 32 124 33 122 33H114" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M46 33H94" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="34" cy="34" r="6.5" stroke={GOLD} strokeWidth="1.6"/><circle cx="104" cy="34" r="6.5" stroke={GOLD} strokeWidth="1.6"/></svg>,
  M: <svg viewBox="0 0 140 48" fill="none"><path d="M18 33H13C11.5 33 10.5 31.5 11 29.5L13 24C14 22 17 21 21 20.5L36 19L51 11C55 9 62 8.5 70 8.5H88C95 8.5 101 11 107 17L112 21L125 23C128 24 130 26 130 29V31C130 32 129 33 127 33H118" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M44 33H98" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="32" cy="34" r="6.5" stroke={GOLD} strokeWidth="1.6"/><circle cx="108" cy="34" r="6.5" stroke={GOLD} strokeWidth="1.6"/></svg>,
  L: <svg viewBox="0 0 140 48" fill="none"><path d="M18 33H12C10.5 33 10 31.5 10 30V23C10 21 12 19.5 15 19L33 17.5L46 10C50 8 56 7.5 64 7.5H96C103 7.5 108 10 112 15L118 20L127 22C129 22.8 130 24.5 130 27V31C130 32.2 129 33 127 33H118" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M44 33H98" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="32" cy="34" r="7" stroke={GOLD} strokeWidth="1.6"/><circle cx="108" cy="34" r="7" stroke={GOLD} strokeWidth="1.6"/></svg>,
  XL: <svg viewBox="0 0 140 48" fill="none"><path d="M17 33H11C9.8 33 9 32 9 30.5V21C9 19 10.5 18 13 17.5L32 16.5L42 8.5C45 6.8 49 6.5 55 6.5H105C110 6.5 113 8 115 12L120 19L128 21C130 21.8 131 23.5 131 26V31C131 32.2 130 33 128 33H119" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M44 33H98" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="31" cy="34" r="7.5" stroke={GOLD} strokeWidth="1.6"/><circle cx="109" cy="34" r="7.5" stroke={GOLD} strokeWidth="1.6"/></svg>,
  XXL: <svg viewBox="0 0 140 48" fill="none"><path d="M17 33H12C10.5 33 9.5 32 9.5 30V15C9.5 10.5 12.5 7 17 7H103C109 7 113 9 116 14L122 20L128 22C130 23 131 24.5 131 27V31C131 32.2 130 33 128 33H119" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M44 33H98" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="31" cy="34" r="7" stroke={GOLD} strokeWidth="1.6"/><circle cx="109" cy="34" r="7" stroke={GOLD} strokeWidth="1.6"/></svg>,
  Special: <svg viewBox="0 0 140 48" fill="none"><path d="M18 34H11C9.5 34 8.5 32.5 9.5 31L13 26C16 23.5 22 22 30 21.5L51 14C58 11.8 68 11.5 78 12.5L103 18.5L125 22.5C129 23.5 131 25.5 131 28.5V31.5C131 33 130 34 128 34H118" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M44 34H98" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round"/><circle cx="32" cy="34.5" r="6.8" stroke={GOLD} strokeWidth="1.6"/><circle cx="108" cy="34.5" r="6.8" stroke={GOLD} strokeWidth="1.6"/></svg>,
};

export const CarSizeIcons: React.FC<{ size: string; className?: string }> = ({ size, className }) => (
  <span className={className} style={{ display: 'inline-block' }}>{sizes[size] || sizes.M}</span>
);

export default CarSizeIcons;


