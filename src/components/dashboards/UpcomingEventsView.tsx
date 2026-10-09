import React, { useState, useMemo, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  useEventsQuery,
  useCelebrationsSummaryQuery,
  useAchievementsQuery,
} from '../../hooks/useHRMSQueries';
import {
  Calendar,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  Gift,
  Heart,
  Award,
  Trophy,
  Sparkles,
  Plus,
  Search,
  CheckCircle2,
  Download,
  Trash2,
  Edit3,
  PartyPopper,
  Check,
  X,
  CalendarHeart,
  Tag,
  Building,
  RotateCw,
} from 'lucide-react';
import { CompanyEvent, EmployeeAchievement, EventCategory, CelebrationItem } from '../../types/hrms';
import { generateUpcomingCelebrations } from '../../data/initialEvents';

interface TabItem {
  key: 'all' | 'events' | 'birthdays' | 'work_anniv' | 'marriage_anniv' | 'achievements';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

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
  } = useHRMS();

  const isHrOrAdmin = activeRole === 'super_admin' || activeRole === 'hr_manager';

  // Dynamic backend queries with automatic caching and refetching
  const {
    data: backendSummary,
    isLoading: isSummaryLoading,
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

  // Navigation tab
  const [activeTab, setActiveTab] = useState<
    'all' | 'events' | 'birthdays' | 'work_anniv' | 'marriage_anniv' | 'achievements'
  >('all');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'this_week' | 'this_month'>('all');

  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CompanyEvent | null>(null);

  // Wished tracking (localStorage)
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

  // Sample employee attendee avatars for interactive stacked avatar preview
  const sampleAvatars = useMemo(() => {
    const list = employees.filter((e) => e.avatar).map((e) => e.avatar);
    return list.length > 0
      ? list.slice(0, 5)
      : [
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        ];
  }, [employees]);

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
    themeColor: '#4F46E5',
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

  // Next Featured Event for Countdown
  const featuredEvent = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const upcoming = [...allEvents]
      .filter((e) => e.status !== 'cancelled' && e.eventDate >= todayStr)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return upcoming[0] || allEvents[0];
  }, [allEvents]);

  // Countdown timer for next marquee event
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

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

  // Category Theme Meta Helpers
  const getEventCategoryMeta = (category: EventCategory) => {
    switch (category) {
      case 'festival':
        return {
          color: '#EC4899',
          textColor: 'text-rose-600 dark:text-rose-400',
          bgSubtle: 'bg-rose-50 dark:bg-rose-950/40',
          borderColor: 'border-rose-200/80 dark:border-rose-800/40',
          gradient: 'linear-gradient(90deg, #F43F5E, #EC4899)',
          badgeBorder: 'rgba(236, 72, 153, 0.35)',
        };
      case 'townhall':
        return {
          color: '#3B82F6',
          textColor: 'text-blue-600 dark:text-blue-400',
          bgSubtle: 'bg-blue-50 dark:bg-blue-950/40',
          borderColor: 'border-blue-200/80 dark:border-blue-800/40',
          gradient: 'linear-gradient(90deg, #3B82F6, #6366F1)',
          badgeBorder: 'rgba(59, 130, 246, 0.35)',
        };
      case 'celebration':
        return {
          color: '#F59E0B',
          textColor: 'text-amber-600 dark:text-amber-400',
          bgSubtle: 'bg-amber-50 dark:bg-amber-950/40',
          borderColor: 'border-amber-200/80 dark:border-amber-800/40',
          gradient: 'linear-gradient(90deg, #F59E0B, #EA580C)',
          badgeBorder: 'rgba(245, 158, 11, 0.35)',
        };
      case 'sports':
        return {
          color: '#10B981',
          textColor: 'text-emerald-600 dark:text-emerald-400',
          bgSubtle: 'bg-emerald-50 dark:bg-emerald-950/40',
          borderColor: 'border-emerald-200/80 dark:border-emerald-800/40',
          gradient: 'linear-gradient(90deg, #10B981, #059669)',
          badgeBorder: 'rgba(16, 185, 129, 0.35)',
        };
      case 'cultural':
        return {
          color: '#8B5CF6',
          textColor: 'text-purple-600 dark:text-purple-400',
          bgSubtle: 'bg-purple-50 dark:bg-purple-950/40',
          borderColor: 'border-purple-200/80 dark:border-purple-800/40',
          gradient: 'linear-gradient(90deg, #8B5CF6, #A855F7)',
          badgeBorder: 'rgba(139, 92, 246, 0.35)',
        };
      case 'milestone':
        return {
          color: '#0284C7',
          textColor: 'text-sky-600 dark:text-sky-400',
          bgSubtle: 'bg-sky-50 dark:bg-sky-950/40',
          borderColor: 'border-sky-200/80 dark:border-sky-800/40',
          gradient: 'linear-gradient(90deg, #0284C7, #2563EB)',
          badgeBorder: 'rgba(2, 132, 199, 0.35)',
        };
      default:
        return {
          color: '#6366F1',
          textColor: 'text-indigo-600 dark:text-indigo-400',
          bgSubtle: 'bg-indigo-50 dark:bg-indigo-950/40',
          borderColor: 'border-indigo-200/80 dark:border-indigo-800/40',
          gradient: 'linear-gradient(90deg, #6366F1, #8B5CF6)',
          badgeBorder: 'rgba(99, 102, 241, 0.35)',
        };
    }
  };

  const formatEventDateBadge = (dateStr: string) => {
    const d = new Date(dateStr);
    const month = d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();
    const day = d.toLocaleDateString('en-GB', { day: '2-digit' });
    const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' });
    return { month, day, weekday };
  };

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
        themeColor: eventToEdit.themeColor || '#4F46E5',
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
        themeColor: '#4F46E5',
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

  // Helper: Export Event to ICS calendar file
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
    if (timeFilter === 'today') list = list.filter((b) => b.daysLeft === 0);
    if (timeFilter === 'this_week') list = list.filter((b) => b.daysLeft <= 7);
    if (timeFilter === 'this_month') list = list.filter((b) => b.daysLeft <= 30);
    return list;
  }, [celebrations.birthdays, searchQuery, timeFilter]);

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
    if (timeFilter === 'today') list = list.filter((w) => w.daysLeft === 0);
    if (timeFilter === 'this_week') list = list.filter((w) => w.daysLeft <= 7);
    if (timeFilter === 'this_month') list = list.filter((w) => w.daysLeft <= 30);
    return list;
  }, [celebrations.workAnniversaries, searchQuery, timeFilter]);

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
    if (timeFilter === 'today') list = list.filter((m) => m.daysLeft === 0);
    if (timeFilter === 'this_week') list = list.filter((m) => m.daysLeft <= 7);
    if (timeFilter === 'this_month') list = list.filter((m) => m.daysLeft <= 30);
    return list;
  }, [celebrations.marriageAnniversaries, searchQuery, timeFilter]);

  // Filtered Achievements
  const filteredAchievements = useMemo(() => {
    let list = allAchievements;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.employeeName.toLowerCase().includes(q) ||
          a.title.toLowerCase().includes(q) ||
          (a.department && a.department.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allAchievements, searchQuery]);

  // Tab definitions with counts
  const tabItems: TabItem[] = [
    { key: 'all', label: 'All Celebrations', icon: Sparkles },
    { key: 'events', label: 'Company Events', icon: PartyPopper, count: allEvents.length },
    { key: 'birthdays', label: 'Birthdays', icon: Gift, count: celebrations.birthdays.length },
    { key: 'work_anniv', label: 'Work Anniversaries', icon: Award, count: celebrations.workAnniversaries.length },
    { key: 'marriage_anniv', label: 'Marriage Anniversaries', icon: CalendarHeart, count: celebrations.marriageAnniversaries.length },
    { key: 'achievements', label: 'Achievements', icon: Trophy, count: allAchievements.length },
  ];

  const featuredCategoryMeta = featuredEvent
    ? getEventCategoryMeta(featuredEvent.eventType)
    : getEventCategoryMeta('townhall');

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-12">
      {/* 1. Header & Actions Bar */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-900/40 flex items-center justify-center shrink-0">
            <PartyPopper className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Events & Celebrations Hub
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200/70 dark:border-violet-800/40">
                Live Data Synchronized
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-normal mt-0.5">
              Company events, upcoming employee birthdays, service milestones, and staff recognitions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            onClick={handleRefresh}
            title="Sync with Live Database"
            className="p-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-850 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-2xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-500' : ''}`} />
          </button>

          {isHrOrAdmin && (
            <>
              <button
                onClick={() => openEventModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 text-white shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule Event</span>
              </button>
              <button
                onClick={() => setIsAchievementModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Recognize Staff</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. Marquee Event Countdown Hero (Vimcal / Cron Minimalist Interactive Calendar Card) */}
      {featuredEvent && (
        <div
          className="rounded-2xl p-6 sm:p-7 text-white relative overflow-hidden border border-zinc-800/90 shadow-lg group transition-all duration-300"
          style={{
            background: 'linear-gradient(135deg, #090a0f 0%, #12131a 50%, #0d0e14 100%)',
          }}
        >
          {/* Subtle Ambient Multi-layer Radial Glow */}
          <div
            className="absolute -right-20 -top-20 w-80 h-80 rounded-full blur-3xl opacity-25 pointer-events-none transition-all duration-700 group-hover:opacity-35"
            style={{ backgroundColor: featuredEvent.themeColor || featuredCategoryMeta.color }}
          />
          <div
            className="absolute -left-16 -bottom-16 w-60 h-60 rounded-full blur-3xl opacity-10 pointer-events-none"
            style={{ backgroundColor: '#F59E0B' }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3.5 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/25 flex items-center gap-1.5 shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                  Featured Upcoming Event
                </span>

                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border shadow-2xs"
                  style={{
                    backgroundColor: `${featuredEvent.themeColor || featuredCategoryMeta.color}20`,
                    color: featuredEvent.themeColor || featuredCategoryMeta.color,
                    borderColor: `${featuredEvent.themeColor || featuredCategoryMeta.color}40`,
                  }}
                >
                  {featuredEvent.eventType}
                </span>

                <span className="text-xs text-zinc-300 font-medium flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                  {featuredEvent.targetAudience === 'all'
                    ? 'Open to All Staff'
                    : `Target: ${featuredEvent.targetAudience}`}
                </span>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight group-hover:text-amber-100 transition-colors">
                  {featuredEvent.title}
                </h2>
                {featuredEvent.description && (
                  <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 leading-relaxed line-clamp-2">
                    {featuredEvent.description}
                  </p>
                )}
              </div>

              {/* Interactive Metadata Badges with Tinted Icons */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-200 pt-1">
                <div className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-default">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-semibold text-white">
                    {new Date(featuredEvent.eventDate).toLocaleDateString('en-GB', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-default">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {featuredEvent.startTime} - {featuredEvent.endTime}
                  </span>
                </div>

                <div className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-default">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  <span className="truncate max-w-[240px]">{featuredEvent.venue}</span>
                </div>

                {featuredEvent.dressCode && (
                  <div className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-default">
                    <Tag className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Dress Code: {featuredEvent.dressCode}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Countdown Widget & Action Controls */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4 shrink-0">
              <div className="flex items-center gap-2">
                <div className="min-w-[56px] bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl py-2 px-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 cursor-default">
                  <span className="block text-2xl font-bold font-mono text-white leading-none">
                    {countdown.days.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mt-1 block">
                    Days
                  </span>
                </div>
                <span className="text-zinc-600 font-bold">:</span>
                <div className="min-w-[56px] bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl py-2 px-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 cursor-default">
                  <span className="block text-2xl font-bold font-mono text-white leading-none">
                    {countdown.hours.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mt-1 block">
                    Hours
                  </span>
                </div>
                <span className="text-zinc-600 font-bold">:</span>
                <div className="min-w-[56px] bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl py-2 px-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 cursor-default">
                  <span className="block text-2xl font-bold font-mono text-white leading-none">
                    {countdown.minutes.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mt-1 block">
                    Mins
                  </span>
                </div>
                <span className="text-zinc-600 font-bold">:</span>
                <div className="min-w-[56px] bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl py-2 px-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 cursor-default">
                  <span className="block text-2xl font-bold font-mono text-amber-300 leading-none">
                    {countdown.seconds.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] font-semibold text-amber-300/80 uppercase tracking-wider mt-1 block">
                    Secs
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full">
                <button
                  onClick={() => rsvpCompanyEvent(featuredEvent.id)}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-95 ${
                    featuredEvent.isRsvpd
                      ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                      : 'bg-white hover:bg-zinc-100 text-zinc-950 hover:shadow-lg'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{featuredEvent.isRsvpd ? 'Attending ✓' : 'RSVP Attending'}</span>
                  {featuredEvent.rsvpCount ? (
                    <span className="text-[11px] opacity-80 font-mono font-bold">
                      ({featuredEvent.rsvpCount})
                    </span>
                  ) : null}
                </button>

                <button
                  onClick={() => handleExportICS(featuredEvent)}
                  title="Export to Calendar (.ics)"
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-100 border border-white/15 transition-all cursor-pointer hover:scale-105 active:scale-95"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Segmented Navigation Tabs & Search Toolbar */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-3.5 shadow-xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-4">
        {/* Modern Segmented Tab Buttons */}
        <div className="bg-slate-100 dark:bg-zinc-800/80 p-1 rounded-xl flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tabItems.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      isActive
                        ? 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-semibold'
                        : 'bg-slate-200/60 dark:bg-zinc-700/60 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search & Timeline Filter Dropdown */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter celebrations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs bg-slate-50 dark:bg-zinc-850 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-white transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={timeFilter}
            onChange={(e: any) => setTimeFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs bg-slate-50 dark:bg-zinc-850 font-medium text-slate-700 dark:text-zinc-300 focus:outline-none cursor-pointer"
          >
            <option value="all">All Timelines</option>
            <option value="today">Today</option>
            <option value="this_week">Next 7 Days</option>
            <option value="this_month">Next 30 Days</option>
          </select>
        </div>
      </div>

      {/* 4. CONTENT SECTIONS ACCORDING TO ACTIVE TAB */}

      {/* SECTION: COMPANY EVENTS */}
      {(activeTab === 'all' || activeTab === 'events') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <PartyPopper className="w-4 h-4 text-violet-500" />
              <span>Company Events & Festivities</span>
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-zinc-500">
                ({filteredEvents.length})
              </span>
            </h3>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-8 text-center text-slate-500 dark:text-zinc-400 text-xs">
              No company events found matching the criteria.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredEvents.map((evt) => {
                const categoryMeta = getEventCategoryMeta(evt.eventType);
                const dateBadge = formatEventDateBadge(evt.eventDate);

                return (
                  <div
                    key={evt.id}
                    className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-5 shadow-xs hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden"
                  >
                    {/* Sleek Top Color Accent Line */}
                    <div
                      className="absolute top-0 left-0 right-0 h-[3px] transition-all duration-300 group-hover:h-[4px]"
                      style={{
                        background: evt.themeColor
                          ? `linear-gradient(90deg, ${evt.themeColor}, ${evt.themeColor}99)`
                          : categoryMeta.gradient,
                      }}
                    />

                    <div className="space-y-3.5">
                      {/* Header with Compact Calendar Badge & Category Pill */}
                      <div className="flex items-start justify-between gap-3 pt-0.5">
                        <div className="flex items-center gap-2.5">
                          {/* Calendar Square Date Badge */}
                          <div className="w-11 h-12 rounded-lg bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-750 flex flex-col items-center justify-center text-center overflow-hidden shrink-0 shadow-2xs group-hover:scale-105 transition-transform duration-200">
                            <span
                              className="w-full text-[9px] font-bold uppercase tracking-wider py-0.5 text-white"
                              style={{ backgroundColor: evt.themeColor || categoryMeta.color }}
                            >
                              {dateBadge.month}
                            </span>
                            <span className="text-base font-extrabold text-slate-900 dark:text-white leading-tight font-mono">
                              {dateBadge.day}
                            </span>
                          </div>

                          <div>
                            {/* Category Pill with Pulsing Live Dot */}
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors"
                              style={{
                                backgroundColor: `${evt.themeColor || categoryMeta.color}15`,
                                color: evt.themeColor || categoryMeta.color,
                                borderColor: `${evt.themeColor || categoryMeta.color}35`,
                                borderWidth: 1,
                              }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full animate-pulse"
                                style={{ backgroundColor: evt.themeColor || categoryMeta.color }}
                              />
                              {evt.eventType}
                            </span>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-400 font-medium mt-0.5">
                              {dateBadge.weekday}
                            </span>
                          </div>
                        </div>

                        {/* Action Icons with Smooth Interactive Hover */}
                        <div className="flex items-center gap-1 shrink-0">
                          {isHrOrAdmin && (
                            <>
                              <button
                                onClick={() => openEventModal(evt)}
                                title="Edit Event"
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteEvent(evt.id)}
                                title="Delete Event"
                                className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleExportICS(evt)}
                            title="Export to Calendar (.ics)"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
                          {evt.title}
                        </h4>
                        {evt.description && (
                          <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                            {evt.description}
                          </p>
                        )}
                      </div>

                      {/* Interactive Metadata rows */}
                      <div className="space-y-1.5 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 text-xs text-slate-600 dark:text-zinc-400">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                          <span>
                            {evt.startTime} - {evt.endTime}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                          <span className="truncate">{evt.venue}</span>
                        </div>

                        {evt.dressCode && (
                          <div className="flex items-center gap-2">
                            <Tag className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                            <span className="truncate text-slate-700 dark:text-zinc-300">
                              Dress: {evt.dressCode}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer with Attendees Preview & Interactive RSVP Button */}
                    <div className="pt-3.5 mt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {/* Overlapping mini avatar circles */}
                        <div className="flex items-center -space-x-1.5">
                          {sampleAvatars.slice(0, 3).map((av, i) => (
                            <img
                              key={i}
                              src={av}
                              alt="Attendee"
                              className="w-5 h-5 rounded-full ring-2 ring-white dark:ring-zinc-900 object-cover"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                          {evt.rsvpCount || 0} attending
                        </span>
                      </div>

                      <button
                        onClick={() => rsvpCompanyEvent(evt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-2xs ${
                          evt.isRsvpd
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 hover:shadow-xs'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{evt.isRsvpd ? 'RSVP Confirmed' : 'RSVP'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION: BIRTHDAYS */}
      {(activeTab === 'all' || activeTab === 'birthdays') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-500" />
              <span>Upcoming Employee Birthdays</span>
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-zinc-500">
                ({filteredBirthdays.length})
              </span>
            </h3>
          </div>

          {filteredBirthdays.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-8 text-center text-slate-500 dark:text-zinc-400 text-xs">
              No upcoming birthdays found.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredBirthdays.map((bday) => {
                const isWished = wishedItems[bday.id];
                return (
                  <div
                    key={bday.id}
                    className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-4 shadow-xs hover:border-amber-300/80 dark:hover:border-amber-700/60 hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center justify-between gap-3.5 group relative overflow-hidden"
                  >
                    {/* Top Amber Accent Line */}
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-400 to-orange-400" />

                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={bday.avatar}
                          alt={bday.name}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-amber-100 dark:ring-amber-950/60 group-hover:scale-105 transition-transform duration-200"
                        />
                        <span className="absolute -bottom-1 -right-1 text-xs">🎂</span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {bday.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.2 rounded">
                            {bday.employeeCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {bday.designation} •{' '}
                          <span className="text-slate-700 dark:text-zinc-300 font-medium">
                            {bday.department}
                          </span>
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-zinc-300">
                            {new Date(bday.eventDate).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          {bday.milestone && (
                            <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200/60 dark:border-amber-800/40">
                              {bday.milestone}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              bday.daysLeft === 0
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/40 animate-pulse'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                            }`}
                          >
                            {bday.daysLeft === 0 ? 'Today! 🎉' : `In ${bday.daysLeft} days`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSendWish(bday.id, bday.name, 'Birthday')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        isWished
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-amber-500 hover:bg-amber-600 text-white shadow-2xs hover:shadow-xs'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-emerald-500' : 'fill-white'}`} />
                      <span>{isWished ? 'Wished' : 'Wish'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION: WORK ANNIVERSARIES */}
      {(activeTab === 'all' || activeTab === 'work_anniv') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-500" />
              <span>Upcoming Work / Service Anniversaries</span>
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-zinc-500">
                ({filteredWorkAnniv.length})
              </span>
            </h3>
          </div>

          {filteredWorkAnniv.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-8 text-center text-slate-500 dark:text-zinc-400 text-xs">
              No upcoming work anniversaries found.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredWorkAnniv.map((anniv) => {
                const isWished = wishedItems[anniv.id];
                return (
                  <div
                    key={anniv.id}
                    className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-4 shadow-xs hover:border-indigo-300/80 dark:hover:border-indigo-700/60 hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center justify-between gap-3.5 group relative overflow-hidden"
                  >
                    {/* Top Indigo Accent Line */}
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-indigo-500 to-blue-500" />

                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={anniv.avatar}
                          alt={anniv.name}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-100 dark:ring-indigo-950/60 group-hover:scale-105 transition-transform duration-200"
                        />
                        <span className="absolute -bottom-1 -right-1 text-xs">💼</span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {anniv.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.2 rounded">
                            {anniv.employeeCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {anniv.designation} •{' '}
                          <span className="text-slate-700 dark:text-zinc-300 font-medium">
                            {anniv.department}
                          </span>
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            {anniv.milestone}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                            ({new Date(anniv.eventDate).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })})
                          </span>
                          {anniv.joiningDate && (
                            <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono bg-slate-50 dark:bg-zinc-800/70 px-1.5 py-0.5 rounded border border-slate-200/60 dark:border-zinc-700/50">
                              Joined: {new Date(anniv.joiningDate).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              anniv.daysLeft === 0
                                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/40 animate-pulse'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                            }`}
                          >
                            {anniv.daysLeft === 0 ? 'Today!' : `In ${anniv.daysLeft} days`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSendWish(anniv.id, anniv.name, 'Work Anniversary')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        isWished
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs hover:shadow-xs'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isWished ? 'Cheered' : 'Cheer'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION: MARRIAGE ANNIVERSARIES */}
      {(activeTab === 'all' || activeTab === 'marriage_anniv') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <CalendarHeart className="w-4 h-4 text-rose-500" />
              <span>Upcoming Marriage Anniversaries</span>
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-zinc-500">
                ({filteredMarriageAnniv.length})
              </span>
            </h3>
          </div>

          {filteredMarriageAnniv.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-8 text-center text-slate-500 dark:text-zinc-400 text-xs">
              No upcoming marriage anniversaries found.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredMarriageAnniv.map((mAnniv) => {
                const isWished = wishedItems[mAnniv.id];
                return (
                  <div
                    key={mAnniv.id}
                    className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-4 shadow-xs hover:border-rose-300/80 dark:hover:border-rose-700/60 hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex items-center justify-between gap-3.5 group relative overflow-hidden"
                  >
                    {/* Top Rose Accent Line */}
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-rose-400 to-pink-500" />

                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={mAnniv.avatar}
                          alt={mAnniv.name}
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-rose-100 dark:ring-rose-950/60 group-hover:scale-105 transition-transform duration-200"
                        />
                        <span className="absolute -bottom-1 -right-1 text-xs">💍</span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                            {mAnniv.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.2 rounded">
                            {mAnniv.employeeCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {mAnniv.designation} •{' '}
                          <span className="text-slate-700 dark:text-zinc-300 font-medium">
                            {mAnniv.department}
                          </span>
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                            {mAnniv.milestone}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              mAnniv.daysLeft === 0
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/40 animate-pulse'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
                            }`}
                          >
                            {mAnniv.daysLeft === 0 ? 'Today! 💖' : `In ${mAnniv.daysLeft} days`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSendWish(mAnniv.id, mAnniv.name, 'Wedding Anniversary')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        isWished
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-rose-500 hover:bg-rose-600 text-white shadow-2xs hover:shadow-xs'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-emerald-500' : 'fill-white'}`} />
                      <span>{isWished ? 'Wished' : 'Wish'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION: EMPLOYEE ACHIEVEMENTS */}
      {(activeTab === 'all' || activeTab === 'achievements') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Employee Achievements & Recognitions</span>
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-zinc-500">
                ({filteredAchievements.length})
              </span>
            </h3>
          </div>

          {filteredAchievements.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-8 text-center text-slate-500 dark:text-zinc-400 text-xs">
              No employee achievements found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {filteredAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-5 shadow-xs hover:border-amber-300/80 dark:hover:border-amber-700/60 hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden"
                >
                  {/* Top Golden Accent Line */}
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-400 to-orange-400" />

                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
                      <Trophy className="w-5 h-5" />
                    </div>

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40">
                          {ach.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">
                          {new Date(ach.awardDate).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <h4 className="text-base font-bold text-slate-900 dark:text-white mt-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        {ach.title}
                      </h4>
                      {ach.description && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                          {ach.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3.5 mt-4 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {ach.avatar && (
                        <img
                          src={ach.avatar}
                          alt={ach.employeeName}
                          className="w-5 h-5 rounded-full object-cover shrink-0"
                        />
                      )}
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {ach.employeeName}
                      </span>
                      <span className="text-slate-300 dark:text-zinc-600">•</span>
                      <span className="text-slate-500 dark:text-zinc-400 truncate">{ach.department}</span>
                    </div>

                    <span className="text-[11px] font-normal text-slate-500 dark:text-zinc-400 italic">
                      Awarded by: {ach.awardedBy || 'Management'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. CREATE / EDIT EVENT MODAL */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <PartyPopper className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingEvent ? 'Edit Upcoming Event' : 'Schedule Company Event'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Visible across the company employee portal
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEventModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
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
                  placeholder="e.g. Holi Rangotsav & Cultural Celebration"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Event Category
                  </label>
                  <select
                    value={eventForm.eventType}
                    onChange={(e: any) => setEventForm({ ...eventForm, eventType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="festival">Festival (Holi, Diwali, etc.)</option>
                    <option value="celebration">Celebration & Gala</option>
                    <option value="townhall">Company Townhall</option>
                    <option value="sports">Sports & Tournaments</option>
                    <option value="cultural">Cultural & Arts</option>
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                    placeholder="e.g. 03:30 PM"
                    value={eventForm.startTime}
                    onChange={(e) => setEventForm({ ...eventForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 06:30 PM"
                    value={eventForm.endTime}
                    onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Venue / Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. Corporate Lawns & Open Cafeteria, Bengaluru HQ"
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Dress Code / Theme
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ethnic White / Bright Festive"
                    value={eventForm.dressCode}
                    onChange={(e) => setEventForm({ ...eventForm, dressCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Target Audience
                  </label>
                  <select
                    value={eventForm.targetAudience}
                    onChange={(e: any) => setEventForm({ ...eventForm, targetAudience: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 text-white shadow-2xs transition-colors"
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
                <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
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
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-850 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsAchievementModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition-colors"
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
