'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import { getNextAvailableDateBangkok, getDynamicWeeksSchedule } from '@/utils/bookingLogic';
import {
  Calendar as CalendarIcon,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Phone,
  Car,
  AlertCircle,
  X,
  Sparkles,
  ChevronDown,
  Trash2,
  Plus,
  Lock,
  Unlock,
  Star,
  Info,
  Gift,
  Download,
  Share2,
  RefreshCw,
  ExternalLink,
  QrCode,
  Printer,
  Receipt,
  Ticket,
  Wallet,
  TrendingUp,
  CheckCheck,
  Edit,
  DollarSign,
  BarChart3,
  Send,
  Upload,
  Copy,
  FileCheck,
  ShieldAlert,
  Award,
  MapPin,
  CheckSquare,
  BadgeCheck,
  Users,
  Search,
  Filter,
  Smartphone,
  Landmark,
  ArrowRight,
  Sun,
  Moon,
  MessageCircle,
  FileSpreadsheet,
  FileText,
  Table,
  ClipboardCopy,
  Eye,
} from 'lucide-react';

import {
  calculatePrice,
  getSlotAvailability,
  mapStatusToStage,
  getStageDetails,
  getWarrantyInfo,
  getServiceName,
  generateGoogleCalendarUrl,
  generateIcsCalendarContent,
  SERVICE_SUB_OPTIONS,
  WEEKS_SCHEDULE,
  ADVANCE_MONTHS,
  getCalendarDaysForMonth,
  getWeekScheduleForDate,
  formatBookingDate,
  TIME_SLOTS,
  SERVICE_SHOWCASE_DATA,
  OFFICIAL_PACKAGES,
  INITIAL_CUSTOMER_PACKAGES,
  findCustomerPackages,
  validatePackageRedemption,
  checkCancellationPackagePolicy,
  formatPhoneInput,
  isValidThaiPhone,
  getEstimatedCompletion,
  generatePromptPayPayload,
  PROMPTPAY_ID,
  PROMPTPAY_NAME,
  formatPromptPayId,
  BookingRecord,
  CustomerProfile,
  extractCustomerProfiles,
  normalizeWorkStatus,
  getStatusLabel,
  CarSize,
  CAR_SIZE_PRICING,
  PackageDeal,
  CustomerPackage,
  CalendarDay,
  ServiceType,
  Language,
  DailyReportSummary,
  MonthlyReportSummary,
  YearlyReportSummary,
  generateDailyReportSummary,
  generateMonthlyReportSummary,
  generateYearlyReportSummary,
  formatBookingsToCsv,
  formatBookingsToTsv,
} from '@/utils/bookingLogic';

import {
  isSupabaseConfigured,
  fetchRemoteBookings,
  upsertRemoteBooking,
  updateRemoteBookingStatus,
  deleteRemoteBooking,
  fetchRemotePackages,
  upsertRemotePackage,
} from '@/utils/supabaseClient';

// Initial Realistic Car Wash Bookings (Car Size Matrix: S, M, L, XL, XXL, Special)
const INITIAL_BOOKINGS: BookingRecord[] = [];

// Top Thai Mobile Banking Apps (for 1-Device Deep Link Launcher)
interface ThaiBankApp {
  id: string;
  name: string;
  bankNameTh: string;
  bankNameEn: string;
  scheme: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

const THAI_BANK_APPS: ThaiBankApp[] = [
  { id: 'kbank', name: 'K PLUS', bankNameTh: 'กสิกรไทย', bankNameEn: 'KBank', scheme: 'kplus://', bgClass: 'bg-[#137e43] hover:bg-[#0f6737]', textClass: 'text-white', borderClass: 'border-emerald-600/50' },
  { id: 'scb', name: 'SCB EASY', bankNameTh: 'ไทยพาณิชย์', bankNameEn: 'SCB', scheme: 'scbeasy://', bgClass: 'bg-[#4e2a84] hover:bg-[#3d2167]', textClass: 'text-white', borderClass: 'border-purple-500/50' },
  { id: 'ktb', name: 'Krungthai NEXT', bankNameTh: 'กรุงไทย', bankNameEn: 'KTB', scheme: 'ktbnext://', bgClass: 'bg-[#0082c8] hover:bg-[#006ca7]', textClass: 'text-white', borderClass: 'border-sky-400/50' },
  { id: 'bbl', name: 'Bualuang m', bankNameTh: 'กรุงเทพ', bankNameEn: 'BBL', scheme: 'bualuangmbanking://', bgClass: 'bg-[#1e3a8a] hover:bg-[#172554]', textClass: 'text-white', borderClass: 'border-blue-500/50' },
  { id: 'ttb', name: 'ttb touch', bankNameTh: 'ทีทีบี', bankNameEn: 'TTB', scheme: 'ttbtouch://', bgClass: 'bg-[#002d62] hover:bg-[#001e42]', textClass: 'text-white', borderClass: 'border-blue-400/50' },
  { id: 'bay', name: 'KMA กรุงศรี', bankNameTh: 'กรุงศรี', bankNameEn: 'Krungsri', scheme: 'kma://', bgClass: 'bg-[#8a6d3b] hover:bg-[#71582e]', textClass: 'text-white', borderClass: 'border-amber-500/50' },
];

export default function AutoboutiqueApp() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [view, setView] = useState<'booking' | 'packages' | 'tracker' | 'admin'>('booking');
  const [lang, setLang] = useState<Language>('th');
  const isTh = lang === 'th';
  const isRu = lang === 'ru';
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Booking Flow State
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(1);
  const selectedService = SERVICE_SHOWCASE_DATA.wash;
  const [selectedCarSize, setSelectedCarSize] = useState<CarSize>('M');
  const [isTestPriceMode, setIsTestPriceMode] = useState<boolean>(false);
  const [canUseTestTools, setCanUseTestTools] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isDev = process.env.NODE_ENV !== 'production';
    const hasTestFlag = params.get('test') === '1';
    setCanUseTestTools(isDev || hasTestFlag);
    if (!isDev && !hasTestFlag) {
      setIsTestPriceMode(false);
    }
  }, []);
  const [selectedSubOption, setSelectedSubOption] = useState<string>('standard');
  const [selectedDate, setSelectedDate] = useState<string>(() => getNextAvailableDateBangkok());

  useEffect(() => {
    const syncLiveTime = () => {
      const nextValid = getNextAvailableDateBangkok(new Date());
      setSelectedDate((prev) => (prev < nextValid ? nextValid : prev));
    };
    syncLiveTime();
    const timer = setInterval(syncLiveTime, 60_000);
    return () => clearInterval(timer);
  }, []);
  const [bookingTimeSlot, setBookingTimeSlot] = useState<string>('09:30');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number>(0);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(0);
  const [calendarViewMode, setCalendarViewMode] = useState<'week' | 'month'>('week');

  // Client & Vehicle Form State (ชื่อลูกค้า, เบอร์โทร, รุ่นรถ, สีรถ, ทะเบียน)
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formCarModel, setFormCarModel] = useState('');
  const [formCarColor, setFormCarColor] = useState('');
  const [formLicensePlate, setFormLicensePlate] = useState('');
  const [formCar, setFormCar] = useState('');
  const [activeCarId, setActiveCarId] = useState<string>('BK-001');

  // Studio Records & Persisted State
  const [bookings, setBookings] = useState<BookingRecord[]>(INITIAL_BOOKINGS);
  const [customerPackages, setCustomerPackages] = useState<CustomerPackage[]>(INITIAL_CUSTOMER_PACKAGES);
  const [lockedSlots, setLockedSlots] = useState<{ date: string; slot: string }[]>([]);
  const [stampsCount, setStampsCount] = useState<number>(6);

  // PromptPay & Slip Verification Modal State
  const [promptPayModal, setPromptPayModal] = useState<{
    open: boolean;
    type: 'booking' | 'package';
    title: string;
    amount: number;
    pkgId?: string;
  }>({ open: false, type: 'booking', title: '', amount: 0 });
  const [uploadedSlipPreview, setUploadedSlipPreview] = useState<string | null>(null);
  const [slipVerified, setSlipVerified] = useState(false);
  const [slipChecking, setSlipChecking] = useState(false);
  const [paymentCountdown, setPaymentCountdown] = useState<number>(900); // 15 mins (900s)
  const [selectedPackageIdToRedeem, setSelectedPackageIdToRedeem] = useState<string | null>(null);
  const [packageRedeemModalOpen, setPackageRedeemModalOpen] = useState<boolean>(false);
  const [redeemPackageSearchQuery, setRedeemPackageSearchQuery] = useState<string>('');
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [formLineUserId, setFormLineUserId] = useState<string>('');

  // Executive Admin State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [adminPinModalOpen, setAdminPinModalOpen] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<boolean>(false);
  const [pinErrorMsg, setPinErrorMsg] = useState<string>('');
  const [adminActiveTab, setAdminActiveTab] = useState<'queue' | 'customers' | 'reports'>('queue');
  const [adminDateScope, setAdminDateScope] = useState<'all' | 'today' | 'custom'>('all');
  const [adminSelectedDate, setAdminSelectedDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [adminBookingFilter, setAdminBookingFilter] = useState<'all' | 'pending' | 'inprogress' | 'ready' | 'cancelled'>('all');
  const [adminSizeFilter, setAdminSizeFilter] = useState<'all' | CarSize>('all');
  const [adminSearchTerm, setAdminSearchTerm] = useState<string>('');
  const [adminLineModalBooking, setAdminLineModalBooking] = useState<BookingRecord | null>(null);
  const [customLineUserIdInput, setCustomLineUserIdInput] = useState<string>('');
  const [lastActiveLineUser, setLastActiveLineUser] = useState<string | null>(null);

  // Studio Reporting State (Daily, Monthly, Yearly)
  const [reportType, setReportType] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [reportSelectedDate, setReportSelectedDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const todayBangkok = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
  const [reportSelectedMonth, setReportSelectedMonth] = useState<string>(todayBangkok.slice(0, 7));
  const [reportSelectedYear, setReportSelectedYear] = useState<string>('2026');
  const [crmSearchTerm, setCrmSearchTerm] = useState<string>('');

  // Modals & Inspection State
  const [walkInModalOpen, setWalkInModalOpen] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInCar, setWalkInCar] = useState('');
  const [cancelModalBooking, setCancelModalBooking] = useState<BookingRecord | null>(null);
  const [viewSlipModalUrl, setViewSlipModalUrl] = useState<string | null>(null);
  const [lastConfirmedBooking, setLastConfirmedBooking] = useState<BookingRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lineNotificationSuccess, setLineNotificationSuccess] = useState<string | null>(null);
  const [trackerSearchTerm, setTrackerSearchTerm] = useState<string>('');
  const [copiedPromptPay, setCopiedPromptPay] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [mobilePaymentTab, setMobilePaymentTab] = useState<'single_device' | 'qr_scan'>('single_device');
  const [hasOneTapTriggered, setHasOneTapTriggered] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrLoading, setQrLoading] = useState<boolean>(false);

  // Guaranteed Auto-Dismissing Toast Notification System
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);
  const showToast = useCallback((msg: string, duration: number = 2800) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Instant Client-Side QR Code Generation (Zero-Latency, No external network failure)
  useEffect(() => {
    if (promptPayModal.open && promptPayModal.amount > 0) {
      setQrLoading(true);
      const payload = generatePromptPayPayload(PROMPTPAY_ID, promptPayModal.amount);
      QRCode.toDataURL(payload, {
        width: 360,
        margin: 1,
        color: {
          dark: '#0A0F1D',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      })
        .then((url) => {
          setQrDataUrl(url);
          setQrLoading(false);
        })
        .catch((err) => {
          console.error('QR code generation error:', err);
          setQrDataUrl(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(payload)}`);
          setQrLoading(false);
        });
    }
  }, [promptPayModal.open, promptPayModal.amount]);

  const slipFileInputRef = useRef<HTMLInputElement>(null);

  // Calculate pricing based on selected car size and optional test price mode
  const priceResult = useMemo(() => {
    return calculatePrice('wash', selectedCarSize, isTestPriceMode);
  }, [selectedCarSize, isTestPriceMode]);

  const currentPrice = priceResult.price;

  // Active Week Schedule
  const currentWeekSchedule = useMemo(() => {
    if (selectedWeekIdx < WEEKS_SCHEDULE.length) {
      return WEEKS_SCHEDULE[selectedWeekIdx];
    }
    return getWeekScheduleForDate(selectedDate);
  }, [selectedWeekIdx, selectedDate]);

  // Active Month Days for Month Calendar
  const currentMonthData = useMemo(() => {
    return ADVANCE_MONTHS[selectedMonthIdx] || ADVANCE_MONTHS[0];
  }, [selectedMonthIdx]);

  const monthCalendarDays = useMemo(() => {
    const { days, startOffset } = getCalendarDaysForMonth(currentMonthData.year, currentMonthData.month);
    const blanks: (CalendarDay | null)[] = Array(startOffset).fill(null);
    return [...blanks, ...days];
  }, [currentMonthData]);

  // 15-Minute Payment Countdown Timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (promptPayModal.open && paymentCountdown > 0) {
      timer = setInterval(() => {
        setPaymentCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [promptPayModal.open, paymentCountdown]);

  // Global Escape Key Listener for Modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (promptPayModal.open) setPromptPayModal({ open: false, type: 'booking', title: '', amount: 0 });
        if (packageRedeemModalOpen) setPackageRedeemModalOpen(false);
        if (adminPinModalOpen) setAdminPinModalOpen(false);
        if (walkInModalOpen) setWalkInModalOpen(false);
        if (cancelModalBooking) setCancelModalBooking(null);
        if (viewSlipModalUrl) setViewSlipModalUrl(null);
        if (lastConfirmedBooking) setLastConfirmedBooking(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [promptPayModal.open, packageRedeemModalOpen, adminPinModalOpen, walkInModalOpen, cancelModalBooking, viewSlipModalUrl, lastConfirmedBooking]);

  // Prevent background scrolling on mobile & desktop when any modal is active
  const anyModalOpen = Boolean(
    promptPayModal.open || packageRedeemModalOpen || adminPinModalOpen || walkInModalOpen || cancelModalBooking || viewSlipModalUrl || lastConfirmedBooking
  );
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (anyModalOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  }, [anyModalOpen]);

  // Load Persisted Data from LocalStorage on Mount
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const savedBookings = localStorage.getItem('autoboutique_luxe_bookings');
        if (savedBookings) {
          const parsed = JSON.parse(savedBookings);
          if (Array.isArray(parsed)) {
            const hydrated = parsed.map((b: any) => {
              if (b.size) return b;
              const matched = INITIAL_BOOKINGS.find((init) => init.id === b.id);
              return {
                ...b,
                size: matched?.size || 'M',
              };
            });
            setBookings(hydrated);
          }
        }
        const savedActiveCar = localStorage.getItem('autoboutique_luxe_active_car_id');
        if (savedActiveCar) setActiveCarId(savedActiveCar);

        const savedStamps = localStorage.getItem('autoboutique_luxe_stamps');
        if (savedStamps) setStampsCount(parseInt(savedStamps, 10));

        const savedLocked = localStorage.getItem('autoboutique_luxe_locked_slots');
        if (savedLocked) setLockedSlots(JSON.parse(savedLocked));

        const savedLang = localStorage.getItem('autoboutique_luxe_lang') as Language;
        if (savedLang) setLang(savedLang);

        const savedTheme = localStorage.getItem('autoboutique_luxe_theme') as 'dark' | 'light';
        if (savedTheme) {
          setTheme(savedTheme);
          if (savedTheme === 'light') {
            document.body.classList.add('theme-light');
            document.body.classList.remove('theme-dark');
          } else {
            document.body.classList.add('theme-dark');
            document.body.classList.remove('theme-light');
          }
        }

        const savedAuth = sessionStorage.getItem('autoboutique_luxe_admin_auth');
        if (savedAuth === 'true') {
          fetch('/api/admin-auth')
            .then((r) => r.json())
            .then((data) => {
              if (data?.authenticated) {
                setIsAdminAuthenticated(true);
              } else {
                sessionStorage.removeItem('autoboutique_luxe_admin_auth');
              }
            })
            .catch(() => {
              sessionStorage.removeItem('autoboutique_luxe_admin_auth');
            });
        }

        const savedPackages = localStorage.getItem('autoboutique_luxe_customer_packages');
        if (savedPackages) {
          const parsedPackages = JSON.parse(savedPackages);
          if (Array.isArray(parsedPackages) && parsedPackages.length > 0) {
            setCustomerPackages(parsedPackages);
          }
        }

        // Live Supabase Cloud Sync (if configured)
        if (isSupabaseConfigured()) {
          fetchRemoteBookings().then((remoteData) => {
            if (Array.isArray(remoteData)) {
              const mapped: BookingRecord[] = remoteData.map((b: any) => ({
                id: b.id,
                timeSlot: b.time_slot,
                customerName: b.customer_name,
                phone: b.phone,
                carInfo: b.license_plate,
                serviceKey: 'wash',
                service: b.service_name || 'ล้างรถพรีเมียม & คลีนภายใน',
                subOptionId: b.sub_option ? 'custom' : 'standard',
                subOption: b.sub_option || 'ล้างพรีเมียม + ดูดฝุ่นมาตรฐาน',
                date: b.booking_date,
                status: b.status === 'confirmed' ? 'step1' : b.status === 'washing' ? 'step2' : b.status === 'detailing' ? 'step3' : b.status === 'drying' ? 'step4' : b.status === 'ready' ? 'step5' : (b.status || 'pending'),
                createdAt: b.created_at || new Date().toISOString(),
                paidAmount: Number(b.total_price) || 500,
                paymentMethod: b.payment_method || 'promptpay',
                paymentStatus: 'paid',
                paymentSlipUrl: b.slip_url || undefined,
              }));
              setBookings(mapped);
            }
          });

          fetchRemotePackages().then((remotePkgs) => {
            if (remotePkgs && remotePkgs.length > 0) {
              const mappedPkgs: CustomerPackage[] = remotePkgs.map((p: any) => ({
                id: p.id,
                packageId: p.package_id || 'pkg-wash-12',
                serviceKey: 'wash',
                packageNameTh: p.package_name || 'Super Wash Pass (12 ครั้ง)',
                packageNameEn: p.package_name || 'Super Wash Pass (12 Passes)',
                customerName: p.customer_name || 'VIP Member',
                phone: p.customer_phone || '',
                carInfo: p.car_info || 'ไม่ระบุทะเบียน',
                totalQuota: p.total_quota || 12,
                remainingQuota: p.remaining_quota ?? ((p.total_quota || 12) - (p.used_quota || 0)),
                purchaseDate: p.purchased_date || new Date().toISOString(),
                expiryDate: '2027-12-31',
                status: (p.status as any) || 'active',
                pricePaid: Number(p.price) || 5000,
              }));
              setCustomerPackages(mappedPkgs);
            }
          });
        }
      }
    } catch (e) {
      console.warn('LocalStorage load error:', e);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Save Bookings
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('autoboutique_luxe_bookings', JSON.stringify(bookings));
    } catch (e) {
      console.warn('Failed saving bookings:', e);
    }
  }, [bookings, isHydrated]);

  // Save Customer Packages
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('autoboutique_luxe_customer_packages', JSON.stringify(customerPackages));
    } catch (e) {
      console.warn('Failed saving packages:', e);
    }
  }, [customerPackages, isHydrated]);

  // Save Locked Slots
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('autoboutique_luxe_locked_slots', JSON.stringify(lockedSlots));
    } catch (e) {
      console.warn('Failed saving locked slots:', e);
    }
  }, [lockedSlots, isHydrated]);

  // Sync LINE Bindings with Server
  useEffect(() => {
    if (view === 'admin' || isAdminAuthenticated) {
      fetch('/api/line-bindings')
        .then((res) => res.json())
        .then((data) => {
          if (data?.lastActiveUserId) {
            setLastActiveLineUser(data.lastActiveUserId);
          }
          if (data?.bindings?.byBookingId) {
            setBookings((prev) =>
              prev.map((b) => {
                const bound = data.bindings.byBookingId[b.id.toUpperCase()];
                if (bound?.lineUserId && !b.lineUserId) {
                  return { ...b, lineUserId: bound.lineUserId };
                }
                return b;
              })
            );
          }
        })
        .catch(() => {});
    }
  }, [view, isAdminAuthenticated]);

  // Save Lang
  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    if (typeof window !== 'undefined') {
      localStorage.setItem('autoboutique_luxe_lang', newLang);
    }
  };

  // Toggle Theme (Dark / Light Mode)
  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('autoboutique_luxe_theme', nextTheme);
      if (nextTheme === 'light') {
        document.body.classList.add('theme-light');
        document.body.classList.remove('theme-dark');
      } else {
        document.body.classList.add('theme-dark');
        document.body.classList.remove('theme-light');
      }
    }
    showToast(
      isTh
        ? (nextTheme === 'light' ? '☀️ สลับสู่โหมดสว่าง (Executive Alabaster)' : '🌙 สลับสู่โหมดมืด (Midnight Obsidian)')
        : (nextTheme === 'light' ? '☀️ Switched to Light Mode' : '🌙 Switched to Dark Mode'),
      2500
    );
  };

  // Send LINE Flex Notification via API
  const sendLineNotification = async (payload: {
    type: 'booking_confirmed' | 'stage_update';
    bookingId: string;
    customerName: string;
    phone: string;
    carInfo: string;
    service: string;
    timeSlot: string;
    date: string;
    paidAmount?: number;
    paymentMethod?: string;
    stageName?: string;
    stageNumber?: number;
    stagePhotoUrl?: string;
    lineUserId?: string;
  }) => {
    try {
      const res = await fetch('/api/line-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.delivered) {
        setLineNotificationSuccess(
          isTh
            ? `📱 ข้อความ LINE แจ้งเตือนส่งถึง LINE Official Account (@699qpdba) สำเร็จแล้ว!`
            : `LINE notification delivered to @699qpdba successfully.`
        );
        setTimeout(() => setLineNotificationSuccess(null), 6000);
      } else if (data.success) {
        setLineNotificationSuccess(
          isTh
            ? `📱 จำลองการส่งแจ้งเตือน LINE เรียบร้อย`
            : `LINE simulated notification recorded.`
        );
        setTimeout(() => setLineNotificationSuccess(null), 6000);
      }
    } catch (err) {
      console.warn('LINE notification dispatch failed:', err);
    }
  };

  // Process Slip File (Validation, Client-Side Canvas Compression to ~80KB, & Preview)
  const handleProcessSlipFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert(isTh ? 'กรุณาอัปโหลดไฟล์รูปภาพสลิปเท่านั้น (JPEG, PNG)' : 'Please upload an image file (JPEG, PNG)');
      return;
    }
    setSlipChecking(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 800;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.75);
          setUploadedSlipPreview(compressedDataUrl);
        } else {
          setUploadedSlipPreview(e.target?.result as string);
        }
        setSlipChecking(false);
        setSlipVerified(true);
      };
      img.onerror = () => {
        setSlipChecking(false);
        alert(isTh ? 'ไม่สามารถอ่านไฟล์รูปภาพได้ กรุณาลองใหม่อีกครั้ง' : 'Failed to read image file.');
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Copy PromptPay Number (for Mobile & Desktop)
  const handleCopyPromptPay = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(PROMPTPAY_ID);
      }
      setCopiedPromptPay(true);
      setTimeout(() => setCopiedPromptPay(false), 2500);
      showToast(isTh ? `คัดลอกเลขพร้อมเพย์ ${formatPromptPayId(PROMPTPAY_ID)} แล้ว` : `Copied PromptPay ID: ${PROMPTPAY_ID}`, 2500);
    } catch {
      window.prompt(isTh ? 'คัดลอกเลขพร้อมเพย์:' : 'Copy PromptPay ID:', PROMPTPAY_ID);
    }
  };

  // Copy Exact Amount
  const handleCopyAmount = (amount: number) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(amount.toFixed(2));
      }
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2500);
      showToast(isTh ? `คัดลอกยอดเงิน ฿${amount.toLocaleString()}.00 แล้ว` : `Copied Amount: ฿${amount.toLocaleString()}.00`, 2500);
    } catch {
      window.prompt(isTh ? 'คัดลอกยอดเงิน:' : 'Copy amount:', amount.toFixed(2));
    }
  };

  // Download QR Code Image to Device (Instant offline base64 download)
  const handleDownloadQr = (amount: number) => {
    if (!qrDataUrl) {
      showToast(isTh ? 'กำลังสร้างภาพ QR Code กรุณารอสักครู่' : 'Generating QR Code...', 2000);
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = qrDataUrl;
      a.download = `autoboutique-promptpay-${amount}thb.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(isTh ? '📥 บันทึกภาพ QR Code ลงเครื่องเรียบร้อยแล้ว' : '📥 QR Code image saved to device', 2500);
    } catch {
      window.open(qrDataUrl, '_blank');
    }
  };

  // 1-Tap Mobile Pay: Saves QR image to album and copies PromptPay ID
  const handleOneTapMobilePay = (amount: number) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(PROMPTPAY_ID);
      }
      setCopiedPromptPay(true);
      setTimeout(() => setCopiedPromptPay(false), 3000);
    } catch {
      // fallback
    }

    handleDownloadQr(amount);
    setHasOneTapTriggered(true);

    showToast(
      isTh
        ? `📥 บันทึกรูป QR และคัดลอกเลขพร้อมเพย์ ${formatPromptPayId(PROMPTPAY_ID)} สำเร็จแล้ว!`
        : `📥 Saved QR to album & copied PromptPay ID!`,
      3000
    );
  };

  // Open Mobile Banking App via URL Scheme
  const handleOpenBankApp = (scheme: string, bankNameTh: string) => {
    if (typeof window !== 'undefined') {
      window.location.href = scheme;
      setTimeout(() => {
        showToast(
          isTh
            ? `กำลังเปิดแอป ${bankNameTh}... หากไม่ขึ้นอัตโนมัติ กรุณาสลับไปเปิดแอปธนาคารที่ติดตั้งไว้`
            : `Opening ${bankNameTh}... If it doesn't open, switch to your banking app directly.`,
          3500
        );
      }, 600);
    }
  };

  // Initiate Booking & Validate Customer Inputs Before Payment
  const handleInitiateBookingPayment = () => {
    const cleanName = formName.trim();
    const cleanPhone = formPhone.trim().replace(/[^0-9]/g, '');
    const cleanCar = formCar.trim();

    if (!cleanName || !cleanPhone || !cleanCar) {
      showToast(
        isTh
          ? '⚠️ กรุณาระบุชื่อ, เบอร์โทร และข้อมูลรถยนต์ ให้ครบถ้วนก่อนเปิด QR Code สแกนจองคิว'
          : '⚠️ Please complete name, phone, and vehicle details before proceeding to QR payment',
        4000
      );
      const customerSection = document.getElementById('customer-form-section');
      if (customerSection) {
        customerSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (cleanPhone.length < 9) {
      showToast(
        isTh
          ? '⚠️ เบอร์โทรศัพท์ต้องมีอย่างน้อย 9-10 หลัก (เช่น 081-234-5678)'
          : '⚠️ Phone number must contain at least 9-10 digits',
        3500
      );
      const customerSection = document.getElementById('customer-form-section');
      if (customerSection) {
        customerSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    handleOpenPromptPayModal(
      'booking',
      isTh ? 'ชำระค่านัดหมายบริการล้างรถ' : 'Studio Detailing Appointment',
      currentPrice
    );
  };

  // Open Payment Modal
  const handleOpenPromptPayModal = (type: 'booking' | 'package', title: string, amount: number, pkgId?: string) => {
    setPromptPayModal({ open: true, type, title, amount, pkgId });
    setUploadedSlipPreview(null);
    setSlipVerified(false);
    setPaymentCountdown(900); // 15:00
    setMobilePaymentTab('single_device');
    setHasOneTapTriggered(false);
  };

  // Confirm booking & payment
  const handleCompleteBookingPayment = async (
    paymentMethod: 'promptpay' | 'package',
    pkgId?: string
  ) => {
    const nextNum = bookings.reduce((max, b) => {
      const match = b.id.match(/\d+/);
      return match ? Math.max(max, parseInt(match[0], 10)) : max;
    }, 0) + 1;
    const newBookingId = `BK-${String(nextNum).padStart(3, '0')}`;
    const carModelTrimmed = formCarModel.trim();
    const carColorTrimmed = formCarColor.trim();
    const licensePlateTrimmed = formLicensePlate.trim();
    const combinedCarInfo = (formCar.trim() || `${carModelTrimmed} ${carColorTrimmed ? `(${carColorTrimmed})` : ''} ${licensePlateTrimmed}`.trim()) || 'รถยนต์ลูกค้า (ภูเก็ต)';

    const newRecord: BookingRecord = {
      id: newBookingId,
      timeSlot: bookingTimeSlot,
      customerName: formName.trim() || 'คุณลูกค้า VIP',
      phone: formPhone.trim() || '066-109-8306',
      carModel: carModelTrimmed || (formCar.includes('(') ? formCar.split('(')[0].trim() : 'รถยนต์ส่วนบุคคล'),
      carColor: carColorTrimmed || 'ไม่ระบุสี',
      licensePlate: licensePlateTrimmed || (formCar.includes('(') ? formCar.split('(')[1].replace(')', '').trim() : formCar.trim()),
      carInfo: combinedCarInfo,
      size: selectedCarSize,
      serviceKey: 'wash',
      service: `ล้างรถพรีเมียม & ดูดฝุ่นภายใน (ขนาด ${selectedCarSize})`,
      subOptionId: 'standard',
      subOption: `ขนาดรถ ${selectedCarSize} - ${CAR_SIZE_PRICING[selectedCarSize]?.labelTh || ''}`,
      date: selectedDate,
      status: 'pending',
      createdAt: new Date().toISOString(),
      paidAmount: paymentMethod === 'package' ? 0 : currentPrice,
      paymentMethod,
      paymentStatus: paymentMethod === 'package' ? 'package_redeemed' : 'paid',
      usedPackageId: pkgId || undefined,
      paymentSlipUrl: uploadedSlipPreview || undefined,
      lineUserId: formLineUserId.trim() || undefined,
    };

    // Deduct package quota if applicable
    if (paymentMethod === 'package' && pkgId) {
      setCustomerPackages((prev) =>
        prev.map((p) => {
          if (p.id === pkgId) {
            const nextQuota = Math.max(0, p.remainingQuota - 1);
            return {
              ...p,
              remainingQuota: nextQuota,
              status: nextQuota === 0 ? 'exhausted' : 'active',
            };
          }
          return p;
        })
      );
      setSelectedPackageIdToRedeem(null);
    }

    // Add booking to state
    setBookings((prev) => [newRecord, ...prev]);
    setActiveCarId(newBookingId);
    setLastConfirmedBooking(newRecord);
    setPromptPayModal({ open: false, type: 'booking', title: '', amount: 0 });
    setUploadedSlipPreview(null);
    setSlipVerified(false);

    // Confetti celebration
    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#2563EB', '#3B82F6', '#60A5FA', '#93C5FD', '#FFFFFF'],
      });
    } catch (e) {}

    // Send LINE Push Notification
    await sendLineNotification({
      type: 'booking_confirmed',
      bookingId: newRecord.id,
      customerName: newRecord.customerName,
      phone: newRecord.phone,
      carInfo: newRecord.carInfo,
      service: newRecord.service,
      timeSlot: newRecord.timeSlot,
      date: newRecord.date,
      paidAmount: newRecord.paidAmount,
      paymentMethod: newRecord.paymentMethod,
      stageName: 'รับรถ & ตรวจสภาพก่อนล้าง',
      stageNumber: 1,
      lineUserId: newRecord.lineUserId,
    });

    // Sync to Cloud Database (Supabase) if configured
    upsertRemoteBooking({
      id: newRecord.id,
      customerName: newRecord.customerName,
      phone: newRecord.phone,
      licensePlate: newRecord.carInfo,
      serviceName: newRecord.service,
      subOption: newRecord.subOption,
      bookingDate: newRecord.date,
      timeSlot: newRecord.timeSlot,
      totalPrice: newRecord.paidAmount,
      paymentMethod: newRecord.paymentMethod,
      slipUrl: newRecord.paymentSlipUrl,
      status: 'confirmed',
    });

    showToast(
      isTh
        ? `✅ บันทึกนัดหมายสำเร็จ! รหัส ${newBookingId} ส่งการแจ้งเตือนยืนยันเรียบร้อย`
        : `Appointment Confirmed #${newBookingId}! Notification dispatched.`,
      4500
    );
  };

  // Handle Purchasing New Package Pass
  const handleCompletePackagePurchase = (pkgId: string) => {
    const pkgDeal = OFFICIAL_PACKAGES.find((p) => p.id === pkgId);
    if (!pkgDeal) return;

    const newCustPkg: CustomerPackage = {
      id: `CPKG-${String(customerPackages.length + 1).padStart(3, '0')}`,
      packageId: pkgDeal.id,
      serviceKey: 'wash',
      packageNameTh: pkgDeal.nameTh,
      packageNameEn: pkgDeal.nameEn,
      customerName: formName.trim() || 'คุณลูกค้า VIP',
      phone: formPhone.trim() || '066-109-8306',
      carInfo: formCar.trim() || 'รถยนต์สมาชิก (ภูเก็ต)',
      totalQuota: pkgDeal.totalUses,
      remainingQuota: pkgDeal.totalUses,
      purchaseDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + pkgDeal.validityDays * 86400000).toISOString().split('T')[0],
      status: 'active',
      pricePaid: pkgDeal.price,
    };

    setCustomerPackages((prev) => [newCustPkg, ...prev]);
    setPromptPayModal({ open: false, type: 'package', title: '', amount: 0 });
    setUploadedSlipPreview(null);
    setSlipVerified(false);

    upsertRemotePackage({
      id: newCustPkg.id,
      customerPhone: newCustPkg.phone,
      customerName: newCustPkg.customerName,
      packageName: newCustPkg.packageNameTh,
      totalQuota: newCustPkg.totalQuota,
      usedQuota: 0,
      price: newCustPkg.pricePaid,
      status: 'active',
      purchasedDate: newCustPkg.purchaseDate,
    });

    try {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    } catch (e) {}

    showToast(
      isTh
        ? `🎉 เปิดใช้งานแพ็คเกจ ${pkgDeal.nameTh} สำเร็จ! ได้รับโควตา ${pkgDeal.totalUses} ครั้งเรียบร้อย`
        : `Package ${pkgDeal.nameEn} activated successfully!`,
      4500
    );
  };

  // Admin PIN Auth (verified server-side; PIN never ships to the browser)
  const handlePinSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      if (res.ok) {
        setIsAdminAuthenticated(true);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('autoboutique_luxe_admin_auth', 'true');
        }
        setAdminPinModalOpen(false);
        setPinInput('');
        setPinError(false);
        setPinErrorMsg('');
        setView('admin');
      } else {
        let msg = '';
        try {
          const data = await res.json();
          if (typeof data?.error === 'string') msg = data.error;
        } catch {}
        setPinError(true);
        setPinErrorMsg(msg);
        setPinInput('');
      }
    } catch {
      setPinError(true);
      setPinErrorMsg(isTh ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่' : 'Cannot reach server, please try again');
      setPinInput('');
    }
  };

  // Admin Stage Advancement (Simplified 2-stage operational flow: กำลังดำเนินการ & รถเสร็จแล้ว)
  const handleUpdateBookingStage = async (id: string, newStatus: BookingRecord['status']) => {
    const targetBooking = bookings.find((b) => b.id === id);
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: newStatus } : b))
    );

    if (targetBooking) {
      const isDone = newStatus === 'completed' || newStatus === 'ready';
      const stageNameTh = isDone ? 'รถเสร็จแล้ว' : 'กำลังดำเนินการ';
      const stageNum = isDone ? 5 : 2;

      await sendLineNotification({
        type: 'stage_update',
        bookingId: targetBooking.id,
        customerName: targetBooking.customerName,
        phone: targetBooking.phone,
        carInfo: targetBooking.carInfo,
        service: targetBooking.service,
        timeSlot: targetBooking.timeSlot,
        date: targetBooking.date,
        stageName: stageNameTh,
        stageNumber: stageNum,
        stagePhotoUrl: isDone
          ? 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=1200&q=80'
          : 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=1200&q=80',
        lineUserId: targetBooking.lineUserId || lastActiveLineUser || 'Uf56b174c54c8be354754f7dddc9d08dc',
      });

      // Sync updated stage to Supabase
      updateRemoteBookingStatus(id, newStatus);

      showToast(
        isTh
          ? `✓ ปรับสถานะเป็น "${stageNameTh}" พร้อมส่งข้อความแจ้งเตือน LINE หาคุณ${targetBooking.customerName} เรียบร้อย`
          : `✓ Stage updated to "${stageNameTh}" and notified customer via LINE`,
        3500
      );
    }
  };

  // Toggle or Link Booking LINE ID for Admin Testing
  const handleToggleBookingLineLink = (id: string) => {
    const target = bookings.find((b) => b.id === id);
    if (target) {
      setAdminLineModalBooking(target);
    }
  };

  const handleSaveLineBinding = async (bookingId: string, lineId: string) => {
    try {
      await fetch('/api/line-bindings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, lineUserId: lineId }),
      });
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, lineUserId: lineId } : b))
      );
      setAdminLineModalBooking(null);
      showToast(isTh ? `✅ ผูก LINE กับคิว ${bookingId} เรียบร้อย 📱` : `LINE bound successfully`, 3000);
    } catch (e) {
      showToast(isTh ? '❌ ไม่สามารถบันทึกได้' : 'Failed to save', 3000);
    }
  };

  const handleUnlinkLineBinding = async (bookingId: string) => {
    try {
      await fetch('/api/line-bindings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, action: 'clear' }),
      });
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, lineUserId: undefined } : b))
      );
      setAdminLineModalBooking(null);
      showToast(isTh ? `ปลดการผูก LINE เรียบร้อย` : `LINE unlinked`, 3000);
    } catch (e) {}
  };

  const handleSendTestLineMessage = async (booking: BookingRecord) => {
    const stageNum = mapStatusToStage(booking.status);
    const stageInfo = getStageDetails(stageNum, isTh);
    await sendLineNotification({
      type: 'stage_update',
      bookingId: booking.id,
      customerName: booking.customerName,
      phone: booking.phone,
      carInfo: booking.carInfo,
      service: booking.service,
      timeSlot: booking.timeSlot,
      date: booking.date,
      stageName: isTh ? stageInfo.titleTh : stageInfo.titleEn,
      stageNumber: stageNum,
      stagePhotoUrl: stageInfo.photoUrl,
      lineUserId: booking.lineUserId || lastActiveLineUser || 'Uf56b174c54c8be354754f7dddc9d08dc',
    });
    showToast(isTh ? `🚀 ส่งข้อความทดสอบเข้า LINE เรียบร้อย!` : `Test notification sent!`, 3500);
  };

  // Admin Create Walk-in (Flat ฿500 Base Rate)
  const handleCreateWalkIn = () => {
    if (!walkInName.trim() || !walkInCar.trim()) {
      showToast(isTh ? 'กรุณากรอกชื่อและทะเบียนรถ' : 'Please fill all fields', 2500);
      return;
    }
    const nextNum = bookings.reduce((max, b) => {
      const match = b.id.match(/\d+/);
      return match ? Math.max(max, parseInt(match[0], 10)) : max;
    }, 0) + 1;
    const newId = `BK-${String(nextNum).padStart(3, '0')}`;
    const newRecord: BookingRecord = {
      id: newId,
      timeSlot: '09:30',
      customerName: walkInName.trim(),
      phone: walkInPhone.trim() || '066-109-8306',
      carInfo: walkInCar.trim(),
      serviceKey: 'wash',
      service: 'ล้างรถพรีเมียม & คลีนภายใน (Car Detailing & Premium Car Wash)',
      subOptionId: 'standard',
      subOption: 'ล้างพรีเมียม + ดูดฝุ่นมาตรฐาน (Walk-in)',
      date: adminSelectedDate,
      status: 'step1',
      createdAt: new Date().toISOString(),
      paidAmount: priceResult.price, // ฿500
      paymentMethod: 'promptpay',
      paymentStatus: 'paid',
    };

    setBookings((prev) => [newRecord, ...prev]);
    upsertRemoteBooking({
      id: newRecord.id,
      customerName: newRecord.customerName,
      phone: newRecord.phone,
      licensePlate: newRecord.carInfo,
      serviceName: newRecord.service,
      subOption: newRecord.subOption,
      bookingDate: newRecord.date,
      timeSlot: newRecord.timeSlot,
      totalPrice: newRecord.paidAmount,
      paymentMethod: newRecord.paymentMethod,
      status: 'step1',
    });
    setWalkInModalOpen(false);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInCar('');

    showToast(
      isTh ? `🚗 บันทึกคิว Walk-in ${newId} (฿${priceResult.price}) เรียบร้อย` : 'Walk-in booking created',
      2500
    );
  };

  // Admin Cancel / Delete Booking with 15-Minute Policy Enforcement
  const handleConfirmCancelBooking = () => {
    if (!cancelModalBooking) return;
    const targetId = cancelModalBooking.id;
    const targetCarInfo = cancelModalBooking.carInfo;
    const policyResult = checkCancellationPackagePolicy(cancelModalBooking);

    if (policyResult.isPackageBooking && policyResult.willRefundQuota && cancelModalBooking.usedPackageId) {
      setCustomerPackages((prev) =>
        prev.map((p) => {
          if (p.id === cancelModalBooking.usedPackageId) {
            const refunded = Math.min(p.totalQuota, p.remainingQuota + 1);
            return {
              ...p,
              remainingQuota: refunded,
              status: 'active',
            };
          }
          return p;
        })
      );
    }

    // Synchronously purge from memory and LocalStorage to guarantee it disappears
    setBookings((prev) => {
      const next = prev.filter((b) => b.id !== targetId);
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('autoboutique_luxe_bookings', JSON.stringify(next));
        }
      } catch (e) {
        console.warn('Sync bookings delete error:', e);
      }
      return next;
    });

    if (activeCarId === targetId) {
      setActiveCarId('');
      try {
        localStorage.removeItem('autoboutique_luxe_active_car_id');
      } catch (e) {}
    }

    updateRemoteBookingStatus(targetId, 'cancelled');
    setCancelModalBooking(null);

    showToast(
      isTh
        ? `🗑️ ลบคิว #${targetId} (${targetCarInfo}) ออกจากระบบเรียบร้อย`
        : `Booking #${targetId} deleted successfully`,
      3500
    );
  };

  // Admin Edit Package Quota (+1 or -1)
  const handleAdjustPackageQuota = (packageId: string, delta: number) => {
    setCustomerPackages((prev) =>
      prev.map((p) => {
        if (p.id === packageId) {
          const updated = Math.max(0, Math.min(p.totalQuota, p.remainingQuota + delta));
          return {
            ...p,
            remainingQuota: updated,
            status: updated === 0 ? 'exhausted' : 'active',
          };
        }
        return p;
      })
    );
    showToast(isTh ? '✅ อัปเดตโควตาแพ็คเกจเรียบร้อย' : 'Package quota adjusted', 2500);
  };

  // Admin Cancel Package
  const handleCancelPackage = (packageId: string) => {
    if (!window.confirm(isTh ? 'คุณต้องการยกเลิกแพ็คเกจนี้ใช่หรือไม่?' : 'Cancel this package?')) return;
    setCustomerPackages((prev) =>
      prev.map((p) => (p.id === packageId ? { ...p, status: 'cancelled' } : p))
    );
    showToast(isTh ? '🗑️ ยกเลิกแพ็คเกจเรียบร้อย' : 'Package cancelled', 2500);
  };

  // Admin Toggle Slot Lock
  const handleToggleLockSlot = (date: string, slot: string) => {
    const isLocked = lockedSlots.some((l) => l.date === date && l.slot === slot);
    if (isLocked) {
      setLockedSlots((prev) => prev.filter((l) => !(l.date === date && l.slot === slot)));
      showToast(isTh ? `ปลดล็อคช่องบริการ ${slot} เรียบร้อย` : `Unlocked slot ${slot}`, 2500);
    } else {
      setLockedSlots((prev) => [...prev, { date, slot }]);
      showToast(isTh ? `ล็อคช่องบริการ ${slot} เรียบร้อย` : `Locked slot ${slot}`, 2500);
    }
  };

  // Admin Studio Financial & Operational Metrics (Comprehensive across all dates or selected date)
  const adminMetrics = useMemo(() => {
    const isAllScope = adminDateScope === 'all';
    const targetBookings = isAllScope
      ? bookings
      : adminDateScope === 'today'
      ? bookings.filter((b) => b.date === todayBangkok || b.date === selectedDate)
      : bookings.filter((b) => b.date === adminSelectedDate);

    const activeBookings = targetBookings.filter((b) => b.status !== 'cancelled');
    const revenue = activeBookings.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
    const completed = activeBookings.filter((b) => normalizeWorkStatus(b.status) === 'completed').length;
    const inProgress = activeBookings.filter((b) => normalizeWorkStatus(b.status) === 'in_progress').length;
    const pending = activeBookings.filter((b) => normalizeWorkStatus(b.status) === 'pending').length;
    const packageCount = activeBookings.filter((b) => b.paymentMethod === 'package').length;
    const lineLinkedCount = activeBookings.filter((b) => Boolean(b.lineUserId)).length;
    const totalSlots = isAllScope ? Math.max(activeBookings.length, 12) : TIME_SLOTS.length * 2;
    const capacityPct = Math.min(100, Math.round((activeBookings.length / totalSlots) * 100));

    return {
      revenue,
      completed,
      inProgress,
      pending,
      packageCount,
      lineLinkedCount,
      totalCount: activeBookings.length,
      allTotalCount: bookings.filter((b) => b.status !== 'cancelled').length,
      capacityPct,
      isAllScope,
    };
  }, [bookings, adminDateScope, adminSelectedDate, selectedDate]);

  // Admin Filtered Bookings across All Dates or Specific Date + Size Filter
  const adminFilteredBookings = useMemo(() => {
    let result = bookings.filter((b) => {
      if (adminDateScope === 'all') {
        // Show across all dates!
      } else if (adminDateScope === 'today') {
        const todayStr = todayBangkok;
        if (b.date !== todayStr && b.date !== selectedDate) return false;
      } else if (adminDateScope === 'custom') {
        if (b.date !== adminSelectedDate) return false;
      }

      // Size Filter
      if (adminSizeFilter !== 'all') {
        const itemSize = b.size || 'M';
        if (itemSize !== adminSizeFilter) return false;
      }

      // Status Filter (Normalized 2 core stages: กำลังดำเนินการ / รถเสร็จแล้ว)
      const norm = normalizeWorkStatus(b.status);
      if (adminBookingFilter === 'all') return norm !== 'cancelled';
      if (adminBookingFilter === 'pending') return norm === 'pending';
      if (adminBookingFilter === 'inprogress') return norm === 'in_progress';
      if (adminBookingFilter === 'ready') return norm === 'completed';
      if (adminBookingFilter === 'cancelled') return norm === 'cancelled';
      return norm !== 'cancelled';
    });

    if (adminSearchTerm.trim()) {
      const q = adminSearchTerm.toLowerCase().trim();
      const cleanNums = q.replace(/[^0-9]/g, '');
      result = result.filter((b) => {
        return (
          (b.carInfo || '').toLowerCase().includes(q) ||
          (b.carModel && b.carModel.toLowerCase().includes(q)) ||
          (b.carColor && b.carColor.toLowerCase().includes(q)) ||
          (b.licensePlate && b.licensePlate.toLowerCase().includes(q)) ||
          (b.size && b.size.toLowerCase().includes(q)) ||
          (b.customerName || '').toLowerCase().includes(q) ||
          (b.id || '').toLowerCase().includes(q) ||
          (b.date || '').toLowerCase().includes(q) ||
          (cleanNums.length >= 3 && (b.phone || '').replace(/[^0-9]/g, '').includes(cleanNums))
        );
      });
    }

    // Sort by Date (newest first) then by timeSlot
    result.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return a.timeSlot.localeCompare(b.timeSlot);
    });

    return result;
  }, [bookings, adminDateScope, adminSelectedDate, selectedDate, adminBookingFilter, adminSizeFilter, adminSearchTerm]);

  // Customer CRM Profiles (Directory of Unique Clients)
  const customerProfiles = useMemo(() => {
    let profiles = extractCustomerProfiles(bookings);
    if (crmSearchTerm.trim()) {
      const q = crmSearchTerm.toLowerCase().trim();
      const cleanNums = q.replace(/[^0-9]/g, '');
      profiles = profiles.filter((p) => {
        return (
          p.customerName.toLowerCase().includes(q) ||
          p.carModel.toLowerCase().includes(q) ||
          p.carColor.toLowerCase().includes(q) ||
          p.licensePlate.toLowerCase().includes(q) ||
          p.defaultSize.toLowerCase().includes(q) ||
          (cleanNums.length >= 3 && p.phone.replace(/[^0-9]/g, '').includes(cleanNums))
        );
      });
    }
    return profiles;
  }, [bookings, crmSearchTerm]);

  // Studio Multi-Scale Reports (Daily, Monthly, Yearly)
  const dailyReport = useMemo(() => {
    return generateDailyReportSummary(reportSelectedDate, bookings);
  }, [reportSelectedDate, bookings]);

  const monthlyReport = useMemo(() => {
    return generateMonthlyReportSummary(reportSelectedMonth, bookings);
  }, [reportSelectedMonth, bookings]);

  const yearlyReport = useMemo(() => {
    return generateYearlyReportSummary(reportSelectedYear, bookings);
  }, [reportSelectedYear, bookings]);

  // Export Handlers (Excel CSV, Google Sheets TSV, Daily PDF)
  const handleExportCsv = (type: 'daily' | 'monthly' | 'yearly') => {
    let targetBookings: BookingRecord[] = [];
    let filename = '';
    if (type === 'daily') {
      targetBookings = dailyReport.bookings;
      filename = `Autoboutique_Daily_Report_${reportSelectedDate}.csv`;
    } else if (type === 'monthly') {
      targetBookings = monthlyReport.bookings;
      filename = `Autoboutique_Monthly_Report_${reportSelectedMonth}.csv`;
    } else {
      targetBookings = yearlyReport.bookings;
      filename = `Autoboutique_Yearly_Report_${reportSelectedYear}.csv`;
    }

    const csvStr = formatBookingsToCsv(targetBookings);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(isTh ? `📊 ส่งออกไฟล์ Excel (.CSV) สำเร็จแล้ว!` : `Exported CSV successfully!`, 3000);
  };

  const handleCopyTsvForGoogleSheets = (type: 'daily' | 'monthly' | 'yearly') => {
    let targetBookings: BookingRecord[] = [];
    if (type === 'daily') targetBookings = dailyReport.bookings;
    else if (type === 'monthly') targetBookings = monthlyReport.bookings;
    else targetBookings = yearlyReport.bookings;

    const tsvStr = formatBookingsToTsv(targetBookings);
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(tsvStr).then(() => {
        showToast(
          isTh
            ? '📋 คัดลอกตารางข้อมูลแล้ว! สามารถเปิด Google Sheets แล้วกด Ctrl+V (วาง) ได้ทันที'
            : 'Copied table! Open Google Sheets and press Ctrl+V to paste.',
          4000
        );
      });
    }
  };

  const handlePrintDailyPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  // Active Vehicle in Live Tracker
  const activeCarRecord = useMemo(() => {
    if (trackerSearchTerm.trim()) {
      const q = trackerSearchTerm.toLowerCase().trim();
      const cleanNums = q.replace(/[^0-9]/g, '');
      const matched = bookings.find(
        (b) =>
          (b.carInfo || '').toLowerCase().includes(q) ||
          (b.id || '').toLowerCase().includes(q) ||
          (b.customerName || '').toLowerCase().includes(q) ||
          (cleanNums.length >= 3 && (b.phone || '').replace(/[^0-9]/g, '').includes(cleanNums))
      );
      if (matched) return matched;
    }
    return bookings.find((b) => b.id === activeCarId) || bookings[0];
  }, [bookings, activeCarId, trackerSearchTerm]);

  const activeStageNumber = activeCarRecord ? mapStatusToStage(activeCarRecord.status) : 1;
  const activeStageInfo = getStageDetails(activeStageNumber, isTh);
  const estimatedCompletionTime = activeCarRecord ? getEstimatedCompletion(activeCarRecord.timeSlot) : '10:30';

  // Format countdown mm:ss
  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-hidden ${
        theme === 'light' ? 'theme-light bg-[#F8FAFC] text-slate-900' : 'theme-dark bg-[#080C14] text-slate-100'
      } flex flex-col items-center ambient-cobalt-glow selection:bg-blue-600 selection:text-white transition-colors duration-300`}
    >
      {/* Toast Notification Banner (Auto-dismissing & Interactive Dismiss) */}
      {toastMessage && (
        <div
          onClick={() => setToastMessage(null)}
          className="fixed top-4 z-[70] max-w-sm sm:max-w-md mx-auto px-4 py-2.5 rounded-full bg-slate-900/95 text-blue-100 border border-blue-500/50 text-xs sm:text-sm font-medium shadow-2xl backdrop-blur-md animate-fade-in flex items-center gap-2.5 cursor-pointer transition hover:scale-105 active:scale-95"
          role="status"
          aria-live="polite"
        >
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setToastMessage(null);
            }}
            className="ml-auto text-slate-400 hover:text-white p-0.5 rounded-full"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* LINE Notification Banner */}
      {lineNotificationSuccess && (
        <div className="fixed top-16 z-50 px-5 py-3 rounded-full bg-emerald-950/95 border border-emerald-500/40 text-emerald-200 text-xs md:text-sm font-medium shadow-2xl backdrop-blur-md animate-fade-in flex items-center gap-2.5">
          <BadgeCheck className="w-4 h-4 text-emerald-400" />
          <span>{lineNotificationSuccess}</span>
        </div>
      )}

      {/* Main Container - Dual Ergonomics for Mobile and Desktop Centered */}
      <div
        className={`w-full max-w-4xl mx-auto flex flex-col min-h-screen border-x ${
          theme === 'light' ? 'border-slate-200 bg-white' : 'border-slate-900/80 bg-[#080C14]'
        } transition-colors duration-300`}
      >
        
        {/* =========================================================================
            EXECUTIVE BRAND HEADER
            ========================================================================= */}
        <header
          className={`border-b ${
            theme === 'light' ? 'border-slate-200 bg-white/90' : 'border-slate-800/80 bg-[#0B0F19]/90'
          } sticky top-0 z-40 backdrop-blur-md px-4 py-3.5 md:px-6 transition-colors duration-300`}
        >
          <div className="flex items-center justify-between gap-2.5 sm:gap-3">
            {/* Brand Logo & Heritage */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center shadow-lg shadow-blue-900/40 border border-blue-400/30 shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-white uppercase font-sans truncate">
                    Autoboutique <span className="text-blue-500 font-light">Phuket</span>
                  </h1>
                  <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-950/80 border border-blue-500/30 text-blue-300 uppercase tracking-wider shrink-0">
                    C-Cube Automotive
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 font-normal truncate">
                  {isTh ? 'สตูดิโอดีเทลลิ่ง & ล้างรถระดับพรีเมียม (Est. 2008)' : 'Luxury Automotive Detailing Studio (Est. 2008)'}
                </p>
              </div>
            </div>

            {/* Top Right: Hotline, Language & Theme Mode */}
            <div className="flex items-center gap-2 md:gap-3">
              <a
                href="tel:0661098306"
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:border-slate-700 text-xs transition"
              >
                <Phone className="w-3.5 h-3.5 text-blue-400" />
                <span className="font-medium">066 109 8306</span>
              </a>

              {/* Language Selector */}
              <div className="flex items-center bg-slate-900/80 p-0.5 rounded-lg border border-slate-800 text-xs">
                {(['th', 'en', 'ru'] as Language[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => handleLanguageChange(l)}
                    className={`px-2 py-1 rounded-md font-medium text-[11px] uppercase transition ${
                      lang === l
                        ? 'bg-blue-600 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {/* Luxury Theme Switcher (Dark / Light) */}
              <button
                type="button"
                onClick={handleToggleTheme}
                className={`p-1.5 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 active:scale-95 ${
                  theme === 'light'
                    ? 'bg-amber-100/90 text-amber-900 border-amber-300/80 hover:bg-amber-200 shadow-sm'
                    : 'bg-slate-900/80 text-blue-300 border-slate-800 hover:text-white hover:border-blue-500/50'
                }`}
                title={theme === 'dark' ? (isTh ? 'สลับเป็นโหมดสว่าง' : isRu ? 'Переключить на светлую' : 'Switch to Light Mode') : (isTh ? 'สลับเป็นโหมดมืด' : isRu ? 'Переключить на темную' : 'Switch to Dark Mode')}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline text-[11px] font-medium">{isTh ? 'สว่าง' : isRu ? 'Свет' : 'Light'}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-700" />
                    <span className="hidden sm:inline text-[11px] font-medium">{isTh ? 'มืด' : isRu ? 'Тьма' : 'Dark'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Operating Status Strip */}
          <div className="mt-3 pt-2.5 border-t border-slate-900/80 flex items-center justify-between text-[11px] text-slate-400">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-300 font-medium">
                {isTh ? 'สตูดิโอเปิดบริการ: จันทร์ - เสาร์ (08:30 - 17:30 น.)' : isRu ? 'Режим работы: Пн - Сб (08:30 - 17:30)' : 'Studio Hours: Mon - Sat (08:30 - 17:30)'}
              </span>
            </div>
            <span className="hidden sm:inline text-slate-500">
              {isTh ? '📍 ถนนเฉลิมพระเกียรติ ร.9 (บายพาส) ภูเก็ต' : isRu ? '📍 Пхукет, Байпас роуд' : 'Phuket Bypass Road'}
            </span>
          </div>

          {/* =========================================================================
              EXECUTIVE SEGMENTED NAVIGATION BAR
              ========================================================================= */}
          <nav className="mt-3 grid grid-cols-4 gap-1 sm:gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800/80">
            <button
              onClick={() => setView('booking')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-1 sm:px-2 rounded-lg text-xs font-medium transition ${
                view === 'booking'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-lg shadow-blue-900/30 font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate sm:hidden">{isTh ? 'นัดหมาย' : isRu ? 'Запись' : 'Book'}</span>
              <span className="truncate hidden sm:inline">{isTh ? 'นัดหมายบริการ' : isRu ? 'Запись' : 'Appointment'}</span>
            </button>

            <button
              onClick={() => setView('packages')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-1 sm:px-2 rounded-lg text-xs font-medium transition ${
                view === 'packages'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-lg shadow-blue-900/30 font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <Ticket className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate sm:hidden">{isTh ? 'แพ็คเกจ' : isRu ? 'Пакеты' : 'Passes'}</span>
              <span className="truncate hidden sm:inline">{isTh ? 'แพ็คเกจเหมาจ่าย' : isRu ? 'Абонементы' : 'Passes'}</span>
            </button>

            <button
              onClick={() => setView('tracker')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-1 sm:px-2 rounded-lg text-xs font-medium transition ${
                view === 'tracker'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-lg shadow-blue-900/30 font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate sm:hidden">{isTh ? 'ติดตามสด' : isRu ? 'Статус' : 'Track'}</span>
              <span className="truncate hidden sm:inline">{isTh ? 'ติดตามสถานะ' : isRu ? 'Статус авто' : 'Live Tracker'}</span>
            </button>

            <button
              onClick={() => {
                if (isAdminAuthenticated) {
                  setView('admin');
                } else {
                  setAdminPinModalOpen(true);
                }
              }}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-1 sm:px-2 rounded-lg text-xs font-medium transition ${
                view === 'admin'
                  ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white shadow-lg shadow-blue-900/30 font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate sm:hidden">{isTh ? 'แอดมิน' : isRu ? 'Админ' : 'Admin'}</span>
              <span className="truncate hidden sm:inline">{isTh ? 'ผู้ดูแลระบบ' : isRu ? 'Панель' : 'Admin'}</span>
            </button>
          </nav>
        </header>

        {/* =========================================================================
            TAB 1: APPOINTMENT CONCIERGE (นัดหมายบริการ)
            ========================================================================= */}
        {view === 'booking' && (
          <main className="p-4 md:p-6 space-y-6 flex-1">
            {/* Step Indicator Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <div className="autoboutique-title-bar">
                <span className="text-[11px] font-semibold tracking-wider text-blue-400 uppercase">
                  CONCIERGE BOOKING
                </span>
                <h2 className="text-lg md:text-xl font-bold text-white tracking-tight">
                  {isTh ? 'นัดหมายเข้ารับบริการล้างสี & ดีเทลลิ่ง' : isRu ? 'Запись на детейлинг и премиум мойку' : 'Reserve Studio Detailing Appointment'}
                </h2>
              </div>
              <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
                <span className="text-blue-400 font-bold">1</span>
                <span>/</span>
                <span>3</span>
                <span className="hidden sm:inline text-slate-500 ml-1">{isTh ? 'ขั้นตอน' : 'Steps'}</span>
              </div>
            </div>

            {/* Active Package Redemption Banner */}
            {selectedPackageIdToRedeem && (
              (() => {
                const activeRedeemPkg = customerPackages.find((p) => p.id === selectedPackageIdToRedeem);
                if (!activeRedeemPkg) return null;
                return (
                  <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-md transition ${
                    theme === 'light'
                      ? 'bg-blue-50/90 border-blue-300 text-slate-800'
                      : 'bg-gradient-to-r from-blue-950/80 to-slate-900 border-blue-500/50 text-white'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-md">
                        <Ticket className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-blue-600 dark:text-blue-400">
                            {isTh ? 'กำลังใช้สิทธิ์แพ็คเกจ:' : 'Redeeming Pass:'} {isTh ? activeRedeemPkg.packageNameTh : activeRedeemPkg.packageNameEn}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white active-white-text">
                            ฿0 ฟรี
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {isTh
                            ? `รหัส ${activeRedeemPkg.id} • สิทธิ์คงเหลือ ${activeRedeemPkg.remainingQuota}/${activeRedeemPkg.totalQuota} ครั้ง (ของ ${activeRedeemPkg.customerName})`
                            : `Pass #${activeRedeemPkg.id} • ${activeRedeemPkg.remainingQuota}/${activeRedeemPkg.totalQuota} passes left`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPackageIdToRedeem(null);
                        showToast(isTh ? 'ยกเลิกการใช้สิทธิ์แพ็คเกจ เปลี่ยนเป็นชำระปกติ' : 'Pass redemption cancelled', 2500);
                      }}
                      className="self-end sm:self-center px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950 text-xs font-semibold transition cursor-pointer"
                    >
                      {isTh ? 'ยกเลิกสิทธิ์ (ชำระปกติ)' : 'Cancel Pass'}
                    </button>
                  </div>
                );
              })()
            )}

            {/* STEP 1: SERVICE HERO & VEHICLE SIZE MATRIX */}
            <section className="luxe-panel rounded-2xl p-4 md:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 !text-white active-white-text uppercase tracking-wider shadow-sm"
                      style={{ color: '#FFFFFF' }}
                    >
                      STUDIO DETAILING
                    </span>
                    <h3 className="text-base md:text-lg font-bold text-white">
                      {isTh ? 'บริการล้างสี ดูดฝุ่นพรีเมียม (Car Wash Only)' : 'Premium Detailing Wash'}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 max-w-xl">
                    {isTh
                      ? 'บริการล้างสี พ่นโฟม pH 7 สลายคราบ ปลอดภัยต่อสีและฟิล์มทุกชนิด พร้อมเช็ดแห้ง เป่าลมไล่น้ำ และดูดฝุ่นภายในห้องโดยสาร'
                      : 'Comprehensive pH 7 active foam wash, microfiber drying, compressed air blow-out, and cabin vacuuming.'}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <div className="text-2xl md:text-3xl font-extrabold text-blue-400 font-sans tracking-tight">
                    ฿{currentPrice.toLocaleString()}
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {isTh ? `ขนาดรถ: ${selectedCarSize} (${CAR_SIZE_PRICING[selectedCarSize]?.labelTh || ''})` : `Vehicle Size: ${selectedCarSize}`}
                  </p>
                  {/* Discrete Test Price Switch (฿1 Test Rate) */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsTestPriceMode((prev) => !prev);
                      showToast(
                        !isTestPriceMode
                          ? '⚡ เปิดโหมดทดสอบระบบ ฿1 เรียบร้อย (สำหรับการทดสอบโอน PromptPay จริง)'
                          : '✓ กลับสู่ราคามาตรฐานตามขนาดรถเรียบร้อย',
                        3000
                      );
                    }}
                    className={`mt-1.5 inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition cursor-pointer font-semibold ${
                      isTestPriceMode
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5 text-amber-400" />
                    <span>{isTestPriceMode ? 'โหมดทดสอบ: ฿1 ทำงานอยู่' : 'สลับโหมดทดสอบ ฿1'}</span>
                  </button>
                </div>
              </div>

              {/* Studio Detailing Specifications Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-400">{isTh ? 'ระยะเวลา' : 'Duration'}</p>
                    <p className="font-semibold text-slate-200">1 {isTh ? 'ชั่วโมง' : 'Hour'}</p>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-400">{isTh ? 'ผลิตภัณฑ์' : 'Product'}</p>
                    <p className="font-semibold text-slate-200">pH 7 Premium</p>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-400">{isTh ? 'เทคนิค' : 'Technique'}</p>
                    <p className="font-semibold text-slate-200">Two-Bucket 100%</p>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-[10px] text-slate-400">{isTh ? 'การรับประกัน' : 'Guarantee'}</p>
                    <p className="font-semibold text-slate-200">24 ชม. กันน้ำฝน</p>
                  </div>
                </div>
              </div>

              {/* Dynamic Vehicle Size Matrix (S, M, L, XL, XXL, Special) */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-blue-400" />
                    <span>{isTh ? 'เลือกขนาดรถยนต์ของคุณ (Vehicle Size Matrix):' : 'Select Vehicle Size:'}</span>
                  </label>
                  <span className="text-[11px] text-blue-400 font-bold">
                    {isTh ? 'ราคาเปลี่ยนแปลงตามขนาดรถทันที' : 'Price updates in real-time'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(['S', 'M', 'L', 'XL', 'XXL', 'Special'] as CarSize[]).map((szKey) => {
                    const szInfo = CAR_SIZE_PRICING[szKey];
                    const isSelected = selectedCarSize === szKey;
                    const displayAmt = isTestPriceMode ? 1 : szInfo.price;

                    return (
                      <button
                        key={szKey}
                        type="button"
                        onClick={() => setSelectedCarSize(szKey)}
                        className={`p-3.5 rounded-xl border-2 text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? theme === 'light'
                              ? 'bg-blue-50 border-blue-600 shadow-md text-blue-950 ring-2 ring-blue-500/30'
                              : 'bg-blue-950/80 border-blue-400 shadow-lg text-white ring-2 ring-blue-500/40'
                            : theme === 'light'
                            ? 'bg-white border-slate-300 hover:border-slate-400 text-slate-800 shadow-sm'
                            : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 font-bold text-[11px] ${
                              isSelected
                                ? 'border-blue-500 bg-blue-600 text-white active-white-text shadow-md'
                                : theme === 'light'
                                ? 'border-slate-400 bg-slate-100 text-slate-600'
                                : 'border-slate-600 bg-slate-800 text-slate-300'
                            }`}
                          >
                            {szKey === 'Special' ? 'SP' : szKey}
                          </div>
                          <div className="truncate">
                            <div className="flex items-center gap-1.5">
                              <p className={`text-xs font-bold ${
                                isSelected ? (theme === 'light' ? 'text-blue-950 font-black' : 'text-white font-extrabold') : ''
                              }`}>
                                {isTh ? szInfo.labelTh : szInfo.labelEn}
                              </p>
                              {szKey === 'Special' && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                                  Supercar
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 truncate mt-0.5">
                              {szInfo.exampleCars}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`text-sm font-black font-sans ${
                              isSelected
                                ? theme === 'light'
                                  ? 'text-blue-700'
                                  : 'text-blue-300'
                                : theme === 'light'
                                ? 'text-slate-800'
                                : 'text-slate-200'
                            }`}
                          >
                            ฿{displayAmt.toLocaleString()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* STEP 2: INTERACTIVE APPOINTMENT CALENDAR & BAY SLOTS */}
            <section className="luxe-panel rounded-2xl p-4 md:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm md:text-base font-bold text-white uppercase tracking-wider">
                    {isTh ? 'วันและเวลาเข้ารับบริการ' : 'Select Schedule & Bay Slot'}
                  </h3>
                </div>

                {/* Week/Month View Switcher */}
                <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setCalendarViewMode('week')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                      calendarViewMode === 'week' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {isTh ? 'รายสัปดาห์' : 'Week'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarViewMode('month')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                      calendarViewMode === 'month' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {isTh ? 'รายเดือน' : 'Month'}
                  </button>
                </div>
              </div>

              {/* View 1: Week Mode */}
              {calendarViewMode === 'week' && (
                <div className="space-y-3">
                  {/* Week Selector Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                    {getDynamicWeeksSchedule(3).map((w, idx) => (
                      <button
                        key={w.weekIndex}
                        type="button"
                        onClick={() => setSelectedWeekIdx(idx)}
                        className={`px-3.5 py-1.5 rounded-lg border-2 shrink-0 text-xs font-bold transition ${
                          selectedWeekIdx === idx
                            ? 'bg-blue-600 border-blue-400 text-white active-white-text shadow-md'
                            : theme === 'light'
                            ? 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 hover:text-slate-900 shadow-sm'
                            : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        {(() => {
                          const firstDay = w.dates[0]?.dateNum || '';
                          const lastDay = w.dates[w.dates.length - 1]?.dateNum || '';
                          if (isTh) {
                            const label = idx === 0 ? 'สัปดาห์นี้' : idx === 1 ? 'สัปดาห์หน้า' : 'สัปดาห์ถัดไป';
                            const mLabel = idx === 0 ? 'พ.ย.' : 'ธ.ค.';
                            return `${label} (${firstDay}-${lastDay} ${mLabel})`;
                          } else if (isRu) {
                            const label = idx === 0 ? 'Эта неделя' : idx === 1 ? 'След. неделя' : 'Через 2 нед.';
                            const mLabel = idx === 0 ? 'ноя' : 'дек';
                            return `${label} (${firstDay}-${lastDay} ${mLabel})`;
                          } else {
                            const label = idx === 0 ? 'This Week' : idx === 1 ? 'Next Week' : 'Following';
                            const mLabel = idx === 0 ? 'Nov' : 'Dec';
                            return `${label} (${firstDay}-${lastDay} ${mLabel})`;
                          }
                        })()}
                      </button>
                    ))}
                  </div>

                  {/* Day Cards in Week */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {currentWeekSchedule.dates.map((day) => {
                      const isSelected = selectedDate === day.dateStr;
                      return (
                        <button
                          key={day.dateStr}
                          type="button"
                          disabled={day.isClosed}
                          onClick={() => {
                            if (!day.isClosed) setSelectedDate(day.dateStr);
                          }}
                          className={`p-3 rounded-xl border-2 text-center transition flex flex-col items-center justify-center min-h-[82px] ${
                            day.isClosed
                              ? 'bg-slate-100 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed text-slate-400 dark:text-slate-600'
                              : isSelected
                              ? 'bg-gradient-to-b from-blue-600 to-blue-700 border-blue-300 text-white active-white-text shadow-lg ring-2 ring-blue-500/30'
                              : theme === 'light'
                              ? 'bg-white border-slate-300 hover:border-blue-500 text-slate-700 shadow-sm'
                              : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-200'
                          }`}
                        >
                          <span
                            className={`text-[11px] uppercase font-bold ${
                              isSelected
                                ? 'text-blue-100 active-white-text'
                                : theme === 'light'
                                ? 'text-slate-600'
                                : 'text-slate-400'
                            }`}
                          >
                            {isTh ? day.dayTh : day.dayEn}
                          </span>
                          <span
                            className={`text-lg font-black my-0.5 ${
                              isSelected
                                ? 'text-white active-white-text'
                                : theme === 'light'
                                ? 'text-slate-900'
                                : 'text-white'
                            }`}
                          >
                            {day.dateNum}
                          </span>
                          <span
                            className={`text-[10px] font-medium ${
                              isSelected
                                ? 'text-blue-100 active-white-text'
                                : theme === 'light'
                                ? 'text-slate-500'
                                : 'text-slate-400'
                            }`}
                          >
                            {day.isClosed ? (isTh ? 'ปิดทำการ' : 'Closed') : (isTh ? currentWeekSchedule.monthTh : currentWeekSchedule.monthEn)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* View 2: Month Mode */}
              {calendarViewMode === 'month' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                      {isTh ? currentMonthData.labelTh : currentMonthData.labelEn}
                    </span>
                    <div className="flex items-center gap-1.5 overflow-x-auto max-w-[210px] sm:max-w-none pb-0.5">
                      {ADVANCE_MONTHS.map((m, idx) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setSelectedMonthIdx(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border-2 transition ${
                            selectedMonthIdx === idx
                              ? 'bg-blue-600 border-blue-400 text-white active-white-text shadow-sm'
                              : theme === 'light'
                              ? 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 font-semibold shadow-sm'
                              : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-slate-500 font-semibold'
                          }`}
                        >
                          {isTh ? m.shortTh : m.shortEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
                    {['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((d, i) => (
                      <span key={d} className={`py-1 text-[11px] font-bold ${i === 6 ? 'text-red-500' : theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                        {d}
                      </span>
                    ))}
                    {monthCalendarDays.map((d, idx) => {
                      if (!d) return <div key={idx} className="h-9" />;
                      const isSelected = selectedDate === d.dateStr;
                      return (
                        <button
                          key={d.dateStr}
                          type="button"
                          disabled={d.isClosed}
                          onClick={() => {
                            if (!d.isClosed) setSelectedDate(d.dateStr);
                          }}
                          className={`h-9 rounded-lg border-2 text-xs font-bold transition flex items-center justify-center ${
                            d.isClosed
                              ? 'bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 opacity-40 cursor-not-allowed'
                              : isSelected
                              ? 'bg-blue-600 border-blue-300 text-white active-white-text shadow-md ring-2 ring-blue-400/40'
                              : theme === 'light'
                              ? 'bg-white border-slate-300 hover:border-blue-500 text-slate-900 shadow-sm'
                              : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-100'
                          }`}
                        >
                          {d.dayNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Time Slots Selection Matrix */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold uppercase tracking-wider ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                    {isTh ? 'รอบเวลาบริการ (Studio Bay Capacity: 2 ช่องบริการ/รอบ):' : 'Select Time Slot:'}
                  </span>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold">
                    {formatBookingDate(selectedDate, lang)}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const lockedKeys = lockedSlots.map((l) => `${l.date}_${l.slot}`);
                    const avail = getSlotAvailability(selectedDate, slot, bookings, lockedKeys);
                    const isSelected = bookingTimeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={avail.isFull}
                        onClick={() => setBookingTimeSlot(slot)}
                        className={`p-3 rounded-xl border-2 text-center transition flex flex-col items-center justify-center ${
                          avail.isFull
                            ? 'bg-slate-100 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                            : isSelected
                            ? 'bg-gradient-to-b from-blue-600 to-blue-700 border-blue-300 text-white active-white-text shadow-lg ring-2 ring-blue-500/30'
                            : theme === 'light'
                            ? 'bg-white border-slate-300 hover:border-blue-500 text-slate-900 shadow-sm'
                            : 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-white'
                        }`}
                      >
                        <span className={`text-sm font-black ${isSelected ? 'text-white active-white-text' : theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                          {slot} น.
                        </span>
                        <span
                          className={`text-[10px] mt-1 font-bold px-2 py-0.5 rounded-full border ${
                            avail.isFull
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
                              : isSelected
                              ? 'bg-white/20 text-white border-white/40 active-white-text'
                              : avail.available === 1
                              ? theme === 'light'
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-amber-950/60 text-amber-300 border-amber-800'
                              : theme === 'light'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          }`}
                        >
                          {avail.isFull
                            ? isTh ? 'เต็มแล้ว' : 'Full'
                            : isTh
                            ? `ว่าง ${avail.available} ช่อง`
                            : `${avail.available} Left`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* STEP 3: CLIENT & VEHICLE PROFILE */}
            <section id="customer-form-section" className="luxe-panel rounded-2xl p-4 md:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm md:text-base font-bold text-white uppercase tracking-wider">
                    {isTh ? 'ข้อมูลลูกค้าและรถยนต์ (Client & Vehicle Profile)' : 'Client & Vehicle Profile'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormName('คุณกรกนก สุวรรณฉัตร');
                    setFormPhone('091-036-2546');
                    setFormCarModel('Porsche 911 GT3 RS');
                    setFormCarColor('เหลือง Racing Yellow');
                    setFormLicensePlate('111 ภูเก็ต');
                    setFormCar('Porsche 911 GT3 RS (เหลือง Racing Yellow) 111 ภูเก็ต');
                    setSelectedCarSize('Special');
                    showToast(isTh ? '⚡ กรอกข้อมูลทดสอบด่วนเรียบร้อย (คุณกรกนก • Porsche 911)' : '⚡ Test data auto-filled', 2500);
                  }}
                  className="text-[11px] font-semibold text-blue-500 hover:text-blue-600 dark:hover:text-blue-400 hover:underline flex items-center gap-1 transition"
                  title="คลิกเพื่อกรอกข้อมูลตัวอย่างสำหรับทดสอบระบบทันที"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isTh ? 'กรอกข้อมูลทดสอบด่วน' : 'Auto-fill Test Data'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* 1. Client Full Name */}
                <div className="space-y-1.5">
                  <label className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                    {isTh ? '1. ชื่อ-นามสกุล ผู้ติดต่อ' : 'Client Full Name'}:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isTh ? 'ระบุชื่อ-นามสกุล ของท่าน' : 'e.g. John Doe'}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-blue-500 transition font-medium"
                  />
                </div>

                {/* 2. Mobile Phone Number */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                      {isTh ? '2. เบอร์โทรศัพท์มือถือ' : 'Mobile Phone'}:
                    </label>
                    {formPhone && (
                      <span className={`text-[10px] font-bold flex items-center gap-1 ${
                        isValidThaiPhone(formPhone) ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400'
                      }`}>
                        {isValidThaiPhone(formPhone) ? '✓ ถูกต้อง' : '10 หลัก (08X-XXX-XXXX)'}
                      </span>
                    )}
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={12}
                    placeholder="08X-XXX-XXXX"
                    value={formPhone}
                    onChange={(e) => setFormPhone(formatPhoneInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-blue-500 transition font-mono font-medium"
                  />
                </div>

                {/* 3. Vehicle Model (รุ่นรถ) */}
                <div className="space-y-1.5">
                  <label className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                    {isTh ? '3. รุ่นรถยนต์ (Car Model)' : 'Vehicle Model'}:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isTh ? 'เช่น Porsche 911 GT3, Toyota Alphard, Civic' : 'e.g. Porsche 911, Alphard'}
                    value={formCarModel}
                    onChange={(e) => {
                      setFormCarModel(e.target.value);
                      setFormCar(`${e.target.value} ${formCarColor ? `(${formCarColor})` : ''} ${formLicensePlate}`.trim());
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-blue-500 transition font-medium"
                  />
                </div>

                {/* 4. Vehicle Color (สีรถ) */}
                <div className="space-y-1.5">
                  <label className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                    {isTh ? '4. สีรถยนต์ (Car Color)' : 'Vehicle Color'}:
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isTh ? 'เช่น ขาวมุก, ดำเงา, เหลือง, แดง, เทา' : 'e.g. Pearl White, Jet Black'}
                    value={formCarColor}
                    onChange={(e) => {
                      setFormCarColor(e.target.value);
                      setFormCar(`${formCarModel} ${e.target.value ? `(${e.target.value})` : ''} ${formLicensePlate}`.trim());
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-blue-500 transition font-medium"
                  />
                </div>

                {/* 5. License Plate (ทะเบียนรถ) */}
                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={`font-semibold ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                      {isTh ? '5. ทะเบียนรถยนต์ (License Plate)' : 'License Plate'}:
                    </label>
                    <span className="text-[10px] text-blue-500 font-semibold">
                      {isTh ? `ขนาดที่เลือก: ${selectedCarSize} (${CAR_SIZE_PRICING[selectedCarSize]?.labelTh})` : `Size: ${selectedCarSize}`}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder={isTh ? 'เช่น 111 ภูเก็ต, กข 8888 ภูเก็ต, 3ขข 1234 กทม.' : 'e.g. 111 Phuket, 9กก 8899'}
                    value={formLicensePlate}
                    onChange={(e) => {
                      setFormLicensePlate(e.target.value);
                      setFormCar(`${formCarModel} ${formCarColor ? `(${formCarColor})` : ''} ${e.target.value}`.trim());
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-blue-500 transition font-medium font-mono"
                  />
                </div>

                {/* Customer LINE Notification ID (Optional) */}
                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className={`font-semibold flex items-center gap-1.5 ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'}`}>
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{isTh ? 'LINE User ID หรือ LINE ID' : 'LINE User ID'}:</span>
                    </label>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      {isTh ? '✨ สำหรับรับแจ้งเตือนสดเข้า LINE (กำลังดำเนินการ / รถเสร็จแล้ว)' : 'Optional for Live Alerts'}
                    </span>
                  </div>
                  <input
                    type="text"
                    placeholder={isTh ? 'เช่น Uf56b174c... (33 หลัก) หรือแอด LINE @699qpdba เพื่อติดตาม' : 'e.g. U... or LINE ID'}
                    value={formLineUserId}
                    onChange={(e) => setFormLineUserId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-emerald-500 transition font-mono font-medium text-xs"
                  />
                </div>

                {/* Studio Location & Arrival Advisory */}
                <div className="sm:col-span-2 pt-1">
                  <div className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs transition ${
                    theme === 'light'
                      ? 'bg-blue-50/70 border-blue-200 text-slate-700'
                      : 'bg-blue-950/40 border-blue-800/40 text-slate-300'
                  }`}>
                    <MapPin className="w-4 h-4 text-blue-500 shrink-0" />
                    <p className="text-[11px] leading-relaxed">
                      {isTh
                        ? '📍 กรุณานำรถยนต์เข้ารับบริการ ณ สตูดิโอ Autoboutique Phuket (ถนนเฉลิมพระเกียรติ ร.9 บายพาส) ตามรอบเวลาที่นัดหมาย'
                        : '📍 Please bring your vehicle to Autoboutique Studio (Bypass Road, Phuket) at your reserved time slot.'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ACTION BAR: PROCEED TO PAYMENT & VERIFICATION */}
            {(() => {
              const activeRedeemPkg = selectedPackageIdToRedeem
                ? customerPackages.find((p) => p.id === selectedPackageIdToRedeem && p.status === 'active' && p.remainingQuota > 0)
                : null;
              const hasAnyActivePackage = customerPackages.some((p) => p.status === 'active' && p.remainingQuota > 0);

              return (
                <div className={`p-4 sm:p-5 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all ${
                  theme === 'light'
                    ? 'bg-gradient-to-r from-blue-50 via-white to-blue-50 border-blue-200 shadow-lg text-slate-900'
                    : 'bg-gradient-to-r from-blue-950/90 via-slate-900 to-blue-950/90 border-blue-500/40 shadow-xl text-white'
                }`}>
                  <div>
                    <p className={`text-xs font-bold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                      {isTh ? 'สรุปยอดนัดหมายเข้ารับบริการ' : 'Appointment Total:'}
                    </p>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className={`text-2xl md:text-3xl font-black ${
                        activeRedeemPkg
                          ? 'text-emerald-500 dark:text-emerald-400 font-mono'
                          : theme === 'light' ? 'text-slate-950' : 'text-white'
                      }`}>
                        {activeRedeemPkg ? '฿0' : `฿${currentPrice.toLocaleString()}`}
                      </span>
                      <span className={`text-xs font-bold ${
                        activeRedeemPkg
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}>
                        {activeRedeemPkg
                          ? (isTh ? '(ใช้สิทธิ์แพ็คเกจ ฿0 - สิทธิ์ฟรี)' : '(Pass Redeemed ฿0)')
                          : (isTh ? '(รวมภาษีและผลิตภัณฑ์สตูดิโอ)' : '(Net Total)')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                    {/* If Active Package is Selected, Primary CTA is Confirm Pass */}
                    {activeRedeemPkg ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRedeemError(null);
                          setPackageRedeemModalOpen(true);
                        }}
                        className="flex-1 sm:flex-none px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 active:scale-[0.99] text-white active-white-text text-xs md:text-sm font-bold shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ticket className="w-4 h-4 text-white shrink-0" />
                        <span className="text-white active-white-text">
                          {isTh ? 'ยืนยันใช้สิทธิ์แพ็คเกจ (฿0)' : 'Redeem Pass (฿0)'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-white shrink-0" />
                      </button>
                    ) : (
                      <>
                        {/* If Client has Package Pass, Show Redeem Option */}
                        {hasAnyActivePackage && (
                          <button
                            type="button"
                            onClick={() => {
                              setRedeemError(null);
                              setPackageRedeemModalOpen(true);
                            }}
                            className={`flex-1 sm:flex-none px-4 py-3 rounded-xl border-2 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                              theme === 'light'
                                ? 'bg-white border-blue-600 text-blue-900 hover:bg-blue-50 shadow-sm'
                                : 'bg-slate-900 border-blue-500/40 text-blue-300 hover:text-white hover:bg-slate-800'
                            }`}
                          >
                            <Ticket className="w-4 h-4 text-blue-500 shrink-0" />
                            <span>{isTh ? 'ใช้สิทธิ์แพ็คเกจ (฿0)' : 'Redeem Pass'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleInitiateBookingPayment}
                          className="flex-1 sm:flex-none px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 active:scale-[0.99] text-white active-white-text text-xs md:text-sm font-bold shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <QrCode className="w-4 h-4 text-white shrink-0" />
                          <span className="text-white active-white-text">{isTh ? 'สแกน QR Code & แนบสลิปจองคิว' : 'Scan PromptPay & Confirm'}</span>
                          <ChevronRight className="w-4 h-4 text-white shrink-0" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}
          </main>
        )}

        {/* =========================================================================
            TAB 2: STUDIO PRIVILEGE PASSES (แพ็คเกจเหมาจ่าย)
            ========================================================================= */}
        {view === 'packages' && (
          <main className="p-4 md:p-6 space-y-6 flex-1">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <div className="autoboutique-title-bar">
                <span className="text-[11px] font-semibold tracking-wider text-blue-400 uppercase">
                  STUDIO PRIVILEGE PASSES
                </span>
                <h2 className="text-lg md:text-xl font-bold text-white tracking-tight">
                  {isTh ? 'เอกสิทธิ์แพ็คเกจล้างรถเหมาจ่ายสุดคุ้ม' : isRu ? 'Эксклюзивные абонементы на автомойку' : 'Official Studio Prepaid Wash Passes'}
                </h2>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-950/80 border border-blue-500/40 text-blue-300 font-semibold">
                {isTh ? 'ประหยัดสูงสุด ฿1,300' : isRu ? 'Экономия до ฿1,300' : 'Save up to ฿1,300'}
              </span>
            </div>

            {/* Official Package Passes Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {OFFICIAL_PACKAGES.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`luxe-panel rounded-2xl p-5 flex flex-col justify-between relative transition ${
                    pkg.popular ? 'border-blue-500/50 shadow-xl shadow-blue-950/50' : 'hover:border-slate-700'
                  }`}
                >
                  {pkg.popular && (
                    <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow uppercase tracking-wider">
                      {isTh ? pkg.badgeTh : 'POPULAR'}
                    </span>
                  )}

                  <div className="space-y-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-950 border border-blue-500/40 flex items-center justify-center text-blue-400">
                      <Ticket className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {isTh ? pkg.nameTh : pkg.nameEn}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {isTh ? pkg.descriptionTh : pkg.descriptionEn}
                      </p>
                    </div>

                    <div className="pt-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-extrabold text-blue-400 font-sans">
                          ฿{pkg.price.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500 line-through">
                          ฿{(pkg.singlePrice * pkg.totalUses).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-400 font-medium">
                        {isTh ? `ประหยัดทันที ฿${pkg.savings.toLocaleString()} บาท` : `Save ฿${pkg.savings}`}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800/80 mt-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{isTh ? 'จำนวนครั้งที่ได้รับ' : 'Total Sessions'}:</span>
                      <span className="text-slate-200 font-bold">{pkg.totalUses} ครั้ง</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{isTh ? 'อายุการใช้งาน' : 'Validity'}:</span>
                      <span className="text-slate-200 font-bold">{pkg.validityDays} วัน</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleOpenPromptPayModal('package', isTh ? `ชำระเงิน ${pkg.nameTh}` : pkg.nameEn, pkg.price, pkg.id);
                      }}
                      className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>{isTh ? 'ซื้อแพ็คเกจนี้ (PromptPay)' : 'Purchase Pass'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Studio 15-Minute Cancellation Policy Notice Card */}
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isTh ? 'เงื่อนไขและนโยบายการยกเลิกนัดหมาย (Studio Cancellation Terms):' : 'Studio Cancellation Policy:'}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed pl-6">
                {isTh
                  ? '• หากท่านกดยกเลิกนัดหมาย "ภายใน 15 นาที" นับจากเวลาที่ยืนยันจอง ระบบจะคืนสิทธิ์โควตา 1 ครั้งเข้าแพ็คเกจให้โดยอัตโนมัติทันที'
                  : '• Cancellations made within 15 minutes of booking creation will automatically receive a 100% quota refund back to the pass.'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed pl-6">
                {isTh
                  ? '• หากยกเลิก "เกิน 15 นาที" จะถือว่าใช้สิทธิ์ 1 ครั้งของแพ็คเกจตามนโยบายรักษาช่องบริการของสตูดิโอ'
                  : '• Cancellations made after 15 minutes will forfeit 1 package credit per studio bay allocation policy.'}
              </p>
            </div>

            {/* Active Customer Passes Section */}
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Ticket className="w-4 h-4 text-blue-400" />
                <span>{isTh ? 'แพ็คเกจของคุณที่พร้อมใช้งาน (Active Customer Passes)' : 'Your Active Passes'}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {customerPackages.map((cp) => (
                  <div
                    key={cp.id}
                    className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-mono text-blue-400 font-semibold">{cp.id}</span>
                        <h4 className="text-sm font-bold text-white">{isTh ? cp.packageNameTh : cp.packageNameEn}</h4>
                        <p className="text-[11px] text-slate-400">{cp.customerName} • {cp.phone}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${
                        cp.status === 'active' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {cp.status}
                      </span>
                    </div>

                    {/* Quota Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">{isTh ? 'สิทธิ์คงเหลือ' : 'Remaining'}:</span>
                        <span className="font-bold text-blue-400">{cp.remainingQuota} / {cp.totalQuota} {isTh ? 'ครั้ง' : 'Passes'}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-500"
                          style={{ width: `${cp.totalQuota > 0 ? (cp.remainingQuota / cp.totalQuota) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-500">
                        {isTh ? `หมดอายุ: ${cp.expiryDate}` : `Exp: ${cp.expiryDate}`}
                      </span>
                      {cp.status === 'active' && cp.remainingQuota > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPackageIdToRedeem(cp.id);
                            if (cp.customerName) setFormName(cp.customerName);
                            if (cp.phone) setFormPhone(cp.phone);
                            if (cp.carInfo) setFormCar(cp.carInfo);
                            if (cp.lineUserId) setFormLineUserId(cp.lineUserId);
                            setView('booking');
                            showToast(
                              isTh
                                ? `🎟️ เลือกวันและเวลานัดหมายเพื่อใช้สิทธิ์: ${cp.packageNameTh} (คงเหลือ ${cp.remainingQuota} ครั้ง)`
                                : `Selected pass: ${cp.packageNameEn} (${cp.remainingQuota} left)`,
                              4000
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          {isTh ? 'ใช้สิทธิ์จองคิวทันที' : 'Use Pass'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}

        {/* =========================================================================
            TAB 3: LIVE DETAILING TRACKER (ติดตามสถานะรถสด)
            ========================================================================= */}
        {view === 'tracker' && (
          <main className="p-4 md:p-6 space-y-6 flex-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="autoboutique-title-bar">
                <span className="text-[11px] font-semibold tracking-wider text-blue-400 uppercase">
                  LIVE DETAILING MONITOR
                </span>
                <h2 className="text-lg md:text-xl font-bold text-white tracking-tight">
                  {isTh ? 'ระบบตรวจสอบสถานะการล้างรถสด' : isRu ? 'Система отслеживания статуса авто' : 'Live Detailing Tracking System'}
                </h2>
              </div>

              {/* Vehicle Search / Filter */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder={isTh ? 'ค้นหาทะเบียนรถ / รหัสจอง' : isRu ? 'Поиск по номеру / ID...' : 'Search plate or ID...'}
                  value={trackerSearchTerm}
                  onChange={(e) => setTrackerSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Active Vehicle Status Card */}
            {activeCarRecord ? (
              <div className="space-y-6">
                <div className="luxe-panel rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
                        <span className="text-xs font-bold text-blue-500 uppercase font-mono">{activeCarRecord.id}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
                          theme === 'light'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-blue-950 text-blue-300 border-blue-800/60'
                        }`}>
                          {isTh ? 'กำลังดำเนินการ' : 'In Progress'}
                        </span>
                      </div>
                      <h3 className="text-base md:text-lg font-bold text-white mt-1">
                        {activeCarRecord.carInfo}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {activeCarRecord.customerName} • {activeCarRecord.phone}
                      </p>
                    </div>

                    <div className={`text-left sm:text-right p-3 rounded-xl border ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-slate-900/80 border-slate-800'
                    }`}>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'เวลาส่งมอบโดยประมาณ' : 'Estimated Ready'}</p>
                      <p className={`text-lg font-bold font-sans ${theme === 'light' ? 'text-emerald-600' : 'text-emerald-400'}`}>{estimatedCompletionTime} น.</p>
                      <p className="text-[10px] text-slate-500">{isTh ? 'รอบนัดหมาย' : 'Slot'}: {activeCarRecord.timeSlot} น.</p>
                    </div>
                  </div>

                  {/* Simplified 2-Stage Visual Progress Bar (กำลังดำเนินการ / รถเสร็จแล้ว) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-medium">
                        {isTh ? 'สถานะปัจจุบัน' : 'Current Status'}:{' '}
                        <strong className={`font-bold ${
                          normalizeWorkStatus(activeCarRecord.status) === 'completed' ? 'text-emerald-400' : 'text-blue-400'
                        }`}>
                          {getStatusLabel(activeCarRecord.status, isTh)}
                        </strong>
                      </span>
                      <span className="font-bold text-blue-400">
                        {normalizeWorkStatus(activeCarRecord.status) === 'completed' ? 'ขั้นที่ 2 / 2 (100%)' : 'ขั้นที่ 1 / 2 (50%)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className={`h-3 rounded-full transition-all duration-500 ${
                          'bg-gradient-to-r from-blue-600 to-blue-400 shadow-md shadow-blue-500/50'
                        }`}
                      />
                      <div
                        className={`h-3 rounded-full transition-all duration-500 ${
                          normalizeWorkStatus(activeCarRecord.status) === 'completed'
                            ? 'bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-md shadow-emerald-500/50'
                            : theme === 'light' ? 'bg-slate-200' : 'bg-slate-800'
                        }`}
                      />
                    </div>
                  </div>

                  {/* 2 Core Stages Breakdown */}
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Stage 1: กำลังดำเนินการ */}
                      <div className={`p-4 rounded-xl border transition ${
                        normalizeWorkStatus(activeCarRecord.status) === 'in_progress'
                          ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30'
                          : normalizeWorkStatus(activeCarRecord.status) === 'completed'
                          ? 'bg-slate-900/60 border-emerald-800/80'
                          : 'bg-slate-900/30 border-slate-800 opacity-60'
                      }`}>
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                            normalizeWorkStatus(activeCarRecord.status) === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-blue-600 text-white animate-pulse'
                          }`}>
                            {normalizeWorkStatus(activeCarRecord.status) === 'completed' ? '✓' : '1'}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white">1. กำลังดำเนินการ</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              เจ้าหน้าที่กำลังทำความสะอาด ฉีดโฟม ล้างสี เป่าลมไล่น้ำ และดูดฝุ่นภายใน
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Stage 2: รถเสร็จแล้ว */}
                      <div className={`p-4 rounded-xl border transition ${
                        normalizeWorkStatus(activeCarRecord.status) === 'completed'
                          ? 'bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/30'
                          : 'bg-slate-900/30 border-slate-800 opacity-60'
                      }`}>
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                            normalizeWorkStatus(activeCarRecord.status) === 'completed'
                              ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/50'
                              : 'bg-slate-800 text-slate-500'
                          }`}>
                            {normalizeWorkStatus(activeCarRecord.status) === 'completed' ? '✓' : '2'}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white">2. รถเสร็จแล้ว พร้อมรับรถ</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              รถสะอาดเงางาม 100% ผ่านการตรวจ QC เรียบร้อย พร้อมให้ท่านมารับรถได้ทันที
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions: View VIP Receipt & Google Calendar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setLastConfirmedBooking(activeCarRecord)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                            theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-sm'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                          }`}
                          style={{ color: theme === 'light' ? '#1E293B' : '#E2E8F0' }}
                        >
                          <Receipt className="w-3.5 h-3.5 text-blue-500" />
                          <span style={{ color: theme === 'light' ? '#1E293B' : '#E2E8F0' }}>{isTh ? 'เปิดใบเสร็จ VIP' : 'View Work Order'}</span>
                        </button>

                        <a
                          href={`https://line.me/R/oaMessage/@699qpdba/?${encodeURIComponent(`#${activeCarRecord.id}`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{isTh ? 'แอดไลน์รับแจ้งเตือนคิวนี้' : 'Link LINE Alerts'}</span>
                        </a>

                        <a
                          href={generateGoogleCalendarUrl({
                            service: activeCarRecord.service,
                            carInfo: activeCarRecord.carInfo,
                            date: activeCarRecord.date,
                            timeSlot: activeCarRecord.timeSlot,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                            theme === 'light'
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 shadow-sm'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                          }`}
                          style={{ color: theme === 'light' ? '#1E293B' : '#E2E8F0' }}
                        >
                          <CalendarIcon className="w-3.5 h-3.5 text-emerald-500" />
                          <span style={{ color: theme === 'light' ? '#1E293B' : '#E2E8F0' }}>Google Cal</span>
                        </a>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>{isTh ? 'สถานะ: ประจำช่องล้าง Bay #1' : 'Studio Bay #1 Active'}</span>
                      </div>
                    </div>
                  </div>
                </div>
            ) : (
              <div className="p-8 rounded-2xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
                <Car className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm text-slate-400">{isTh ? 'ไม่พบคิวรถที่ค้นหา' : 'No matching vehicle found'}</p>
              </div>
            )}
          </main>
        )}

        {/* =========================================================================
            TAB 4: EXECUTIVE STUDIO PORTAL (ระบบบริหารจัดการสตูดิโอ)
            ========================================================================= */}
        {view === 'admin' && isAdminAuthenticated && (
          <main className="p-4 md:p-6 space-y-6 flex-1">
            {/* Executive Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="autoboutique-title-bar">
                <span className="text-[11px] font-semibold tracking-wider text-blue-400 uppercase">
                  EXECUTIVE PORTAL
                </span>
                <h2 className="text-lg md:text-xl font-bold text-white tracking-tight">
                  {isTh ? 'ระบบบริหารจัดการสตูดิโอและคิวงาน' : isRu ? 'Панель управления студией и очередью' : 'Studio Management Portal'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWalkInModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-bold transition flex items-center gap-1.5 shadow"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isTh ? '+ ลูกค้า Walk-in (฿1 - ทดสอบ)' : isRu ? '+ Вход без записи (฿1)' : '+ Walk-in (฿1 Test)'}</span>
                </button>

                <button
                  type="button"
                onClick={() => {
                  setIsAdminAuthenticated(false);
                  sessionStorage.removeItem('autoboutique_luxe_admin_auth');
                  fetch('/api/admin-auth', { method: 'DELETE' }).catch(() => {});
                  setView('booking');
                }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white text-xs transition"
                >
                  {isTh ? 'ออกจากระบบ' : 'Lock'}
                </button>
              </div>
            </div>

            {/* Comprehensive Studio Financial & Operational KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>{adminMetrics.isAllScope ? (isTh ? 'รายรับสะสมรวม (ทั้งหมด)' : 'Total Revenue') : (isTh ? 'รายรับวันนี้' : 'Today Revenue')}</span>
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-lg md:text-xl font-bold text-white font-sans">
                  ฿{adminMetrics.revenue.toLocaleString()}
                </div>
                <p className="text-[10px] text-slate-500 font-medium">
                  {adminMetrics.totalCount} {isTh ? 'คิวที่บันทึก' : 'Bookings'} • {adminMetrics.packageCount} {isTh ? 'สิทธิ์แพ็คเกจ' : 'Passes'}
                </p>
              </div>

              <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>{adminMetrics.isAllScope ? (isTh ? 'ส่งมอบแล้ว (ทั้งหมด)' : 'Completed (Total)') : (isTh ? 'ส่งมอบแล้ว' : 'Completed')}</span>
                  <CheckCheck className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <div className="text-lg md:text-xl font-bold text-white font-sans">
                  {adminMetrics.completed} <span className="text-xs text-slate-400 font-normal">{isTh ? 'คัน' : 'Cars'}</span>
                </div>
                <p className="text-[10px] text-slate-500">{isTh ? 'ผ่านการตรวจสภาพเรียบร้อย' : 'Inspected & Delivered'}</p>
              </div>

              <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>{isTh ? 'กำลังทำงานในสตูดิโอ' : 'In Progress'}</span>
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-lg md:text-xl font-bold text-white font-sans">
                  {adminMetrics.inProgress} <span className="text-xs text-slate-400 font-normal">{isTh ? 'ช่อง' : 'Bays'}</span>
                </div>
                <p className="text-[10px] text-slate-500">{isTh ? 'กำลังทำงานในช่องบริการ' : 'Active detailing'}</p>
              </div>

              <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-slate-400 text-[11px]">
                  <span>{isTh ? 'เชื่อมต่อ LINE แจ้งเตือน' : 'LINE Alerts'}</span>
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-lg md:text-xl font-bold text-emerald-400 font-sans">
                  {adminMetrics.lineLinkedCount} <span className="text-xs text-slate-400 font-normal">/ {adminMetrics.totalCount} {isTh ? 'คิว' : 'Queues'}</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  {adminMetrics.totalCount > 0 ? Math.round((adminMetrics.lineLinkedCount / adminMetrics.totalCount) * 100) : 0}% {isTh ? 'พร้อมส่งแจ้งเตือนสด' : 'Linked'}
                </p>
              </div>
            </div>

            {/* Executive Sub-Navigation Tabs: Queue vs Customers CRM vs Reports */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
              <button
                type="button"
                onClick={() => setAdminActiveTab('queue')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  adminActiveTab === 'queue'
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>{isTh ? 'คิวงานบริการสตูดิโอ (Work Orders)' : 'Service Queue'}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-950 text-blue-200 border border-blue-800 font-mono">
                  {bookings.filter((b) => b.status !== 'cancelled').length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminActiveTab('customers')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  adminActiveTab === 'customers'
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>{isTh ? 'ฐานข้อมูลลูกค้า CRM (Customer Directory)' : 'Customer Directory'}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-950 text-blue-200 border border-blue-800 font-mono">
                  {customerProfiles.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminActiveTab('reports')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  adminActiveTab === 'reports'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-900/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>{isTh ? 'ศูนย์รายงานสตูดิโอ (Reports Center)' : 'Studio Reports'}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-950 text-emerald-200 border border-emerald-800 font-semibold">
                  {isTh ? 'รายวัน/เดือน/ปี' : 'Daily/Mo/Yr'}
                </span>
              </button>
            </div>

            {/* TAB CONTENT 1: SERVICE QUEUE (คิวงานบริการ) */}
            {adminActiveTab === 'queue' && (
              <div className="space-y-4">
                {/* Filter Bar: Scope Selector + Car Size Pills + Detailed Search */}
                <div className="flex flex-col gap-3 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Scope Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAdminDateScope('all')}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                          adminDateScope === 'all' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <CalendarIcon className="w-3.5 h-3.5 text-blue-300" />
                        <span>{isTh ? '🌐 ดูงานทั้งหมด (ทุกวัน)' : 'All Bookings'}</span>
                        <span className="ml-1 px-1.5 py-0.2 rounded-full bg-blue-900/80 text-[10px] text-blue-200 font-mono">
                          {bookings.filter((b) => b.status !== 'cancelled').length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAdminDateScope('today')}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                          adminDateScope === 'today' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isTh ? '📅 วันนี้' : 'Today'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAdminDateScope('custom')}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                          adminDateScope === 'custom' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <span>{isTh ? '📆 ระบุวัน' : 'Pick Date'}</span>
                      </button>
                    </div>

                    {/* Custom Date Picker */}
                    {adminDateScope === 'custom' && (
                      <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1 rounded-lg border border-blue-500/50 animate-fade-in">
                        <input
                          type="date"
                          value={adminSelectedDate}
                          onChange={(e) => setAdminSelectedDate(e.target.value)}
                          className="bg-transparent text-xs text-white outline-none"
                        />
                        <span className="text-xs text-blue-300 font-medium">
                          {formatBookingDate(adminSelectedDate, lang)}
                        </span>
                      </div>
                    )}

                    {/* Universal Detailed Search across all dates & attributes */}
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={adminSearchTerm}
                        onChange={(e) => setAdminSearchTerm(e.target.value)}
                        placeholder={isTh ? 'ค้นหาคิวงาน, ทะเบียน, รุ่นรถ, สีรถ, ไซส์ (S/M/L/XL/XXL/Special)...' : 'Search plate, model, color, size...'}
                        className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                      {adminSearchTerm && (
                        <button
                          type="button"
                          onClick={() => setAdminSearchTerm('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Vehicle Size Filter Pills (S, M, L, XL, XXL, Special) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto text-xs pt-1.5 border-t border-slate-800/60">
                    <span className="text-[11px] text-slate-400 font-semibold mr-1 shrink-0 flex items-center gap-1">
                      <Car className="w-3 h-3 text-blue-400" />
                      <span>{isTh ? 'กรองตามขนาดรถ:' : 'Filter Size:'}</span>
                    </span>
                    {(['all', 'S', 'M', 'L', 'XL', 'XXL', 'Special'] as ('all' | CarSize)[]).map((sz) => {
                      const count = sz === 'all'
                        ? bookings.filter((b) => b.status !== 'cancelled').length
                        : bookings.filter((b) => b.status !== 'cancelled' && (b.size || 'M') === sz).length;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setAdminSizeFilter(sz)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition shrink-0 flex items-center gap-1 cursor-pointer ${
                            adminSizeFilter === sz
                              ? 'bg-blue-600 text-white shadow'
                              : 'bg-slate-950 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span>{sz === 'all' ? (isTh ? 'ทุกขนาด' : 'All Sizes') : sz}</span>
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-slate-900 border border-slate-800 text-blue-300 font-mono">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Status Filter Chips */}
                  <div className="flex items-center gap-1 overflow-x-auto text-xs pt-1 border-t border-slate-800/40">
                    <span className="text-[11px] text-slate-500 mr-1.5 shrink-0">{isTh ? 'สถานะงาน:' : 'Status:'}</span>
                    {(['all', 'inprogress', 'ready', 'cancelled'] as const).map((fil) => (
                      <button
                        key={fil}
                        type="button"
                        onClick={() => setAdminBookingFilter(fil)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition shrink-0 cursor-pointer ${
                          adminBookingFilter === fil
                            ? 'bg-blue-600 text-white shadow'
                            : 'bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {fil === 'all'
                          ? isTh ? 'ทั้งหมด' : 'All'
                          : fil === 'inprogress'
                          ? isTh ? '🚗 กำลังดำเนินการ' : 'In Progress'
                          : fil === 'ready'
                          ? isTh ? '✨ รถเสร็จแล้ว' : 'Ready'
                          : isTh ? 'ยกเลิกแล้ว' : 'Cancelled'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Service Queue Table */}
                <div className="luxe-panel rounded-2xl overflow-hidden border border-slate-800">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="py-3 px-3.5">{isTh ? 'วันที่ & เวลา' : 'Date & Time'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'ทะเบียน / รถยนต์ / ขนาด' : 'Vehicle & Size'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'ลูกค้า / ติดต่อ' : 'Client'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'ยอดชำระ' : 'Amount'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'สลิปโอน' : 'Slip'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'สถานะงาน' : 'Stage'}</th>
                          <th className="py-3 px-3.5 text-right">{isTh ? 'จัดการ' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {adminFilteredBookings.map((b, bIdx) => (
                          <tr key={`${b.id}-${b.createdAt || bIdx}`} className="hover:bg-slate-900/40 transition">
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-white text-xs">{formatBookingDate(b.date, lang)}</span>
                                {b.date === todayBangkok && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] bg-blue-900/60 text-blue-300 border border-blue-700/50 font-semibold">
                                    {isTh ? 'วันนี้' : 'Today'}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-blue-400 font-mono font-bold mt-0.5">{b.timeSlot} น.</p>
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-white whitespace-nowrap">{b.carInfo}</p>
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-blue-900/50 text-blue-300 border border-blue-700/60 font-bold font-mono">
                                  {b.size || 'M'}
                                </span>
                              </div>
                              <p className="text-[10px] text-blue-400 font-mono">{b.id}</p>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <p className="text-slate-200 font-medium">{b.customerName}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{b.phone}</p>
                              {b.lineUserId ? (
                                <button
                                  type="button"
                                  onClick={() => setAdminLineModalBooking(b)}
                                  title={isTh ? 'คลิกเพื่อจัดการการแจ้งเตือน LINE' : 'Click to manage LINE notification'}
                                  className="inline-flex items-center gap-1 text-[9px] text-emerald-400 font-semibold bg-emerald-950/60 hover:bg-emerald-900/60 px-1.5 py-0.5 rounded border border-emerald-800/80 mt-0.5 transition cursor-pointer"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>LINE ผูกแล้ว ({b.lineUserId.slice(0, 5)}...)</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setAdminLineModalBooking(b)}
                                  title={isTh ? 'คลิกเพื่อผูก LINE ลูกค้าหรือทดสอบส่งแจ้งเตือน' : 'Click to link customer LINE'}
                                  className="inline-flex items-center gap-1 text-[9px] text-amber-300 hover:text-white bg-amber-950/50 hover:bg-amber-900/60 px-1.5 py-0.5 rounded border border-amber-800/60 mt-0.5 transition cursor-pointer"
                                >
                                  <MessageCircle className="w-2.5 h-2.5 text-amber-400" />
                                  <span>LINE ยังไม่ผูก (คลิกจัดการ)</span>
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="font-bold text-emerald-400">
                                {b.paymentMethod === 'package' ? 'สิทธิ์แพ็คเกจ (฿0)' : `฿${(b.paidAmount || 0).toLocaleString()}`}
                              </span>
                              <span className="text-[10px] text-slate-400 block font-mono">
                                {b.paymentMethod === 'package' ? (b.usedPackageId ? `Pass #${b.usedPackageId}` : 'สิทธิ์ฟรี') : (b.paymentMethod || 'PromptPay')}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              {b.paymentSlipUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setViewSlipModalUrl(b.paymentSlipUrl || null)}
                                  className="px-2 py-1 rounded bg-blue-950/80 border border-blue-500/40 text-blue-300 hover:text-white text-[10px] font-semibold transition cursor-pointer"
                                >
                                  {isTh ? '🔍 ดูสลิป' : 'View Slip'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-500">-</span>
                              )}
                            </td>
                            <td className="py-3 px-2.5 whitespace-nowrap">
                              <select
                                value={
                                  normalizeWorkStatus(b.status) === 'cancelled'
                                    ? 'cancelled'
                                    : normalizeWorkStatus(b.status) === 'completed'
                                    ? 'completed'
                                    : 'in_progress'
                                }
                                onChange={(e) => handleUpdateBookingStage(b.id, e.target.value as any)}
                                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white outline-none focus:border-blue-500 font-semibold cursor-pointer"
                              >
                                <option value="in_progress">{isTh ? '🚗 กำลังดำเนินการ' : 'In Progress'}</option>
                                <option value="completed">{isTh ? '✨ รถเสร็จแล้ว' : 'Ready / Finished'}</option>
                                {normalizeWorkStatus(b.status) === 'cancelled' && (
                                  <option value="cancelled" disabled>{isTh ? '❌ ยกเลิกแล้ว' : 'Cancelled'}</option>
                                )}
                              </select>
                            </td>
                            <td className="py-3 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {normalizeWorkStatus(b.status) !== 'cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => setCancelModalBooking(b)}
                                    className="px-2 py-1 rounded text-[10px] font-semibold text-amber-400 hover:bg-amber-500/10 transition"
                                    title={isTh ? 'ยกเลิกคิว' : 'Cancel Booking'}
                                  >
                                    {isTh ? 'ยกเลิก' : 'Cancel'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setBookings((prev) => prev.filter((item) => item.id !== b.id));
                                    await deleteRemoteBooking(b.id);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-red-400 transition"
                                  title={isTh ? 'ลบถาวรออกจากฐานข้อมูล' : 'Delete Permanently'}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {adminFilteredBookings.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                              {isTh ? 'ไม่พบคิวการจองในเงื่อนไขนี้' : 'No bookings found'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: CUSTOMER CRM DIRECTORY (ฐานข้อมูลลูกค้าสตูดิโอ) */}
            {adminActiveTab === 'customers' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-bold text-white">
                      {isTh ? `ลูกค้ารวม ${customerProfiles.length} ราย (แยกลูกค้าประจำและประวัติการใช้จ่ายสะสม)` : `Total ${customerProfiles.length} Clients`}
                    </span>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={crmSearchTerm}
                      onChange={(e) => setCrmSearchTerm(e.target.value)}
                      placeholder={isTh ? 'ค้นหาชื่อลูกค้า, เบอร์โทร, ทะเบียน, รุ่นรถ...' : 'Search client, phone, plate...'}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="luxe-panel rounded-2xl overflow-hidden border border-slate-800">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="py-3 px-3.5">{isTh ? 'รหัส & ชื่อลูกค้า' : 'Client Profile'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'เบอร์โทรศัพท์' : 'Phone'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'รถยนต์ประจำ (รุ่น / สี / ทะเบียน)' : 'Registered Vehicle'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'ขนาดประจำ' : 'Size'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'มารับบริการ' : 'Visits'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'ยอดใช้จ่ายสะสม' : 'Total Spent'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'สถานะ LINE' : 'LINE Status'}</th>
                          <th className="py-3 px-3.5">{isTh ? 'มาล่าสุด' : 'Last Visit'}</th>
                          <th className="py-3 px-3.5 text-right">{isTh ? 'นัดหมายด่วน' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {customerProfiles.map((cp) => (
                          <tr key={cp.id} className="hover:bg-slate-900/40 transition">
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <p className="font-bold text-white text-xs">{cp.customerName}</p>
                              <span className="text-[10px] text-blue-400 font-mono">{cp.id}</span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-300">
                              {cp.phone}
                            </td>
                            <td className="py-3 px-3.5">
                              <p className="font-semibold text-white whitespace-nowrap">{cp.carModel} ({cp.carColor})</p>
                              <p className="text-[10px] text-blue-300 font-mono">{cp.licensePlate}</p>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-blue-900/60 text-blue-300 border border-blue-700/60 font-bold font-mono">
                                {cp.defaultSize}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                                {cp.visitCount} {isTh ? 'ครั้ง' : 'visits'}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span className="font-bold text-emerald-400">
                                ฿{cp.totalSpent.toLocaleString()}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              {cp.lineUserId ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-semibold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>ผูกแล้ว</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 bg-amber-950/50 px-2 py-0.5 rounded border border-amber-800">
                                  <span>ยังไม่ผูก</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap text-slate-300">
                              {formatBookingDate(cp.lastVisitDate, lang)}
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setFormName(cp.customerName);
                                  setFormPhone(cp.phone);
                                  setFormCarModel(cp.carModel);
                                  setFormCarColor(cp.carColor);
                                  setFormLicensePlate(cp.licensePlate);
                                  setFormCar(`${cp.carModel} (${cp.carColor}) ${cp.licensePlate}`);
                                  setSelectedCarSize(cp.defaultSize);
                                  if (cp.lineUserId) setFormLineUserId(cp.lineUserId);
                                  setView('booking');
                                  showToast(isTh ? `⚡ กรอกข้อมูลของ คุณ${cp.customerName} เรียบร้อย กรุณาเลือกวันเวลาที่ต้องการจอง` : 'Client selected', 3000);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold transition cursor-pointer"
                              >
                                {isTh ? '⚡ จองคิวให้ลูกค้านี้' : 'Book for Client'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 3: STUDIO REPORTS CENTER (ศูนย์รายงานสตูดิโอ รายวัน / รายเดือน / รายปี) */}
            {adminActiveTab === 'reports' && (
              <div className="space-y-5">
                {/* Report Type Selector + Quick Action Export Buttons */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow">
                  <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setReportType('daily')}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        reportType === 'daily' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isTh ? '📄 รายงานรายวัน' : 'Daily Report'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportType('monthly')}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        reportType === 'monthly' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>{isTh ? '📈 รายงานรายเดือน' : 'Monthly Report'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportType('yearly')}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        reportType === 'yearly' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Table className="w-3.5 h-3.5" />
                      <span>{isTh ? '🏆 รายงานรายปี' : 'Yearly Report'}</span>
                    </button>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {reportType === 'daily' && (
                      <button
                        type="button"
                        onClick={handlePrintDailyPdf}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer shadow-sm"
                      >
                        <Printer className="w-3.5 h-3.5 text-blue-400" />
                        <span>{isTh ? '📄 พิมพ์ / บันทึก PDF รายวัน' : 'Print PDF'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleExportCsv(reportType)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isTh ? '📊 ส่งออก Excel (.CSV)' : 'Export CSV'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyTsvForGoogleSheets(reportType)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>{isTh ? '📋 คัดลอกไปวางใน Google Sheets' : 'Copy for Google Sheets'}</span>
                    </button>
                  </div>
                </div>

                {/* VIEW 1: DAILY REPORT */}
                {reportType === 'daily' && (
                  <div className="space-y-4">
                    {/* Date Picker Bar */}
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 font-semibold">{isTh ? 'เลือกวันที่ดูรายงาน:' : 'Select Date:'}</span>
                        <input
                          type="date"
                          value={reportSelectedDate}
                          onChange={(e) => setReportSelectedDate(e.target.value)}
                          className="bg-slate-950 px-2.5 py-1 rounded-lg border border-blue-500/50 text-xs text-white outline-none"
                        />
                        <span className="text-blue-300 font-bold ml-1">
                          {formatBookingDate(reportSelectedDate, lang)}
                        </span>
                      </div>
                    </div>

                    {/* Daily Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'รายรับประจำวัน' : 'Daily Revenue'}</span>
                        <div className="text-xl font-black text-emerald-400 font-sans">
                          ฿{dailyReport.totalRevenue.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-500">{dailyReport.totalCars} {isTh ? 'คันที่เข้ารับบริการ' : 'cars served'}</p>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'เฉลี่ยต่อคัน' : 'Avg / Car'}</span>
                        <div className="text-xl font-black text-white font-sans">
                          ฿{dailyReport.totalCars > 0 ? Math.round(dailyReport.totalRevenue / dailyReport.totalCars).toLocaleString() : '0'}
                        </div>
                        <p className="text-[10px] text-slate-500">{isTh ? 'รายรับเฉลี่ยต่อคิว' : 'Average rate'}</p>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'ล้างเสร็จแล้ว' : 'Completed'}</span>
                        <div className="text-xl font-black text-blue-400 font-sans">
                          {dailyReport.completedCars} <span className="text-xs font-normal text-slate-400">{isTh ? 'คัน' : 'cars'}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{isTh ? 'ส่งมอบรถเรียบร้อย' : 'Ready'}</p>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'กำลังล้าง' : 'In Progress'}</span>
                        <div className="text-xl font-black text-amber-400 font-sans">
                          {dailyReport.inProgressCars} <span className="text-xs font-normal text-slate-400">{isTh ? 'คัน' : 'cars'}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{isTh ? 'อยู่ในช่องล้าง' : 'Active'}</p>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'การชำระเงิน' : 'Payment Modes'}</span>
                        <div className="text-sm font-bold text-slate-200 mt-1">
                          PP: {dailyReport.paymentBreakdown.promptpay.count} • สิทธิ์ฟรี: {dailyReport.paymentBreakdown.package.count}
                        </div>
                        <p className="text-[10px] text-slate-500">{isTh ? 'เงินสด' : 'Cash'}: {dailyReport.paymentBreakdown.cash.count}</p>
                      </div>
                    </div>

                    {/* Breakdown by Vehicle Size (S, M, L, XL, XXL, Special) */}
                    <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-blue-400" />
                        <span>{isTh ? 'สรุปยอดแยกตามขนาดรถ (Vehicle Size Breakdown):' : 'Size Breakdown:'}</span>
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {(['S', 'M', 'L', 'XL', 'XXL', 'Special'] as CarSize[]).map((sz) => {
                          const item = dailyReport.sizeBreakdown[sz];
                          return (
                            <div key={sz} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                              <span className="text-xs font-bold text-blue-400 font-mono">{sz}</span>
                              <div className="text-base font-black text-white mt-0.5">{item.count} <span className="text-[10px] text-slate-500 font-normal">คัน</span></div>
                              <span className="text-[10px] text-emerald-400 font-mono">฿{item.revenue.toLocaleString()}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Printable Daily Log Table */}
                    <div id="printable-daily-report" className="luxe-panel rounded-2xl overflow-hidden border border-slate-800">
                      <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          {isTh ? `ตารางบันทึกการล้างรถประจำวัน (${formatBookingDate(reportSelectedDate, lang)})` : 'Daily Car Wash Log'}
                        </span>
                        <span className="text-[11px] text-emerald-400 font-bold font-mono">
                          {dailyReport.bookings.length} {isTh ? 'รายการ' : 'Orders'} • ฿{dailyReport.totalRevenue.toLocaleString()}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="py-2.5 px-3">เวลา</th>
                              <th className="py-2.5 px-3">รหัส</th>
                              <th className="py-2.5 px-3">รถยนต์ / ทะเบียน</th>
                              <th className="py-2.5 px-3">ขนาด (Size)</th>
                              <th className="py-2.5 px-3">ลูกค้า / เบอร์โทร</th>
                              <th className="py-2.5 px-3">ยอดชำระ</th>
                              <th className="py-2.5 px-3">วิธีชำระ</th>
                              <th className="py-2.5 px-3">สถานะ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {dailyReport.bookings.map((b) => (
                              <tr key={b.id} className="hover:bg-slate-900/40">
                                <td className="py-2.5 px-3 font-mono font-bold text-blue-400">{b.timeSlot} น.</td>
                                <td className="py-2.5 px-3 font-mono text-slate-400">{b.id}</td>
                                <td className="py-2.5 px-3 font-semibold text-white">{b.carInfo}</td>
                                <td className="py-2.5 px-3 font-mono text-blue-300 font-bold">{b.size || 'M'}</td>
                                <td className="py-2.5 px-3 text-slate-300">{b.customerName} ({b.phone})</td>
                                <td className="py-2.5 px-3 font-bold text-emerald-400">
                                  {b.paymentMethod === 'package' ? 'สิทธิ์แพ็คเกจ (฿0)' : `฿${(b.paidAmount || 0).toLocaleString()}`}
                                </td>
                                <td className="py-2.5 px-3 text-slate-400">{b.paymentMethod || 'PromptPay'}</td>
                                <td className="py-2.5 px-3 font-bold text-blue-300">{getStatusLabel(b.status, true)}</td>
                              </tr>
                            ))}
                            {dailyReport.bookings.length === 0 && (
                              <tr>
                                <td colSpan={8} className="py-8 text-center text-slate-500">
                                  ไม่มีรายการบริการในวันนี้
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 2: MONTHLY REPORT */}
                {reportType === 'monthly' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 font-semibold">{isTh ? 'เลือกเดือนที่ดูรายงาน:' : 'Select Month:'}</span>
                        <input
                          type="month"
                          value={reportSelectedMonth}
                          onChange={(e) => setReportSelectedMonth(e.target.value)}
                          className="bg-slate-950 px-2.5 py-1 rounded-lg border border-blue-500/50 text-xs text-white outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'รายรับรวมเดือนนี้' : 'Monthly Revenue'}</span>
                        <div className="text-xl font-black text-emerald-400 font-sans">
                          ฿{monthlyReport.totalRevenue.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-500">{monthlyReport.totalCars} {isTh ? 'คันทั้งเดือน' : 'total cars'}</p>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'จำนวนรถทั้งเดือน' : 'Total Cars'}</span>
                        <div className="text-xl font-black text-blue-400 font-sans">
                          {monthlyReport.totalCars} <span className="text-xs font-normal text-slate-400">คัน</span>
                        </div>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'เฉลี่ยต่อคัน' : 'Avg Ticket'}</span>
                        <div className="text-xl font-black text-white font-sans">
                          ฿{monthlyReport.averageTicket.toLocaleString()}
                        </div>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'ขนาดยอดนิยม' : 'Top Size'}</span>
                        <div className="text-xl font-black text-amber-400 font-sans">
                          {monthlyReport.topSize}
                        </div>
                      </div>
                    </div>

                    {/* Daily Breakdown Table for the Month */}
                    <div className="luxe-panel rounded-2xl overflow-hidden border border-slate-800">
                      <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          {isTh ? `สรุปรายรับแยกตามรายวัน ประจำเดือน ${reportSelectedMonth}` : 'Daily Breakdown for Month'}
                        </span>
                        <span className="text-[11px] text-emerald-400 font-bold font-mono">
                          {monthlyReport.dailyRows.length} {isTh ? 'วันที่มีการใช้บริการ' : 'active days'}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="py-2.5 px-3">วันที่</th>
                              <th className="py-2.5 px-3">จำนวนรถที่ล้าง (คัน)</th>
                              <th className="py-2.5 px-3">ใช้สิทธิ์แพ็คเกจ (ครั้ง)</th>
                              <th className="py-2.5 px-3 text-right">รายรับประจำวัน (บาท)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {monthlyReport.dailyRows.map((row) => (
                              <tr key={row.date} className="hover:bg-slate-900/40">
                                <td className="py-2.5 px-3 font-semibold text-white">{row.date}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-blue-400">{row.carCount} คัน</td>
                                <td className="py-2.5 px-3 font-mono text-slate-400">{row.packageCount} ครั้ง</td>
                                <td className="py-2.5 px-3 text-right font-black text-emerald-400 font-sans">
                                  ฿{row.revenue.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                            {monthlyReport.dailyRows.length === 0 && (
                              <tr>
                                <td colSpan={4} className="py-8 text-center text-slate-500">
                                  ไม่มีรายการบริการในเดือนนี้
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 3: YEARLY REPORT */}
                {reportType === 'yearly' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-400 font-semibold">{isTh ? 'เลือกปีที่ดูรายงาน:' : 'Select Year:'}</span>
                        <input
                          type="number"
                          min="2025"
                          max="2035"
                          value={reportSelectedYear}
                          onChange={(e) => setReportSelectedYear(e.target.value)}
                          className="bg-slate-950 px-2.5 py-1 rounded-lg border border-blue-500/50 text-xs text-white outline-none w-24 font-mono font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'รายรับรวมทั้งปี' : 'Yearly Revenue'}</span>
                        <div className="text-2xl font-black text-emerald-400 font-sans">
                          ฿{yearlyReport.totalRevenue.toLocaleString()}
                        </div>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'จำนวนรถทั้งปี' : 'Total Cars'}</span>
                        <div className="text-2xl font-black text-blue-400 font-sans">
                          {yearlyReport.totalCars} <span className="text-xs font-normal text-slate-400">คัน</span>
                        </div>
                      </div>

                      <div className="luxe-panel p-3.5 rounded-xl space-y-1">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{isTh ? 'เฉลี่ยรายรับต่อเดือน' : 'Avg Monthly Revenue'}</span>
                        <div className="text-2xl font-black text-white font-sans">
                          ฿{yearlyReport.averageMonthlyRevenue.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* 12-Month Breakdown Table */}
                    <div className="luxe-panel rounded-2xl overflow-hidden border border-slate-800">
                      <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          {isTh ? `สรุปรายรับ 12 เดือน ประจำปี ${reportSelectedYear}` : '12-Month Yearly Ledger'}
                        </span>
                        <span className="text-[11px] text-emerald-400 font-bold font-mono">
                          {yearlyReport.totalCars} คัน • ฿{yearlyReport.totalRevenue.toLocaleString()}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="py-2.5 px-3">เดือน</th>
                              <th className="py-2.5 px-3">จำนวนรถที่ล้าง (คัน)</th>
                              <th className="py-2.5 px-3 text-right">รายรับรวม (บาท)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {yearlyReport.monthlyRows.map((m) => (
                              <tr key={m.monthStr} className="hover:bg-slate-900/40">
                                <td className="py-2.5 px-3 font-semibold text-white">{m.monthNameTh} ({m.monthStr})</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-blue-400">{m.carCount} คัน</td>
                                <td className="py-2.5 px-3 text-right font-black text-emerald-400 font-sans">
                                  ฿{m.revenue.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Customer LINE Notification Manager Modal */}
            {adminLineModalBooking && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
                <div className="w-full max-w-md p-5 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <MessageCircle className="w-5 h-5 text-emerald-400" />
                      <h3 className="text-sm font-bold text-white">
                        {isTh ? 'จัดการระบบแจ้งเตือน LINE ลูกค้า' : 'Customer LINE Manager'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminLineModalBooking(null);
                        setCustomLineUserIdInput('');
                      }}
                      className="text-slate-400 hover:text-white p-1 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Customer Info Card */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTh ? 'รหัสคิว:' : 'Booking ID:'}</span>
                      <span className="font-bold text-blue-400 font-mono">{adminLineModalBooking.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTh ? 'ลูกค้า:' : 'Customer:'}</span>
                      <span className="font-semibold text-white">{adminLineModalBooking.customerName} ({adminLineModalBooking.phone})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTh ? 'รถยนต์:' : 'Vehicle:'}</span>
                      <span className="text-slate-200">{adminLineModalBooking.carInfo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTh ? 'สถานะปัจจุบัน:' : 'Stage:'}</span>
                      <span className="font-bold text-emerald-400">
                        ขั้น {mapStatusToStage(adminLineModalBooking.status)}: {getStageDetails(mapStatusToStage(adminLineModalBooking.status), isTh).titleTh}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-900">
                      <span className="text-slate-400">{isTh ? 'สถานะ LINE:' : 'LINE Status:'}</span>
                      <span className={`font-bold ${adminLineModalBooking.lineUserId ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {adminLineModalBooking.lineUserId ? `🟢 ผูกแล้ว (${adminLineModalBooking.lineUserId.slice(0, 8)}...)` : '⚪ ยังไม่ได้ผูก'}
                      </span>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                      {isTh ? 'ตัวเลือกการเชื่อมต่อ LINE:' : 'Connection Options:'}
                    </p>

                    {/* 1. Fast Test Bind */}
                    <button
                      type="button"
                      onClick={() => handleSaveLineBinding(adminLineModalBooking.id, lastActiveLineUser || 'Uf56b174c54c8be354754f7dddc9d08dc')}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition flex items-center justify-between cursor-pointer"
                    >
                      <span>{isTh ? '⚡ ผูกกับ LINE เครื่องทดสอบทันที (1-Click)' : 'Bind to active tester LINE'}</span>
                      <span className="text-[10px] text-emerald-400 font-mono">
                        {lastActiveLineUser ? `${lastActiveLineUser.slice(0, 6)}...` : 'Uf56b1...'}
                      </span>
                    </button>

                    {/* 2. Manual Input */}
                    <div className="space-y-1 pt-1">
                      <label className="text-[11px] text-slate-400">
                        {isTh ? 'หรือกรอก LINE User ID (ขึ้นต้นด้วย U...):' : 'Or enter custom LINE User ID:'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customLineUserIdInput}
                          onChange={(e) => setCustomLineUserIdInput(e.target.value)}
                          placeholder="Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-600 font-mono outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          disabled={!customLineUserIdInput.trim()}
                          onClick={() => {
                            if (customLineUserIdInput.trim()) {
                              handleSaveLineBinding(adminLineModalBooking.id, customLineUserIdInput.trim());
                              setCustomLineUserIdInput('');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
                        >
                          {isTh ? 'บันทึก' : 'Save'}
                        </button>
                      </div>
                    </div>

                    {/* 3. Send Test Stage Alert */}
                    <button
                      type="button"
                      onClick={() => handleSendTestLineMessage(adminLineModalBooking)}
                      className="w-full mt-2 py-2 px-3 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isTh ? '🚀 ทดสอบส่งข้อความแจ้งเตือนเข้า LINE ตอนนี้' : 'Send Test Notification to LINE'}</span>
                    </button>

                    {/* 4. Unlink if linked */}
                    {adminLineModalBooking.lineUserId && (
                      <button
                        type="button"
                        onClick={() => handleUnlinkLineBinding(adminLineModalBooking.id)}
                        className="w-full py-1.5 text-center text-[11px] text-red-400 hover:text-red-300 transition cursor-pointer"
                      >
                        {isTh ? 'ยกเลิกการผูก LINE สำหรับคิวนี้' : 'Unlink LINE for this booking'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </main>
        )}

        {/* =========================================================================
            PACKAGE REDEMPTION MODAL (ใช้สิทธิ์แพ็คเกจ ฿0)
            ========================================================================= */}
        {packageRedeemModalOpen && (
          (() => {
            const availableActivePackages = customerPackages.filter((p) => p.status === 'active' && p.remainingQuota > 0);
            const filteredRedeemPackages = findCustomerPackages(customerPackages, redeemPackageSearchQuery);
            const selectedRedeemPkg = customerPackages.find((p) => p.id === selectedPackageIdToRedeem) || filteredRedeemPackages[0] || availableActivePackages[0];
            const cleanSubOpt = SERVICE_SUB_OPTIONS.wash.find((s) => s.id === selectedSubOption);

            return (
              <div
                className={`fixed inset-0 z-50 overflow-y-auto overscroll-contain ${
                  theme === 'light' ? 'bg-slate-950/80' : 'bg-black/90'
                }`}
              >
                <div className="flex min-h-full items-center justify-center p-3 sm:p-6 text-center">
                  <div
                    className={`w-full max-w-lg rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xl border transition-all text-left ${
                      theme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'luxe-panel border-slate-700 text-white'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                          <Ticket className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {isTh ? 'ยืนยันการใช้สิทธิ์แพ็คเกจ (฿0)' : 'Redeem Studio Pass (฿0)'}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {isTh ? 'หัก 1 สิทธิ์จากแพ็คเกจ โดยไม่มีค่าใช้จ่ายเพิ่ม' : '1 Session deducted from active pass, ฿0 Total'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPackageRedeemModalOpen(false);
                          setRedeemError(null);
                        }}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Validation Error Message */}
                    {redeemError && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                        <span>{redeemError}</span>
                      </div>
                    )}

                    {/* Section 1: Customer Details Verification */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-blue-500" />
                        <span>{isTh ? '1. ข้อมูลผู้ใช้สิทธิ์และยานยนต์' : '1. Customer & Vehicle Info'}</span>
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            {isTh ? 'ชื่อ-นามสกุล' : 'Full Name'} *
                          </label>
                          <input
                            type="text"
                            placeholder={isTh ? 'ระบุชื่อลูกค้า' : 'Customer Name'}
                            value={formName}
                            onChange={(e) => setFormName(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-blue-500 transition font-medium"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            {isTh ? 'เบอร์โทรศัพท์' : 'Phone'} *
                          </label>
                          <input
                            type="tel"
                            placeholder="08X-XXX-XXXX"
                            value={formPhone}
                            onChange={(e) => setFormPhone(formatPhoneInput(e.target.value))}
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-blue-500 transition font-mono font-medium"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            {isTh ? 'ยี่ห้อ รุ่น และทะเบียนรถ' : 'Vehicle & License Plate'} *
                          </label>
                          <input
                            type="text"
                            placeholder={isTh ? 'เช่น BMW M2 (กข 8888 ภูเก็ต)' : 'e.g. BMW M2'}
                            value={formCar}
                            onChange={(e) => setFormCar(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-blue-500 transition font-medium"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-3 h-3 text-emerald-500" />
                              {isTh ? 'LINE User ID (ไม่บังคับ - สำหรับรับแจ้งเตือนสด)' : 'LINE User ID (Optional)'}
                            </span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">
                              {isTh ? 'รับแจ้งเตือนทุกขั้นตอน' : 'Live updates'}
                            </span>
                          </label>
                          <input
                            type="text"
                            placeholder="U... (33 หลัก) หรือแอด LINE @699qpdba"
                            value={formLineUserId}
                            onChange={(e) => setFormLineUserId(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-emerald-500 transition font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Package Selection */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Ticket className="w-3.5 h-3.5 text-blue-500" />
                          <span>{isTh ? '2. เลือกแพ็คเกจที่ต้องการใช้สิทธิ์' : '2. Select Pass to Redeem'}</span>
                        </h4>
                        <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                          {availableActivePackages.length} {isTh ? 'แพ็คเกจพร้อมใช้' : 'available'}
                        </span>
                      </div>

                      {/* Search box if customer wants to filter by phone/code */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          placeholder={isTh ? 'ค้นหาด้วยเบอร์โทร หรือ รหัสแพ็คเกจ เช่น CPKG-001...' : 'Search by phone or pass ID...'}
                          value={redeemPackageSearchQuery}
                          onChange={(e) => setRedeemPackageSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs outline-none focus:border-blue-500 transition"
                        />
                      </div>

                      {/* Package Cards List */}
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {filteredRedeemPackages.map((pkg) => {
                          const isSelected = selectedRedeemPkg?.id === pkg.id;
                          return (
                            <div
                              key={pkg.id}
                              onClick={() => {
                                setSelectedPackageIdToRedeem(pkg.id);
                                if (!formName && pkg.customerName) setFormName(pkg.customerName);
                                if (!formPhone && pkg.phone) setFormPhone(pkg.phone);
                                if (!formCar && pkg.carInfo) setFormCar(pkg.carInfo);
                                if (pkg.lineUserId && !formLineUserId) setFormLineUserId(pkg.lineUserId);
                                setRedeemError(null);
                              }}
                              className={`p-3 rounded-xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/90 dark:bg-blue-950/70 shadow-sm'
                                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/80 text-blue-700 dark:text-blue-300">
                                    {pkg.id}
                                  </span>
                                  <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                                    {isTh ? pkg.packageNameTh : pkg.packageNameEn}
                                  </h5>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {pkg.customerName} • {pkg.phone}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 block">
                                  {pkg.remainingQuota} / {pkg.totalQuota} {isTh ? 'ครั้ง' : 'passes'}
                                </span>
                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {isTh ? 'พร้อมใช้สิทธิ์' : 'Active'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Selected Quota Deduction Preview */}
                      {selectedRedeemPkg && (
                        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 space-y-2 text-xs">
                          <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                            <span>{isTh ? 'สิทธิ์คงเหลือก่อนใช้:' : 'Current balance:'}</span>
                            <span className="font-bold">{selectedRedeemPkg.remainingQuota} ครั้ง</span>
                          </div>
                          <div className="flex justify-between items-center text-rose-600 dark:text-rose-400">
                            <span>{isTh ? 'หักสิทธิ์สำหรับการจองนี้:' : 'Deduction:'}</span>
                            <span className="font-bold">-1 ครั้ง</span>
                          </div>
                          <div className="flex justify-between items-center text-blue-600 dark:text-blue-400 font-semibold border-t border-blue-200/80 dark:border-blue-800/60 pt-1.5">
                            <span>{isTh ? 'สิทธิ์คงเหลือหลังยืนยัน:' : 'Remaining after redemption:'}</span>
                            <span className="font-bold">{selectedRedeemPkg.remainingQuota - 1} ครั้ง</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-900 dark:text-white font-bold pt-1 border-t border-blue-200/80 dark:border-blue-800/60">
                            <span>{isTh ? 'ยอดชำระสุทธิ:' : 'Total due:'}</span>
                            <span className="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono">
                              ฿0.00 บาท (ฟรี)
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Appointment Recap */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                      <div className="flex justify-between">
                        <span>{isTh ? 'วันและเวลานัดหมาย:' : 'Appointment:'}</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400">{selectedDate} ({bookingTimeSlot} น.)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{isTh ? 'บริการ:' : 'Service:'}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isTh ? cleanSubOpt?.labelTh : cleanSubOpt?.labelEn}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPackageRedeemModalOpen(false);
                          setRedeemError(null);
                        }}
                        className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        {isTh ? 'ยกเลิก' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const validation = validatePackageRedemption({
                            customerName: formName,
                            phone: formPhone,
                            carInfo: formCar,
                            selectedPackage: selectedRedeemPkg,
                          });
                          if (!validation.isValid) {
                            setRedeemError(isTh ? validation.errorTh || 'ข้อมูลไม่ครบถ้วน' : validation.errorEn || 'Invalid input');
                            return;
                          }
                          if (selectedRedeemPkg) {
                            handleCompleteBookingPayment('package', selectedRedeemPkg.id);
                            setPackageRedeemModalOpen(false);
                            setRedeemError(null);
                          }
                        }}
                        className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 active:scale-[0.99] text-white active-white-text text-xs font-bold shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ticket className="w-4 h-4 text-white" />
                        <span className="text-white active-white-text">{isTh ? 'ยืนยันใช้สิทธิ์ (฿0)' : 'Confirm Pass (฿0)'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        )}

        {/* =========================================================================
            PROMPTPAY & SLIP VERIFICATION MODAL (Optimized for 1-Device Mobile & Desktop)
            ========================================================================= */}
        {promptPayModal.open && (
          <div
            className={`fixed inset-0 z-50 overflow-y-auto overscroll-contain ${
              theme === 'light' ? 'bg-slate-950/80' : 'bg-black/90'
            }`}
          >
            <div className="flex min-h-full items-center justify-center p-3 sm:p-6 text-center">
              <div
                className={`w-full max-w-lg rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl border transition-all text-left ${
                  theme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'luxe-panel border-slate-700 text-white'
                }`}
              >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-500">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                      {isTh ? 'สแกนพร้อมเพย์ทางการ (EMVCo PromptPay)' : 'OFFICIAL PROMPTPAY SETTLEMENT'}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">{promptPayModal.title}</h3>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatTimer(paymentCountdown)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPromptPayModal({ open: false, type: 'booking', title: '', amount: 0 })}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Luxury Booking Context Summary Strip (Visible when paying for an appointment) */}
              {promptPayModal.type === 'booking' && (
                <div
                  className={`p-3 rounded-xl border-2 space-y-1.5 ${
                    theme === 'light'
                      ? 'bg-blue-50/90 border-blue-200 text-slate-900'
                      : 'bg-blue-950/60 border-blue-900/80 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-xs">
                    <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                      <CalendarIcon className="w-3.5 h-3.5" />
                      <span>{selectedDate} • {bookingTimeSlot} น.</span>
                    </span>
                    <span className="text-blue-700 dark:text-blue-300 font-black font-mono">฿{promptPayModal.amount.toFixed(2)}</span>
                  </div>
                  <div className={`text-[11px] font-medium flex items-center justify-between ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                    <span className="truncate">🚗 {formCar || 'รถยนต์ลูกค้า'} ({formName || 'ลูกค้า VIP'})</span>
                    <span className="shrink-0 font-bold text-blue-600 dark:text-blue-400">
                      {isTh ? '📍 สตูดิโอ บายพาส' : 'Studio Bay'}
                    </span>
                  </div>
                </div>
              )}

              {/* Centerpiece: High-Contrast White PromptPay QR Card */}
              <div className="p-4 rounded-2xl bg-white border-2 border-slate-200 dark:border-slate-800 shadow-md text-slate-900 text-center space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black tracking-wider text-blue-800 font-sans">THAI QR PAYMENT</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      พร้อมเพย์
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse">
                    {isTestPriceMode ? 'โหมดทดสอบ' : (isTh ? 'ยอดชำระ' : 'Amount')} ฿{promptPayModal.amount.toFixed(2)}
                  </span>
                </div>

                {/* QR Code Image - Instant Client-Side Generated */}
                <div className="w-52 h-52 sm:w-56 sm:h-56 mx-auto bg-white p-2 rounded-xl flex items-center justify-center">
                  {qrLoading || !qrDataUrl ? (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
                      <span className="text-xs font-medium">กำลังสร้าง QR Code...</span>
                    </div>
                  ) : (
                    <img
                      src={qrDataUrl}
                      alt="PromptPay EMVCo QR Code 1800500068403"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                {/* Account & Amount Info Strip */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left flex items-center justify-between">
                  <div className="min-w-0 pr-2">
                    <div className="text-[10px] text-slate-500 font-medium">
                      {isTh ? 'เลขประจำตัวประชาชน (พร้อมเพย์)' : 'PromptPay ID'}
                    </div>
                    <div className="font-mono font-bold text-slate-900 text-sm sm:text-base tracking-wider">
                      {formatPromptPayId(PROMPTPAY_ID)}
                    </div>
                    <div className="text-[10px] text-slate-600 truncate">{PROMPTPAY_NAME}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-500 block">{isTh ? 'ยอดชำระ' : 'Amount'}</span>
                    <span className="text-base sm:text-lg font-black text-blue-600 font-mono">
                      ฿{promptPayModal.amount.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 1-Tap Action Buttons (Save QR to Photos & Copy ID) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleOneTapMobilePay(promptPayModal.amount)}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white active-white-text text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/30 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-white shrink-0" />
                  <span className="text-white active-white-text">
                    {hasOneTapTriggered
                      ? isTh ? '✓ บันทึกภาพแล้ว' : '✓ Saved to Photos'
                      : isTh ? '📥 บันทึกรูป QR ลงเครื่อง' : '📥 Save QR Image'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPromptPay}
                  className={`py-2.5 px-3 rounded-xl active:scale-95 text-xs font-bold transition border-2 flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                  }`}
                >
                  {copiedPromptPay ? (
                    <>
                      <CheckCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">{isTh ? 'คัดลอกเลขแล้ว' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>{isTh ? 'คัดลอกเลขพร้อมเพย์' : 'Copy ID'}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick Bank App Launchers Grid (Mobile Deep-Links) */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-blue-400 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-blue-500" />
                    {isTh ? 'เปิดแอปธนาคารในเครื่องนี้เพื่อโอน' : 'Launch Banking App'}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {isTh ? 'เลือกธนาคาร' : 'Tap to Open'}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {THAI_BANK_APPS.map((bank) => (
                    <button
                      key={bank.id}
                      type="button"
                      data-bank-app="true"
                      onClick={() => handleOpenBankApp(bank.scheme, bank.bankNameTh)}
                      className={`p-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition active:scale-95 shadow-sm ${bank.bgClass} ${bank.borderClass}`}
                    >
                      <Landmark className="w-3.5 h-3.5 text-white" style={{ color: '#FFFFFF' }} />
                      <span
                        className="text-[10px] font-bold !text-white active-white-text leading-tight text-center"
                        style={{ color: '#FFFFFF' }}
                      >
                        {bank.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Slip Upload & Verification Section */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-blue-400 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-blue-500" />
                    {isTh ? 'แนบสลิปหลักฐานการโอนเงิน' : 'Upload Payment Slip'}
                  </span>
                  {slipVerified && (
                    <span className="text-[10px] text-emerald-500 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {isTh ? 'แนบสลิปแล้ว' : 'Slip Attached'}
                    </span>
                  )}
                </div>

                <input
                  ref={slipFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleProcessSlipFile(e.target.files[0]);
                  }}
                  className="hidden"
                />

                {uploadedSlipPreview ? (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={uploadedSlipPreview}
                        alt="Slip Preview"
                        className="w-10 h-12 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {isTh ? 'สลิปโอนเงินพร้อมเพย์' : 'Payment Slip'}
                        </p>
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{isTh ? 'สลิปพร้อมยืนยันการจอง' : 'Ready to Submit'}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedSlipPreview(null);
                        setSlipVerified(false);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => slipFileInputRef.current?.click()}
                    className="p-3 sm:p-3.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-900/60 cursor-pointer text-center space-y-1 transition active:scale-[0.99]"
                  >
                    <Upload className="w-4 h-4 text-blue-500 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {isTh ? 'แตะที่นี่เพื่อเลือกสลิปจากอัลบั้ม' : 'Tap to select slip from photo album'}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {isTh ? 'เมื่อโอนในแอปธนาคารเสร็จ สลิปจะอยู่บนสุดของอัลบั้ม' : 'Select transfer slip from camera roll'}
                    </p>
                  </div>
                )}
              </div>

              {/* Action Buttons: Confirm & Test Shortcut */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={!slipVerified}
                  onClick={() => {
                    if (promptPayModal.type === 'booking') {
                      handleCompleteBookingPayment('promptpay');
                    } else if (promptPayModal.type === 'package' && promptPayModal.pkgId) {
                      handleCompletePackagePurchase(promptPayModal.pkgId);
                    }
                  }}
                  className={`w-full py-3 rounded-xl font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 ${
                    slipVerified
                      ? 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white shadow-lg shadow-blue-900/40 cursor-pointer active:scale-[0.99]'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {!slipVerified
                      ? isTh ? 'กรุณาแนบสลิปเพื่อยืนยันการจอง' : 'Attach Slip to Unlock'
                      : isTh ? 'ยืนยันการจองคิว VIP และแจ้งเตือนสตูดิโอ' : 'Confirm & Notify Studio'}
                  </span>
                </button>

                {/* Instant Test Mode Bypass Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (promptPayModal.type === 'booking') {
                      handleCompleteBookingPayment('promptpay');
                    } else if (promptPayModal.type === 'package' && promptPayModal.pkgId) {
                      handleCompletePackagePurchase(promptPayModal.pkgId);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-blue-300 text-xs font-semibold transition active:scale-[0.99] flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isTh ? '🧪 ยืนยันการจองทันที (โหมดทดสอบระบบ ฿1 ไม่ต้องแนบสลิป)' : '🧪 Instant Test Confirm (฿1 Test Mode)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* =========================================================================
            ADMIN PIN MODAL
            ========================================================================= */}
        {adminPinModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/85 overflow-y-auto overscroll-contain flex items-center justify-center p-4">
            <div className={`rounded-2xl w-full max-w-sm p-6 text-center space-y-4 my-auto shadow-2xl transition-all ${
              theme === 'light'
                ? 'bg-white border-2 border-slate-200 text-slate-900 shadow-slate-300/60'
                : 'luxe-panel border-slate-700 text-white'
            }`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto transition ${
                theme === 'light'
                  ? 'bg-blue-50 border border-blue-200 text-blue-600'
                  : 'bg-blue-950 border border-blue-500/40 text-blue-400'
              }`}>
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  {isTh ? 'ระบบบริหารจัดการสตูดิโอ' : 'Executive Studio Auth'}
                </h3>
                <p className={`text-xs mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                  {isTh ? 'กรุณากรอกรหัส PIN ผู้ดูแลระบบ' : 'Enter 4-digit security PIN'}
                </p>
              </div>

              <form onSubmit={handlePinSubmit} className="space-y-4">
                {/* Visual 4-Digit Passcode Indicator Dots */}
                <div className="flex justify-center items-center gap-3 py-1">
                  {[0, 1, 2, 3].map((index) => {
                    const isFilled = pinInput.length > index;
                    return (
                      <div
                        key={index}
                        className={`w-4 h-4 rounded-full transition-all duration-200 ${
                          isFilled
                            ? 'bg-blue-600 scale-110 shadow-sm shadow-blue-500/50'
                            : theme === 'light'
                              ? 'border-2 border-slate-300 bg-slate-100'
                              : 'border border-slate-600 bg-slate-800'
                        }`}
                      />
                    );
                  })}
                </div>

                <input
                  type="password"
                  maxLength={4}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError(false);
                  }}
                  placeholder="••••"
                  className={`w-36 mx-auto px-4 py-2.5 rounded-xl text-center text-2xl font-mono tracking-widest outline-none transition ${
                    theme === 'light'
                      ? 'bg-slate-50 border-2 border-slate-300 text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100'
                      : 'bg-slate-950 border border-slate-700 text-white focus:border-blue-500'
                  }`}
                />

                {/* Quick-test 1-Tap Fill Buttons */}
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  <span className={`text-[10px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
                    {isTh ? 'รหัสทดสอบ:' : 'Quick Test:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setPinInput('1234'); setPinError(false); }}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition ${
                      theme === 'light'
                        ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                        : 'bg-blue-950/70 hover:bg-blue-900 text-blue-300 border border-blue-700/50'
                    }`}
                  >
                    1234
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPinInput('8888'); setPinError(false); }}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition ${
                      theme === 'light'
                        ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                        : 'bg-blue-950/70 hover:bg-blue-900 text-blue-300 border border-blue-700/50'
                    }`}
                  >
                    8888
                  </button>
                </div>

                {pinError && (
                  <p className="text-[11px] text-red-500 font-semibold">{pinErrorMsg || (isTh ? 'รหัส PIN ไม่ถูกต้อง' : 'Incorrect PIN')}</p>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdminPinModalOpen(false)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition ${
                      theme === 'light'
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                        : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300'
                    }`}
                    style={{ color: theme === 'light' ? '#1E293B' : '#CBD5E1' }}
                  >
                    {isTh ? 'ยกเลิก' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/30 transition"
                  >
                    {isTh ? 'เข้าสู่ระบบ' : 'Unlock'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            ADMIN WALK-IN MODAL
            ========================================================================= */}
        {walkInModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-4">
            <div className={`rounded-2xl w-full max-w-md p-5 space-y-4 my-auto shadow-2xl border transition-all ${
              theme === 'light'
                ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300/60'
                : 'luxe-panel border-slate-700 text-white'
            }`}>
              <div className={`flex items-center justify-between pb-3 border-b ${
                theme === 'light' ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <h3 className={`text-base font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  {isTh ? 'บันทึกคิวลูกค้า Walk-in (฿1 - ทดสอบ)' : 'New Walk-in Reception'}
                </h3>
                <button
                  type="button"
                  onClick={() => setWalkInModalOpen(false)}
                  className={`p-1 rounded transition ${theme === 'light' ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className={`block mb-1 font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                    {isTh ? 'ชื่อลูกค้า' : 'Client Name'}:
                  </label>
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="ระบุชื่อลูกค้า"
                    className={`w-full px-3 py-2 rounded-xl border outline-none focus:border-blue-500 transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-600'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                    {isTh ? 'เบอร์โทรศัพท์' : 'Phone'}:
                  </label>
                  <input
                    type="tel"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(formatPhoneInput(e.target.value))}
                    placeholder="08X-XXX-XXXX"
                    className={`w-full px-3 py-2 rounded-xl border outline-none focus:border-blue-500 font-mono transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-600'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block mb-1 font-semibold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>
                    {isTh ? 'รุ่นและทะเบียนรถ' : 'Vehicle Plate'}:
                  </label>
                  <input
                    type="text"
                    value={walkInCar}
                    onChange={(e) => setWalkInCar(e.target.value)}
                    placeholder="ระบุยี่ห้อ รุ่น และทะเบียน"
                    className={`w-full px-3 py-2 rounded-xl border outline-none focus:border-blue-500 transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                        : 'bg-slate-950 border-slate-800 text-white placeholder-slate-600'
                    }`}
                  />
                </div>
              </div>

              <div className={`flex justify-end gap-2 pt-3 border-t ${
                theme === 'light' ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setWalkInModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700'
                      : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300'
                  }`}
                >
                  {isTh ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleCreateWalkIn}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition"
                >
                  {isTh ? 'บันทึกคิว (฿1)' : 'Save Walk-in (฿1)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            CANCEL BOOKING CONFIRMATION MODAL (15-MIN RULE ENFORCED)
            ========================================================================= */}
        {cancelModalBooking && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-4">
            <div className={`rounded-2xl w-full max-w-md p-5 space-y-4 my-auto shadow-2xl border transition-all ${
              theme === 'light'
                ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300/60'
                : 'luxe-panel border-slate-700 text-white'
            }`}>
              <div className="flex items-center gap-2.5 text-red-500">
                <Trash2 className="w-5 h-5 shrink-0" />
                <h3 className={`text-base font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  {isTh ? 'ยืนยันการลบคิวออกจากระบบ' : 'Confirm Delete Booking'}
                </h3>
              </div>

              <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                theme === 'light'
                  ? 'bg-slate-50 border-2 border-slate-200 text-slate-800'
                  : 'bg-slate-950 border border-slate-800 text-slate-200'
              }`}>
                <p className={`font-bold text-sm ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{cancelModalBooking.carInfo}</p>
                <p className={theme === 'light' ? 'text-slate-700 font-medium' : 'text-slate-400'}>รหัส: {cancelModalBooking.id} • {cancelModalBooking.customerName}</p>
                <p className={`font-bold ${theme === 'light' ? 'text-blue-700' : 'text-blue-400'}`}>{cancelModalBooking.date} เวลา {cancelModalBooking.timeSlot} น.</p>
              </div>

              {/* 15-Minute Policy Evaluation Output (High-Contrast for both light & dark modes) */}
              {(() => {
                const policy = checkCancellationPackagePolicy(cancelModalBooking);
                return (
                  <div
                    className={`p-3.5 rounded-xl border-2 text-xs leading-relaxed ${
                      policy.willRefundQuota
                        ? theme === 'light'
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                          : 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                        : theme === 'light'
                          ? 'bg-red-50 border-red-300 text-red-950 shadow-sm'
                          : 'bg-red-950/60 border-red-700 text-red-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <ShieldAlert className={`w-4 h-4 shrink-0 ${
                        policy.willRefundQuota
                          ? theme === 'light' ? 'text-emerald-700' : 'text-emerald-400'
                          : theme === 'light' ? 'text-red-700' : 'text-red-400'
                      }`} />
                      <p className={`font-bold text-xs ${
                        policy.willRefundQuota
                          ? theme === 'light' ? 'text-emerald-950' : 'text-emerald-300'
                          : theme === 'light' ? 'text-red-950' : 'text-red-300'
                      }`}>
                        {isTh ? 'ผลการตรวจสอบตามนโยบายสตูดิโอ:' : 'Studio Policy Check:'}
                      </p>
                    </div>
                    <p className={`mt-1 font-semibold pl-5.5 ${
                      policy.willRefundQuota
                        ? theme === 'light' ? 'text-emerald-900' : 'text-emerald-200'
                        : theme === 'light' ? 'text-red-900' : 'text-red-200'
                    }`}>
                      {isTh ? policy.messageTh : policy.messageEn}
                    </p>
                  </div>
                );
              })()}

              <div className={`flex justify-end gap-2 pt-3 border-t ${
                theme === 'light' ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <button
                  type="button"
                  onClick={() => setCancelModalBooking(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700'
                      : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300'
                  }`}
                >
                  {isTh ? 'ปิดหน้าต่าง' : 'Dismiss'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancelBooking}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isTh ? 'ลบข้อมูลคิวนี้ทันที' : 'Delete Now'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            SLIP INSPECTION MODAL
            ========================================================================= */}
        {viewSlipModalUrl && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-4">
            <div className={`rounded-2xl w-full max-w-sm p-4 space-y-3 my-auto shadow-2xl border transition-all ${
              theme === 'light'
                ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300/60'
                : 'luxe-panel border-slate-700 text-white'
            }`}>
              <div className={`flex items-center justify-between pb-2 border-b ${
                theme === 'light' ? 'border-slate-200' : 'border-slate-800'
              }`}>
                <span className={`text-xs font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  {isTh ? 'ตรวจสอบสลิปโอนเงิน' : 'Payment Slip Inspection'}
                </span>
                <button
                  type="button"
                  onClick={() => setViewSlipModalUrl(null)}
                  className={`p-1 rounded transition ${theme === 'light' ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className={`w-full max-h-[70vh] overflow-y-auto rounded-xl border flex items-center justify-center ${
                theme === 'light' ? 'bg-slate-100 border-slate-200' : 'bg-black border-slate-800'
              }`}>
                <img src={viewSlipModalUrl} alt="Bank Slip" className="w-full object-contain" />
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            PRINTABLE VIP WORK ORDER & RECEIPT MODAL
            ========================================================================= */}
        {lastConfirmedBooking && (
          <div
            className={`fixed inset-0 z-50 overflow-y-auto overscroll-contain ${
              theme === 'light' ? 'bg-slate-950/80' : 'bg-black/90'
            }`}
          >
            <div className="flex min-h-full items-center justify-center p-3 sm:p-6 text-center">
              <div
                className={`w-full max-w-md rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl border transition-all text-left ${
                  theme === 'light' ? 'bg-white border-slate-300 text-slate-900' : 'luxe-panel border-slate-700 text-white'
                }`}
              >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <CheckCheck className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isTh ? 'ใบเสร็จรับเงินสตูดิโอ (VIP Work Order)' : 'Studio Detailing Receipt'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLastConfirmedBooking(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95"
                  aria-label="Close receipt"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Printable Invoice Card */}
              <div
                className={`p-4 rounded-xl border space-y-3 text-xs ${
                  theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'
                }`}
              >
                <div className="text-center pb-3 border-b border-slate-200 dark:border-slate-900">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">AUTOBOUTIQUE PHUKET</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Operated by C-Cube Automotive (Since 2008)</p>
                  <p className="text-[10px] text-blue-600 dark:text-blue-400 font-mono font-bold mt-1">NO: {lastConfirmedBooking.id}</p>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{isTh ? 'ลูกค้า' : 'Client'}:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{lastConfirmedBooking.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{isTh ? 'เบอร์ติดต่อ' : 'Phone'}:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{lastConfirmedBooking.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{isTh ? 'ยานยนต์' : 'Vehicle'}:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{lastConfirmedBooking.carInfo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{isTh ? 'วันเวลานัดหมาย' : 'Appointment'}:</span>
                    <span className="text-blue-600 dark:text-blue-400 font-bold">
                      {lastConfirmedBooking.date} ({lastConfirmedBooking.timeSlot} น.)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">{isTh ? 'บริการ' : 'Service'}:</span>
                    <span className="text-right max-w-[200px] font-bold text-slate-900 dark:text-white">{lastConfirmedBooking.service}</span>
                  </div>
                  {lastConfirmedBooking.paymentMethod === 'package' && (
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">{isTh ? 'สิทธิ์แพ็คเกจที่ใช้' : 'Pass Used'}:</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                        {lastConfirmedBooking.usedPackageId ? `Pass #${lastConfirmedBooking.usedPackageId}` : 'สิทธิ์ฟรี (฿0)'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-900 flex justify-between items-baseline text-sm">
                  <span className="font-bold text-slate-700 dark:text-slate-300">{isTh ? 'ยอดชำระสุทธิ' : 'Total Paid'}:</span>
                  <span className={`text-lg font-black font-mono ${
                    lastConfirmedBooking.paymentMethod === 'package' ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'
                  }`}>
                    {lastConfirmedBooking.paymentMethod === 'package' ? '฿0 (สิทธิ์แพ็คเกจ)' : `฿${(lastConfirmedBooking.paidAmount || 0).toLocaleString()}`}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`flex-1 py-2.5 rounded-xl border-2 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    theme === 'light'
                      ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                      : 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isTh ? 'พิมพ์ใบเสร็จ' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `Autoboutique Detailing Work Order #${lastConfirmedBooking.id} | ${lastConfirmedBooking.carInfo} | ${lastConfirmedBooking.date} ${lastConfirmedBooking.timeSlot} น.`
                    );
                    showToast(isTh ? 'คัดลอกข้อมูลใบเสร็จเรียบร้อย' : 'Copied to clipboard', 2500);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white active-white-text text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/30"
                >
                  <Share2 className="w-3.5 h-3.5 text-white" />
                  <span className="text-white active-white-text">{isTh ? 'แชร์ / คัดลอก' : 'Share'}</span>
                </button>
              </div>

              {/* 1-Click Connect & Track on Official LINE OA (@699qpdba) */}
              <a
                href={`https://line.me/R/oaMessage/@699qpdba/?${encodeURIComponent(
                  `สวัสดีครับ จองคิวล้างรถรหัส #${lastConfirmedBooking.id} (${lastConfirmedBooking.carInfo}) ขอรับการแจ้งเตือนและติดตามสถานะงานครับ`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white active-white-text text-xs font-bold transition flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-white" />
                <span>{isTh ? '💬 เปิดแชท LINE (@699qpdba) ติดตามสถานะงานสด' : '💬 Track on LINE OA (@699qpdba)'}</span>
              </a>
            </div>
          </div>
        </div>
      )}

        {/* =========================================================================
            STUDIO FOOTER
            ========================================================================= */}
        <footer className={`mt-auto border-t p-6 md:p-8 text-center text-xs space-y-2.5 transition-colors ${
          theme === 'light'
            ? 'border-slate-200 bg-slate-100/95 text-slate-600 shadow-inner'
            : 'border-slate-900 bg-[#060913] text-slate-500'
        }`}>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className={`font-bold tracking-wider uppercase font-sans ${
              theme === 'light' ? 'text-slate-800' : 'text-slate-300'
            }`}>
              Autoboutique Phuket
            </span>
            <span className={theme === 'light' ? 'text-slate-400' : 'text-slate-600'}>•</span>
            <span className={theme === 'light' ? 'text-slate-600' : 'text-slate-400'}>
              C-Cube Automotive Co., Ltd.
            </span>
            <span className={theme === 'light' ? 'text-slate-400' : 'text-slate-600'}>•</span>
            <a
              href="tel:0661098306"
              className={`transition font-mono font-semibold ${
                theme === 'light'
                  ? 'text-blue-600 hover:text-blue-700'
                  : 'text-blue-400 hover:text-blue-300'
              }`}
            >
              📞 066 109 8306
            </a>
          </div>
          <p className={`text-[11px] max-w-2xl mx-auto leading-relaxed ${
            theme === 'light' ? 'text-slate-500' : 'text-slate-500'
          }`}>
            {isTh
              ? 'สตูดิโอดีเทลลิ่ง ล้างสี ดูดฝุ่น เคลือบแก้วเซรามิก และฟิล์มใสกันรอย PPF มาตรฐานสากลแห่งภูเก็ต'
              : 'Premier Automotive Detailing, Ceramic Coatings, and Paint Protection Film Studio in Phuket.'}
          </p>
          <p className={`text-[10px] font-mono ${
            theme === 'light' ? 'text-slate-400' : 'text-slate-600'
          }`}>
            © 2008 - 2026 Autoboutique Phuket. All Rights Reserved.
          </p>
        </footer>
      </div>
    </div>
  );
}
