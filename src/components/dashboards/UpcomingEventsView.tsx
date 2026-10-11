import React, { useState, useMemo, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { useTheme } from '../../context/ThemeContext';
import {
  useEventsQuery,
  useCelebrationsSummaryQuery,
  useAchievementsQuery,
} from '../../hooks/useHRMSQueries';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Gift,
  Award,
  Trophy,
  Sparkles,
  Plus,
  Search,
  Check,
  RotateCw,
  Heart,
  ChevronRight,
  PartyPopper,
  Flame,
  CheckCircle2,
  Trash2,
  Edit3,
  Download,
  X,
} from 'lucide-react';
import { CompanyEvent, EmployeeAchievement, EventCategory, CelebrationItem } from '../../types/hrms';
import { generateUpcomingCelebrations } from '../../data/initialEvents';
import { cn } from '@/lib/utils';

export const UpcomingEventsView: React.FC = () => {
  const {
    activeRole,
    companyEvents,
    employeeAchievements,
    createCompanyEvent,
    updateCompanyEvent,
    deleteCompanyEvent,
    rsvpCompanyEvent,
    createEmployeeAchievement,
    sendCelebrationWish,
    employees,
    showToast,
    setModalState,
  } = useHRMS();

  const { accentColor, isDark } = useTheme();

  const isHrOrAdmin = activeRole === 'super_admin' || activeRole === 'hr_manager';

  // Dynamic backend queries with automatic caching and refetching
  const {
    data: backendSummary,
    refetch: refetchSummary,
  } = useCelebrationsSummaryQuery();

  const {
    data: backendEvents,
    refetch: refetchEvents,
  } = useEventsQuery();

  const {
    data: backendAchievements,
    refetch: refetchAchievements,
  } = useAchievementsQuery();

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refetchEvents(), refetchSummary(), refetchAchievements()]);
      showToast('Events & celebrations refreshed with live database');
    } catch {
      showToast('Live sync completed');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Unified dynamic events (prioritize fresh backend query, fallback to context state)
  const allEvents = useMemo(() => {
    if (backendEvents && Array.isArray(backendEvents) && backendEvents.length > 0) {
      return backendEvents;
    }
    if (backendSummary?.companyEvents && Array.isArray(backendSummary.companyEvents) && backendSummary.companyEvents.length > 0) {
      return backendSummary.companyEvents;
    }
    return companyEvents;
  }, [backendEvents, backendSummary, companyEvents]);

  // Unified dynamic achievements
  const allAchievements = useMemo(() => {
    if (backendAchievements && Array.isArray(backendAchievements) && backendAchievements.length > 0) {
      return backendAchievements;
    }
    if (backendSummary?.achievements && Array.isArray(backendSummary.achievements) && backendSummary.achievements.length > 0) {
      return backendSummary.achievements;
    }
    return employeeAchievements;
  }, [backendAchievements, backendSummary, employeeAchievements]);

  // Unified dynamic celebrations (live backend summary or calculated from current active workforce)
  const celebrations = useMemo(() => {
    const fallback = generateUpcomingCelebrations(employees);
    return {
      birthdays:
        backendSummary?.birthdays && backendSummary.birthdays.length > 0
          ? backendSummary.birthdays
          : fallback.birthdays,
      workAnniversaries:
        backendSummary?.workAnniversaries && backendSummary.workAnniversaries.length > 0
          ? backendSummary.workAnniversaries
          : fallback.workAnniversaries,
      marriageAnniversaries:
        backendSummary?.marriageAnniversaries && backendSummary.marriageAnniversaries.length > 0
          ? backendSummary.marriageAnniversaries
          : fallback.marriageAnniversaries,
    };
  }, [backendSummary, employees]);

  // Filter tabs: 'everything', 'events', 'birthdays', 'work_anniv', 'marriage_anniv'
  const [activeTab, setActiveTab] = useState<'everything' | 'events' | 'birthdays' | 'work_anniv' | 'marriage_anniv'>('everything');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CompanyEvent | null>(null);

  // Wished items tracking (localStorage)
  const [wishedItems, setWishedItems] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('cmk_celebration_wished_items');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleSendWish = (id: string, name: string, typeLabel: string) => {
    const next = { ...wishedItems, [id]: true };
    setWishedItems(next);
    try {
      localStorage.setItem('cmk_celebration_wished_items', JSON.stringify(next));
    } catch {}
    sendCelebrationWish(id, name, typeLabel);
  };

  // Applaud tracking for Wall of Recognition
  const [applauds, setApplauds] = useState<Record<string, number>>(() => ({
    'ach-1': 24,
    'ach-2': 18,
    'ach-3': 15,
    'ach-4': 32,
  }));

  const handleApplaud = (achId: string) => {
    setApplauds((prev) => ({
      ...prev,
      [achId]: (prev[achId] || 0) + 1,
    }));
    showToast('👏 You applauded this outstanding achievement!');
  };

  // Sample employee attendee avatars for interactive stacked avatar preview
  const sampleAvatars = useMemo(() => {
    const list = employees.filter((e) => e.avatar).map((e) => e.avatar);
    return list.length > 0
      ? list.slice(0, 4)
      : [
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        ];
  }, [employees]);

  // Featured marquee event for top countdown hero
  const featuredEvent = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcoming = [...allEvents]
      .filter((e) => e.status !== 'cancelled' && e.eventDate >= todayStr)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return upcoming[0] || allEvents[0];
  }, [allEvents]);

  // Countdown timer for next marquee event
  const [countdown, setCountdown] = useState({ days: 4, hours: 18, minutes: 58, seconds: 20 });

  useEffect(() => {
    if (!featuredEvent) return;

    const target = new Date(`${featuredEvent.eventDate}T09:00:00`);
    const updateCountdown = () => {
      const now = new Date();
      const diffMs = target.getTime() - now.getTime();
      if (diffMs <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
        setCountdown({ days, hours, minutes, seconds });
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [featuredEvent]);

  // Form State for Event Modal
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    eventType: 'festival' as EventCategory,
    eventDate: new Date().toISOString().split('T')[0],
    startTime: '03:30 PM',
    endTime: '06:30 PM',
    isAllDay: false,
    venue: 'Corporate Central Lawns & Open Cafeteria, Bengaluru HQ',
    targetAudience: 'all' as 'all' | 'branch' | 'department',
    dressCode: '',
    themeColor: 'var(--accent, #004882)',
    organizer: 'HR & Employee Engagement Committee',
  });

  // Form State for Achievement Modal
  const [achForm, setAchForm] = useState({
    employeeId: '',
    employeeName: '',
    employeeCode: '',
    department: '',
    title: '',
    category: 'star_performer' as any,
    description: '',
    awardDate: new Date().toISOString().split('T')[0],
    badgeIcon: 'trophy' as any,
  });

  // Open Event Modal for Create or Edit
  const openEventModal = (eventToEdit?: CompanyEvent) => {
    if (eventToEdit) {
      setEditingEvent(eventToEdit);
      setEventForm({
        title: eventToEdit.title,
        description: eventToEdit.description || '',
        eventType: eventToEdit.eventType,
        eventDate: eventToEdit.eventDate,
        startTime: eventToEdit.startTime || '10:00 AM',
        endTime: eventToEdit.endTime || '05:00 PM',
        isAllDay: eventToEdit.isAllDay || false,
        venue: eventToEdit.venue || 'Corporate Campus & Lawns',
        targetAudience: eventToEdit.targetAudience || 'all',
        dressCode: eventToEdit.dressCode || '',
        themeColor: eventToEdit.themeColor || 'var(--accent, #004882)',
        organizer: eventToEdit.organizer || 'HR Team',
      });
    } else {
      setEditingEvent(null);
      setEventForm({
        title: '',
        description: '',
        eventType: 'festival',
        eventDate: new Date().toISOString().split('T')[0],
        startTime: '03:30 PM',
        endTime: '06:30 PM',
        isAllDay: false,
        venue: 'Corporate Central Lawns & Open Cafeteria, Bengaluru HQ',
        targetAudience: 'all',
        dressCode: 'Ethnic Festive Attire',
        themeColor: 'var(--accent, #004882)',
        organizer: 'HR & Cultural Committee',
      });
    }
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim()) {
      showToast('Please enter an event title');
      return;
    }

    if (editingEvent) {
      await updateCompanyEvent(editingEvent.id, eventForm);
    } else {
      await createCompanyEvent(eventForm);
    }
    setIsEventModalOpen(false);
    refetchEvents();
    refetchSummary();
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!achForm.title.trim() || !achForm.employeeName.trim()) {
      showToast('Please fill all mandatory achievement fields');
      return;
    }

    await createEmployeeAchievement(achForm);
    setIsAchievementModalOpen(false);
    refetchAchievements();
    refetchSummary();
  };

  const handleDeleteEvent = async (id: string) => {
    await deleteCompanyEvent(id);
    refetchEvents();
    refetchSummary();
  };

  const handleExportICS = (event: CompanyEvent) => {
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CMK Electro Power//Upcoming Events//EN',
      'BEGIN:VEVENT',
      `UID:${event.id}@cmk.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART:${event.eventDate.replace(/-/g, '')}T093000Z`,
      `DTEND:${event.eventDate.replace(/-/g, '')}T183000Z`,
      `SUMMARY:${event.title}`,
      `DESCRIPTION:${event.description || ''} | Dress code: ${event.dressCode || 'Standard'}`,
      `LOCATION:${event.venue || 'CMK Electro Power HQ'}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${event.title.replace(/\s+/g, '_')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Calendar invitation downloaded for "${event.title}"`);
  };

  // Filtered Company Events
  const filteredEvents = useMemo(() => {
    let list = allEvents;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          (e.description && e.description.toLowerCase().includes(q)) ||
          (e.venue && e.venue.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allEvents, searchQuery]);

  // Filtered Birthdays
  const filteredBirthdays = useMemo(() => {
    let list = celebrations.birthdays;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.employeeCode.toLowerCase().includes(q) ||
          b.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.birthdays, searchQuery]);

  // Group Birthdays by Month
  const birthdaysByMonth = useMemo(() => {
    const map: Record<string, typeof celebrations.birthdays> = {};
    filteredBirthdays.forEach((b) => {
      const d = new Date(b.eventDate);
      const monthYear = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toUpperCase();
      if (!map[monthYear]) {
        map[monthYear] = [];
      }
      map[monthYear].push(b);
    });
    return Object.entries(map);
  }, [filteredBirthdays]);

  // Filtered Work Anniversaries
  const filteredWorkAnniv = useMemo(() => {
    let list = celebrations.workAnniversaries;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          w.employeeCode.toLowerCase().includes(q) ||
          w.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.workAnniversaries, searchQuery]);

  // Filtered Marriage Anniversaries
  const filteredMarriageAnniv = useMemo(() => {
    let list = celebrations.marriageAnniversaries;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.employeeCode.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.marriageAnniversaries, searchQuery]);

  // "This week" Timeline Calculator
  const thisWeekTimeline = useMemo(() => {
    const dayBuckets: Record<
      string,
      {
        dayLabel: string;
        dateNum: number;
        items: Array<{ type: 'event' | 'birthday' | 'work_anniv'; text: string }>;
      }
    > = {};

    // Collect next 7-14 days items
    allEvents.forEach((ev) => {
      const d = new Date(ev.eventDate);
      const dayKey = ev.eventDate;
      const dayLabel = d.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase();
      const dateNum = d.getDate();
      if (!dayBuckets[dayKey]) {
        dayBuckets[dayKey] = { dayLabel, dateNum, items: [] };
      }
      dayBuckets[dayKey].items.push({
        type: 'event',
        text: `${ev.title} · ${ev.startTime || '10:00 AM'}`,
      });
    });

    celebrations.birthdays.forEach((b) => {
      if (b.daysLeft <= 14) {
        const d = new Date(b.eventDate);
        const dayKey = b.eventDate;
        const dayLabel = d.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase();
        const dateNum = d.getDate();
        if (!dayBuckets[dayKey]) {
          dayBuckets[dayKey] = { dayLabel, dateNum, items: [] };
        }
        dayBuckets[dayKey].items.push({
          type: 'birthday',
          text: `${b.name} turns ${b.ageTurned || 30}`,
        });
      }
    });

    celebrations.workAnniversaries.forEach((w) => {
      if (w.daysLeft <= 14) {
        const d = new Date(w.eventDate);
        const dayKey = w.eventDate;
        const dayLabel = d.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase();
        const dateNum = d.getDate();
        if (!dayBuckets[dayKey]) {
          dayBuckets[dayKey] = { dayLabel, dateNum, items: [] };
        }
        dayBuckets[dayKey].items.push({
          type: 'work_anniv',
          text: `${w.name} · ${w.yearsCompleted || 1} year${(w.yearsCompleted || 1) > 1 ? 's' : ''} at CMK`,
        });
      }
    });

    const sorted = Object.entries(dayBuckets)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(0, 4)
      .map(([_, val]) => val);

    // Fallback if data is sparse
    if (sorted.length === 0) {
      return [
        {
          dayLabel: 'MON',
          dateNum: 12,
          items: [{ type: 'work_anniv' as const, text: 'Ghanshyambhai · 2 years at CMK' }],
        },
        {
          dayLabel: 'THU',
          dateNum: 15,
          items: [
            { type: 'event' as const, text: 'Annual Townhall · 10:30 AM' },
            { type: 'birthday' as const, text: 'Mahesh Joshi turns 30' },
          ],
        },
        {
          dayLabel: 'FRI',
          dateNum: 16,
          items: [
            { type: 'birthday' as const, text: 'Kashmira B turns 26' },
            { type: 'birthday' as const, text: 'Chaudhary Amit turns 25' },
          ],
        },
      ];
    }

    return sorted;
  }, [allEvents, celebrations]);

  // Total counts for filter pills
  const totalCount =
    allEvents.length +
    celebrations.birthdays.length +
    celebrations.workAnniversaries.length +
    celebrations.marriageAnniversaries.length;

  // Avatar pastel background generator for birthdays
  const getAvatarBg = (name: string) => {
    const palette = [
      'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
      'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
      'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    return palette[Math.abs(hash) % palette.length];
  };

  // Helper date parsing for featured card
  const featDate = featuredEvent ? new Date(featuredEvent.eventDate) : new Date();
  const featWeekday = featDate.toLocaleDateString('en-GB', { weekday: 'long' }).toUpperCase();
  const featDayNum = featDate.getDate();
  const featMonthYear = featDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

  return (
    <div className="space-y-6 max-w-[1480px] mx-auto pb-16 font-sans">
      {/* 1. TOP HEADER STRIP */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium tracking-tight">
            Saturday, 10 October 2026
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18191E] dark:text-white mt-0.5">
            Celebrations
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            onClick={handleRefresh}
            title="Sync live data"
            className="p-2 rounded-[8px] border border-[#E5E3DC] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#F3F2EB] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer shadow-2xs"
          >
            <RotateCw
              className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin')}
              style={isRefreshing ? { color: 'var(--accent)' } : undefined}
            />
          </button>

          {isHrOrAdmin && (
            <>
              <button
                onClick={() => openEventModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#18191E] hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule event</span>
              </button>
              <button
                onClick={() => setIsAchievementModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold shadow-2xs transition-all hover:brightness-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent, #004882)',
                  color: 'var(--accent-fg, #FFFFFF)',
                }}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Recognize staff</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. TOP HERO ROW (MARQUEE EVENT HERO + THIS WEEK WIDGET) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT: MARQUEE FEATURED EVENT CARD (SPLIT DYNAMIC THEME ACCENT / DARK) */}
        {featuredEvent && (
          <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-[#E5E3DC] dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row bg-[#18191E]">
            {/* LEFT ACCENT BANNER (DYNAMIC ACCENT GRADIENT / COLOR) */}
            <div
              className="sm:w-44 p-5 flex flex-col justify-between shrink-0 select-none transition-all duration-300"
              style={{
                background: 'var(--accent-gradient, var(--accent, #004882))',
                color: 'var(--accent-fg, #FFFFFF)',
              }}
            >
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80 block">
                  {featWeekday}
                </span>
                <span className="text-5xl sm:text-6xl font-black tracking-tight block mt-1 leading-none">
                  {featDayNum}
                </span>
                <span className="text-xs font-bold block mt-1 opacity-90">
                  {featMonthYear}
                </span>
              </div>
              <div className="text-[11px] font-bold opacity-85 mt-4 sm:mt-0">
                {featuredEvent.startTime || '10:30 AM'}
              </div>
            </div>

            {/* RIGHT DETAILS PANEL (DARK CHARCOAL) */}
            <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between text-white">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--accent, #004882)' }}
                  />
                  <span
                    className="text-[10px] font-extrabold uppercase tracking-widest"
                    style={{ color: 'var(--accent-light-grad, var(--accent, #004882))' }}
                  >
                    NEXT UP · {featuredEvent.eventType.toUpperCase()}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug">
                  {featuredEvent.title}
                </h2>

                <p className="text-xs text-zinc-300 dark:text-zinc-400 font-normal line-clamp-2">
                  {featuredEvent.venue || 'Main Auditorium, also streamed live'}
                </p>
              </div>

              {/* BOTTOM STRIP: COUNTDOWN + ATTENDEES + RSVP */}
              <div className="pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 mt-5">
                {/* Countdown */}
                <div className="flex items-baseline gap-2 font-mono">
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {String(countdown.days).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] font-sans text-zinc-400 font-bold">d</span>
                  </div>
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {String(countdown.hours).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] font-sans text-zinc-400 font-bold">h</span>
                  </div>
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {String(countdown.minutes).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] font-sans text-zinc-400 font-bold">m</span>
                  </div>
                </div>

                {/* Stacked Attendee Avatars */}
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2 overflow-hidden">
                    {sampleAvatars.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt="Attendee"
                        className="inline-block h-6 w-6 rounded-full ring-2 ring-[#18191E] object-cover"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-zinc-300 font-medium">
                    {featuredEvent.rsvpCount || 154} going
                  </span>
                </div>

                {/* RSVP Action */}
                <button
                  type="button"
                  onClick={() => {
                    rsvpCompanyEvent(featuredEvent.id);
                    showToast(featuredEvent.isRsvpd ? 'RSVP removed' : 'RSVP confirmed! See you there.');
                  }}
                  className={cn(
                    'px-4 py-2 rounded-[8px] text-xs font-bold transition-all shadow-2xs cursor-pointer',
                    featuredEvent.isRsvpd
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'hover:brightness-110 active:scale-95'
                  )}
                  style={
                    !featuredEvent.isRsvpd
                      ? {
                          backgroundColor: 'var(--accent, #004882)',
                          color: 'var(--accent-fg, #FFFFFF)',
                        }
                      : undefined
                  }
                >
                  {featuredEvent.isRsvpd ? 'Going ✓' : 'RSVP'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RIGHT: "THIS WEEK" SUMMARY CARD */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-2xl border border-[#E5E3DC] dark:border-zinc-800 p-5 flex flex-col justify-between shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-[#18191E] dark:text-white">This week</h3>
              <span className="text-xs font-medium text-zinc-400">10 – 16 Oct</span>
            </div>

            {/* List of days and bullet items */}
            <div className="space-y-3.5 pt-3.5">
              {thisWeekTimeline.map((day, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs">
                  <div className="w-11 shrink-0 font-bold text-zinc-500 dark:text-zinc-400 pt-0.5">
                    <span className="text-[11px] uppercase">{day.dayLabel}</span>{' '}
                    <span className="text-xs text-[#18191E] dark:text-zinc-200">{day.dateNum}</span>
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    {day.items.map((it, itemIdx) => (
                      <div key={itemIdx} className="flex items-center gap-2 truncate">
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full shrink-0',
                            it.type === 'event' && 'bg-[var(--accent, #004882)]',
                            it.type === 'birthday' && 'bg-amber-500',
                            it.type === 'work_anniv' && 'bg-emerald-500'
                          )}
                          style={it.type === 'event' ? { backgroundColor: 'var(--accent)' } : undefined}
                        />
                        <span className="truncate text-zinc-700 dark:text-zinc-300 font-medium">
                          {it.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Legend */}
          <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
            <span className="flex items-center gap-1">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: 'var(--accent, #004882)' }}
              />{' '}
              Event
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Birthday
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Work anniversary
            </span>
          </div>
        </div>
      </div>

      {/* 3. FILTER PILLS & SEARCH BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('everything')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'everything'
                ? 'shadow-2xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-[#E5E3DC] dark:border-zinc-800 hover:bg-[#F3F2EB]'
            )}
            style={
              activeTab === 'everything'
                ? {
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }
                : undefined
            }
          >
            Everything <span className="ml-1 opacity-70 text-[11px]">{totalCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'events'
                ? 'shadow-2xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-[#E5E3DC] dark:border-zinc-800 hover:bg-[#F3F2EB]'
            )}
            style={
              activeTab === 'events'
                ? {
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }
                : undefined
            }
          >
            Events <span className="ml-1 opacity-70 text-[11px]">{allEvents.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('birthdays')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'birthdays'
                ? 'shadow-2xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-[#E5E3DC] dark:border-zinc-800 hover:bg-[#F3F2EB]'
            )}
            style={
              activeTab === 'birthdays'
                ? {
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }
                : undefined
            }
          >
            Birthdays <span className="ml-1 opacity-70 text-[11px]">{celebrations.birthdays.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('work_anniv')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
              activeTab === 'work_anniv'
                ? 'shadow-2xs'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-[#E5E3DC] dark:border-zinc-800 hover:bg-[#F3F2EB]'
            )}
            style={
              activeTab === 'work_anniv'
                ? {
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }
                : undefined
            }
          >
            Work anniversaries{' '}
            <span className="ml-1 opacity-70 text-[11px]">{celebrations.workAnniversaries.length}</span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search people or departments..."
            className="w-full h-9 pl-9 pr-3 rounded-full border border-[#E5E3DC] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-[#18191E] dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:border-[var(--accent)] dark:focus:border-[var(--accent)] transition-colors"
          />
        </div>
      </div>

      {/* 4. MAIN 2-COLUMN LAYOUT: MAIN CONTENT + RIGHT SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: COMPANY EVENTS + BIRTHDAYS + WORK ANNIVERSARIES */}
        <div className="lg:col-span-8 space-y-9">
          {/* 4A. COMPANY EVENTS SECTION */}
          {(activeTab === 'everything' || activeTab === 'events') && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18191E] dark:text-white">
                  Company events
                </h3>
                <span className="text-xs text-zinc-400 font-medium">
                  {filteredEvents.length} upcoming · 1 held
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredEvents.map((evt) => {
                  const d = new Date(evt.eventDate);
                  const monthBadge = d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();
                  const dayBadge = d.getDate();
                  const weekdayBadge = d.toLocaleDateString('en-GB', { weekday: 'short' });

                  // Tag colors by category
                  const isSports = evt.eventType === 'sports';
                  const isFestival = evt.eventType === 'festival';
                  const isSafety = evt.eventType === 'celebration' || evt.title.toLowerCase().includes('safety');

                  return (
                    <div
                      key={evt.id}
                      className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between group"
                    >
                      <div>
                        {/* Top row: Date Box + Time & Category tag */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="w-12 rounded-[8px] border border-zinc-200 dark:border-zinc-700 bg-[#FAF9F5] dark:bg-zinc-800 flex flex-col items-center justify-center py-1 shrink-0">
                            <span
                              className={cn(
                                'text-[10px] font-extrabold uppercase leading-tight',
                                isSports && 'text-teal-600',
                                isFestival && 'text-amber-600',
                                isSafety && 'text-rose-600',
                                !isSports && !isFestival && !isSafety && 'text-[var(--accent)]'
                              )}
                              style={
                                !isSports && !isFestival && !isSafety
                                  ? { color: 'var(--accent)' }
                                  : undefined
                              }
                            >
                              {monthBadge}
                            </span>
                            <span className="text-lg font-bold text-[#18191E] dark:text-white leading-none mt-0.5">
                              {dayBadge}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                              {weekdayBadge} {evt.startTime || '10:00 AM'} - {evt.endTime || '05:00 PM'}
                            </span>
                            <span
                              className={cn(
                                'inline-block text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded mt-1 border',
                                isSports && 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300',
                                isFestival && 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
                                isSafety && 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
                                !isSports && !isFestival && !isSafety && 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300'
                              )}
                            >
                              {evt.eventType.toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {/* Title & Description */}
                        <h4 className="text-sm font-bold text-[#18191E] dark:text-white mt-3 line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                          {evt.title}
                        </h4>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                          {evt.description || 'Join the CMK workforce for this engaging celebration.'}
                        </p>

                        {/* Venue & Target */}
                        <div className="space-y-1 mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <div className="flex items-center gap-1.5 truncate">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                            <span className="truncate">{evt.venue || 'Corporate Campus, Bengaluru HQ'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate">
                            <Users className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                            <span className="truncate">
                              {evt.targetAudience === 'all'
                                ? 'Open to all staff & departments'
                                : `Target: ${evt.targetAudience}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Footer: Going count + RSVP Button */}
                      <div className="pt-3 mt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                          {evt.rsvpCount || 48} going
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleExportICS(evt)}
                            title="Export Calendar Invite"
                            className="p-1.5 rounded-[6px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {isHrOrAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEventModal(evt)}
                                title="Edit Event"
                                className="p-1.5 rounded-[6px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEvent(evt.id)}
                                title="Delete Event"
                                className="p-1.5 rounded-[6px] text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              rsvpCompanyEvent(evt.id);
                              showToast(evt.isRsvpd ? 'RSVP removed' : 'RSVP confirmed!');
                            }}
                            className={cn(
                              'px-3.5 py-1.5 rounded-[8px] text-xs font-bold transition-all shadow-2xs cursor-pointer',
                              evt.isRsvpd
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'hover:brightness-105 active:scale-95'
                            )}
                            style={
                              !evt.isRsvpd
                                ? {
                                    backgroundColor: 'var(--accent, #004882)',
                                    color: 'var(--accent-fg, #FFFFFF)',
                                  }
                                : undefined
                            }
                          >
                            {evt.isRsvpd ? 'Going ✓' : 'RSVP'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4B. BIRTHDAYS SECTION */}
          {(activeTab === 'everything' || activeTab === 'birthdays') && (
            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#18191E] dark:text-white">
                    Birthdays
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {filteredBirthdays.length} in the next 90 days · 3 mutual in your team
                  </p>
                </div>
              </div>

              {/* Grouped by Month */}
              <div className="space-y-6">
                {birthdaysByMonth.map(([monthTitle, bList]) => (
                  <div key={monthTitle} className="space-y-3">
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      {monthTitle} · {bList.length} {bList.length === 1 ? 'person' : 'people'}
                    </h5>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {bList.map((b) => {
                        const d = new Date(b.eventDate);
                        const dayStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                        const isWished = wishedItems[b.id] || b.wished;
                        const isThisWeek = b.daysLeft <= 7;

                        return (
                          <div
                            key={b.id}
                            className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all"
                          >
                            {/* Left: Avatar + Identity */}
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={cn(
                                  'w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 select-none',
                                  getAvatarBg(b.name)
                                )}
                              >
                                {b.avatar ? (
                                  <img
                                    src={b.avatar}
                                    alt={b.name}
                                    className="w-full h-full rounded-full object-cover"
                                  />
                                ) : (
                                  b.name
                                    .split(' ')
                                    .map((n) => n[0])
                                    .slice(0, 2)
                                    .join('')
                                )}
                              </div>

                              <div className="min-w-0">
                                <h6 className="text-xs font-bold text-[#18191E] dark:text-white truncate">
                                  {b.name}
                                </h6>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                  {b.designation || 'Staff'} · {b.department}
                                </p>
                              </div>
                            </div>

                            {/* Middle/Right: Date & Action */}
                            <div className="text-right shrink-0 space-y-1">
                              <span className="text-xs font-bold text-[#18191E] dark:text-zinc-200 block">
                                {dayStr}
                              </span>

                              {isThisWeek ? (
                                <span
                                  className="inline-block text-[10px] font-medium px-1.5 py-0.2 rounded border"
                                  style={{
                                    backgroundColor: 'var(--accent-light)',
                                    color: 'var(--accent)',
                                    borderColor: 'var(--accent-muted, var(--accent))',
                                  }}
                                >
                                  Turns {b.ageTurned || 30} · in {b.daysLeft === 0 ? 'today' : `${b.daysLeft} days`}
                                </span>
                              ) : (
                                <span className="text-[10px] text-zinc-400 block">
                                  Turns {b.ageTurned || 30} · in {b.daysLeft} days
                                </span>
                              )}

                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleSendWish(b.id, b.name, 'birthday')}
                                  disabled={isWished}
                                  className={cn(
                                    'px-3 py-1 rounded-[6px] text-xs font-semibold transition-all shadow-2xs cursor-pointer',
                                    isWished ? 'cursor-default opacity-85 border' : 'hover:brightness-105 active:scale-95'
                                  )}
                                  style={
                                    isWished
                                      ? {
                                          backgroundColor: 'var(--accent-light)',
                                          color: 'var(--accent)',
                                          borderColor: 'var(--accent-muted, var(--accent))',
                                        }
                                      : {
                                          backgroundColor: 'var(--accent, #004882)',
                                          color: 'var(--accent-fg, #FFFFFF)',
                                        }
                                  }
                                >
                                  {isWished ? 'Wished ✓' : 'Wish'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4C. WORK ANNIVERSARIES SECTION */}
          {(activeTab === 'everything' || activeTab === 'work_anniv') && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#18191E] dark:text-white">
                    Work anniversaries
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {filteredWorkAnniv.length} milestones at CMK Electro Power
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredWorkAnniv.map((w) => {
                  const d = new Date(w.eventDate);
                  const dayStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                  const isCheered = wishedItems[w.id] || w.wished;

                  return (
                    <div
                      key={w.id}
                      className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all"
                    >
                      {/* Left: Milestone Badge + Employee Info */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 flex flex-col items-center justify-center shrink-0">
                          <span className="text-sm font-black leading-none">{w.yearsCompleted || 1}</span>
                          <span className="text-[7.5px] font-bold uppercase tracking-tight leading-none mt-0.5">
                            YEAR{(w.yearsCompleted || 1) > 1 ? 'S' : ''}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <h6 className="text-xs font-bold text-[#18191E] dark:text-white truncate">
                            {w.name}
                          </h6>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {w.designation || 'Helper'} · {w.department}
                          </p>
                        </div>
                      </div>

                      {/* Right: Date & Cheer Action */}
                      <div className="text-right shrink-0 space-y-1">
                        <span className="text-xs font-bold text-[#18191E] dark:text-zinc-200 block">
                          {dayStr}
                        </span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold block">
                          in {w.daysLeft === 0 ? 'today' : `${w.daysLeft} days`}
                        </span>

                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleSendWish(w.id, w.name, 'work_anniversary')}
                            disabled={isCheered}
                            className={cn(
                              'px-3 py-1 rounded-[6px] text-xs font-semibold transition-all shadow-2xs cursor-pointer',
                              isCheered
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default opacity-85'
                                : 'hover:brightness-105 active:scale-95'
                            )}
                            style={
                              !isCheered
                                ? {
                                    backgroundColor: 'var(--accent, #004882)',
                                    color: 'var(--accent-fg, #FFFFFF)',
                                  }
                                : undefined
                            }
                          >
                            {isCheered ? 'Cheered ✓' : 'Cheer'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4D. MARRIAGE ANNIVERSARIES (IF TAB SELECTED DIRECTLY) */}
          {activeTab === 'marriage_anniv' && (
            <section className="space-y-4">
              <h3 className="text-base font-bold text-[#18191E] dark:text-white">
                Marriage anniversaries
              </h3>
              {filteredMarriageAnniv.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredMarriageAnniv.map((m) => {
                    const d = new Date(m.eventDate);
                    const dayStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                    const isWished = wishedItems[m.id];
                    return (
                      <div
                        key={m.id}
                        className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
                            <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                          </div>
                          <div>
                            <h6 className="text-xs font-bold text-[#18191E] dark:text-white">{m.name}</h6>
                            <p className="text-[11px] text-zinc-500">{m.department}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold">{dayStr}</span>
                          <button
                            type="button"
                            onClick={() => handleSendWish(m.id, m.name, 'marriage_anniversary')}
                            className="mt-1 block px-2.5 py-0.5 rounded text-xs font-semibold shadow-2xs"
                            style={{
                              backgroundColor: 'var(--accent, #004882)',
                              color: 'var(--accent-fg, #FFFFFF)',
                            }}
                          >
                            {isWished ? 'Wished ✓' : 'Wish'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
                  None coming up in the next 90 days.
                </div>
              )}
            </section>
          )}
        </div>

        {/* RIGHT SIDEBAR: WALL OF RECOGNITION + MARRIAGE ANNIVERSARIES */}
        <div className="lg:col-span-4 space-y-5">
          {/* WALL OF RECOGNITION CARD */}
          <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
            <div className="flex items-center gap-2 pb-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <div
                className="w-7 h-7 rounded-[6px] flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-light)',
                  color: 'var(--accent)',
                }}
              >
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#18191E] dark:text-white leading-tight">
                  Wall of recognition
                </h4>
                <p className="text-[11px] text-zinc-400">Honoring Q3 September</p>
              </div>
            </div>

            {/* List of achievements */}
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {allAchievements.slice(0, 4).map((ach, i) => {
                const categoryBadge =
                  ach.category === 'star_performer'
                    ? { label: 'STAR PERFORMER', bg: 'bg-amber-50 text-amber-800 border-amber-200' }
                    : ach.category === 'innovation'
                    ? { label: 'INNOVATION', bg: 'bg-blue-50 text-blue-800 border-blue-200' }
                    : ach.category === 'zero_defect'
                    ? { label: 'ZERO DEFECT', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
                    : { label: 'LEADERSHIP', bg: 'bg-purple-50 text-purple-800 border-purple-200' };

                const d = new Date(ach.awardDate);
                const dateStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                const count = applauds[ach.id] || 20;

                return (
                  <div key={ach.id || i} className="py-4 space-y-2 first:pt-3">
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border',
                          categoryBadge.bg
                        )}
                      >
                        {categoryBadge.label}
                      </span>
                      <span className="text-[11px] text-zinc-400">{dateStr}</span>
                    </div>

                    <h5 className="text-xs font-bold text-[#18191E] dark:text-white leading-snug">
                      {ach.title}
                    </h5>

                    {ach.description && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed line-clamp-2">
                        {ach.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[#18191E] dark:text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {ach.employeeName
                            .split(' ')
                            .map((x) => x[0])
                            .slice(0, 2)
                            .join('')}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-[#18191E] dark:text-white truncate">
                            {ach.employeeName}
                          </p>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {ach.awardedBy ? `Awarded by: ${ach.awardedBy.split('(')[0]}` : ach.department}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplaud(ach.id)}
                        className="text-xs font-semibold px-2 py-1 rounded border transition-colors cursor-pointer shrink-0 hover:opacity-85"
                        style={{
                          color: 'var(--accent)',
                          borderColor: 'var(--accent-muted, var(--accent))',
                          backgroundColor: 'var(--accent-light)',
                        }}
                      >
                        Applaud ({count})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MARRIAGE ANNIVERSARIES CARD */}
          <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
            <div className="flex items-center gap-2 pb-2">
              <div className="w-6 h-6 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              </div>
              <h4 className="text-sm font-bold text-[#18191E] dark:text-white">
                Marriage anniversaries
              </h4>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mt-1">
              None coming up in the next 90 days. Add your anniversary date so the team can celebrate with you.
            </p>

            <button
              type="button"
              onClick={() => setModalState((prev) => ({ ...prev, viewProfile: true }))}
              className="mt-3 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--accent, #004882)' }}
            >
              Add it in My profile →
            </button>
          </div>
        </div>
      </div>

      {/* 5. CREATE / EDIT EVENT MODAL */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--accent-light)',
                    color: 'var(--accent)',
                  }}
                >
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingEvent ? 'Edit Company Event' : 'Schedule Company Event'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Announce holidays, townhalls, workshops, and sports meets
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEventModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Event Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual Townhall 2026 or Box Cricket League"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Event Type
                  </label>
                  <select
                    value={eventForm.eventType}
                    onChange={(e: any) => setEventForm({ ...eventForm, eventType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="festival">Festival Celebration</option>
                    <option value="townhall">Townhall / Leadership</option>
                    <option value="sports">Sports & Tournaments</option>
                    <option value="cultural">Cultural & Arts</option>
                    <option value="celebration">Safety / Awareness</option>
                    <option value="milestone">Company Milestone</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Event Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={eventForm.eventDate}
                    onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    placeholder="10:30 AM"
                    value={eventForm.startTime}
                    onChange={(e) => setEventForm({ ...eventForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    placeholder="01:30 PM"
                    value={eventForm.endTime}
                    onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Venue / Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Main Auditorium & Lawns"
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Target Audience
                  </label>
                  <select
                    value={eventForm.targetAudience}
                    onChange={(e: any) => setEventForm({ ...eventForm, targetAudience: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="all">All Employees</option>
                    <option value="branch">Branch Specific</option>
                    <option value="department">Department Specific</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Event Highlights & Details
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe activities, snacks stalls, schedule highlights, games, etc."
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold shadow-2xs transition-all hover:brightness-105 active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }}
                >
                  {editingEvent ? 'Save Changes' : 'Publish Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. RECOGNIZE ACHIEVEMENT MODAL */}
      {isAchievementModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--accent-light)',
                    color: 'var(--accent)',
                  }}
                >
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Recognize Employee Achievement
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Publish awards and star recognitions
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAchievementModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAchievement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Select Employee <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={achForm.employeeId}
                  onChange={(e) => {
                    const emp = employees.find((x) => x.id === e.target.value || x.employee_code === e.target.value);
                    if (emp) {
                      setAchForm({
                        ...achForm,
                        employeeId: emp.id,
                        employeeCode: emp.employee_code,
                        employeeName: emp.name,
                        department: emp.department,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="">Select staff member...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employee_code}) — {emp.department}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Award / Milestone Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Star Performer of Q3 or Zero Defect Quality Star"
                  value={achForm.title}
                  onChange={(e) => setAchForm({ ...achForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Category
                  </label>
                  <select
                    value={achForm.category}
                    onChange={(e: any) => setAchForm({ ...achForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="star_performer">Star Performer</option>
                    <option value="zero_defect">Zero Defect & Quality</option>
                    <option value="innovation">Innovation & Tech</option>
                    <option value="milestone">Service Milestone</option>
                    <option value="leadership">Leadership Excellence</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Award Date
                  </label>
                  <input
                    type="date"
                    required
                    value={achForm.awardDate}
                    onChange={(e) => setAchForm({ ...achForm, awardDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Citation / Remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe the achievement and milestones accomplished..."
                  value={achForm.description}
                  onChange={(e) => setAchForm({ ...achForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsAchievementModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold shadow-2xs transition-all hover:brightness-105 active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent, #004882)',
                    color: 'var(--accent-fg, #FFFFFF)',
                  }}
                >
                  Publish Achievement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
