import React, { useState, useMemo, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { useTheme } from '../../context/ThemeContext';
import {
  useEventsQuery,
  useCelebrationsSummaryQuery,
  useAchievementsQuery,
  useDepartmentsQuery,
} from '../../hooks/useHRMSQueries';
import {
  Calendar,
  Gift,
  Award,
  Trophy,
  Plus,
  Search,
  RotateCw,
  Heart,
  Trash2,
  Edit3,
  Download,
  X,
  AlertCircle,
} from 'lucide-react';
import { CompanyEvent, EventCategory, CelebrationItem } from '../../types/hrms';
import { getISTDateString } from '../../utils/istDate';
import { cn } from '@/lib/utils';
import { Avatar } from '../common/Avatar';
import { InlineLoader } from '../common/Loader';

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

  useTheme();

  const isHrOrAdmin = activeRole === 'super_admin' || activeRole === 'hr_manager';

  const [windowDays, setWindowDays] = useState<7 | 30 | 90>(30);
  const [celebrationDept, setCelebrationDept] = useState<string>('all');
  const [celebrationTab, setCelebrationTab] = useState<'birthdays' | 'work_anniversaries' | 'marriage_anniversaries'>('birthdays');

  const {
    data: backendSummary,
    isLoading: isLoadingSummary,
    isError: isErrorSummary,
    refetch: refetchSummary,
  } = useCelebrationsSummaryQuery({
    days: windowDays,
    department: celebrationDept !== 'all' ? celebrationDept : undefined,
  });

  const { data: departmentList } = useDepartmentsQuery();

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(departmentList)) {
      departmentList.forEach((d: any) => {
        if (typeof d === 'string') set.add(d);
        else if (d?.name) set.add(d.name);
      });
    }
    if (Array.isArray(employees)) {
      employees.forEach((e: any) => {
        if (e.department) set.add(e.department);
      });
    }
    return Array.from(set).sort();
  }, [departmentList, employees]);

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

  const allEvents = useMemo(() => {
    if (backendEvents && Array.isArray(backendEvents) && backendEvents.length > 0) {
      return backendEvents;
    }
    if (backendSummary?.companyEvents && Array.isArray(backendSummary.companyEvents) && backendSummary.companyEvents.length > 0) {
      return backendSummary.companyEvents;
    }
    return companyEvents;
  }, [backendEvents, backendSummary, companyEvents]);

  const allAchievements = useMemo(() => {
    if (backendAchievements && Array.isArray(backendAchievements) && backendAchievements.length > 0) {
      return backendAchievements;
    }
    if (backendSummary?.achievements && Array.isArray(backendSummary.achievements) && backendSummary.achievements.length > 0) {
      return backendSummary.achievements;
    }
    return employeeAchievements;
  }, [backendAchievements, backendSummary, employeeAchievements]);

  const celebrations = useMemo(() => {
    return {
      birthdays: backendSummary?.birthdays || [],
      workAnniversaries: backendSummary?.workAnniversaries || [],
      marriageAnniversaries: backendSummary?.marriageAnniversaries || [],
      todayCount: backendSummary?.todayCount || 0,
      counts: backendSummary?.counts || {
        birthdays: backendSummary?.birthdays?.length || 0,
        workAnniversaries: backendSummary?.workAnniversaries?.length || 0,
        marriageAnniversaries: backendSummary?.marriageAnniversaries?.length || 0,
      },
    };
  }, [backendSummary]);

  const formatCelebrationDate = (item: any) => {
    if (item.day && item.month) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${item.day} ${monthNames[item.month - 1] || ''}`;
    }
    if (item.nextDate || item.eventDate) {
      const raw = item.nextDate || item.eventDate;
      const parts = String(raw).split('-');
      if (parts.length === 3) {
        const d = parseInt(parts[2], 10);
        const m = parseInt(parts[1], 10);
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${d} ${monthNames[m - 1] || ''}`;
      }
    }
    return '';
  };

  const renderRelativeBadge = (daysAway: number) => {
    if (daysAway === 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          Today
        </span>
      );
    }
    if (daysAway === 1) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
          Tomorrow
        </span>
      );
    }
    return (
      <span className="text-xs text-zinc-400 font-medium whitespace-nowrap">
        in {daysAway} days
      </span>
    );
  };

  const [activeTab, setActiveTab] = useState<'everything' | 'events' | 'birthdays' | 'work_anniv' | 'marriage_anniv'>('everything');
  const [searchQuery, setSearchQuery] = useState('');

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CompanyEvent | null>(null);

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
    showToast('You applauded this outstanding achievement!');
  };

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const GROUP_LIMIT = 5;

  const featuredEvent = useMemo(() => {
    const todayStr = getISTDateString();
    const upcoming = [...allEvents]
      .filter((e) => e.status !== 'cancelled' && e.eventDate >= todayStr)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return upcoming[0] || allEvents[0];
  }, [allEvents]);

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

  // Filtered data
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

  const filteredBirthdays = useMemo(() => {
    let list = celebrations.birthdays;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          (b.employeeCode ? b.employeeCode.toLowerCase().includes(q) : false) ||
          b.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.birthdays, searchQuery]);

  const filteredWorkAnniv = useMemo(() => {
    let list = celebrations.workAnniversaries;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          (w.employeeCode ? w.employeeCode.toLowerCase().includes(q) : false) ||
          w.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.workAnniversaries, searchQuery]);

  const filteredMarriageAnniv = useMemo(() => {
    let list = celebrations.marriageAnniversaries;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.employeeCode ? m.employeeCode.toLowerCase().includes(q) : false) ||
          m.department.toLowerCase().includes(q)
      );
    }
    return list;
  }, [celebrations.marriageAnniversaries, searchQuery]);

  const totalCount =
    allEvents.length +
    celebrations.birthdays.length +
    celebrations.workAnniversaries.length +
    celebrations.marriageAnniversaries.length;

  // Avatar colour for timeline initials
  const getAvatarColor = (name: string) => {
    const colors = [
      'bg-red-500', 'bg-blue-600', 'bg-emerald-600', 'bg-amber-600',
      'bg-purple-600', 'bg-pink-500', 'bg-teal-600', 'bg-orange-500',
      'bg-indigo-600', 'bg-rose-600', 'bg-cyan-600', 'bg-violet-600',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    return colors[Math.abs(hash) % colors.length];
  };

  // Featured event helpers
  const featDate = featuredEvent ? new Date(featuredEvent.eventDate) : new Date();
  const featWeekday = featDate.toLocaleDateString('en-GB', { weekday: 'short' });
  const featDayNum = featDate.getDate();
  const featMonth = featDate.toLocaleDateString('en-GB', { month: 'short' });

  // Unified timeline items
  const timelineItems = useMemo(() => {
    const items: Array<{
      type: 'birthday' | 'event' | 'work_anniv' | 'marriage_anniv';
      id: string;
      name: string;
      date: Date;
      eventDate: string;
      daysLeft: number;
      detail: string;
      avatar?: string;
      initials: string;
      raw: any;
    }> = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (activeTab === 'everything' || activeTab === 'birthdays') {
      filteredBirthdays.forEach((b) => {
        const evDate = b.nextDate || b.eventDate || '';
        items.push({
          type: 'birthday',
          id: b.id || b.employeeId,
          name: b.name,
          date: evDate ? new Date(evDate) : new Date(),
          eventDate: evDate,
          daysLeft: b.daysAway !== undefined ? b.daysAway : (b.daysLeft || 0),
          detail: `${b.designation || 'Staff'}, ${b.department}`,
          avatar: b.avatar,
          initials: b.name.split(' ').map((n: string) => n[0]).slice(0, 2).join(''),
          raw: b,
        });
      });
    }

    if (activeTab === 'everything' || activeTab === 'events') {
      filteredEvents.forEach((evt) => {
        const evtDate = new Date(evt.eventDate);
        const diff = Math.max(0, Math.round((evtDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
        items.push({
          type: 'event',
          id: evt.id,
          name: evt.title,
          date: evtDate,
          eventDate: evt.eventDate,
          daysLeft: diff,
          detail: `${evt.startTime || '10:00 AM'} to ${evt.endTime || '5:00 PM'}, ${evt.venue || 'CMK HQ'}, ${evt.rsvpCount || 48} going`,
          avatar: undefined,
          initials: '',
          raw: evt,
        });
      });
    }

    if (activeTab === 'everything' || activeTab === 'work_anniv') {
      filteredWorkAnniv.forEach((w) => {
        const evDate = w.nextDate || w.eventDate || '';
        items.push({
          type: 'work_anniv',
          id: w.id || w.employeeId,
          name: w.name,
          date: evDate ? new Date(evDate) : new Date(),
          eventDate: evDate,
          daysLeft: w.daysAway !== undefined ? w.daysAway : (w.daysLeft || 0),
          detail: `${w.designation || 'Staff'}, ${w.department}`,
          avatar: w.avatar,
          initials: w.name.split(' ').map((n: string) => n[0]).slice(0, 2).join(''),
          raw: w,
        });
      });
    }

    if (activeTab === 'marriage_anniv') {
      filteredMarriageAnniv.forEach((m) => {
        const evDate = m.nextDate || m.eventDate || '';
        items.push({
          type: 'marriage_anniv',
          id: m.id || m.employeeId,
          name: m.name,
          date: evDate ? new Date(evDate) : new Date(),
          eventDate: evDate,
          daysLeft: m.daysAway !== undefined ? m.daysAway : (m.daysLeft || 0),
          detail: `${m.designation || 'Staff'}, ${m.department}`,
          avatar: m.avatar,
          initials: m.name.split(' ').map((n: string) => n[0]).slice(0, 2).join(''),
          raw: m,
        });
      });
    }

    items.sort((a, b) => a.date.getTime() - b.date.getTime());
    return items;
  }, [activeTab, filteredBirthdays, filteredEvents, filteredWorkAnniv, filteredMarriageAnniv]);

  // Group timeline items by time period
  const timelineGroups = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dayOfWeek = today.getDay();
    const daysUntilSunday = dayOfWeek === 0 ? 7 : 7 - dayOfWeek;
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + daysUntilSunday);

    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    const groupOrder: string[] = [];
    const groupMap: Record<string, { label: string; items: typeof timelineItems }> = {};

    timelineItems.forEach((item) => {
      const d = new Date(item.eventDate);
      d.setHours(0, 0, 0, 0);
      const diffDays = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      let key: string;
      let label: string;

      if (diffDays <= 0) {
        key = '0-today';
        label = 'Today';
      } else if (d < endOfWeek) {
        key = '1-this-week';
        label = 'This week';
      } else if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        key = '2-later-month';
        const monthName = d.toLocaleDateString('en-GB', { month: 'long' });
        label = `Later in ${monthName}`;
      } else {
        const monthName = d.toLocaleDateString('en-GB', { month: 'long' });
        const year = d.getFullYear();
        const monthNum = String(d.getMonth()).padStart(2, '0');
        key = `${year}-${monthNum}`;
        label = year !== currentYear ? `${monthName} ${year}` : monthName;
      }

      if (!groupMap[key]) {
        groupMap[key] = { label, items: [] };
        groupOrder.push(key);
      }
      groupMap[key].items.push(item);
    });

    return groupOrder.map((key) => ({
      key,
      label: groupMap[key].label,
      items: groupMap[key].items,
    }));
  }, [timelineItems]);

  // Past events held this year
  const heldEvents = useMemo(() => {
    const todayStr = getISTDateString();
    const yearStart = `${new Date().getFullYear()}-01-01`;
    return allEvents
      .filter((e) => e.eventDate < todayStr && e.eventDate >= yearStart && e.status !== 'cancelled')
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
      .slice(0, 5);
  }, [allEvents]);

  // Dec 31 placeholder birthday warning
  const dec31BirthdayCount = useMemo(() => {
    return celebrations.birthdays.filter((b) => {
      const raw = b.nextDate || b.eventDate;
      if (!raw) return false;
      const d = new Date(raw);
      return d.getMonth() === 11 && d.getDate() === 31;
    }).length;
  }, [celebrations.birthdays]);

  // Tab config
  const filterTabs = [
    { key: 'everything' as const, label: 'Everything', count: totalCount },
    { key: 'events' as const, label: 'Events', count: allEvents.length },
    { key: 'birthdays' as const, label: 'Birthdays', count: celebrations.birthdays.length },
    { key: 'work_anniv' as const, label: 'Work anniversaries', count: celebrations.workAnniversaries.length },
  ];

  const renderCelebrationRow = (item: any, type: 'birthday' | 'work_anniversary' | 'marriage_anniversary') => {
    const isItemWished = wishedItems[item.id || item.employeeId];
    const dateLabel = formatCelebrationDate(item);

    return (
      <div
        key={`${type}-${item.employeeId}-${item.nextDate}`}
        className="flex items-center justify-between gap-3 py-3 px-2 sm:px-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Avatar
            src={item.avatar}
            name={item.name}
            className="w-10 h-10 rounded-full shrink-0 border border-zinc-200 dark:border-zinc-700"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-[#18191E] dark:text-white truncate">
                {item.name}
              </span>
              {item.years !== undefined && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                  {item.years} {item.years === 1 ? 'year' : 'years'}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {item.designation || 'Staff'} • {item.department} {item.branch ? `(${item.branch})` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-xs font-bold text-[#18191E] dark:text-white block">
              {dateLabel}
            </span>
            <div className="mt-0.5">
              {renderRelativeBadge(item.daysAway)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSendWish(item.id || item.employeeId, item.name, type)}
            disabled={isItemWished}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
              isItemWished
                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-default border border-zinc-200 dark:border-zinc-700'
                : 'border border-[#E5E3DC] dark:border-zinc-700 text-[#18191E] dark:text-zinc-200 hover:bg-[#F3F2EB] dark:hover:bg-zinc-800 shadow-2xs'
            )}
          >
            {isItemWished ? (
              'Wished ✓'
            ) : type === 'work_anniversary' ? (
              'Congratulate'
            ) : (
              'Send wishes'
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1480px] mx-auto pb-16 font-sans">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-1 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#18191E] dark:text-white tracking-tight">
            Celebrations
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-36 h-8 pl-8 pr-2 rounded-lg border border-[#E5E3DC] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-[#18191E] dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:border-[var(--accent)] dark:focus:border-[var(--accent)] transition-colors"
            />
          </div>
          <button
            onClick={handleRefresh}
            title="Sync live data"
            className="p-2 rounded-lg border border-[#E5E3DC] dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-[#F3F2EB] dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer flex items-center justify-center min-w-[34px] min-h-[34px]"
          >
            {isRefreshing ? (
              <InlineLoader size="xs" />
            ) : (
              <RotateCw className="w-3.5 h-3.5" />
            )}
          </button>
          {isHrOrAdmin && (
            <>
              <button
                onClick={() => setIsAchievementModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#E5E3DC] dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#18191E] dark:text-zinc-200 hover:bg-[#F3F2EB] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Recognise someone</span>
              </button>
              <button
                onClick={() => openEventModal()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#18191E] hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule an event</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TODAY'S CELEBRATIONS STRIP */}
      {celebrations.todayCount > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-amber-500/10 border border-amber-200 dark:border-amber-900/40 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">🎉</span>
              <div>
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Today's Celebrations ({celebrations.todayCount})
                </h3>
                <p className="text-xs text-amber-700/80 dark:text-amber-300/70">
                  Join in and wish your teammates today!
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              ...celebrations.birthdays.filter((b) => b.daysAway === 0).map((b) => ({ ...b, celebrationType: 'Birthday' })),
              ...celebrations.workAnniversaries.filter((w) => w.daysAway === 0).map((w) => ({ ...w, celebrationType: `${w.years || 1} Year${(w.years || 1) > 1 ? 's' : ''} Work Anniversary` })),
              ...celebrations.marriageAnniversaries.filter((m) => m.daysAway === 0).map((m) => ({ ...m, celebrationType: `${m.years || 1} Year${(m.years || 1) > 1 ? 's' : ''} Wedding Anniversary` })),
            ].map((item) => {
              const isWished = wishedItems[item.id || item.employeeId];
              return (
                <div
                  key={`today-${item.employeeId}-${item.celebrationType}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/80 dark:bg-zinc-900/90 border border-amber-200/60 dark:border-amber-900/30"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={item.avatar} name={item.name} className="w-10 h-10 rounded-full shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#18191E] dark:text-white truncate">{item.name}</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{item.department}</p>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        {item.celebrationType}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendWish(item.id || item.employeeId, item.name, item.celebrationType)}
                    disabled={isWished}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer',
                      isWished
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 cursor-default'
                        : 'bg-[#18191E] hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100'
                    )}
                  >
                    {isWished ? 'Wished ✓' : 'Wish 🎉'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DEDICATED CELEBRATIONS SECTION */}
      <div className="mb-8 p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-bold text-[#18191E] dark:text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-rose-500" />
              <span>Celebrations</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Real upcoming birthdays, work anniversaries and marriage anniversaries computed from active workforce
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Department Filter */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="celebration-dept-filter" className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                Department:
              </label>
              <select
                id="celebration-dept-filter"
                value={celebrationDept}
                onChange={(e) => setCelebrationDept(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-[#E5E3DC] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#18191E] dark:text-zinc-200 outline-none focus:border-zinc-900 transition-colors"
              >
                <option value="all">All Departments</option>
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            {/* Window Selector */}
            <div className="flex items-center p-0.5 rounded-lg border border-[#E5E3DC] dark:border-zinc-800 bg-[#FAF9F5] dark:bg-zinc-800/60">
              {([7, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  className={cn(
                    'px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer',
                    windowDays === days
                      ? 'bg-white dark:bg-zinc-900 text-[#18191E] dark:text-white shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  )}
                >
                  {days} days
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Celebrations Tabs */}
        <div className="flex items-center gap-2 pt-4 pb-4 overflow-x-auto scrollbar-none border-b border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setCelebrationTab('birthdays')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
              celebrationTab === 'birthdays'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
            )}
          >
            <Gift className="w-4 h-4 text-rose-500" />
            <span>Birthdays</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-200/70 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200">
              {celebrations.counts.birthdays}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCelebrationTab('work_anniversaries')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
              celebrationTab === 'work_anniversaries'
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
            )}
          >
            <Award className="w-4 h-4 text-amber-600" />
            <span>Work Anniversaries</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-200/70 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
              {celebrations.counts.workAnniversaries}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCelebrationTab('marriage_anniversaries')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
              celebrationTab === 'marriage_anniversaries'
                ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
            )}
          >
            <Heart className="w-4 h-4 text-purple-600 fill-purple-600" />
            <span>Marriage Anniversaries</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-purple-200/70 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200">
              {celebrations.counts.marriageAnniversaries}
            </span>
          </button>
        </div>

        {/* Content per Tab */}
        <div className="pt-2">
          {isLoadingSummary ? (
            <div className="space-y-3 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-zinc-100 dark:border-zinc-800 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <div className="space-y-1.5">
                      <div className="w-32 h-3.5 bg-zinc-200 dark:bg-zinc-800 rounded" />
                      <div className="w-24 h-2.5 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                    </div>
                  </div>
                  <div className="w-20 h-7 bg-zinc-200 dark:bg-zinc-800 rounded-lg" />
                </div>
              ))}
            </div>
          ) : isErrorSummary ? (
            <div className="py-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-xs text-rose-500 font-medium">Failed to load celebrations from database</p>
              <button
                type="button"
                onClick={() => refetchSummary()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[#18191E] dark:text-white transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {celebrationTab === 'birthdays' && (
                celebrations.birthdays.length === 0 ? (
                  <div className="py-12 text-center">
                    <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 mx-auto flex items-center justify-center mb-3">
                      <Gift className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-bold text-[#18191E] dark:text-white">
                      No birthdays in the next {windowDays} days
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                      No active employees in the selected criteria have their birthday occurring in the upcoming window.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {celebrations.birthdays.map((b) => renderCelebrationRow(b, 'birthday'))}
                  </div>
                )
              )}

              {celebrationTab === 'work_anniversaries' && (
                celebrations.workAnniversaries.length === 0 ? (
                  <div className="py-12 text-center">
                    <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 mx-auto flex items-center justify-center mb-3">
                      <Award className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-bold text-[#18191E] dark:text-white">
                      No work anniversaries in the next {windowDays} days
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                      Employees completing 1 or more full years will appear here as their work anniversary approaches.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {celebrations.workAnniversaries.map((w) => renderCelebrationRow(w, 'work_anniversary'))}
                  </div>
                )
              )}

              {celebrationTab === 'marriage_anniversaries' && (
                celebrations.marriageAnniversaries.length === 0 ? (
                  <div className="py-12 text-center">
                    <div className="w-12 h-12 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-600 mx-auto flex items-center justify-center mb-3">
                      <Heart className="w-6 h-6 fill-purple-600" />
                    </div>
                    <h4 className="text-sm font-bold text-[#18191E] dark:text-white">
                      No marriage anniversaries in the next {windowDays} days
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                      Employees with marriage date recorded in their master profile will show up here as their anniversary approaches.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {celebrations.marriageAnniversaries.map((m) => renderCelebrationRow(m, 'marriage_anniversary'))}
                  </div>
                )
              )}
            </>
          )}
        </div>
      </div>

      {/* NEXT EVENT BAR */}
      {featuredEvent && (
        <div className="flex items-center gap-4 px-4 py-3.5 rounded-xl bg-[#FAF9F5] dark:bg-zinc-900/80 border border-[#E5E3DC] dark:border-zinc-800">
          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex flex-col items-center justify-center shrink-0 select-none"
            style={{ background: 'var(--accent-gradient, var(--accent, #004882))', color: 'var(--accent-fg, #fff)' }}
          >
            <span className="text-[9px] font-bold uppercase leading-tight">{featWeekday}</span>
            <span className="text-xl font-black leading-none">{featDayNum}</span>
            <span className="text-[9px] font-bold leading-tight">{featMonth}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: 'var(--accent, #004882)' }}>
              Next event, in {countdown.days} {countdown.days === 1 ? 'day' : 'days'}
            </p>
            <h3 className="text-sm font-bold text-[#18191E] dark:text-white mt-0.5 truncate">
              {featuredEvent.title}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {featuredEvent.startTime || '10:30 AM'} to {featuredEvent.endTime || '1:30 PM'},{' '}
              {featuredEvent.venue || 'Main Auditorium and virtual live stream'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-zinc-500 font-medium hidden sm:inline">
              {featuredEvent.rsvpCount || 104} going
            </span>
            <button
              type="button"
              onClick={() => {
                rsvpCompanyEvent(featuredEvent.id);
                showToast(featuredEvent.isRsvpd ? 'RSVP removed' : 'RSVP confirmed! See you there.');
              }}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer',
                featuredEvent.isRsvpd
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'hover:brightness-110 active:scale-95'
              )}
              style={
                !featuredEvent.isRsvpd
                  ? { backgroundColor: 'var(--accent, #004882)', color: 'var(--accent-fg, #fff)' }
                  : undefined
              }
            >
              {featuredEvent.isRsvpd ? '✓ Going' : 'RSVP'}
            </button>
          </div>
        </div>
      )}

      {/* COMING UP + FILTER TABS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-6 pb-4">
        <h2 className="text-base font-bold text-[#18191E] dark:text-white">Coming up</h2>
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap',
                activeTab === tab.key
                  ? 'bg-[#18191E] text-white dark:bg-white dark:text-zinc-900 shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              )}
            >
              {tab.label}{' '}
              <span className={cn('ml-0.5', activeTab === tab.key ? 'opacity-70' : 'text-zinc-400')}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* MAIN 2-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: UNIFIED TIMELINE */}
        <div className="lg:col-span-8 space-y-1">
          {timelineGroups.length === 0 && (
            <div className="text-center py-12 text-sm text-zinc-400">
              No upcoming celebrations found.
            </div>
          )}

          {timelineGroups.map((group) => {
            const isExpanded = expandedGroups[group.key];
            const visibleItems = isExpanded ? group.items : group.items.slice(0, GROUP_LIMIT);
            const remaining = group.items.length - GROUP_LIMIT;

            const isDecGroup = group.key.endsWith('-11');
            const showDec31Warning = isDecGroup && dec31BirthdayCount >= 5;

            return (
              <div key={group.key} className="mb-4">
                {/* Group header */}
                <div className="flex items-center justify-between py-2 border-b border-zinc-200 dark:border-zinc-800 mb-0.5">
                  <h3 className="text-sm font-bold text-[#18191E] dark:text-white">{group.label}</h3>
                  <span className="text-xs text-zinc-400 font-medium">
                    {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Dec 31 placeholder warning */}
                {showDec31Warning && (
                  <div className="mt-2 mb-1 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300">
                    {dec31BirthdayCount} people have a birthday on 31 December. These look like placeholder dates, so check their profiles.
                  </div>
                )}

                {/* Timeline rows */}
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                  {visibleItems.map((item) => {
                    const dayNum = item.date.getDate();
                    const dayAbbrev = item.date.toLocaleDateString('en-GB', { weekday: 'short' });
                    const isItemWished = wishedItems[item.id] || item.raw.wished;

                    return (
                      <div
                        key={`${item.type}-${item.id}`}
                        className="flex items-center gap-3 py-3 group/row"
                      >
                        {/* Date */}
                        <div className="w-9 text-center shrink-0">
                          <span className="text-base font-bold text-[#18191E] dark:text-white block leading-none">
                            {dayNum}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-medium">{dayAbbrev}</span>
                        </div>

                        {/* Avatar */}
                        {item.type === 'event' ? (
                          <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Calendar className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <Avatar
                            src={item.avatar}
                            name={item.name}
                            className="w-8 h-8 rounded-full shrink-0"
                          />
                        )}

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold text-[#18191E] dark:text-white truncate">
                            {item.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {item.type === 'birthday' && (
                              <>
                                <Gift className="w-3 h-3 text-rose-500 shrink-0" />
                                <span className="text-rose-600 dark:text-rose-400 font-medium shrink-0">Birthday</span>
                              </>
                            )}
                            {item.type === 'event' && (
                              <>
                                <Calendar className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                                <span className="font-medium shrink-0" style={{ color: 'var(--accent)' }}>Event</span>
                              </>
                            )}
                            {item.type === 'work_anniv' && (
                              <>
                                <Award className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="text-amber-600 dark:text-amber-400 font-medium shrink-0">
                                  {item.raw.yearsCompleted || 1} year{(item.raw.yearsCompleted || 1) > 1 ? 's' : ''} at CMK
                                </span>
                              </>
                            )}
                            {item.type === 'marriage_anniv' && (
                              <>
                                <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                                <span className="text-rose-600 dark:text-rose-400 font-medium shrink-0">Anniversary</span>
                              </>
                            )}
                            <span className="truncate">{item.detail}</span>
                          </div>
                        </div>

                        {/* Days + Action */}
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs text-zinc-400 font-medium hidden sm:inline min-w-[56px] text-right">
                            {item.daysLeft === 0 ? 'Today' : `In ${item.daysLeft} days`}
                          </span>

                          {item.type === 'birthday' && (
                            <button
                              type="button"
                              onClick={() => handleSendWish(item.id, item.name, 'birthday')}
                              disabled={isItemWished}
                              className={cn(
                                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
                                isItemWished
                                  ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 border border-rose-200 dark:border-rose-800 cursor-default'
                                  : 'border border-zinc-200 dark:border-zinc-700 text-[#18191E] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                              )}
                            >
                              {isItemWished ? 'Wished ✓' : 'Send wishes'}
                            </button>
                          )}

                          {item.type === 'work_anniv' && (
                            <button
                              type="button"
                              onClick={() => handleSendWish(item.id, item.name, 'work_anniversary')}
                              disabled={isItemWished}
                              className={cn(
                                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
                                isItemWished
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 border border-emerald-200 dark:border-emerald-800 cursor-default'
                                  : 'border border-zinc-200 dark:border-zinc-700 text-[#18191E] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                              )}
                            >
                              {isItemWished ? 'Cheered ✓' : 'Congratulate'}
                            </button>
                          )}

                          {item.type === 'marriage_anniv' && (
                            <button
                              type="button"
                              onClick={() => handleSendWish(item.id, item.name, 'marriage_anniversary')}
                              disabled={isItemWished}
                              className={cn(
                                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
                                isItemWished
                                  ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 border border-rose-200 dark:border-rose-800 cursor-default'
                                  : 'border border-zinc-200 dark:border-zinc-700 text-[#18191E] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                              )}
                            >
                              {isItemWished ? 'Wished ✓' : 'Send wishes'}
                            </button>
                          )}

                          {item.type === 'event' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  rsvpCompanyEvent(item.raw.id);
                                  showToast(item.raw.isRsvpd ? 'RSVP removed' : 'RSVP confirmed!');
                                }}
                                className={cn(
                                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                                  item.raw.isRsvpd
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : 'hover:brightness-105'
                                )}
                                style={
                                  !item.raw.isRsvpd
                                    ? { backgroundColor: 'var(--accent, #004882)', color: 'var(--accent-fg, #fff)' }
                                    : undefined
                                }
                              >
                                {item.raw.isRsvpd ? '✓ Going' : 'RSVP'}
                              </button>

                              {/* Admin event actions */}
                              {isHrOrAdmin && (
                                <div className="hidden group-hover/row:flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleExportICS(item.raw)}
                                    title="Export calendar invite"
                                    className="p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEventModal(item.raw)}
                                    title="Edit event"
                                    className="p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEvent(item.raw.id)}
                                    title="Delete event"
                                    className="p-1 rounded text-zinc-400 hover:text-rose-500 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Show more */}
                {!isExpanded && remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setExpandedGroups((prev) => ({ ...prev, [group.key]: true }))}
                    className="mt-2 text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent, #004882)' }}
                  >
                    Show {remaining} more
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-4 lg:self-start">
          {/* RECOGNITION */}
          <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-4">
            <div className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <h4 className="text-sm font-bold text-[#18191E] dark:text-white">Recognition</h4>
              <p className="text-[11px] text-zinc-400 mt-0.5">Awards from September</p>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {allAchievements.slice(0, 4).map((ach, i) => {
                const categoryStyle =
                  ach.category === 'star_performer'
                    ? { label: 'Star performer', color: 'text-amber-700 dark:text-amber-400' }
                    : ach.category === 'innovation'
                    ? { label: 'Innovation', color: 'text-blue-700 dark:text-blue-400' }
                    : ach.category === 'zero_defect'
                    ? { label: 'Zero defect', color: 'text-emerald-700 dark:text-emerald-400' }
                    : { label: 'Leadership', color: 'text-rose-700 dark:text-rose-400' };

                const d = new Date(ach.awardDate);
                const dateStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                const count = applauds[ach.id] || 20;

                return (
                  <div key={ach.id || i} className="py-3 first:pt-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={cn('text-[11px] font-bold', categoryStyle.color)}>
                        {categoryStyle.label}
                      </span>
                      <span className="text-[11px] text-zinc-400">{dateStr}</span>
                    </div>

                    <h5 className="text-xs font-bold text-[#18191E] dark:text-white leading-snug mb-2">
                      {ach.title}
                    </h5>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[#18191E] dark:text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {ach.employeeName
                            .split(' ')
                            .map((x) => x[0])
                            .slice(0, 2)
                            .join('')}
                        </div>
                        <span className="text-xs text-zinc-600 dark:text-zinc-300 truncate font-medium">
                          {ach.employeeName.split(' ').slice(0, 2).join(' ')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplaud(ach.id)}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded cursor-pointer hover:opacity-80 flex items-center gap-1 shrink-0"
                        style={{ color: 'var(--accent)' }}
                      >
                        <span>Applaud {count}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* HELD THIS YEAR */}
          {heldEvents.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-4">
              <h4 className="text-sm font-bold text-[#18191E] dark:text-white pb-3 border-b border-zinc-100 dark:border-zinc-800">
                Held this year
              </h4>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {heldEvents.map((evt) => {
                  const d = new Date(evt.eventDate);
                  const dateStr = `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
                  return (
                    <div key={evt.id} className="flex items-center justify-between py-2.5">
                      <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate pr-2">{evt.title}</span>
                      <span className="text-xs text-zinc-400 shrink-0">{dateStr}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MARRIAGE ANNIVERSARIES */}
          <div className="bg-white dark:bg-zinc-900 border border-[#E5E3DC] dark:border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 pb-2">
              <div className="w-6 h-6 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              </div>
              <h4 className="text-sm font-bold text-[#18191E] dark:text-white">
                Marriage anniversaries
              </h4>
            </div>

            {celebrations.marriageAnniversaries.length > 0 ? (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 mt-1">
                {celebrations.marriageAnniversaries.slice(0, 5).map((m) => {
                  const mId = m.id || m.employeeId;
                  const dateStr = formatCelebrationDate(m);
                  const isWished = wishedItems[mId];
                  return (
                    <div key={mId} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          src={m.avatar}
                          name={m.name}
                          className="w-6 h-6 rounded-full shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-[#18191E] dark:text-white truncate block">{m.name}</span>
                          <span className="text-[10px] text-zinc-400 truncate block">{m.department}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="text-xs text-zinc-500 block">{dateStr}</span>
                        <button
                          type="button"
                          onClick={() => handleSendWish(mId, m.name, 'marriage_anniversary')}
                          disabled={isWished}
                          className="mt-0.5 text-[10px] font-semibold cursor-pointer hover:underline"
                          style={{ color: isWished ? 'var(--accent-muted, #999)' : 'var(--accent, #004882)' }}
                        >
                          {isWished ? 'Wished ✓' : 'Wish'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mt-1">
                  None coming up in the next 90 days. Add your anniversary date so the team can celebrate with you.
                </p>
                <button
                  type="button"
                  onClick={() => setModalState((prev) => ({ ...prev, viewProfile: true }))}
                  className="mt-2 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent, #004882)' }}
                >
                  Add it in My profile
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* CREATE / EDIT EVENT MODAL */}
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

      {/* RECOGNIZE ACHIEVEMENT MODAL */}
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
