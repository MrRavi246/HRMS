import { CompanyEvent, EmployeeAchievement, CelebrationItem } from '../types/hrms';
import { MASTER_EMPLOYEES } from './masterEmployees';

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
 * Computes realistic upcoming celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries)
 * from the workforce roster around the current date.
 */
export function generateUpcomingCelebrations(): {
  birthdays: CelebrationItem[];
  workAnniversaries: CelebrationItem[];
  marriageAnniversaries: CelebrationItem[];
} {
  const today = new Date();
  const currentYear = today.getFullYear();

  // Curated list of upcoming birthdays mapped across real staff
  const birthdaySeeds = [
    { empIdx: 1, birthMonth: today.getMonth(), birthDay: (today.getDate() + 1) % 28 || 1, age: 29 }, // Tomorrow!
    { empIdx: 2, birthMonth: today.getMonth(), birthDay: (today.getDate() + 4) % 28 || 4, age: 34 },
    { empIdx: 3, birthMonth: today.getMonth(), birthDay: (today.getDate() + 7) % 28 || 7, age: 27 },
    { empIdx: 4, birthMonth: (today.getMonth() + 1) % 12, birthDay: 3, age: 31 },
    { empIdx: 5, birthMonth: (today.getMonth() + 1) % 12, birthDay: 12, age: 38 },
    { empIdx: 6, birthMonth: (today.getMonth() + 1) % 12, birthDay: 19, age: 26 },
  ];

  // Curated work anniversaries
  const workSeeds = [
    { empIdx: 2, years: 3, dayOffset: 2 },
    { empIdx: 0, years: 5, dayOffset: 5 },
    { empIdx: 3, years: 2, dayOffset: 9 },
    { empIdx: 7, years: 4, dayOffset: 14 },
    { empIdx: 8, years: 1, dayOffset: 21 },
  ];

  // Curated marriage anniversaries
  const marriageSeeds = [
    { empIdx: 0, years: 12, dayOffset: 3 },
    { empIdx: 1, years: 4, dayOffset: 6 },
    { empIdx: 2, years: 7, dayOffset: 11 },
    { empIdx: 4, years: 2, dayOffset: 18 },
  ];

  const birthdays: CelebrationItem[] = birthdaySeeds.map((seed, idx) => {
    const emp = MASTER_EMPLOYEES[seed.empIdx % MASTER_EMPLOYEES.length];
    const bDate = new Date(currentYear, seed.birthMonth, seed.birthDay);
    if (bDate < today) bDate.setFullYear(currentYear + 1);
    const diff = Math.ceil((bDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    return {
      id: `bday-${emp.employee_code}-${idx}`,
      type: 'birthday' as const,
      employeeId: emp.id,
      employeeCode: emp.employee_code,
      name: emp.name,
      avatar: emp.avatar,
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      eventDate: bDate.toISOString().split('T')[0],
      daysLeft: diff,
      milestone: `Turning ${seed.age} Years`,
      ageTurned: seed.age,
      wished: false,
    };
  }).sort((a, b) => a.daysLeft - b.daysLeft);

  const workAnniversaries: CelebrationItem[] = workSeeds.map((seed, idx) => {
    const emp = MASTER_EMPLOYEES[seed.empIdx % MASTER_EMPLOYEES.length];
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + seed.dayOffset);

    return {
      id: `work-anniv-${emp.employee_code}-${idx}`,
      type: 'work_anniversary' as const,
      employeeId: emp.id,
      employeeCode: emp.employee_code,
      name: emp.name,
      avatar: emp.avatar,
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      eventDate: targetDate.toISOString().split('T')[0],
      daysLeft: seed.dayOffset,
      milestone: `${seed.years} Year${seed.years > 1 ? 's' : ''} at CMK Electro Power`,
      yearsCompleted: seed.years,
      joiningDate: emp.joining_date || `${currentYear - seed.years}-01-15`,
      wished: false,
    };
  }).sort((a, b) => a.daysLeft - b.daysLeft);

  const marriageAnniversaries: CelebrationItem[] = marriageSeeds.map((seed, idx) => {
    const emp = MASTER_EMPLOYEES[seed.empIdx % MASTER_EMPLOYEES.length];
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + seed.dayOffset);

    return {
      id: `marriage-anniv-${emp.employee_code}-${idx}`,
      type: 'marriage_anniversary' as const,
      employeeId: emp.id,
      employeeCode: emp.employee_code,
      name: emp.name,
      avatar: emp.avatar,
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      eventDate: targetDate.toISOString().split('T')[0],
      daysLeft: seed.dayOffset,
      milestone: `${seed.years}th Wedding Anniversary`,
      yearsCompleted: seed.years,
      anniversaryDate: `${currentYear - seed.years}-${String(targetDate.getMonth() + 1).padStart(2, '0')}-${String(targetDate.getDate()).padStart(2, '0')}`,
      wished: false,
    };
  }).sort((a, b) => a.daysLeft - b.daysLeft);

  return { birthdays, workAnniversaries, marriageAnniversaries };
}
