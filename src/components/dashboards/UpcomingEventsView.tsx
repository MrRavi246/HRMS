import React, { useState, useMemo, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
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
  Filter,
  CheckCircle2,
  Download,
  Trash2,
  Edit3,
  PartyPopper,
  Flame,
  Check,
  X,
  Share2,
  CalendarHeart,
  Medal,
  Crown,
  ChevronRight,
  Smile,
  AlertCircle,
  Tag,
  Building,
} from 'lucide-react';
import { CompanyEvent, EmployeeAchievement, CelebrationItem, EventCategory } from '../../types/hrms';
import { generateUpcomingCelebrations } from '../../data/initialEvents';

export const UpcomingEventsView: React.FC = () => {
  const {
    currentUser,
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

  // Generate upcoming birthdays, work anniversaries, and wedding anniversaries
  const celebrations = useMemo(() => {
    return generateUpcomingCelebrations();
  }, []);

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
    themeColor: '#EC4899',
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
    const upcoming = [...companyEvents]
      .filter((e) => e.status !== 'cancelled' && e.eventDate >= todayStr)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return upcoming[0] || companyEvents[0];
  }, [companyEvents]);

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
        themeColor: eventToEdit.themeColor || '#EC4899',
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
        themeColor: '#EC4899',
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
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!achForm.title.trim() || !achForm.employeeName.trim()) {
      showToast('Please fill all mandatory achievement fields');
      return;
    }

    await createEmployeeAchievement(achForm);
    setIsAchievementModalOpen(false);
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
    let list = companyEvents;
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
  }, [companyEvents, searchQuery]);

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
    let list = employeeAchievements;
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
  }, [employeeAchievements, searchQuery]);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-12">
      {/* 1. Header & Actions Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
            <PartyPopper className="w-7 h-7 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-primaryText tracking-tight">
                Upcoming Events & Celebrations Hub
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                Company Festivities & People Milestones
              </span>
            </div>
            <p className="text-xs text-secondaryText font-medium mt-1">
              Festivals, townhalls, upcoming employee birthdays, marriage anniversaries, work service milestones & achievements.
            </p>
          </div>
        </div>

        {isHrOrAdmin && (
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              onClick={() => openEventModal()}
              className="px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 bg-[#111214] text-white hover:bg-slate-800 transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 text-[var(--accent, #A3E635)]" />
              <span>Schedule New Event</span>
            </button>
            <button
              onClick={() => setIsAchievementModalOpen(true)}
              className="px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <Trophy className="w-4 h-4" />
              <span>Recognize Achievement</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Marquee Event Countdown Hero Banner */}
      {featuredEvent && (
        <div
          className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg border border-white/10"
          style={{
            background: `linear-gradient(135deg, ${featuredEvent.themeColor || '#EC4899'}dd 0%, #111214 75%, #0B0C0E 100%)`,
          }}
        >
          {/* Ambient Glow */}
          <div
            className="absolute -right-20 -top-20 w-80 h-80 rounded-full blur-3xl opacity-30 pointer-events-none"
            style={{ backgroundColor: featuredEvent.themeColor || '#EC4899' }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-white/20 backdrop-blur-md text-white border border-white/20 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  Featured Upcoming Event
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-white/10 text-white border border-white/15 uppercase">
                  {featuredEvent.eventType}
                </span>
                <span className="text-xs text-white/80 font-medium">
                  {featuredEvent.targetAudience === 'all'
                    ? '● Open to All Employees'
                    : `● Target: ${featuredEvent.targetAudience}`}
                </span>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {featuredEvent.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/90 mt-1.5 leading-relaxed">
                  {featuredEvent.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-white/90 pt-1">
                <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl border border-white/10">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <strong>
                    {new Date(featuredEvent.eventDate).toLocaleDateString('en-GB', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </strong>
                </span>

                <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl border border-white/10">
                  <Clock className="w-4 h-4 text-emerald-300" />
                  <span>
                    {featuredEvent.startTime} - {featuredEvent.endTime}
                  </span>
                </span>

                <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl border border-white/10">
                  <MapPin className="w-4 h-4 text-rose-300" />
                  <span>{featuredEvent.venue}</span>
                </span>

                {featuredEvent.dressCode && (
                  <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl border border-white/10">
                    <Tag className="w-4 h-4 text-cyan-300" />
                    <span>Dress Code: {featuredEvent.dressCode}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Live Countdown & Action Buttons */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4 shrink-0">
              <div className="bg-black/40 backdrop-blur-xl border border-white/15 p-4 rounded-2xl flex items-center gap-3 text-center shadow-lg">
                <div className="px-2">
                  <span className="block text-2xl font-black font-mono text-white leading-none">
                    {countdown.days.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">Days</span>
                </div>
                <span className="text-white/40 font-bold">:</span>
                <div className="px-2">
                  <span className="block text-2xl font-black font-mono text-white leading-none">
                    {countdown.hours.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">Hours</span>
                </div>
                <span className="text-white/40 font-bold">:</span>
                <div className="px-2">
                  <span className="block text-2xl font-black font-mono text-white leading-none">
                    {countdown.minutes.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">Mins</span>
                </div>
                <span className="text-white/40 font-bold">:</span>
                <div className="px-2">
                  <span className="block text-2xl font-black font-mono text-amber-300 leading-none">
                    {countdown.seconds.toString().padStart(2, '0')}
                  </span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider">Secs</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full">
                <button
                  onClick={() => rsvpCompanyEvent(featuredEvent.id)}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer ${
                    featuredEvent.isRsvpd
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{featuredEvent.isRsvpd ? 'Attending ✓' : 'RSVP Attending'}</span>
                  {featuredEvent.rsvpCount ? (
                    <span className="text-[10px] opacity-75 font-mono">({featuredEvent.rsvpCount})</span>
                  ) : null}
                </button>

                <button
                  onClick={() => handleExportICS(featuredEvent)}
                  title="Export to Calendar (.ics)"
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Category Tabs & Search Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Main Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>All Celebrations</span>
            </button>

            <button
              onClick={() => setActiveTab('events')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'events'
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <PartyPopper className="w-3.5 h-3.5" />
              <span>Company Events & Festivals</span>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-mono">
                {companyEvents.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('birthdays')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'birthdays'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Birthdays</span>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-mono">
                {celebrations.birthdays.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('work_anniv')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'work_anniv'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Work Anniversaries</span>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-mono">
                {celebrations.workAnniversaries.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('marriage_anniv')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'marriage_anniv'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <CalendarHeart className="w-3.5 h-3.5" />
              <span>Marriage Anniversaries</span>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-mono">
                {celebrations.marriageAnniversaries.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('achievements')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'achievements'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Achievements</span>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-mono">
                {employeeAchievements.length}
              </span>
            </button>
          </div>

          {/* Search Box */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search celebrations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all"
              />
            </div>

            <select
              value={timeFilter}
              onChange={(e: any) => setTimeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 font-medium text-slate-700 focus:outline-none"
            >
              <option value="all">All Timelines</option>
              <option value="today">Today</option>
              <option value="this_week">Next 7 Days</option>
              <option value="this_month">Next 30 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. CONTENT SECTIONS ACCORDING TO TAB */}

      {/* Tab: All Celebrations (Composite view) or specific tabs */}
      {(activeTab === 'all' || activeTab === 'events') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
              <PartyPopper className="w-4 h-4 text-pink-500" />
              <span>Company Events & Festivities</span>
              <span className="text-xs font-mono text-secondaryText">({filteredEvents.length})</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                {/* Color Accent Bar */}
                <div
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: evt.themeColor || '#EC4899' }}
                />

                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                      style={{
                        backgroundColor: `${evt.themeColor || '#EC4899'}15`,
                        color: evt.themeColor || '#EC4899',
                      }}
                    >
                      {evt.eventType}
                    </span>

                    <div className="flex items-center gap-1">
                      {isHrOrAdmin && (
                        <>
                          <button
                            onClick={() => openEventModal(evt)}
                            title="Edit Event"
                            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => deleteCompanyEvent(evt.id)}
                            title="Delete Event"
                            className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleExportICS(evt)}
                        title="Download Calendar (.ics)"
                        className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-base font-black text-primaryText group-hover:text-pink-600 transition-colors">
                      {evt.title}
                    </h4>
                    <p className="text-xs text-secondaryText line-clamp-2 mt-1 leading-relaxed">
                      {evt.description}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-primaryText">
                        {new Date(evt.eventDate).toLocaleDateString('en-GB', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {evt.startTime} - {evt.endTime}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{evt.venue}</span>
                    </div>

                    {evt.dressCode && (
                      <div className="flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-700">Dress: {evt.dressCode}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold text-slate-500">
                    {evt.rsvpCount || 0} attending
                  </span>

                  <button
                    onClick={() => rsvpCompanyEvent(evt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      evt.isRsvpd
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 hover:bg-pink-50 hover:text-pink-600 text-slate-700'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{evt.isRsvpd ? 'RSVP Confirmed' : 'RSVP'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Upcoming Birthdays */}
      {(activeTab === 'all' || activeTab === 'birthdays') && (
        <div className="space-y-4 mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-500" />
              <span>Upcoming Employee Birthdays</span>
              <span className="text-xs font-mono text-secondaryText">({filteredBirthdays.length})</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBirthdays.map((bday) => {
              const isWished = wishedItems[bday.id];
              return (
                <div
                  key={bday.id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between gap-4 hover:border-amber-300 transition-all group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={bday.avatar}
                        alt={bday.name}
                        className="w-12 h-12 rounded-2xl object-cover ring-2 ring-amber-100 group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute -bottom-1 -right-1 text-sm">🎂</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-black text-primaryText truncate">{bday.name}</h4>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {bday.employeeCode}
                        </span>
                      </div>
                      <p className="text-xs text-secondaryText truncate font-medium">
                        {bday.designation} • <strong className="text-slate-700">{bday.department}</strong>
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] font-bold text-amber-700">
                          {new Date(bday.eventDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        </span>
                        <span className="text-[10px] font-semibold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                          {bday.daysLeft === 0 ? 'Today! 🎉' : `In ${bday.daysLeft} days`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSendWish(bday.id, bday.name, 'Birthday')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                      isWished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs active:scale-95'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-emerald-500' : 'fill-white'}`} />
                    <span>{isWished ? 'Wished' : 'Wish'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Work / Joining Anniversaries */}
      {(activeTab === 'all' || activeTab === 'work_anniv') && (
        <div className="space-y-4 mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-500" />
              <span>Upcoming Work / Service Anniversaries</span>
              <span className="text-xs font-mono text-secondaryText">({filteredWorkAnniv.length})</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWorkAnniv.map((anniv) => {
              const isWished = wishedItems[anniv.id];
              return (
                <div
                  key={anniv.id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between gap-4 hover:border-blue-300 transition-all group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={anniv.avatar}
                        alt={anniv.name}
                        className="w-12 h-12 rounded-2xl object-cover ring-2 ring-blue-100 group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute -bottom-1 -right-1 text-sm">🏆</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-black text-primaryText truncate">{anniv.name}</h4>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {anniv.employeeCode}
                        </span>
                      </div>
                      <p className="text-xs text-secondaryText truncate font-medium">
                        {anniv.designation} • <strong className="text-slate-700">{anniv.department}</strong>
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] font-extrabold text-blue-700">{anniv.milestone}</span>
                        <span className="text-[10px] font-semibold bg-blue-50 text-blue-800 px-2 py-0.5 rounded-full border border-blue-200">
                          {anniv.daysLeft === 0 ? 'Today!' : `In ${anniv.daysLeft} days`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSendWish(anniv.id, anniv.name, 'Work Anniversary')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                      isWished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs active:scale-95'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isWished ? 'Cheered' : 'Cheer'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Marriage Anniversaries */}
      {(activeTab === 'all' || activeTab === 'marriage_anniv') && (
        <div className="space-y-4 mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
              <CalendarHeart className="w-4 h-4 text-rose-500" />
              <span>Upcoming Marriage Anniversaries</span>
              <span className="text-xs font-mono text-secondaryText">({filteredMarriageAnniv.length})</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMarriageAnniv.map((mAnniv) => {
              const isWished = wishedItems[mAnniv.id];
              return (
                <div
                  key={mAnniv.id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between gap-4 hover:border-rose-300 transition-all group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={mAnniv.avatar}
                        alt={mAnniv.name}
                        className="w-12 h-12 rounded-2xl object-cover ring-2 ring-rose-100 group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute -bottom-1 -right-1 text-sm">💍</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-black text-primaryText truncate">{mAnniv.name}</h4>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                          {mAnniv.employeeCode}
                        </span>
                      </div>
                      <p className="text-xs text-secondaryText truncate font-medium">
                        {mAnniv.designation} • <strong className="text-slate-700">{mAnniv.department}</strong>
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] font-bold text-rose-700">{mAnniv.milestone}</span>
                        <span className="text-[10px] font-semibold bg-rose-50 text-rose-800 px-2 py-0.5 rounded-full border border-rose-200">
                          {mAnniv.daysLeft === 0 ? 'Today! 💖' : `In ${mAnniv.daysLeft} days`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSendWish(mAnniv.id, mAnniv.name, 'Wedding Anniversary')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                      isWished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-500 hover:bg-rose-600 text-white shadow-xs active:scale-95'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-emerald-500' : 'fill-white'}`} />
                    <span>{isWished ? 'Wished' : 'Wish'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab: Employee Achievements */}
      {(activeTab === 'all' || activeTab === 'achievements') && (
        <div className="space-y-4 mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Employee Achievements & Recognitions</span>
              <span className="text-xs font-mono text-secondaryText">({filteredAchievements.length})</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAchievements.map((ach) => (
              <div
                key={ach.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/60 text-amber-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-6 h-6" />
                  </div>

                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800">
                        {ach.category.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {new Date(ach.awardDate).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h4 className="text-base font-black text-primaryText">{ach.title}</h4>
                    <p className="text-xs text-secondaryText leading-relaxed">{ach.description}</p>
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {ach.avatar && (
                      <img
                        src={ach.avatar}
                        alt={ach.employeeName}
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                    )}
                    <span className="font-extrabold text-primaryText truncate">{ach.employeeName}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600 truncate">{ach.department}</span>
                  </div>

                  <span className="text-[11px] font-bold text-slate-500 italic">
                    Awarded by: {ach.awardedBy || 'Management'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. CREATE / EDIT EVENT MODAL (FOR HR & SUPER ADMIN) */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center">
                  <PartyPopper className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-primaryText">
                    {editingEvent ? 'Edit Upcoming Event' : 'Schedule New Upcoming Event'}
                  </h3>
                  <p className="text-xs text-secondaryText">Visible to all company employees</p>
                </div>
              </div>
              <button
                onClick={() => setIsEventModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Event Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Holi Rangotsav & Cultural Celebration 2026"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-pink-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Event Category</label>
                  <select
                    value={eventForm.eventType}
                    onChange={(e: any) => setEventForm({ ...eventForm, eventType: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={eventForm.eventDate}
                    onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="text"
                    placeholder="e.g. 03:30 PM"
                    value={eventForm.startTime}
                    onChange={(e) => setEventForm({ ...eventForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Time</label>
                  <input
                    type="text"
                    placeholder="e.g. 06:30 PM"
                    value={eventForm.endTime}
                    onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Location</label>
                <input
                  type="text"
                  placeholder="e.g. Corporate Lawns & Open Cafeteria, Bengaluru HQ"
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dress Code / Theme</label>
                  <input
                    type="text"
                    placeholder="e.g. Ethnic White / Bright Festive Colors"
                    value={eventForm.dressCode}
                    onChange={(e) => setEventForm({ ...eventForm, dressCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Audience</label>
                  <select
                    value={eventForm.targetAudience}
                    onChange={(e: any) => setEventForm({ ...eventForm, targetAudience: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  >
                    <option value="all">All Employees</option>
                    <option value="branch">Branch Specific</option>
                    <option value="department">Department Specific</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Event Highlights & Details</label>
                <textarea
                  rows={3}
                  placeholder="Describe activities, snacks stalls, schedule highlights, games, etc."
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-black bg-pink-600 hover:bg-pink-700 text-white shadow-xs"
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
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-primaryText">Recognize Employee Achievement</h3>
                  <p className="text-xs text-secondaryText">Publish awards and star recognitions</p>
                </div>
              </div>
              <button
                onClick={() => setIsAchievementModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAchievement} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Employee</label>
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
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Award / Milestone Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Star Performer of Q3 or Zero Defect Quality Star"
                  value={achForm.title}
                  onChange={(e) => setAchForm({ ...achForm, title: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={achForm.category}
                    onChange={(e: any) => setAchForm({ ...achForm, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  >
                    <option value="star_performer">Star Performer</option>
                    <option value="zero_defect">Zero Defect & Quality</option>
                    <option value="innovation">Innovation & Tech</option>
                    <option value="milestone">Service Milestone</option>
                    <option value="leadership">Leadership Excellence</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Award Date</label>
                  <input
                    type="date"
                    required
                    value={achForm.awardDate}
                    onChange={(e) => setAchForm({ ...achForm, awardDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Citation / Remarks</label>
                <textarea
                  rows={3}
                  placeholder="Describe the achievement and milestones accomplished..."
                  value={achForm.description}
                  onChange={(e) => setAchForm({ ...achForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsAchievementModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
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
