'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Language,
  AppView,
  CustomerTab,
  VehicleSize,
  ServiceCategoryId,
  ServiceItem,
  Booking,
  CarTrackerJob,
  EWarrantyCard,
  LineFlexMessagePayload,
  StagePhoto,
} from '@/types';
import {
  MOCK_BOOKINGS,
  MOCK_ACTIVE_JOBS,
  MOCK_WARRANTIES,
  SERVICE_ITEMS,
} from '@/data/mockData';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  view: AppView;
  setView: (view: AppView) => void;
  customerTab: CustomerTab;
  setCustomerTab: (tab: CustomerTab) => void;
  selectedVehicleSize: VehicleSize;
  setSelectedVehicleSize: (size: VehicleSize) => void;
  selectedCategory: ServiceCategoryId;
  setSelectedCategory: (cat: ServiceCategoryId) => void;
  prefilledService: ServiceItem | null;
  setPrefilledService: (service: ServiceItem | null) => void;
  prefilledWarrantyBooking: EWarrantyCard | null;
  setPrefilledWarrantyBooking: (card: EWarrantyCard | null) => void;
  bookings: Booking[];
  addBooking: (booking: Omit<Booking, 'id' | 'createdAt'>) => Booking;
  updateBookingStatus: (id: string, status: Booking['status']) => void;
  cancelBooking: (id: string) => void;
  activeJobs: CarTrackerJob[];
  selectedJobId: string;
  setSelectedJobId: (id: string) => void;
  advanceJobStage: (jobId: string) => void;
  regressJobStage: (jobId: string) => void;
  toggleStageChecklistItem: (jobId: string, stageNum: number, itemIndex: number) => void;
  addStagePhoto: (jobId: string, stageNum: number, photo: Omit<StagePhoto, 'id'>) => void;
  warranties: EWarrantyCard[];
  liffFrameMode: boolean;
  toggleLiffFrame: () => void;
  activeModal: 'aftercare_ppf' | 'aftercare_ceramic' | null;
  setActiveModal: (modal: 'aftercare_ppf' | 'aftercare_ceramic' | null) => void;
  selectedInspectionJob: CarTrackerJob | null;
  setSelectedInspectionJob: (job: CarTrackerJob | null) => void;
  lineToastPayload: LineFlexMessagePayload | null;
  showLineToast: (payload: LineFlexMessagePayload) => void;
  closeLineToast: () => void;
  activeLightboxPhoto: StagePhoto | null;
  setActiveLightboxPhoto: (photo: StagePhoto | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('th');
  const [view, setView] = useState<AppView>('customer');
  const [customerTab, setCustomerTab] = useState<CustomerTab>('catalog');
  const [selectedVehicleSize, setSelectedVehicleSize] = useState<VehicleSize>('M');
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategoryId>('ceramic');
  const [prefilledService, setPrefilledService] = useState<ServiceItem | null>(null);
  const [prefilledWarrantyBooking, setPrefilledWarrantyBooking] = useState<EWarrantyCard | null>(null);
  const [bookings, setBookings] = useState<Booking[]>(MOCK_BOOKINGS);
  const [activeJobs, setActiveJobs] = useState<CarTrackerJob[]>(MOCK_ACTIVE_JOBS);
  const [selectedJobId, setSelectedJobId] = useState<string>('JOB-M2-8888');
  const [warranties, setWarranties] = useState<EWarrantyCard[]>(MOCK_WARRANTIES);
  const [liffFrameMode, setLiffFrameMode] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<'aftercare_ppf' | 'aftercare_ceramic' | null>(null);
  const [selectedInspectionJob, setSelectedInspectionJob] = useState<CarTrackerJob | null>(null);
  const [lineToastPayload, setLineToastPayload] = useState<LineFlexMessagePayload | null>(null);
  const [activeLightboxPhoto, setActiveLightboxPhoto] = useState<StagePhoto | null>(null);

  // Toggle language between TH and EN
  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'th' ? 'en' : 'th'));
  };

  const toggleLiffFrame = () => {
    setLiffFrameMode((prev) => !prev);
  };

  const showLineToast = (payload: LineFlexMessagePayload) => {
    setLineToastPayload(payload);
  };

  const closeLineToast = () => {
    setLineToastPayload(null);
  };

  // Add a new booking and automatically sync with active jobs if applicable
  const addBooking = (bookingData: Omit<Booking, 'id' | 'createdAt'>): Booking => {
    const newId = `BK-${new Date().getFullYear()}-${String(bookings.length + 86).padStart(3, '0')}`;
    const now = new Date();
    const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newBooking: Booking = {
      ...bookingData,
      id: newId,
      createdAt,
    };

    setBookings((prev) => [newBooking, ...prev]);

    // Also auto-create a Job in the live tracker so user can track it right away!
    const matchedService = SERVICE_ITEMS.find((s) => s.id === bookingData.serviceId);
    const newJobId = `JOB-${bookingData.licensePlate.replace(/\s+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const newJob: CarTrackerJob = {
      id: newJobId,
      bookingId: newId,
      customerName: bookingData.customerName,
      phone: bookingData.customerPhone,
      carBrand: bookingData.carBrand,
      carModel: bookingData.carModel,
      carColor: 'Metallic Black',
      licensePlate: bookingData.licensePlate,
      province: bookingData.province || 'Ã Â¸Â Ã Â¸Â¹Ã Â¹â‚¬Ã Â¸ÂÃ Â¹â€¡Ã Â¸â€¢',
      vehicleSize: bookingData.vehicleSize,
      serviceNameTh: bookingData.serviceNameTh,
      serviceNameEn: bookingData.serviceNameEn,
      brandPartner: matchedService?.brandPartner || 'Autoboutique',
      bayNameTh: bookingData.bayType === 'detailing' ? 'Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â´Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£ Detailing Bay 2' : 'Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­ Ã Â¸â€žÃ Â¸Â¥Ã Â¸ÂµÃ Â¸â„¢Ã Â¸Â£Ã Â¸Â¹Ã Â¸Â¡ Bay 1',
      bayNameEn: bookingData.bayType === 'detailing' ? 'Detailing Bay 2' : 'Studio Cleanroom Bay 1',
      leadTechnician: 'Ã Â¸Å Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸Â­Ã Â¸Â (Master Certified)',
      startDate: `${bookingData.bookingDate} ${bookingData.timeSlot || '09:00'}`,
      estimatedFinish: `${bookingData.bookingDate} 17:00`,
      currentStage: 1,
      inspectionPhotoCount: 3,
      stages: [
        {
          stage: 1,
          titleTh: '1. Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¶Ã Â¸ÂÃ Â¸Â£Ã Â¸Â­Ã Â¸Â¢Ã Â¹â‚¬Ã Â¸â€Ã Â¸Â´Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â±Ã Â¸â„¢ (Vehicle Inspection)',
          titleEn: '1. Vehicle Reception & 360Ã‚Â° Inspection',
          subtitleTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â§Ã Â¸Â±Ã Â¸â€Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸ÂªÃ Â¸ÂµÃ Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Ë†Ã Â¸Â¸Ã Â¸â€Ã Â¸â€¢Ã Â¸Â³Ã Â¸Â«Ã Â¸â„¢Ã Â¸Â´Ã Â¹â‚¬Ã Â¸â€Ã Â¸Â´Ã Â¸Â¡ 360Ã‚Â°',
          subtitleEn: 'Paint condition and pre-existing defect mapping',
          timestamp: 'Ã Â¹â‚¬Ã Â¸Å¾Ã Â¸Â´Ã Â¹Ë†Ã Â¸â€¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“ (Just Checked-in)',
          technician: 'Ã Â¸Å Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¸Å¡Ã Â¸Â­Ã Â¸Â¢ & Ã Â¸Å Ã Â¹Ë†Ã Â¸Â²Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸Â­Ã Â¸Â',
          notesTh: 'Ã Â¹â‚¬Ã Â¸â€ºÃ Â¸Â´Ã Â¸â€Ã Â¹Æ’Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¹Æ’Ã Â¸Â«Ã Â¸Â¡Ã Â¹Ë†Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢ Ã Â¸Â£Ã Â¸Â­Ã Â¸â€žÃ Â¸Â´Ã Â¸Â§Ã Â¸â€šÃ Â¸Â¶Ã Â¹â€°Ã Â¸â„¢Ã Â¸Â®Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢Ã Â¸â€”Ã Â¹Å’Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â±Ã Â¸â„¢',
          notesEn: 'New service order initiated. Staged for initial inspection checklist.',
          checklist: [
            { labelTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¹â‚¬Ã Â¸Å Ã Â¹â€¡Ã Â¸ÂÃ Â¸Â£Ã Â¸Â­Ã Â¸Â¢Ã Â¸â€šÃ Â¸ÂµÃ Â¸â€Ã Â¸â€šÃ Â¹Ë†Ã Â¸Â§Ã Â¸â„¢Ã Â¹â‚¬Ã Â¸â€Ã Â¸Â´Ã Â¸Â¡Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â±Ã Â¸â„¢Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€“Ã Â¹Ë†Ã Â¸Â²Ã Â¸Â¢Ã Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¶Ã Â¸Â', labelEn: '360 photographic inspection', done: true },
            { labelTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â§Ã Â¸Â±Ã Â¸â€Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸Â«Ã Â¸â„¢Ã Â¸Â²Ã Â¸Å Ã Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸ÂªÃ Â¸ÂµÃ Â¸â€Ã Â¹â€°Ã Â¸Â§Ã Â¸Â¢Ã Â¹â‚¬Ã Â¸â€žÃ Â¸Â£Ã Â¸Â·Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡ Digital Gauge', labelEn: 'Paint gauge depth scanning', done: false },
            { labelTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸ÂªÃ Â¸Â±Ã Â¸Â¡Ã Â¸Â Ã Â¸Â²Ã Â¸Â£Ã Â¸Â°Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¹â€žÃ Â¸Å¸Ã Â¸Å¸Ã Â¹â€°Ã Â¸Â²Ã Â¸Â Ã Â¸Â²Ã Â¸Â¢Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â£Ã Â¸â€“', labelEn: 'Cockpit & electrical systems check', done: true },
          ],
          photos: [
            {
              id: 'ph-new-1',
              url: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80',
              captionTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Å¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€”Ã Â¸Â¶Ã Â¸ÂÃ Â¸Ë†Ã Â¸Â¸Ã Â¸â€Ã Â¸â€¢Ã Â¸Â³Ã Â¸Â«Ã Â¸â„¢Ã Â¸Â´Ã Â¹â‚¬Ã Â¸â€Ã Â¸Â´Ã Â¸Â¡',
              captionEn: 'Vehicle check-in condition documentation',
              timestamp: 'Ã Â¹â‚¬Ã Â¸Å¾Ã Â¸Â´Ã Â¹Ë†Ã Â¸â€¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“',
              type: 'before',
            },
          ],
        },
        {
          stage: 2,
          titleTh: '2. Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸â€¢Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Â¡Ã Â¸Å“Ã Â¸Â´Ã Â¸Â§Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€šÃ Â¸Â±Ã Â¸â€Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸ÂªÃ Â¸Âµ (Surface Prep)',
          titleEn: '2. Surface Prep & Decontamination',
          subtitleTh: 'Ã Â¸Â¥Ã Â¹â€°Ã Â¸Â²Ã Â¸â€¡Ã Â¸â€”Ã Â¸Â³Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â°Ã Â¸Â­Ã Â¸Â²Ã Â¸â€ 12 Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢ Ã Â¸Â¥Ã Â¸Â¹Ã Â¸Å¡Ã Â¸â€Ã Â¸Â´Ã Â¸â„¢Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â³Ã Â¸Â¡Ã Â¸Â±Ã Â¸â„¢ Ã Â¸â€šÃ Â¸Â±Ã Â¸â€Ã Â¸Â¥Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â­Ã Â¸Â¢',
          subtitleEn: 'Intensive decontamination and paint correction',
          checklist: [
            { labelTh: 'Ã Â¸ÂªÃ Â¸Â¥Ã Â¸Â²Ã Â¸Â¢Ã Â¸â€žÃ Â¸Â£Ã Â¸Â²Ã Â¸Å¡Ã Â¸Â¢Ã Â¸Â²Ã Â¸â€¡Ã Â¸Â¡Ã Â¸Â°Ã Â¸â€¢Ã Â¸Â­Ã Â¸Â¢Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸Å“Ã Â¸â€¡Ã Â¹â‚¬Ã Â¸Â«Ã Â¸Â¥Ã Â¹â€¡Ã Â¸ÂÃ Â¸Å“Ã Â¹â€°Ã Â¸Â²Ã Â¹â‚¬Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â', labelEn: 'Iron & tar decontamination', done: false },
            { labelTh: 'Ã Â¸Â¥Ã Â¸Â¹Ã Â¸Å¡Ã Â¸â€Ã Â¸Â´Ã Â¸â„¢Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â³Ã Â¸Â¡Ã Â¸Â±Ã Â¸â„¢Ã Â¸â€šÃ Â¸Ë†Ã Â¸Â±Ã Â¸â€Ã Â¸Â¥Ã Â¸Â°Ã Â¸Â­Ã Â¸Â­Ã Â¸â€¡Ã Â¹â€žÃ Â¸Â­Ã Â¹â‚¬Ã Â¸ÂÃ Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸â€”Ã Â¸Â°Ã Â¹â‚¬Ã Â¸Â¥Ã Â¸Â Ã Â¸Â¹Ã Â¹â‚¬Ã Â¸ÂÃ Â¹â€¡Ã Â¸â€¢', labelEn: 'Coastal sea-salt clay therapy', done: false },
            { labelTh: 'Ã Â¸â€šÃ Â¸Â±Ã Â¸â€Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸ÂªÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸Å“Ã Â¸Â´Ã Â¸Â§Ã Â¸ÂªÃ Â¸Âµ Stage 1-2', labelEn: 'Paint correction polishing', done: false },
          ],
        },
        {
          stage: 3,
          titleTh: '3. Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¹â€°Ã Â¸â€¡Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­Ã Â¸â€ºÃ Â¸Â¥Ã Â¸Â­Ã Â¸â€Ã Â¸ÂÃ Â¸Â¸Ã Â¹Ë†Ã Â¸â„¢ (Cleanroom Studio)',
          titleEn: '3. Cleanroom Installation / Application',
          subtitleTh: 'Ã Â¸Â¥Ã Â¸â€¡Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â³Ã Â¸Â¢Ã Â¸Â²Ã Â¹â‚¬Ã Â¸â€žÃ Â¸Â¥Ã Â¸Â·Ã Â¸Â­Ã Â¸Å¡Ã Â¹â‚¬Ã Â¸â€¹Ã Â¸Â£Ã Â¸Â²Ã Â¸Â¡Ã Â¸Â´Ã Â¸Â Ã Â¸Â«Ã Â¸Â£Ã Â¸Â·Ã Â¸Â­ Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¹â€°Ã Â¸â€¡Ã Â¸Å¸Ã Â¸Â´Ã Â¸Â¥Ã Â¹Å’Ã Â¸Â¡ PPF Ã Â¹Æ’Ã Â¸â„¢Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¹ÂÃ Â¸Â­Ã Â¸Â£Ã Â¹Å’Ã Â¸â€žÃ Â¸Â§Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â¸Ã Â¸Â¡Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸Å Ã Â¸Â·Ã Â¹â€°Ã Â¸â„¢',
          subtitleEn: 'Application under strict dust-free temperature control',
          checklist: [
            { labelTh: 'Ã Â¸â€”Ã Â¸Â³Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â°Ã Â¸Â­Ã Â¸Â²Ã Â¸â€Ã Â¸Å¾Ã Â¸Â·Ã Â¹â€°Ã Â¸â„¢Ã Â¸Å“Ã Â¸Â´Ã Â¸Â§Ã Â¸â€Ã Â¹â€°Ã Â¸Â§Ã Â¸Â¢Ã Â¸ÂªÃ Â¸Â²Ã Â¸Â£Ã Â¸â€šÃ Â¸Ë†Ã Â¸Â±Ã Â¸â€Ã Â¸â€žÃ Â¸Â£Ã Â¸Â²Ã Â¸Å¡Ã Â¸â„¢Ã Â¹â€°Ã Â¸Â³Ã Â¸Â¡Ã Â¸Â±Ã Â¸â„¢ IPA', labelEn: 'IPA surface sterilisation', done: false },
            { labelTh: 'Ã Â¸â€¢Ã Â¸Â´Ã Â¸â€Ã Â¸â€¢Ã Â¸Â±Ã Â¹â€°Ã Â¸â€¡Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢Ã Â¸Â¡Ã Â¸Â²Ã Â¸â€¢Ã Â¸Â£Ã Â¸ÂÃ Â¸Â²Ã Â¸â„¢Ã Â¸ÂªÃ Â¸â€¢Ã Â¸Â¹Ã Â¸â€Ã Â¸Â´Ã Â¹â€šÃ Â¸Â­ C-Cube', labelEn: 'C-Cube studio installation standard', done: false },
          ],
        },
        {
          stage: 4,
          titleTh: '4. Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â¸Ã Â¸â€œÃ Â¸Â Ã Â¸Â²Ã Â¸Å¾Ã Â¸â€Ã Â¹â€°Ã Â¸Â§Ã Â¸Â¢Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¹â€žÃ Â¸Å¸Ã Â¹â‚¬Ã Â¸â€°Ã Â¸Å¾Ã Â¸Â²Ã Â¸Â° (Studio Light QC)',
          titleEn: '4. Studio Light Quality Control',
          subtitleTh: 'Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸â€Ã Â¹â€°Ã Â¸Â§Ã Â¸Â¢Ã Â¸Â£Ã Â¸Â°Ã Â¸Å¡Ã Â¸Å¡Ã Â¹â€žÃ Â¸Å¸ Hexagon Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¹â‚¬Ã Â¸Å Ã Â¹â€¡Ã Â¸ÂÃ Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¹â‚¬Ã Â¸Â£Ã Â¸ÂµÃ Â¸Â¢Ã Â¸Å¡Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¢ 100%',
          subtitleEn: 'Hexagon lighting defect detection and edge verification',
          checklist: [
            { labelTh: 'Ã Â¸ÂªÃ Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¹â€žÃ Â¸Å¸ SunMatch Ã Â¸â€¢Ã Â¸Â£Ã Â¸Â§Ã Â¸Ë†Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â¡Ã Â¹Ë†Ã Â¸Â³Ã Â¹â‚¬Ã Â¸ÂªÃ Â¸Â¡Ã Â¸Â­Ã Â¸â€šÃ Â¸Â­Ã Â¸â€¡Ã Â¸Å“Ã Â¸Â´Ã Â¸Â§Ã Â¸â€¡Ã Â¸Â²Ã Â¸â„¢', labelEn: 'SunMatch uniformity check', done: false },
            { labelTh: 'Ã Â¸â€”Ã Â¸â€Ã Â¸ÂªÃ Â¸Â­Ã Â¸Å¡Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸â€žÃ Â¸Â·Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â±Ã Â¸Â§Ã Â¹ÂÃ Â¸Â¥Ã Â¸Â°Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£Ã Â¸Â¢Ã Â¸Â¶Ã Â¸â€Ã Â¹â‚¬Ã Â¸ÂÃ Â¸Â²Ã Â¸Â°', labelEn: 'Adhesion & hydrophobicity test', done: false },
          ],
        },
        {
          stage: 5,
          titleTh: '5. Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¸Â¡Ã Â¸Â­Ã Â¸Å¡Ã Â¸Â£Ã Â¸â€“ (Ready for Pickup)',
          titleEn: '5. Ready for Customer Pickup',
          subtitleTh: 'Ã Â¸Â£Ã Â¸â€“Ã Â¸Ë†Ã Â¸Â­Ã Â¸â€Ã Â¸Â£Ã Â¸Â­Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¸Â¡Ã Â¸Â­Ã Â¸Å¡ Ã Â¸â€œ Ã Â¸Å Ã Â¹Ë†Ã Â¸Â­Ã Â¸â€¡Ã Â¸ÂªÃ Â¹Ë†Ã Â¸â€¡Ã Â¸Â¡Ã Â¸Â­Ã Â¸Å¡ VIP Ã Â¸Å¾Ã Â¸Â£Ã Â¹â€°Ã Â¸Â­Ã Â¸Â¡Ã Â¹Æ’Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¸ÂÃ Â¸Â±Ã Â¸â„¢ E-Warranty',
          subtitleEn: 'Staged at VIP Lounge with digital warranty registered',
          checklist: [
            { labelTh: 'Ã Â¸â€”Ã Â¸Â³Ã Â¸â€žÃ Â¸Â§Ã Â¸Â²Ã Â¸Â¡Ã Â¸ÂªÃ Â¸Â°Ã Â¸Â­Ã Â¸Â²Ã Â¸â€Ã Â¸Â«Ã Â¹â€°Ã Â¸Â­Ã Â¸â€¡Ã Â¹â€šÃ Â¸â€Ã Â¸Â¢Ã Â¸ÂªÃ Â¸Â²Ã Â¸Â£Ã Â¸Â£Ã Â¸Â­Ã Â¸Å¡Ã Â¸ÂªÃ Â¸Â¸Ã Â¸â€Ã Â¸â€”Ã Â¹â€°Ã Â¸Â²Ã Â¸Â¢', labelEn: 'Final interior detailing wipe', done: false },
            { labelTh: 'Ã Â¸Â­Ã Â¸Â­Ã Â¸ÂÃ Â¹Æ’Ã Â¸Å¡Ã Â¸Â£Ã Â¸Â±Ã Â¸Å¡Ã Â¸â€ºÃ Â¸Â£Ã Â¸Â°Ã Â¸ÂÃ Â¸Â±Ã Â¸â„¢Ã Â¸â€Ã Â¸Â´Ã Â¸Ë†Ã Â¸Â´Ã Â¸â€”Ã Â¸Â±Ã Â¸Â¥ E-Warranty', labelEn: 'Issuance of Digital E-Warranty Card', done: false },
          ],
        },
      ],
    };

    setActiveJobs((prev) => [newJob, ...prev]);
    setSelectedJobId(newJobId);

    return newBooking;
  };

  const updateBookingStatus = (id: string, status: Booking['status']) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status } : b))
    );
  };

  const cancelBooking = (id: string) => {
    updateBookingStatus(id, 'cancelled');
  };

  // Add a photo to a specific stage of a job
  const addStagePhoto = (jobId: string, stageNum: number, photo: Omit<StagePhoto, 'id'>) => {
    setActiveJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        const newPhoto: StagePhoto = {
          ...photo,
          id: `ph-user-${Date.now().toString().slice(-5)}`,
        };
        const updatedStages = job.stages.map((st) => {
          if (st.stage !== stageNum) return st;
          return {
            ...st,
            photos: [...(st.photos || []), newPhoto],
          };
        });
        return {
          ...job,
          stages: updatedStages,
          inspectionPhotoCount: job.inspectionPhotoCount + 1,
        };
      })
    );
  };

  // Advance stage for a car in the live tracker (Stage 1 -> 2 -> 3 -> 4 -> 5)
  // and trigger simulated LINE Flex Message preview toast!
  const advanceJobStage = (jobId: string) => {
    setActiveJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        const nextStage = Math.min(5, job.currentStage + 1) as 1 | 2 | 3 | 4 | 5;
        const now = new Date();
        const timeStr = `${now.getDate()} Ã Â¸Å¾.Ã Â¸Â¢. ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const updatedStages = job.stages.map((st) => {
          if (st.stage === job.currentStage) {
            // mark previous stage checklist as all completed
            return {
              ...st,
              timestamp: st.timestamp && !st.timestamp.includes('Progress') ? st.timestamp : timeStr,
              checklist: st.checklist.map((c) => ({ ...c, done: true })),
            };
          }
          if (st.stage === nextStage) {
            return {
              ...st,
              timestamp: nextStage === 5 ? timeStr : 'Ã Â¸ÂÃ Â¸Â³Ã Â¸Â¥Ã Â¸Â±Ã Â¸â€¡Ã Â¸â€Ã Â¸Â³Ã Â¹â‚¬Ã Â¸â„¢Ã Â¸Â´Ã Â¸â„¢Ã Â¸ÂÃ Â¸Â²Ã Â¸Â£ (In Progress)',
            };
          }
          return st;
        });

        const targetStageObj = updatedStages.find((st) => st.stage === nextStage);
        const stageTitle = targetStageObj
          ? targetStageObj.titleTh
          : `Ã Â¸â€šÃ Â¸Â±Ã Â¹â€°Ã Â¸â„¢Ã Â¸â€¢Ã Â¸Â­Ã Â¸â„¢Ã Â¸â€”Ã Â¸ÂµÃ Â¹Ë† ${nextStage}`;

        // Trigger realistic LINE Official Account Flex Message notification toast
        setLineToastPayload({
          isOpen: true,
          carPlate: job.licensePlate,
          province: job.province,
          carBrand: job.carBrand,
          carModel: job.carModel,
          customerName: job.customerName,
          serviceName: job.serviceNameTh,
          stageNumber: nextStage,
          stageTitle,
          timestamp: timeStr,
          progressPercent: nextStage * 20,
          bayName: job.bayNameTh,
          photoUrl: targetStageObj?.photos?.[0]?.url || 'https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=600&q=80',
        });

        return {
          ...job,
          currentStage: nextStage,
          stages: updatedStages,
        };
      })
    );
  };

  // Regress stage for admin if they made a mistake
  const regressJobStage = (jobId: string) => {
    setActiveJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        const prevStage = Math.max(1, job.currentStage - 1) as 1 | 2 | 3 | 4 | 5;
        return {
          ...job,
          currentStage: prevStage,
        };
      })
    );
  };

  // Toggle specific checklist item on stage
  const toggleStageChecklistItem = (jobId: string, stageNum: number, itemIndex: number) => {
    setActiveJobs((prev) =>
      prev.map((job) => {
        if (job.id !== jobId) return job;
        const updatedStages = job.stages.map((st) => {
          if (st.stage !== stageNum) return st;
          const updatedChecklist = st.checklist.map((item, idx) =>
            idx === itemIndex ? { ...item, done: !item.done } : item
          );
          return { ...st, checklist: updatedChecklist };
        });
        return { ...job, stages: updatedStages };
      })
    );
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        view,
        setView,
        customerTab,
        setCustomerTab,
        selectedVehicleSize,
        setSelectedVehicleSize,
        selectedCategory,
        setSelectedCategory,
        prefilledService,
        setPrefilledService,
        prefilledWarrantyBooking,
        setPrefilledWarrantyBooking,
        bookings,
        addBooking,
        updateBookingStatus,
        cancelBooking,
        activeJobs,
        selectedJobId,
        setSelectedJobId,
        advanceJobStage,
        regressJobStage,
        toggleStageChecklistItem,
        addStagePhoto,
        warranties,
        liffFrameMode,
        toggleLiffFrame,
        activeModal,
        setActiveModal,
        selectedInspectionJob,
        setSelectedInspectionJob,
        lineToastPayload,
        showLineToast,
        closeLineToast,
        activeLightboxPhoto,
        setActiveLightboxPhoto,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};


