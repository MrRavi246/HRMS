import { CompanyEvent, EmployeeAchievement, CelebrationItem } from '../types/hrms';
import { MASTER_EMPLOYEES } from './masterEmployees';
import parsedEmployeesData from './parsed_employees.json';

export const INITIAL_COMPANY_EVENTS: CompanyEvent[] = [
  {
    id: 'evt-holi-2026',
    title: 'Holi Rangotsav & Cultural Fest 2026',
    description:
      'CMK Electro Power\'s grand annual festival of colors & joy! Join us for eco-friendly organic herbal gulal, live dhol percussion, traditional Gujiya & Thandai refreshments, group music, and exciting team-building games.',
    eventType: 'festival',
    eventDate: '2026-03-24',
    startTime: '03:30 PM',
    endTime: '07:00 PM',
    isAllDay: false,
    venue: 'Corporate Central Lawns & Open Cafeteria, Bengaluru HQ',
    targetAudience: 'all',
    themeColor: '#EC4899',
    organizer: 'HR & Employee Engagement Committee',
    dressCode: 'Ethnic White / Bright Traditional Colors',
    status: 'upcoming',
    rsvpCount: 88,
    isRsvpd: true,
    createdByName: 'HR Operations',
    createdAt: '2026-03-01T10:00:00Z',
  },
  {
    id: 'evt-townhall-2026',
    title: 'CMK Annual Townhall & Leadership Address',
    description:
      'Executive roadmap by the Board of Directors, unveiling FY27 engineering expansions, followed by annual employee milestone felicitation and networking banquet.',
    eventType: 'townhall',
    eventDate: '2026-10-15',
    startTime: '10:30 AM',
    endTime: '01:30 PM',
    isAllDay: false,
    venue: 'Main Auditorium & Virtual Live Stream',
    targetAudience: 'all',
    themeColor: '#3B82F6',
    organizer: 'Executive Leadership & HR Team',
    dressCode: 'Formal Corporate Business Attire',
    status: 'upcoming',
    rsvpCount: 104,
    isRsvpd: false,
    createdByName: 'Super Admin',
    createdAt: '2026-09-10T09:00:00Z',
  },
  {
    id: 'evt-safety-week-2026',
    title: 'National Safety Week & Zero-Harm Workshop',
    description:
      'Interactive crane safety drills, high-voltage electrical hazard containment workshops, and official pledge for Zero Accidents across all plants.',
    eventType: 'celebration',
    eventDate: '2026-10-02',
    startTime: '09:30 AM',
    endTime: '12:30 PM',
    isAllDay: false,
    venue: 'Manufacturing Plant 1 & 2 Safety Arena',
    targetAudience: 'all',
    themeColor: '#F59E0B',
    organizer: 'Health, Safety & Environment (HSE) Team',
    dressCode: 'Safety PPE Gear & High-Visibility Jackets',
    status: 'upcoming',
    rsvpCount: 72,
    isRsvpd: true,
    createdByName: 'HR Operations',
    createdAt: '2026-09-15T11:00:00Z',
  },
  {
    id: 'evt-cricket-league-2026',
    title: 'CMK Box Cricket League & Sports Carnival',
    description:
      'Inter-departmental box cricket championship with 8 teams battling for the CMK Champions Trophy, accompanied by badminton matches and live BBQ.',
    eventType: 'sports',
    eventDate: '2026-10-24',
    startTime: '04:00 PM',
    endTime: '09:00 PM',
    isAllDay: false,
    venue: 'Decathlon Sports Turf & Club, Bengaluru',
    targetAudience: 'all',
    themeColor: '#10B981',
    organizer: 'CMK Sports Club & People Team',
    dressCode: 'Department Team Jerseys & Sports Sneakers',
    status: 'upcoming',
    rsvpCount: 65,
    isRsvpd: false,
    createdByName: 'HR Operations',
    createdAt: '2026-09-18T14:00:00Z',
  },
  {
    id: 'evt-diwali-mela-2026',
    title: 'Grand Diwali Mela & Annual Excellence Night',
    description:
      'Illuminating festival celebration with traditional diya lighting, gift distribution, annual bonus release, star performers honoring, and royal festive feast.',
    eventType: 'festival',
    eventDate: '2026-11-08',
    startTime: '05:30 PM',
    endTime: '10:30 PM',
    isAllDay: false,
    venue: 'Grand Courtyard & Banquet Pavilion',
    targetAudience: 'all',
    themeColor: '#8B5CF6',
    organizer: 'Executive Board & HR Department',
    dressCode: 'Indian Traditional Splendor',
    status: 'upcoming',
    rsvpCount: 96,
    isRsvpd: true,
    createdByName: 'Super Admin',
    createdAt: '2026-09-20T16:00:00Z',
  },
];

export const INITIAL_ACHIEVEMENTS: EmployeeAchievement[] = [
  {
    id: 'ach-1',
    employeeId: 'emp-2002',
    employeeCode: '2002',
    employeeName: 'Niraj Yadav',
    department: 'DISPATCH',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    title: '100% On-Time Dispatch Delivery Star',
    category: 'star_performer',
    description:
      'Successfully coordinated 420+ critical heavy machinery shipments in Q3 with zero logistics delays or customer damage claims.',
    awardDate: '2026-09-22',
    badgeIcon: 'trophy',
    awardedBy: 'Ghanshyambhai Chovatiya (Director)',
    createdAt: '2026-09-22T10:00:00Z',
  },
  {
    id: 'ach-2',
    employeeId: 'emp-8',
    employeeCode: '8',
    employeeName: 'Deshani Nikunj Ashokbhai',
    department: 'PURCHASE',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    title: 'Strategic Raw Material Optimization Champion',
    category: 'innovation',
    description:
      'Renegotiated steel and copper tariff contracts saving ₹14.8 Lakhs while securing ISO-compliant raw material reserves.',
    awardDate: '2026-09-18',
    badgeIcon: 'medal',
    awardedBy: 'Management & Procurement Board',
    createdAt: '2026-09-18T12:00:00Z',
  },
  {
    id: 'ach-3',
    employeeId: 'emp-12',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
    department: 'ACCOUNT',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    title: 'Statutory Compliance & Clean Audit Award',
    category: 'zero_defect',
    description:
      'Completed zero-penalty EPFO, ESIC, and GST reconciliation for 107 staff members across 6 active branches.',
    awardDate: '2026-09-12',
    badgeIcon: 'star',
    awardedBy: 'HR & Finance Committee',
    createdAt: '2026-09-12T15:00:00Z',
  },
  {
    id: 'ach-4',
    employeeId: 'emp-admin-master',
    employeeCode: 'DIR-111',
    employeeName: 'Ghanshyambhai Chovatiya',
    department: 'MANAGEMENT',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    title: 'Enterprise Visionary & 5-Year Leadership Milestone',
    category: 'leadership',
    description:
      'Guiding CMK Electro Power from a regional plant to an enterprise powerhouse with 6 branches and automated smart manufacturing.',
    awardDate: '2026-09-01',
    badgeIcon: 'crown',
    awardedBy: 'Board of Directors & Shareholders',
    createdAt: '2026-09-01T09:00:00Z',
  },
];

/**
import parsedEmployeesData from './parsed_employees.json';

/**
 * Helper to safely extract { year, month, day } from string or Date
 * without timezone shift offsets.
 */
function parseDateParts(d: string | Date | null | undefined): { year: number; month: number; day: number } | null {
  if (!d) return null;
  if (typeof d === 'string') {
    const trimmed = d.trim();
    const match = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (match) {
      return {
        year: parseInt(match[1], 10),
        month: parseInt(match[2], 10) - 1, // 0-indexed month
        day: parseInt(match[3], 10),
      };
    }
  }
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return null;
  const iso = dt.toISOString().slice(0, 10);
  const [yStr, mStr, dStr] = iso.split('-');
  return {
    year: parseInt(yStr, 10),
    month: parseInt(mStr, 10) - 1,
    day: parseInt(dStr, 10),
  };
}

/**
 * Computes authentic upcoming celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries)
 * from genuine employee roster records according to actual joining dates and birth dates.
 */
export function generateUpcomingCelebrations(customEmployees?: any[]): {
  birthdays: CelebrationItem[];
  workAnniversaries: CelebrationItem[];
  marriageAnniversaries: CelebrationItem[];
} {
  const today = new Date();
  const currentYear = today.getFullYear();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  function getNextAnnualDate(originalDate: string | Date | null | undefined): {
    dateStr: string;
    daysLeft: number;
    yearsDiff: number;
    origYear: number;
  } | null {
    const parts = parseDateParts(originalDate);
    if (!parts) return null;

    let target = new Date(currentYear, parts.month, parts.day);
    if (target.getTime() < todayMidnight) {
      target = new Date(currentYear + 1, parts.month, parts.day);
    }

    const diffMs = target.getTime() - todayMidnight;
    const daysLeft = Math.round(diffMs / (1000 * 60 * 60 * 24));
    const yearsDiff = target.getFullYear() - parts.year;

    const y = target.getFullYear();
    const m = String(target.getMonth() + 1).padStart(2, '0');
    const d = String(target.getDate()).padStart(2, '0');

    return {
      dateStr: `${y}-${m}-${d}`,
      daysLeft,
      yearsDiff,
      origYear: parts.year,
    };
  }

  // Build employee lookup maps for fast enrichment
  const avatarMap = new Map<string, string>();
  MASTER_EMPLOYEES.forEach((m) => {
    if (m.employee_code && m.avatar) avatarMap.set(String(m.employee_code), m.avatar);
    if (m.name && m.avatar) avatarMap.set(m.name.toLowerCase().trim(), m.avatar);
  });

  // Base list of genuine staff
  const parsedMap = new Map<string, any>();
  if (Array.isArray(parsedEmployeesData)) {
    parsedEmployeesData.forEach((p: any) => {
      if (p.code) parsedMap.set(String(p.code), p);
      if (p.name) parsedMap.set(p.name.toLowerCase().trim(), p);
    });
  }

  // Combine custom employees if provided, or default to parsed roster
  const employeeSourceList: any[] = [];
  const seenCodes = new Set<string>();

  // If custom employees provided from context
  if (Array.isArray(customEmployees) && customEmployees.length > 0) {
    customEmployees.forEach((emp) => {
      const code = String(emp.employee_code || emp.employeeCode || emp.code || '');
      if (code && !seenCodes.has(code)) {
        seenCodes.add(code);
        const masterFallback = parsedMap.get(code) || parsedMap.get((emp.name || '').toLowerCase().trim());
        employeeSourceList.push({
          id: emp.id || `emp-cmk-${code}`,
          code,
          name: emp.name,
          avatar: emp.avatar || avatarMap.get(code) || masterFallback?.avatar,
          department: emp.department || masterFallback?.department || 'GENERAL',
          designation: emp.designation || masterFallback?.designation || 'Staff',
          branch: emp.branch || masterFallback?.branch || 'Head Office',
          joiningDate: emp.joining_date || emp.joiningDate || masterFallback?.joiningDate,
          birthDate: emp.birthDate || emp.dateOfBirth || masterFallback?.birthDate,
          maritalStatus: emp.maritalStatus || masterFallback?.maritalStatus,
          marriageAnniversaryDate: emp.marriageAnniversaryDate || masterFallback?.marriageAnniversaryDate,
          gender: emp.gender || masterFallback?.gender,
        });
      }
    });
  }

  // Add any from parsed roster not yet present
  if (Array.isArray(parsedEmployeesData)) {
    parsedEmployeesData.forEach((p: any) => {
      const code = String(p.code || '');
      if (code && !seenCodes.has(code)) {
        seenCodes.add(code);
        employeeSourceList.push({
          id: `emp-cmk-${code}`,
          code,
          name: p.name,
          avatar: avatarMap.get(code) || (p.gender === 'Female' ? 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80' : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'),
          department: p.department || 'GENERAL',
          designation: p.designation || 'Staff',
          branch: p.branch || 'Head Office',
          joiningDate: p.joiningDate,
          birthDate: p.birthDate,
          maritalStatus: p.maritalStatus,
          marriageAnniversaryDate: p.marriageAnniversaryDate,
          gender: p.gender,
        });
      }
    });
  }

  const birthdays: CelebrationItem[] = [];
  const workAnniversaries: CelebrationItem[] = [];
  const marriageAnniversaries: CelebrationItem[] = [];

  employeeSourceList.forEach((emp) => {
    const avatar = emp.avatar || (emp.gender === 'Female' ? 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80' : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80');

    // 1. Birthday
    if (emp.birthDate) {
      const occ = getNextAnnualDate(emp.birthDate);
      if (occ) {
        birthdays.push({
          id: `bday-${emp.code}-${occ.dateStr}`,
          type: 'birthday',
          employeeId: emp.id,
          employeeCode: emp.code,
          name: emp.name,
          avatar,
          department: emp.department,
          designation: emp.designation,
          branch: emp.branch,
          eventDate: occ.dateStr,
          daysLeft: occ.daysLeft,
          milestone: occ.yearsDiff > 0 ? `Turns ${occ.yearsDiff}` : 'Birthday',
          ageTurned: occ.yearsDiff > 0 ? occ.yearsDiff : undefined,
          wished: false,
        });
      }
    }

    // 2. Work / Joining Anniversary
    if (emp.joiningDate) {
      const occ = getNextAnnualDate(emp.joiningDate);
      if (occ) {
        const yearsCompleted = occ.yearsDiff > 0 ? occ.yearsDiff : 1;
        const jDateStr = typeof emp.joiningDate === 'string' ? emp.joiningDate.slice(0, 10) : new Date(emp.joiningDate).toISOString().slice(0, 10);
        workAnniversaries.push({
          id: `work-anniv-${emp.code}-${occ.dateStr}`,
          type: 'work_anniversary',
          employeeId: emp.id,
          employeeCode: emp.code,
          name: emp.name,
          avatar,
          department: emp.department,
          designation: emp.designation,
          branch: emp.branch,
          eventDate: occ.dateStr,
          daysLeft: occ.daysLeft,
          joiningDate: jDateStr,
          yearsCompleted,
          milestone: `${yearsCompleted} Year${yearsCompleted > 1 ? 's' : ''} at CMK Electro Power`,
          wished: false,
        });
      }
    }

    // 3. Marriage Anniversary
    if (emp.marriageAnniversaryDate) {
      const occ = getNextAnnualDate(emp.marriageAnniversaryDate);
      if (occ) {
        marriageAnniversaries.push({
          id: `marriage-anniv-${emp.code}-${occ.dateStr}`,
          type: 'marriage_anniversary',
          employeeId: emp.id,
          employeeCode: emp.code,
          name: emp.name,
          avatar,
          department: emp.department,
          designation: emp.designation,
          branch: emp.branch,
          eventDate: occ.dateStr,
          daysLeft: occ.daysLeft,
          milestone: occ.yearsDiff > 0 ? `${occ.yearsDiff}th Wedding Anniversary` : 'Marriage Anniversary',
          yearsCompleted: occ.yearsDiff > 0 ? occ.yearsDiff : undefined,
          anniversaryDate: typeof emp.marriageAnniversaryDate === 'string' ? emp.marriageAnniversaryDate.slice(0, 10) : new Date(emp.marriageAnniversaryDate).toISOString().slice(0, 10),
          wished: false,
        });
      }
    }
  });

  // Sort chronologically by days left ascending
  birthdays.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  workAnniversaries.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  marriageAnniversaries.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));

  return { birthdays, workAnniversaries, marriageAnniversaries };
}
