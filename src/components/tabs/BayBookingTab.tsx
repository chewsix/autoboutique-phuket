'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { SERVICE_ITEMS, VEHICLE_SIZES } from '@/data/mockData';
import { VehicleSize, ServiceItem } from '@/types';
import {
  Calendar,
  Clock,
  Car,
  User,
  Phone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Shield,
  Layers,
  ArrowRight,
  Info,
  CalendarCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface DetailingSlotConfig {
  time: string;
  max: number;
}

const DETAILING_SLOTS: DetailingSlotConfig[] = [
  { time: '08:30 - 10:00', max: 2 },
  { time: '10:00 - 11:30', max: 2 },
  { time: '13:00 - 14:30', max: 2 },
  { time: '15:00 - 16:30', max: 2 },
];

export const BayBookingTab: React.FC = () => {
  const {
    language,
    selectedVehicleSize,
    setSelectedVehicleSize,
    prefilledService,
    setPrefilledService,
    prefilledWarrantyBooking,
    setPrefilledWarrantyBooking,
    bookings,
    addBooking,
    setCustomerTab,
    setSelectedJobId,
  } = useApp();

  const isTh = language === 'th';

  // Get tomorrow or today as default date formatted YYYY-MM-DD
  const getTodayOrNextWorkingDate = () => {
    const d = new Date();
    // If today is Sunday (day 0), advance to Monday
    if (d.getDay() === 0) {
      d.setDate(d.getDate() + 1);
    }
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Form states
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    prefilledService?.id || 'ceramic-kenzo-2'
  );
  const [bookingDate, setBookingDate] = useState<string>(getTodayOrNextWorkingDate());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('08:30 - 10:00');
  const [cleanroomDropoffTime, setCleanroomDropoffTime] = useState<string>('09:00');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [carBrand, setCarBrand] = useState<string>('');
  const [carModel, setCarModel] = useState<string>('');
  const [licensePlate, setLicensePlate] = useState<string>('');
  const [province, setProvince] = useState<string>('Ã Â¸Â Ã Â¸Â¹Ã Â¹â‚¬Ã Â¸ÂÃ Â¹â€¡Ã Â¸â€¢');
  const [notes, setNotes] = useState<string>('');

  // Submission feedback state
  const [submittedBookingId, setSubmittedBookingId] = useState<string | null>(null);
  const [isSundayWarning, setIsSundayWarning] = useState<boolean>(false);

  // Sync when prefilledService or warranty booking changes
  useEffect(() => {
    if (prefilledService) {
      setSelectedServiceId(prefilledService.id);
    }
  }, [prefilledService]);

  useEffect(() => {
    if (prefilledWarrantyBooking) {
      setCustomerName(prefilledWarrantyBooking.customerName);
      setCustomerPhone(prefilledWarrantyBooking.customerPhone);
      setCarModel(prefilledWarrantyBooking.carModel);
      setLicensePlate(prefilledWarrantyBooking.licensePlate);
      setNotes(`Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸Â£Ã Â¸Â°Ã Â¸Â¢Ã Â¸Â° E-Warranty: ${prefilledWarrantyBooking.warrantyNumber}`);
    }
  }, [prefilledWarrantyBooking]);

  const currentService =
    SERVICE_ITEMS.find((s) => s.id === selectedServiceId) || SERVICE_ITEMS[0];

  const isCleanroom = currentService.bayType === 'cleanroom';

  // Check if chosen date is Sunday
  useEffect(() => {
    if (bookingDate) {
      const parts = bookingDate.split('-');
      const pickedDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      setIsSundayWarning(pickedDate.getDay() === 0);
    }
  }, [bookingDate]);

  // Calculate dynamic capacity for Detailing slots on chosen date
  const getSlotAvailability = (slotTime: string) => {
    const bookedOnDate = bookings.filter(
      (b) =>
        b.bookingDate === bookingDate &&
        b.timeSlot === slotTime &&
        b.status !== 'cancelled'
    ).length;
    const remaining = Math.max(0, 2 - bookedOnDate);
    return {
      booked: bookedOnDate,
      remaining,
      isFull: remaining === 0,
    };
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBookingDate(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isSundayWarning) {
      alert(
        isTh
          ? 'Ã Â¸â€šÃ Â¸Â­Ã Â¸Â­Ã Â¸Â Ã Â¸Â±Ã Â¸Â¢ Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸â€ºÃ Â¸Â´Ã Â¸â€Ã Â¹Æ’Ã Â¸Â«Ã Â¹â€°Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸Â­Ã Â¸Â²Ã Â¸â€”Ã Â¸Â´Ã Â¸â€¢Ã Â¸Â¢Ã Â¹Å’ Ã Â¸ÂÃ Â¸Â£Ã Â¸Â¸Ã Â¸â€œÃ Â¸Â²Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸ÂÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸Ë†Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â£Ã Â¹Å’Ã Â¸â€“Ã Â¸Â¶Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â²Ã Â¸Â£Ã Â¹Å’'
          : 'Autoboutique Studio is closed on Sundays. Please select Mon-Sat.'
      );
      return;
    }

    const price = currentService.pricing[selectedVehicleSize] || 0;

    const newBooking = addBooking({
      customerName,
      customerPhone,
      carBrand,
      carModel,
      licensePlate,
      province,
      vehicleSize: selectedVehicleSize,
      serviceId: currentService.id,
      serviceNameTh: currentService.nameTh,
      serviceNameEn: currentService.nameEn,
      bayType: currentService.bayType,
      bookingDate,
      timeSlot: isCleanroom ? `Drop-off ${cleanroomDropoffTime}` : selectedTimeSlot,
      status: 'confirmed',
      priceEstimate: price,
      notes: notes || undefined,
    });

    setSubmittedBookingId(newBooking.id);

    // Trigger celebration confetti
    try {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#0EA5E9', '#2563EB', '#38BDF8', '#FFFFFF'],
      });
    } catch (err) {
      // ignore
    }
  };

  const resetForm = () => {
    setSubmittedBookingId(null);
    setPrefilledService(null);
    setPrefilledWarrantyBooking(null);
  };

  return (
    <div className="space-y-5 pb-24 pt-2">
      {/* Tab Header Banner */}
      <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-dark-950 via-dark-850 to-dark-950 p-4 sm:p-5 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-3 py-1 text-xs font-bold text-cyan-300 mb-2">
              <Shield className="h-3.5 w-3.5 text-cyan-400" />
              <span>
                {isTh ? 'LINE Rich Menu Button 3: Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­' : 'LINE OA Menu 3: Smart Bay Separation Booking'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              {isTh ? 'Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£ (Online Bay Reservation)' : 'Reserve Studio Bay Slot'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-300 mt-0.5">
              {isTh
                ? 'Ã Â¸Ë†Ã Â¸Â±Ã Â¸â€Ã Â¸ÂªÃ Â¸Â£Ã Â¸Â£Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹â‚¬Ã Â¸â€°Ã Â¸Å¾Ã Â¸Â²Ã Â¸Â°: Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡ Detailing Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â¥Ã Â¸ÂµÃ Â¸â„¢Ã Â¸Â£Ã Â¸Â¹Ã Â¸Â¡Ã Â¸â€ºÃ Â¸Â¥Ã Â¸Â­Ã Â¸â€Ã Â¸ÂÃ Â¸Â¸Ã Â¹Ë†Ã Â¸â„¢Ã Â¸â€žÃ Â¸Â§Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â¸Ã Â¸Â¡Ã Â¸Â­Ã Â¸Â¸Ã Â¸â€œÃ Â¸Â«Ã Â¸Â Ã Â¸Â¹Ã Â¸Â¡Ã Â¸Â´ 22Ã‚Â°C'
                : 'Smart scheduling for Detailing Bays & Temperature-Controlled Cleanrooms.'}
            </p>
          </div>

          <div className="rounded-xl border border-dark-800 bg-dark-900/90 px-3.5 py-2 text-right shrink-0">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
              {isTh ? 'Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â²Ã Â¸â€”Ã Â¸Â³Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­' : 'Operating Hours'}
            </span>
            <span className="text-xs font-mono font-bold text-cyan-300">
              Ã Â¸Ë†Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â£Ã Â¹Å’ - Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â²Ã Â¸Â£Ã Â¹Å’ 08:30 - 18:00
            </span>
            <span className="text-[10px] text-red-400 block font-medium">
              {isTh ? '(Ã Â¸Â«Ã Â¸Â¢Ã Â¸Â¸Ã Â¸â€Ã Â¸â€”Ã Â¸Â¸Ã Â¸ÂÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸Â­Ã Â¸Â²Ã Â¸â€”Ã Â¸Â´Ã Â¸â€¢Ã Â¸Â¢Ã Â¹Å’)' : '(Closed Sundays)'}
            </span>
          </div>
        </div>
      </div>

      {/* Success Confirmation Card */}
      {submittedBookingId ? (
        <div className="rounded-2xl border border-cyan-500/50 bg-gradient-to-b from-dark-850 to-dark-950 p-6 text-center space-y-4 shadow-2xl animate-fade-in">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/40 shadow-cyan-glow/30">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <div className="space-y-1">
            <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-300 border border-cyan-500/30">
              {isTh ? 'Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸ÂªÃ Â¸Â³Ã Â¹â‚¬Ã Â¸Â£Ã Â¹â€¡Ã Â¸Ë† Ã¢â‚¬Â¢ Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢' : 'Booking Confirmed in Studio System'}
            </span>
            <h2 className="text-xl font-bold text-white mt-2">
              {isTh ? 'Ã Â¸â€šÃ Â¸Â­Ã Â¸Å¡Ã Â¸Å¾Ã Â¸Â£Ã Â¸Â°Ã Â¸â€žÃ Â¸Â¸Ã Â¸â€œÃ Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¹â€žÃ Â¸Â§Ã Â¹â€°Ã Â¸Â§Ã Â¸Â²Ã Â¸â€¡Ã Â¹Æ’Ã Â¸Ë† Autoboutique Phuket' : 'Thank You for Choosing Autoboutique'}
            </h2>
            <p className="text-xs text-gray-300">
              {isTh
                ? 'Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸â€”Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢Ã Â¹â€žÃ Â¸â€Ã Â¹â€°Ã Â¸â€“Ã Â¸Â¹Ã Â¸ÂÃ Â¸Å¡Ã Â¸Â£Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â¸Ã Â¸Â¥Ã Â¸â€¡Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â±Ã Â¸â€Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§'
                : 'Your reservation is registered into our studio scheduling workflow.'}
            </p>
          </div>

          <div className="mx-auto max-w-sm rounded-xl border border-dark-800 bg-dark-900 p-4 text-left text-xs space-y-2">
            <div className="flex justify-between border-b border-dark-800 pb-2">
              <span className="text-gray-400">{isTh ? 'Ã Â¸Â£Ã Â¸Â«Ã Â¸Â±Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡:' : 'Booking ID:'}</span>
              <span className="font-mono font-bold text-cyan-300">{submittedBookingId}</span>
            </div>
            <div className="flex justify-between border-b border-dark-800 pb-2">
              <span className="text-gray-400">{isTh ? 'Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’:' : 'Vehicle:'}</span>
              <span className="font-bold text-white">{carBrand} {carModel} ({licensePlate})</span>
            </div>
            <div className="flex justify-between border-b border-dark-800 pb-2">
              <span className="text-gray-400">{isTh ? 'Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£:' : 'Service:'}</span>
              <span className="font-semibold text-cyan-300">{isTh ? currentService.nameTh : currentService.nameEn}</span>
            </div>
            <div className="flex justify-between border-b border-dark-800 pb-2">
              <span className="text-gray-400">{isTh ? 'Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† & Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£:' : 'Date & Bay:'}</span>
              <span className="font-medium text-gray-200">
                {bookingDate} Ã¢â‚¬Â¢ {isCleanroom ? `Drop-off ${cleanroomDropoffTime}` : selectedTimeSlot}
              </span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-gray-400">{isTh ? 'Ã Â¸Â£Ã Â¸Â²Ã Â¸â€žÃ Â¸Â²Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Â¡Ã Â¸Â´Ã Â¸â„¢:' : 'Est. Price:'}</span>
              <span className="font-bold text-white font-mono text-base flex items-baseline gap-1">
                <span className="text-cyan-400 text-xs">Ã Â¸Â¿</span>
                <span>{(currentService.pricing[selectedVehicleSize] || 0).toLocaleString()}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setCustomerTab('tracker');
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-cyan-500 hover:from-royal-500 hover:to-cyan-400 px-6 py-2.5 text-xs font-bold text-white shadow-cyan-glow/30 transition-all"
            >
              <span>{isTh ? 'Ã Â¸â€Ã Â¸Â¹Ã Â¸ÂªÃ Â¸â€“Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â°Ã Â¸Â£Ã Â¸â€“Ã Â¹Æ’Ã Â¸â„¢ Live Tracker' : 'Track Car in Live Tracker'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={resetForm}
              className="w-full sm:w-auto rounded-xl border border-dark-700 bg-dark-800 px-5 py-2.5 text-xs font-medium text-gray-300 hover:text-white transition-all"
            >
              {isTh ? 'Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â±Ã Â¸â„¢Ã Â¸Â­Ã Â¸Â·Ã Â¹Ë†Ã Â¸â„¢Ã Â¹â‚¬Ã Â¸Å¾Ã Â¸Â´Ã Â¹Ë†Ã Â¸Â¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â´Ã Â¸Â¡' : 'Book Another Vehicle'}
            </button>
          </div>
        </div>
      ) : (
        /* Booking Form */
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Sunday Alert Banner */}
          {isSundayWarning && (
            <div className="rounded-xl border border-red-500/50 bg-red-950/40 p-3.5 flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">
                  {isTh ? 'Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸â€ºÃ Â¸Â´Ã Â¸â€Ã Â¸â€”Ã Â¸Â³Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸Â­Ã Â¸Â²Ã Â¸â€”Ã Â¸Â´Ã Â¸â€¢Ã Â¸Â¢Ã Â¹Å’' : 'Studio is Closed on Sundays'}
                </span>
                <p className="text-[11px] text-red-300 mt-0.5">
                  {isTh
                    ? 'Ã Â¸ÂÃ Â¸Â£Ã Â¸Â¸Ã Â¸â€œÃ Â¸Â²Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸ÂÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸Ë†Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â£Ã Â¹Å’Ã Â¸â€“Ã Â¸Â¶Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â²Ã Â¸Â£Ã Â¹Å’ Ã Â¹â‚¬Ã Â¸Å¾Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­Ã Â¹Æ’Ã Â¸Â«Ã Â¹â€°Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸Å Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¸Å“Ã Â¸Â¹Ã Â¹â€°Ã Â¸Å Ã Â¸Â³Ã Â¸â„¢Ã Â¸Â²Ã Â¸ÂÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­'
                    : 'Please choose Monday to Saturday for studio bay preparation.'}
                </p>
              </div>
            </div>
          )}

          {/* Section 1: Choose Service & Size */}
          <div className="rounded-2xl border border-dark-800 bg-dark-850 p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              <span>{isTh ? '1. Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸ÂÃ Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€šÃ Â¸â„¢Ã Â¸Â²Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¸Â§Ã Â¸â€“Ã Â¸Â±Ã Â¸â€¡' : '1. Service & Vehicle Classification'}</span>
            </h2>

            {/* Service Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300">
                {isTh ? 'Ã Â¹ÂÃ Â¸Å¾Ã Â¹â€¡Ã Â¸ÂÃ Â¹â‚¬Ã Â¸ÂÃ Â¸Ë†Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸â€¢Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£' : 'Select Service Package'}
              </label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs font-medium text-white focus:border-cyan-500 focus:outline-none"
              >
                {SERVICE_ITEMS.map((service) => (
                  <option key={service.id} value={service.id}>
                    [{service.brandPartner}] {isTh ? service.nameTh : service.nameEn} Ã¢â‚¬â€ Ã Â¸Â¿
                    {(service.pricing[selectedVehicleSize] || 0).toLocaleString()} (
                    {service.bayType === 'detailing' ? 'Detailing Bay' : 'Studio Cleanroom'})
                  </option>
                ))}
              </select>
            </div>

            {/* Vehicle Size Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-300">
                  {isTh ? 'Ã Â¸â€šÃ Â¸â„¢Ã Â¸Â²Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¸Â§Ã Â¸â€“Ã Â¸Â±Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“ (Vehicle Size)' : 'Vehicle Size Classification'}
                </label>
                <span className="text-[10px] text-cyan-300 font-mono font-bold bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
                  {isTh ? `Ã Â¸â€šÃ Â¸â„¢Ã Â¸Â²Ã Â¸â€Ã Â¸â€ºÃ Â¸Â±Ã Â¸Ë†Ã Â¸Ë†Ã Â¸Â¸Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢: ${selectedVehicleSize}` : `Selected: Size ${selectedVehicleSize}`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {VEHICLE_SIZES.map((size) => (
                  <button
                    type="button"
                    key={size.id}
                    onClick={() => setSelectedVehicleSize(size.id)}
                    className={`py-2 px-1 text-center rounded-lg border text-xs font-bold transition-all ${
                      selectedVehicleSize === size.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400'
                        : 'border-dark-700 bg-dark-900 text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {size.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Bay Type Badge Indicator */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                isCleanroom
                  ? 'border-royal-500/40 bg-royal-950/30 text-royal-200'
                  : 'border-cyan-500/40 bg-cyan-950/30 text-cyan-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-cyan-400" />
                <span className="font-semibold">
                  {isCleanroom
                    ? isTh ? 'Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£: Studio Cleanroom Bay (Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€ºÃ Â¸Â¥Ã Â¸Â­Ã Â¸â€Ã Â¸ÂÃ Â¸Â¸Ã Â¹Ë†Ã Â¸â„¢Ã Â¸Â¡Ã Â¸Â²Ã Â¸â€¢Ã Â¸Â£Ã Â¸ÂÃ Â¸Â²Ã Â¸â„¢Ã Â¸ÂªÃ Â¸Â¹Ã Â¸â€¡)' : 'Assigned: Studio Cleanroom Bay (Dust-Free High Precision)'
                    : isTh ? 'Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£: Wash & Detailing Bay (Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Â£Ã Â¸Â²Ã Â¸Â¢Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â²)' : 'Assigned: Wash & Detailing Bay (Time-Slot Scheduling)'}
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-dark-900/80 px-2 py-1 rounded text-cyan-300">
                {isCleanroom ? (isTh ? 'Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Â¡Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢/Ã Â¹â‚¬Ã Â¸â€¢Ã Â¹â€¡Ã Â¸Â¡Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢' : 'Full Day / Multi-Day') : (isTh ? 'Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡ 1.5 Ã Â¸Å Ã Â¸Â¡.' : '1.5-Hr Slot')}
              </span>
            </div>
          </div>

          {/* Section 2: Date & Time Slot Allocation */}
          <div className="rounded-2xl border border-dark-800 bg-dark-850 p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-cyan-400" />
              <span>{isTh ? '2. Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â²Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£' : '2. Date & Bay Time Allocation'}</span>
            </h2>

            {/* Date Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300">
                {isTh ? 'Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸ÂÃ Â¸Â§Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸â„¢Ã Â¸Â³Ã Â¸Â£Ã Â¸â€“Ã Â¹â‚¬Ã Â¸â€šÃ Â¹â€°Ã Â¸Â²Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­' : 'Appointment Date'}
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={bookingDate}
                  onChange={handleDateChange}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs font-medium text-white focus:border-cyan-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Time Slot Allocation depending on Bay Type */}
            {isCleanroom ? (
              /* Studio Cleanroom Bay: Drop-off Time Picker */
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">
                  {isTh
                    ? 'Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â²Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë†Ã Â¸ÂªÃ Â¸Â°Ã Â¸â€Ã Â¸Â§Ã Â¸ÂÃ Â¸â„¢Ã Â¸Â³Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¡Ã Â¸Â² Drop-off Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸â€žÃ Â¸Â¥Ã Â¸ÂµÃ Â¸â„¢Ã Â¸Â£Ã Â¸Â¹Ã Â¸Â¡'
                    : 'Preferred Drop-off Arrival Time (Cleanroom)'}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['08:30', '09:00', '10:00', '13:00'].map((time) => (
                    <button
                      type="button"
                      key={time}
                      onClick={() => setCleanroomDropoffTime(time)}
                      className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                        cleanroomDropoffTime === time
                          ? 'border-cyan-400 bg-gradient-to-r from-royal-600/30 to-cyan-600/30 text-white ring-1 ring-cyan-400'
                          : 'border-dark-700 bg-dark-900 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {time} Ã Â¸â„¢.
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-400">
                  {isTh
                    ? '* Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£ PPF / Ã Â¹â‚¬Ã Â¸â€žÃ Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸â€¹Ã Â¸Â£Ã Â¸Â²Ã Â¸Â¡Ã Â¸Â´Ã Â¸Â / Ã Â¹ÂÃ Â¸Â£Ã Â¸â€ºÃ Â¸ÂªÃ Â¸Âµ Ã Â¹Æ’Ã Â¸Å Ã Â¹â€°Ã Â¸Â£Ã Â¸Â°Ã Â¸Â¢Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â² 1-3 Ã Â¸Â§Ã Â¸Â±Ã Â¸â„¢ Ã Â¸â€”Ã Â¸ÂµÃ Â¸Â¡Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸Ë†Ã Â¸Â°Ã Â¸Â­Ã Â¸Â±Ã Â¸â€ºÃ Â¹â‚¬Ã Â¸â€Ã Â¸â€¢Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸Å“Ã Â¹Ë†Ã Â¸Â²Ã Â¸â„¢ Live Tracker'
                    : '* PPF, Coating & Wrap jobs take 1-3 days. Live stages will be pushed to your tracker.'}
                </p>
              </div>
            ) : (
              /* Wash & Detailing Bay: 4 Time Slots with Live Capacity */
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-gray-300">
                    {isTh ? 'Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸ÂÃ Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸Â§Ã Â¸Â¥Ã Â¸Â² Detailing Bay (Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¸Â¥Ã Â¸Â° 1.5 Ã Â¸Å Ã Â¸Â¡.)' : 'Detailing Bay Slots (1.5h each)'}
                  </label>
                  <span className="text-[10px] text-gray-400">
                    {isTh ? 'Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸Ë†Ã Â¸Â¸ 2 Ã Â¸â€žÃ Â¸Â±Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡' : 'Max 2 vehicles / slot'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DETAILING_SLOTS.map((slot) => {
                    const { booked, remaining, isFull } = getSlotAvailability(slot.time);
                    const isSelected = selectedTimeSlot === slot.time;

                    return (
                      <button
                        type="button"
                        key={slot.time}
                        disabled={isFull}
                        onClick={() => setSelectedTimeSlot(slot.time)}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                          isFull
                            ? 'border-dark-800 bg-dark-950/50 opacity-40 cursor-not-allowed text-gray-500'
                            : isSelected
                            ? 'border-cyan-400 bg-cyan-950/30 text-white ring-1 ring-cyan-400'
                            : 'border-dark-700 bg-dark-900 text-gray-300 hover:border-gray-500'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Clock className={`h-4 w-4 ${isSelected ? 'text-cyan-400' : 'text-gray-400'}`} />
                          <span className="text-xs font-bold font-mono">{slot.time}</span>
                        </div>

                        <div className="text-[10px] font-bold">
                          {isFull ? (
                            <span className="text-red-400 bg-red-950/60 px-2 py-0.5 rounded border border-red-900/60">
                              {isTh ? 'Ã Â¹â‚¬Ã Â¸â€¢Ã Â¹â€¡Ã Â¸Â¡Ã Â¹ÂÃ Â¸Â¥Ã Â¹â€°Ã Â¸Â§ (FULL)' : 'FULL'}
                            </span>
                          ) : (
                            <span className="text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/60">
                              {isTh ? `Ã Â¸Â§Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡ ${remaining}/2 Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡` : `${remaining}/2 Available`}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Customer & Car Details */}
          <div className="rounded-2xl border border-dark-800 bg-dark-850 p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
              <Car className="h-4 w-4 text-cyan-400" />
              <span>{isTh ? '3. Ã Â¸â€šÃ Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸Â¹Ã Â¸Â¥Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Ë†Ã Â¹â€°Ã Â¸Â²Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸Â£Ã Â¸â€“' : '3. Vehicle & Contact Information'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Customer Name */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300 flex items-center gap-1">
                  <User className="h-3 w-3 text-cyan-400" />
                  {isTh ? 'Ã Â¸Å Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­-Ã Â¸â„¢Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸ÂÃ Â¸Â¸Ã Â¸Â¥ Ã Â¸Å“Ã Â¸Â¹Ã Â¹â€°Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­' : 'Customer Full Name'}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ Ã Â¸â€žÃ Â¸Â¸Ã Â¸â€œÃ Â¸ÂÃ Â¸Â´Ã Â¸â€¢Ã Â¸â€¢Ã Â¸Â´Ã Â¸ËœÃ Â¸Â±Ã Â¸Å "
                  required
                />
              </div>

              {/* Phone */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300 flex items-center gap-1">
                  <Phone className="h-3 w-3 text-cyan-400" />
                  {isTh ? 'Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸Â­Ã Â¸Â£Ã Â¹Å’Ã Â¹â€šÃ Â¸â€”Ã Â¸Â£Ã Â¸Â¨Ã Â¸Â±Ã Â¸Å¾Ã Â¸â€”Ã Â¹Å’ (Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¹Ë†Ã Â¸Â­Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­)' : 'Contact Phone'}
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none font-mono"
                  placeholder="08X-XXX-XXXX"
                  required
                />
              </div>

              {/* Car Brand */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300">
                  {isTh ? 'Ã Â¸Â¢Ã Â¸ÂµÃ Â¹Ë†Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’ (Brand)' : 'Car Brand'}
                </label>
                <input
                  type="text"
                  value={carBrand}
                  onChange={(e) => setCarBrand(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ Porsche, BMW, Mercedes"
                  required
                />
              </div>

              {/* Car Model */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300">
                  {isTh ? 'Ã Â¸Â£Ã Â¸Â¸Ã Â¹Ë†Ã Â¸â„¢Ã Â¸Â£Ã Â¸â€“Ã Â¸Â¢Ã Â¸â„¢Ã Â¸â€¢Ã Â¹Å’ (Model)' : 'Car Model'}
                </label>
                <input
                  type="text"
                  value={carModel}
                  onChange={(e) => setCarModel(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ 911 Carrera, M2, Alphard"
                  required
                />
              </div>

              {/* License Plate */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300">
                  {isTh ? 'Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸â€šÃ Â¸â€”Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸â„¢Ã Â¸Â£Ã Â¸â€“' : 'License Plate'}
                </label>
                <input
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none font-mono"
                  placeholder="Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ Ã Â¸ÂÃ Â¸â€š 8888"
                  required
                />
              </div>

              {/* Province */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-300">
                  {isTh ? 'Ã Â¸Ë†Ã Â¸Â±Ã Â¸â€¡Ã Â¸Â«Ã Â¸Â§Ã Â¸Â±Ã Â¸â€Ã Â¸â€ºÃ Â¹â€°Ã Â¸Â²Ã Â¸Â¢Ã Â¸â€”Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸ÂµÃ Â¸Â¢Ã Â¸â„¢' : 'Province'}
                </label>
                <input
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="Ã Â¸Â Ã Â¸Â¹Ã Â¹â‚¬Ã Â¸ÂÃ Â¹â€¡Ã Â¸â€¢, Ã Â¸ÂÃ Â¸Â£Ã Â¸Â¸Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€”Ã Â¸Å¾Ã Â¸Â¯"
                  required
                />
              </div>
            </div>

            {/* Special Requests / Notes */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-300">
                {isTh ? 'Ã Â¸Â«Ã Â¸Â¡Ã Â¸Â²Ã Â¸Â¢Ã Â¹â‚¬Ã Â¸Â«Ã Â¸â€¢Ã Â¸Â¸Ã Â¸Å¾Ã Â¸Â´Ã Â¹â‚¬Ã Â¸Â¨Ã Â¸Â© / Ã Â¸ÂÃ Â¸Â³Ã Â¸Å Ã Â¸Â±Ã Â¸Å¡Ã Â¸Å Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡' : 'Special Notes or Focus Points'}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-dark-700 bg-dark-900 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                placeholder={isTh ? 'Ã Â¹â‚¬Ã Â¸Å Ã Â¹Ë†Ã Â¸â„¢ Ã Â¸Â£Ã Â¸Â°Ã Â¸Â§Ã Â¸Â±Ã Â¸â€¡Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â­ Forged, Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¹â€°Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â£Ã Â¹â€¡Ã Â¸Ë†Ã Â¸ÂÃ Â¹Ë†Ã Â¸Â­Ã Â¸â„¢ 17:00, Ã Â¸â„¢Ã Â¸Â±Ã Â¸â€Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸Â£Ã Â¸Â°Ã Â¸Â¢Ã Â¸Â° 6 Ã Â¹â‚¬Ã Â¸â€Ã Â¸Â·Ã Â¸Â­Ã Â¸â„¢' : 'e.g. Forged wheels, pickup before 17:00, etc.'}
              ></textarea>
            </div>
          </div>

          {/* Pricing Summary & Submit (Crisp White & Royal Blue / Cyan Gradient) */}
          <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-dark-950 via-dark-850 to-dark-950 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div>
              <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
                {isTh ? 'Ã Â¸Â¢Ã Â¸Â­Ã Â¸â€Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¸Â¡Ã Â¸Â²Ã Â¸â€œÃ Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸ÂªÃ Â¸Â¸Ã Â¸â€”Ã Â¸ËœÃ Â¸Â´ (Ã Â¹â€žÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Â¡Ã Â¸ÂµÃ Â¸â€žÃ Â¹Ë†Ã Â¸Â²Ã Â¸ËœÃ Â¸Â£Ã Â¸Â£Ã Â¸Â¡Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡Ã Â¹ÂÃ Â¸Â­Ã Â¸Å¡Ã Â¹ÂÃ Â¸ÂÃ Â¸â€¡)' : 'Estimated Total (Zero Hidden Fees)'}
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-black text-white font-mono flex items-baseline gap-1">
                  <span className="text-cyan-400 text-base font-bold">Ã Â¸Â¿</span>
                  <span>{(currentService.pricing[selectedVehicleSize] || 0).toLocaleString()}</span>
                </span>
                <span className="text-xs text-gray-400">
                  ({isTh ? `Ã Â¹â€žÃ Â¸â€¹Ã Â¸ÂªÃ Â¹Å’ ${selectedVehicleSize}` : `Size ${selectedVehicleSize}`})
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSundayWarning}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-8 py-3 text-sm font-extrabold shadow-lg transition-all ${
                isSundayWarning
                  ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-royal-600 via-royal-500 to-cyan-500 hover:from-royal-500 hover:to-cyan-400 text-white shadow-cyan-glow/40 active:scale-95'
              }`}
            >
              <span>{isTh ? 'Ã Â¸Â¢Ã Â¸Â·Ã Â¸â„¢Ã Â¸Â¢Ã Â¸Â±Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€”Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Âµ' : 'Confirm Bay Reservation'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
};


