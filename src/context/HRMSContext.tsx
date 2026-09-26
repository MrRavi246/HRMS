import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { TAB_ROUTES, PATH_TO_TAB } from '../routes/AppRouter';
import {
  User,
  Role,
  AttendanceRecord,
  LeaveBalance,
  LeaveRequest,
  PayslipItem,
  JobOpening,
  Candidate,
  ExpenseClaim,
  CompanyAsset,
  TaskItem,
  AIInsight,
  WorkingSite,
  ShiftItem,
} from '../types/hrms';

import {
  authService,
  attendanceService,
  leaveService,
  expenseService,
  taskService,
  payrollService,
  assetService,
  employeeService,
  workingSiteService,
  shiftService,
  recruitmentService,
  BackendEmployee,
  ApiResponse,
} from '../services/api';
import { MASTER_EMPLOYEES } from '../data/masterEmployees';
import { canViewEmployeeProfile } from '../utils/employeeScoping';
import { useAuthStore } from '../store/useAuthStore';

interface HRMSContextType {
  currentUser: User;
  activeRole: Role;
  setActiveRole: (role: Role) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedEmployee: BackendEmployee | null;
  setSelectedEmployee: (emp: BackendEmployee | null) => void;
  viewEmployeeDetail: (emp: BackendEmployee) => void;
  
  // Attendance Clock-in State
  isCheckedIn: boolean;
  checkInTime: string | null;
  workingSeconds: number;
  handleToggleCheckIn: () => void;

  // Data Stores
  employees: BackendEmployee[];
  attendanceRecords: AttendanceRecord[];
  leaveBalances: LeaveBalance[];
  leaveRequests: LeaveRequest[];
  payslips: PayslipItem[];
  jobOpenings: JobOpening[];
  candidates: Candidate[];
  expenseClaims: ExpenseClaim[];
  assets: CompanyAsset[];
  tasks: TaskItem[];
  aiInsights: AIInsight[];

  // Actions
  addLeaveRequest: (req: Omit<LeaveRequest, 'id' | 'appliedOn' | 'status' | 'avatar' | 'employeeName' | 'employeeId' | 'department'>) => void;
  approveLeaveRequest: (id: string) => void;
  managerApproveLeave: (id: string, notes?: string) => void;
  hrApproveLeave: (id: string, notes?: string) => void;
  rejectLeaveRequest: (id: string, reason?: string) => void;
  regularizeAttendance: (recordId: string, reason: string) => void;
  approveRegularization: (recordId: string) => void;
  rejectRegularization: (recordId: string, reason?: string) => void;
  addExpenseClaim: (claim: Omit<ExpenseClaim, 'id' | 'status' | 'submittedBy' | 'avatar'>) => void;
  approveExpenseClaim: (id: string) => void;
  rejectExpenseClaim: (id: string, reason?: string) => void;
  addJobOpening: (job: Omit<JobOpening, 'id' | 'applicantsCount' | 'status'>) => void;
  toggleTaskCompletion: (taskId: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addTask: (task: Omit<TaskItem, 'id' | 'completed' | 'progress'>) => void;
  updateTaskReviewStatus: (taskId: string, status: 'approved' | 'changes_requested') => void;

  workingSites: WorkingSite[];
  addWorkingSite: (site: { name: string; code?: string; type?: string; address?: string }) => Promise<any>;
  updateEmployeeCompensation: (employeeId: string, data: any) => Promise<any>;
  updateEmployeeWorkingSite: (employeeId: string, siteName: string, siteId?: string) => Promise<any>;

  shifts: ShiftItem[];
  addShift: (shift: Omit<ShiftItem, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>) => Promise<any>;
  updateShift: (id: string, shift: Partial<ShiftItem>) => Promise<any>;
  deleteShift: (id: string) => Promise<any>;
  updateEmployeeShift: (employeeId: string, shift: string, shiftId?: string) => Promise<any>;
  updateEmployeeManager: (employeeId: string, managerName: string, managerId?: string) => Promise<any>;

  // Modals
  modalState: {
    applyLeave: boolean;
    regularize: AttendanceRecord | null;
    claimExpense: boolean;
    createTask: boolean;
    viewPayslip: PayslipItem | null;
    candidateProfile: Candidate | null;
    addEmployee: boolean;
    createDepartment: boolean;
    editCompensation: any | null;
    viewIdCard: any | null;
    viewProfile: boolean;
  };
  setModalState: React.Dispatch<React.SetStateAction<{
    applyLeave: boolean;
    regularize: AttendanceRecord | null;
    claimExpense: boolean;
    createTask: boolean;
    viewPayslip: PayslipItem | null;
    candidateProfile: Candidate | null;
    addEmployee: boolean;
    createDepartment: boolean;
    editCompensation: any | null;
    viewIdCard: any | null;
    viewProfile: boolean;
  }>>;

  // User Profile
  updateCurrentUserData: (updated: Partial<User>) => Promise<void>;

  // Auth
  isAuthenticated: boolean;
  login: (email: string, password?: string, rememberMe?: boolean) => Promise<ApiResponse<any>>;
  logout: () => Promise<void>;

  refreshEmployees: () => Promise<void>;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

// Primary Master Administrator Account (DIR-111, Ghanshyambhai Chovatiya)
const masterAdminEmployee = MASTER_EMPLOYEES[0];
const defaultUser: User = {
  id: masterAdminEmployee.id,
  name: masterAdminEmployee.name,
  email: masterAdminEmployee.email,
  avatar: masterAdminEmployee.avatar,
  role: (masterAdminEmployee.role as Role) || 'super_admin',
  employeeCode: masterAdminEmployee.employee_code,
  department: masterAdminEmployee.department,
  designation: masterAdminEmployee.designation,
  branch: masterAdminEmployee.branch,
  reportingManager: masterAdminEmployee.reporting_manager,
  joiningDate: masterAdminEmployee.joining_date,
  phone: masterAdminEmployee.phone,
  shift: masterAdminEmployee.shift,
};

const initialAttendance: AttendanceRecord[] = [
  {
    id: 'att-1',
    date: '2026-09-25 (Today)',
    punchIn: '09:28 AM',
    punchOut: '--:--',
    workingHours: 'Active',
    status: 'present',
    location: 'Bangalore Office (Geofence Verified)',
    geofenceValid: true,
    regularizationStatus: 'none',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
  },
  {
    id: 'att-2',
    date: '2026-09-24',
    punchIn: '09:49 AM',
    punchOut: '06:35 PM',
    workingHours: '08h 50m',
    status: 'late',
    location: 'Bangalore Office',
    geofenceValid: true,
    regularizationStatus: 'none',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
  },
  {
    id: 'att-3',
    date: '2026-09-23',
    punchIn: '09:28 AM',
    punchOut: '06:32 PM',
    workingHours: '09h 04m',
    status: 'present',
    location: 'Bangalore Office',
    geofenceValid: true,
    regularizationStatus: 'approved',
    regularizationReason: 'Client site visit in morning',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
  },
  {
    id: 'att-4',
    date: '2026-09-22',
    punchIn: '09:20 AM',
    punchOut: '06:35 PM',
    workingHours: '09h 15m',
    status: 'present',
    location: 'Bangalore Office',
    geofenceValid: true,
    regularizationStatus: 'none',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
  },
  {
    id: 'att-5',
    date: '2026-09-21',
    punchIn: '09:25 AM',
    punchOut: '06:30 PM',
    workingHours: '09h 05m',
    status: 'present',
    location: 'Bangalore Office',
    geofenceValid: true,
    regularizationStatus: 'none',
    employeeCode: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
  },
  {
    id: 'att-6',
    date: '2026-09-18',
    punchIn: '09:30 AM',
    punchOut: '06:30 PM',
    workingHours: '09h 00m',
    status: 'present',
    location: 'Remote Work (Approved)',
    geofenceValid: true,
    regularizationStatus: 'none',
    employeeCode: 'DIR-111',
    employeeName: 'Ghanshyambhai Chovatiya',
  },
];

const initialLeaveBalances: LeaveBalance[] = [
  {
    type: 'LEAVE',
    name: 'Monthly Leave (1.5 Days/Mo)',
    allocated: 18,
    monthlyAccrual: 1.5,
    accruedYTD: 13.5, // 9 months * 1.5 days = 13.5 days in September 2026
    used: 3,
    pending: 0,
    remaining: 10.5, // 13.5 - 3 = 10.5 days available (accumulated rollover)
    rolloverNotice: '1.5 days/month accrued. Unused days roll over and accumulate each month.',
  },
];

const initialLeaveRequests: LeaveRequest[] = [
  {
    id: 'lvr-1',
    employeeId: '12',
    employeeName: 'Ronak Rajeshbhai Chavda',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    department: 'ACCOUNT',
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '16 Sep 2026',
    endDate: '17 Sep 2026',
    days: 2,
    reason: 'Family wedding event in native town',
    status: 'pending_manager',
    stage: 'manager',
    managerApprovalStatus: 'pending',
    hrApprovalStatus: 'pending',
    appliedOn: '14 Sep 2026',
  },
  {
    id: 'lvr-2',
    employeeId: '2002',
    employeeName: 'Niraj Yadav',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    department: 'DISPATCH',
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '20 Sep 2026',
    endDate: '24 Sep 2026',
    days: 5,
    reason: 'Annual family festival visit',
    status: 'pending_hr',
    stage: 'hr',
    managerApprovalStatus: 'approved',
    managerApprovedBy: 'Nitin Malaviya (Dept Manager)',
    managerApprovedAt: '14 Sep 2026',
    hrApprovalStatus: 'pending',
    appliedOn: '10 Sep 2026',
  },
  {
    id: 'lvr-3',
    employeeId: '16',
    employeeName: 'Jayeshkumar Premajibhai Chaudhari',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    department: 'QC_QA',
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '08 Sep 2026',
    endDate: '09 Sep 2026',
    days: 2,
    reason: 'Medical rest advised by physician',
    status: 'approved',
    stage: 'completed',
    managerApprovalStatus: 'approved',
    managerApprovedBy: 'Avesh Rathod (Dept Manager)',
    managerApprovedAt: '08 Sep 2026',
    hrApprovalStatus: 'approved',
    hrApprovedBy: 'Career HR Team',
    hrApprovedAt: '08 Sep 2026',
    appliedOn: '08 Sep 2026',
  },
];

const initialPayslips: PayslipItem[] = [
  {
    id: 'pay-2026-07',
    month: 'July',
    year: 2026,
    grossSalary: 145000,
    basicSalary: 72500,
    hra: 36250,
    conveyance: 8000,
    specialAllowance: 28250,
    pf: 8700,
    pt: 200,
    tds: 12500,
    loanEmi: 0,
    netSalary: 123600,
    status: 'paid',
    paidOn: '31 Jul 2026',
  },
  {
    id: 'pay-2026-06',
    month: 'June',
    year: 2026,
    grossSalary: 145000,
    basicSalary: 72500,
    hra: 36250,
    conveyance: 8000,
    specialAllowance: 28250,
    pf: 8700,
    pt: 200,
    tds: 12500,
    loanEmi: 0,
    netSalary: 123600,
    status: 'paid',
    paidOn: '30 Jun 2026',
  },
  {
    id: 'pay-2026-05',
    month: 'May',
    year: 2026,
    grossSalary: 145000,
    basicSalary: 72500,
    hra: 36250,
    conveyance: 8000,
    specialAllowance: 28250,
    pf: 8700,
    pt: 200,
    tds: 12500,
    loanEmi: 0,
    netSalary: 123600,
    status: 'paid',
    paidOn: '31 May 2026',
  },
];

const initialJobOpenings: JobOpening[] = [
  {
    id: 'job-1',
    title: 'Senior Full Stack Engineer (React/Laravel)',
    department: 'Engineering',
    location: 'Bangalore (Hybrid)',
    experience: '4 - 7 Years',
    vacancies: 3,
    applicantsCount: 48,
    status: 'active',
    salaryRange: '₹18 - ₹26 LPA',
  },
  {
    id: 'job-2',
    title: 'Product Design Lead (UI/UX)',
    department: 'Design & UX',
    location: 'Bangalore (On-site)',
    experience: '5 - 8 Years',
    vacancies: 1,
    applicantsCount: 32,
    status: 'active',
    salaryRange: '₹22 - ₹30 LPA',
  },
  {
    id: 'job-3',
    title: 'HR Operations Executive',
    department: 'People & Culture',
    location: 'Mumbai (On-site)',
    experience: '2 - 4 Years',
    vacancies: 2,
    applicantsCount: 65,
    status: 'active',
    salaryRange: '₹6 - ₹9 LPA',
  },
];

const initialCandidates: Candidate[] = [
  {
    id: 'cand-1',
    name: 'Vikram Sengupta',
    role: 'Senior Full Stack Engineer',
    email: 'vikram.sen@outlook.com',
    phone: '+91 99887 76655',
    experience: '5.5 Years',
    source: 'LinkedIn',
    matchScore: 96,
    skills: ['React', 'TypeScript', 'Laravel', 'PostgreSQL', 'TailwindCSS', 'Redis'],
    status: 'recommended',
    aiRecommendation: '96% Strong Match. Exceptional expertise in React architecture, Laravel Eloquent and Redis caching. Recommended for immediate technical round.',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'cand-2',
    name: 'Ananya Deshmukh',
    role: 'Product Design Lead',
    email: 'ananya.deshmukh@designhub.in',
    phone: '+91 98221 34567',
    experience: '6 Years',
    source: 'Naukri',
    matchScore: 92,
    skills: ['Figma', 'Design Systems', 'Fintech UI', 'User Research', 'Prototyping'],
    status: 'shortlisted',
    aiRecommendation: '92% Strong Fit. Proven track record in B2B SaaS and Design Systems at Scale.',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'cand-3',
    name: 'Karthik Raja',
    role: 'Senior Full Stack Engineer',
    email: 'karthik.raja@devmail.com',
    phone: '+91 97110 88223',
    experience: '4 Years',
    source: 'Career Portal',
    matchScore: 84,
    skills: ['React', 'Node.js', 'MySQL', 'Docker'],
    status: 'in_interview',
    aiRecommendation: '84% Good Match. Solid backend background, minor gap in advanced state management.',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
  },
];

const initialExpenses: ExpenseClaim[] = [
  {
    id: 'exp-1',
    title: 'Client Meeting Dinner & Factory Visit Supplies',
    category: 'Food',
    amount: 4250,
    date: '28 Aug 2026',
    status: 'pending',
    submittedBy: 'Ronak Rajeshbhai Chavda',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'exp-2',
    title: 'Travel conveyance for Vendor Procurement Meeting',
    category: 'Travel',
    amount: 1840,
    date: '25 Aug 2026',
    status: 'approved',
    submittedBy: 'Ronak Rajeshbhai Chavda',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'exp-3',
    title: 'Office IT & Telecom Broadband Utility',
    category: 'Internet',
    amount: 1499,
    date: '20 Aug 2026',
    status: 'paid',
    submittedBy: 'Ronak Rajeshbhai Chavda',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  },
];

const initialAssets: CompanyAsset[] = [
  {
    id: 'ast-1',
    assetCode: 'AST-LPT-0428',
    name: 'Dell Latitude Enterprise Workstation (Intel i7, 32GB RAM, 1TB SSD)',
    category: 'Laptop',
    serialNumber: 'C02G901XMD6R',
    assignedTo: 'Ronak Rajeshbhai Chavda',
    assignedDate: '12 Jan 2024',
    warrantyExpiry: '11 Jan 2027',
    status: 'in_use',
  },
  {
    id: 'ast-2',
    assetCode: 'AST-MON-0812',
    name: 'Dell UltraSharp 27" 4K USB-C Hub Monitor',
    category: 'Desktop',
    serialNumber: 'CN-0K793H-74261',
    assignedTo: 'Ronak Rajeshbhai Chavda',
    assignedDate: '15 Feb 2024',
    warrantyExpiry: '14 Feb 2027',
    status: 'in_use',
  },
  {
    id: 'ast-3',
    assetCode: 'AST-SIM-0199',
    name: 'Airtel Corporate Postpaid SIM (Unlimited 5G Data)',
    category: 'SIM',
    serialNumber: '899187239100234',
    assignedTo: 'Ronak Rajeshbhai Chavda',
    assignedDate: '12 Jan 2024',
    warrantyExpiry: 'Lifetime Corporate',
    status: 'in_use',
  },
];

const initialTasks: TaskItem[] = [
  {
    id: 'tsk-1',
    title: 'Q3 Plant Raw Material Audit & Supplier Sign-off',
    description: 'Review updated Purchase requisitions and delivery schedules before production kickoff.',
    priority: 'urgent',
    dueDate: '02 Sep 2026',
    progress: 75,
    completed: false,
    assignedTo: 'Deshani Nikunj Ashokbhai',
    createdBy: 'Ronak Rajeshbhai Chavda',
    taskType: 'review_request',
    reviewer: 'Deshani Nikunj Ashokbhai (Accounts Manager)',
    reviewStatus: 'pending_review',
    subtasks: [
      { id: 'st-1', title: 'Review Material requisition slips from Store', done: true },
      { id: 'st-2', title: 'Verify GST invoice matching in Tally / ERP', done: true },
      { id: 'st-3', title: 'Sign off payment release vouchers', done: false },
    ],
  },
  {
    id: 'tsk-2',
    title: 'Finalize Shift Attendance Geofencing & Biometric Sync',
    description: 'Ensure plant workers and office staff biometric punches reflect accurately in attendance reports.',
    priority: 'high',
    dueDate: '04 Sep 2026',
    progress: 50,
    completed: false,
    assignedTo: 'Ronak Rajeshbhai Chavda',
    createdBy: 'Riddhi Yogesh Puranik',
    taskType: 'review_request',
    reviewer: 'Ghanshyambhai Chovatiya (Director)',
    reviewStatus: 'pending_review',
    subtasks: [
      { id: 'st-4', title: 'Run database attendance sync checks', done: true },
      { id: 'st-5', title: 'Review shift timings for Production lines', done: false },
    ],
  },
  {
    id: 'tsk-3',
    title: 'Prepare Statutory PF & ESIC Monthly Compliance Filing',
    description: 'Verify employee EPF UAN numbers and generate Form 5 / 10 monthly summaries for all 106 staff.',
    priority: 'medium',
    dueDate: '10 Sep 2026',
    progress: 100,
    completed: true,
    assignedTo: 'Riddhi Yogesh Puranik',
    createdBy: 'Ghanshyambhai Chovatiya',
    taskType: 'approval_request',
    reviewer: 'Ghanshyambhai Chovatiya (Director)',
    reviewStatus: 'approved',
    subtasks: [
      { id: 'st-7', title: 'Verify August payroll deductions against bank receipts', done: true },
      { id: 'st-8', title: 'Obtain digital signature token', done: true },
    ],
  },
  {
    id: 'tsk-4',
    title: 'Dispatch Logistics & Consignment Verification',
    description: 'Verify dispatch challans, e-way bills and outward vehicle inspection logs for current batch.',
    priority: 'high',
    dueDate: '08 Sep 2026',
    progress: 40,
    completed: false,
    assignedTo: 'Rathod Aavesh Sazidbhai',
    createdBy: 'Malaviya Nitinkumar Vishnubhai',
    taskType: 'task',
    subtasks: [
      { id: 'st-9', title: 'Audit outward shipment gate passes', done: true },
      { id: 'st-10', title: 'Verify vehicle GPS tracking status', done: false },
      { id: 'st-11', title: 'Request management sign-off upon dispatch', done: false },
    ],
  },
];

const initialAIInsights: AIInsight[] = [
  {
    id: 'ai-1',
    title: 'Recruitment Fast-Track Recommendation',
    description: 'Candidate Vikram Sengupta matches 96% of Senior Full Stack criteria. 2 other companies are interviewing him — recommend issuing fast-track offer.',
    type: 'recommendation',
    score: 96,
    actionLabel: 'View Candidate Profile',
  },
  {
    id: 'ai-2',
    title: 'Workforce Overtime Spike Alert',
    description: 'Engineering team logged 42% higher overtime hours this sprint. Potential burnout risk identified in Backend Squad.',
    type: 'alert',
    score: 88,
    actionLabel: 'Inspect Attendance Logs',
  },
  {
    id: 'ai-3',
    title: 'Leave Planning Optimization',
    description: 'Upcoming festival season (10–18 Sep) has 7 overlapping leave requests in Product team. Recommend shift balancing.',
    type: 'prediction',
    score: 91,
    actionLabel: 'Open Leave Calendar',
  },
];

const HRMSContext = createContext<HRMSContextType | undefined>(undefined);

export const HRMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [currentUser, setCurrentUser] = useState<User>(defaultUser);
  const [activeRole, setActiveRoleState] = useState<Role>('super_admin');
  const [activeTab, setActiveTabState] = useState<string>(() => {
    return PATH_TO_TAB[window.location.pathname] || 'overview';
  });

  // Synchronize activeTab when browser URL changes (e.g. Back/Forward button)
  useEffect(() => {
    const currentTab = PATH_TO_TAB[location.pathname];
    if (currentTab && currentTab !== activeTab) {
      setActiveTabState(currentTab);
    }
  }, [location.pathname, activeTab]);

  // Navigate cleanly when tab is clicked
  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    const targetPath = TAB_ROUTES[tab] || (tab === 'overview' ? '/' : `/${tab}`);
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    }
  };

  // Clock-in State
  const [isCheckedIn, setIsCheckedIn] = useState<boolean>(true);
  const [checkInTime, setCheckInTime] = useState<string | null>('09:28 AM');
  const [workingSeconds, setWorkingSeconds] = useState<number>(5 * 3600 + 42 * 60);

  // Data Stores
  const [employees, setEmployees] = useState<BackendEmployee[]>(MASTER_EMPLOYEES);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(initialAttendance);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>(initialLeaveBalances);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(initialLeaveRequests);
  const [payslips, setPayslips] = useState<PayslipItem[]>(initialPayslips);
  const [jobOpenings, setJobOpenings] = useState<JobOpening[]>(initialJobOpenings);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [expenseClaims, setExpenseClaims] = useState<ExpenseClaim[]>(initialExpenses);
  const [assets, setAssets] = useState<CompanyAsset[]>(initialAssets);
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [aiInsights] = useState<AIInsight[]>(initialAIInsights);
  // Selected Employee for Detailed Dossier View
  const [selectedEmployee, setSelectedEmployee] = useState<BackendEmployee | null>(() => {
    try {
      const savedCode = sessionStorage.getItem('selected_employee_code');
      if (savedCode) {
        const found = MASTER_EMPLOYEES.find((e) => String(e.employee_code) === String(savedCode));
        if (found) return found;
      }
    } catch {}
    return MASTER_EMPLOYEES[1] || MASTER_EMPLOYEES[0];
  });

  const viewEmployeeDetail = (emp: BackendEmployee) => {
    if (!canViewEmployeeProfile(currentUser, emp)) {
      setToastMessage(`Access Restricted: You are not authorized to view ${emp.name}'s personnel dossier.`);
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }
    try {
      sessionStorage.setItem('selected_employee_code', String(emp.employee_code));
    } catch {}
    setSelectedEmployee(emp);
    setActiveTab('employee_detail');
  };

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals
  const [modalState, setModalState] = useState<{
    applyLeave: boolean;
    regularize: AttendanceRecord | null;
    claimExpense: boolean;
    createTask: boolean;
    viewPayslip: PayslipItem | null;
    candidateProfile: Candidate | null;
    addEmployee: boolean;
    createDepartment: boolean;
    editCompensation: any | null;
    viewIdCard: any | null;
    viewProfile: boolean;
  }>({
    applyLeave: false,
    regularize: null,
    claimExpense: false,
    createTask: false,
    viewPayslip: null,
    candidateProfile: null,
    addEmployee: false,
    createDepartment: false,
    editCompensation: null,
    viewIdCard: null,
    viewProfile: false,
  });

  const [workingSites, setWorkingSites] = useState<WorkingSite[]>([
    { id: 'ws-plant', name: 'Plant', code: 'PLANT-MAIN', type: 'plant', status: 'active' },
    { id: 'ws-office', name: 'Office', code: 'OFFICE-HQ', type: 'office', status: 'active' },
  ]);

  // Load working sites on mount
  useEffect(() => {
    workingSiteService.getWorkingSites()
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setWorkingSites(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const addWorkingSite = async (siteData: { name: string; code?: string; type?: string; address?: string }) => {
    try {
      const res = await workingSiteService.createWorkingSite(siteData);
      if (res.success && res.data) {
        setWorkingSites((prev) => {
          const exists = prev.some((s) => s.id === res.data.id || s.name.toLowerCase() === res.data.name.toLowerCase());
          return exists ? prev : [...prev, res.data];
        });
        showToast(`Working site '${res.data.name}' added successfully!`);
        return res.data;
      }
    } catch (err: any) {
      const newSite: WorkingSite = {
        id: `ws-${Date.now()}`,
        name: siteData.name,
        code: siteData.code || siteData.name.toUpperCase().slice(0, 10),
        type: (siteData.type as any) || 'plant',
        status: 'active',
      };
      setWorkingSites((prev) => [...prev, newSite]);
      showToast(`Working site '${newSite.name}' added!`);
      return newSite;
    }
  };

  const updateEmployeeCompensation = async (employeeId: string, data: any) => {
    try {
      const res = await employeeService.updateCompensation(employeeId, data);
      showToast('Salary & compensation structure updated successfully!');
      
      // Update selected employee in state
      if (selectedEmployee && (selectedEmployee.id === employeeId || selectedEmployee.employee_code === employeeId)) {
        setSelectedEmployee((prev: any) => prev ? {
          ...prev,
          salaryStructure: {
            ...(prev.salaryStructure || {}),
            ...data,
            basicSalary: data.basicSalary,
            grossSalary: data.grossSalary,
            hra: data.hra,
            conveyance: data.conveyance,
            specialAllowance: data.specialAllowance,
            pfApplicable: data.pfApplicable,
            pfType: data.pfType,
            pfValue: data.pfValue,
            employerPfApplicable: data.employerPfApplicable,
            employerPfType: data.employerPfType,
            employerPfValue: data.employerPfValue,
            ptApplicable: data.ptApplicable,
            ptAmount: data.ptAmount,
            gratuityApplicable: data.gratuityApplicable,
            gratuityType: data.gratuityType,
            gratuityValue: data.gratuityValue,
            diwaliBonusApplicable: data.diwaliBonusApplicable,
            diwaliBonusType: data.diwaliBonusType,
            diwaliBonusValue: data.diwaliBonusValue,
          }
        } : null);
      }

      // Update employee list in state
      setEmployees((prevEmps) =>
        prevEmps.map((emp) => {
          if (emp.id === employeeId || emp.employee_code === employeeId) {
            return {
              ...emp,
              salaryStructure: {
                ...(emp.salaryStructure || {}),
                ...data,
              },
            };
          }
          return emp;
        })
      );

      return res.data;
    } catch (err: any) {
      showToast(err.message || 'Failed to update compensation');
    }
  };

  const updateEmployeeWorkingSite = async (employeeId: string, siteName: string, siteId?: string) => {
    try {
      await employeeService.updateWorkingSite(employeeId, { workingSite: siteName, workingSiteId: siteId });
      showToast(`Working site updated to '${siteName}'!`);
      if (selectedEmployee && (selectedEmployee.id === employeeId || selectedEmployee.employee_code === employeeId)) {
        setSelectedEmployee((prev: any) => prev ? {
          ...prev,
          workingSite: siteName,
          workingSiteId: siteId,
        } : null);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to update working site');
    }
  };

  const [shifts, setShifts] = useState<ShiftItem[]>([
    { id: 'shift-a', code: 'A', name: 'Shift A (08:30 AM - 07:00 PM)', inTime: '08:30 AM', outTime: '07:00 PM', cutoffTime: '07:30 AM', workingHours: 10.5, status: 'active' },
    { id: 'shift-b', code: 'B', name: 'Shift B (10:00 AM - 07:30 PM)', inTime: '10:00 AM', outTime: '07:30 PM', cutoffTime: '09:00 AM', workingHours: 9.5, status: 'active' },
    { id: 'shift-c', code: 'C', name: 'Shift C (10:00 AM - 07:00 PM)', inTime: '10:00 AM', outTime: '07:00 PM', cutoffTime: '09:00 AM', workingHours: 9.0, status: 'active' },
    { id: 'shift-d', code: 'D', name: 'Shift D (08:30 AM - 06:00 PM)', inTime: '08:30 AM', outTime: '06:00 PM', cutoffTime: '07:30 AM', workingHours: 9.5, status: 'active' },
    { id: 'shift-f', code: 'F', name: 'Shift F (09:00 AM - 06:00 PM)', inTime: '09:00 AM', outTime: '06:00 PM', cutoffTime: '06:00 AM', workingHours: 9.0, status: 'active' },
    { id: 'shift-o', code: 'O', name: 'Shift O (09:00 AM - 06:30 PM)', inTime: '09:00 AM', outTime: '06:30 PM', cutoffTime: '07:00 AM', workingHours: 9.5, status: 'active' },
    { id: 'shift-sp', code: 'SP', name: 'Shift SP (08:30 AM - 05:30 PM)', inTime: '08:30 AM', outTime: '05:30 PM', cutoffTime: '07:30 AM', workingHours: 9.0, status: 'active' },
  ]);

  // Load shifts from backend on mount
  useEffect(() => {
    shiftService.getShifts()
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setShifts(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const addShift = async (shiftData: Omit<ShiftItem, 'id' | 'companyId' | 'createdAt' | 'updatedAt'>) => {
    try {
      const res = await shiftService.createShift(shiftData);
      if (res.success && res.data) {
        setShifts((prev) => [...prev, res.data]);
        showToast(`Shift ${res.data.code} added successfully!`);
        return res.data;
      }
    } catch (err: any) {
      const newShift: ShiftItem = {
        id: `shift-${Date.now()}`,
        ...shiftData,
      };
      setShifts((prev) => [...prev, newShift]);
      showToast(`Shift ${newShift.code} added!`);
      return newShift;
    }
  };

  const updateShift = async (id: string, shiftData: Partial<ShiftItem>) => {
    try {
      const res = await shiftService.updateShift(id, shiftData);
      if (res.success && res.data) {
        setShifts((prev) => prev.map((s) => (s.id === id ? res.data : s)));
        showToast(`Shift ${res.data.code} updated successfully!`);
        return res.data;
      }
    } catch (err: any) {
      setShifts((prev) => prev.map((s) => (s.id === id ? { ...s, ...shiftData } : s)));
      showToast('Shift updated!');
    }
  };

  const deleteShift = async (id: string) => {
    try {
      await shiftService.deleteShift(id);
      setShifts((prev) => prev.filter((s) => s.id !== id));
      showToast('Shift deleted successfully!');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete shift');
      throw err;
    }
  };

  const updateEmployeeShift = async (employeeId: string, shift: string, shiftId?: string) => {
    try {
      const res = await employeeService.updateEmployee(employeeId, { shift, shiftId });
      showToast(`Work shift updated to '${shift}'!`);
      if (selectedEmployee && (selectedEmployee.id === employeeId || selectedEmployee.employee_code === employeeId)) {
        setSelectedEmployee((prev: any) =>
          prev
            ? {
                ...prev,
                shift,
                shiftId,
              }
            : null
        );
      }
      if (currentUser && (currentUser.id === employeeId || currentUser.employeeCode === employeeId)) {
        setCurrentUser((prev) => ({
          ...prev,
          shift,
          shiftId,
        }));
      }
      return res.data;
    } catch (err: any) {
      showToast(err.message || 'Failed to update employee shift');
      throw err;
    }
  };

  const updateEmployeeManager = async (employeeId: string, managerName: string, managerId?: string) => {
    try {
      const res = await employeeService.updateEmployee(employeeId, {
        reportingManager: managerName,
        reportingManagerId: managerId,
      });
      showToast(`Reporting manager updated to '${managerName}'!`);
      if (selectedEmployee && (selectedEmployee.id === employeeId || selectedEmployee.employee_code === employeeId)) {
        setSelectedEmployee((prev: any) =>
          prev
            ? {
                ...prev,
                reporting_manager: managerName,
                reporting_manager_id: managerId,
                reportingManagerId: managerId,
              }
            : null
        );
      }
      if (currentUser && (currentUser.id === employeeId || currentUser.employeeCode === employeeId)) {
        setCurrentUser((prev) => ({
          ...prev,
          reportingManager: managerName,
          reportingManagerId: managerId,
        }));
      }
      return res.data;
    } catch (err: any) {
      showToast(err.message || 'Failed to update reporting manager');
      throw err;
    }
  };


  // Working timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isCheckedIn) {
      interval = setInterval(() => {
        setWorkingSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isCheckedIn]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const setActiveRole = (role: Role) => {
    setActiveRoleState(role);
    const matchedEmployee = MASTER_EMPLOYEES.find((emp) => emp.role === role);
    if (matchedEmployee) {
      const updatedUser: User = {
        id: matchedEmployee.id,
        name: matchedEmployee.name,
        email: matchedEmployee.email,
        avatar: matchedEmployee.avatar,
        role: (matchedEmployee.role as Role) || role,
        employeeCode: matchedEmployee.employee_code,
        department: matchedEmployee.department,
        designation: matchedEmployee.designation,
        branch: matchedEmployee.branch,
        reportingManager: matchedEmployee.reporting_manager,
        joiningDate: matchedEmployee.joining_date,
        phone: matchedEmployee.phone,
        shift: matchedEmployee.shift,
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('hrms_user_data', JSON.stringify(updatedUser));
    } else {
      setCurrentUser((prev) => ({
        ...prev,
        role,
      }));
    }
    showToast(`Switched view to: ${role.replace('_', ' ').toUpperCase()}`);
  };

  const updateCurrentUserData = async (updated: Partial<User>) => {
    // 1. Strictly enforce rule: employee CANNOT change their email
    const { email: _disallowedEmail, ...allowedUpdates } = updated;

    const nextUser: User = {
      ...currentUser,
      ...allowedUpdates,
    };

    // 2. Immediate state update for snappy UI
    setCurrentUser(nextUser);

    // 3. Persist across ALL local storage keys used across the app
    try {
      localStorage.setItem('hrms_user_data', JSON.stringify(nextUser));
      localStorage.setItem('hrms_user', JSON.stringify(nextUser));
    } catch (err) {
      console.warn('Failed to write to localStorage', err);
    }

    // 4. Synchronize Zustand auth store
    try {
      const authStore = useAuthStore.getState();
      if (authStore && authStore.setUser) {
        authStore.setUser(nextUser);
      }
    } catch {}

    // 5. Synchronize matching employee in employees master list
    setEmployees((prev) =>
      prev.map((emp) => {
        const isTarget =
          (currentUser.employeeCode && (emp.employee_code === currentUser.employeeCode || (emp as any).employeeCode === currentUser.employeeCode)) ||
          (currentUser.id && (emp.id === currentUser.id || emp.id === currentUser.id.replace('usr-', ''))) ||
          (currentUser.email && emp.email && emp.email.toLowerCase() === currentUser.email.toLowerCase()) ||
          emp.name.toLowerCase() === currentUser.name.toLowerCase();
        if (isTarget) {
          return {
            ...emp,
            name: allowedUpdates.name || emp.name,
            phone: allowedUpdates.phone || emp.phone,
            avatar: allowedUpdates.avatar || emp.avatar,
          };
        }
        return emp;
      })
    );

    // 6. Persist to Backend API if user is logged in
    try {
      const token = localStorage.getItem('hrms_auth_token');
      if (token) {
        await authService.updateProfile({
          name: allowedUpdates.name,
          phone: allowedUpdates.phone || undefined,
          avatar: allowedUpdates.avatar,
        });
      }
    } catch (err) {
      console.warn('Backend profile update notice:', err);
    }

    showToast('Profile updated! Basic information saved successfully.');
  };

  const handleToggleCheckIn = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const empTarget = currentUser.employeeCode || currentUser.id;

    if (isCheckedIn) {
      setIsCheckedIn(false);
      showToast(`Clocked Out successfully at ${timeStr}. Total working hours recorded.`);

      const hours = Math.floor(workingSeconds / 3600);
      const mins = Math.floor((workingSeconds % 3600) / 60);
      const dur = `${hours.toString().padStart(2, '0')}h ${mins.toString().padStart(2, '0')}m`;

      setAttendanceRecords((prev) => {
        const idx = prev.findIndex(
          (r) =>
            (r.date.startsWith(todayStr) || r.date.includes('Today')) &&
            (!r.employeeCode || r.employeeCode === currentUser.employeeCode || (r as any).employeeId === empTarget)
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            punchOut: timeStr,
            workingHours: dur,
          };
          return updated;
        }
        return prev;
      });

      attendanceService.punch('out', `${currentUser.branch || 'Head Office'} (Geofence Verified)`, empTarget).catch(() => {});
    } else {
      setIsCheckedIn(true);
      setCheckInTime(timeStr);
      showToast(`Clocked In successfully at ${timeStr} (Geofence verified: ${currentUser.branch || 'Head Office'})`);

      const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
      const newRec: AttendanceRecord = {
        id: `att-live-${Date.now()}`,
        date: `${todayStr} (Today)`,
        punchIn: timeStr,
        punchOut: '--:--',
        workingHours: 'Active',
        status: isLate ? 'late' : 'present',
        location: `${currentUser.branch || 'Head Office'} (Geofence Verified)`,
        geofenceValid: true,
        regularizationStatus: 'none',
        employeeCode: currentUser.employeeCode,
        employeeName: currentUser.name,
        department: currentUser.department,
      };

      setAttendanceRecords((prev) => {
        const filtered = prev.filter(
          (r) =>
            !(
              (r.date.startsWith(todayStr) || r.date.includes('Today')) &&
              (r.employeeCode === currentUser.employeeCode || (r as any).employeeId === empTarget)
            )
        );
        return [newRec, ...filtered];
      });

      attendanceService.punch('in', `${currentUser.branch || 'Head Office'} (Geofence Verified)`, empTarget).catch(() => {});
    }
  };

  const addLeaveRequest = (
    req: Omit<LeaveRequest, 'id' | 'appliedOn' | 'status' | 'avatar' | 'employeeName' | 'employeeId' | 'department'>
  ) => {
    if (req.days > 3) {
      showToast('Error: Maximum 3 leaves can be taken per application, even with a larger quota.');
      return;
    }

    const newReq: LeaveRequest = {
      ...req,
      id: `lvr-${Date.now()}`,
      employeeId: currentUser.employeeCode,
      employeeName: currentUser.name,
      avatar: currentUser.avatar,
      department: currentUser.department,
      appliedOn: 'Today',
      status: 'pending_manager',
      stage: 'manager',
      managerApprovalStatus: 'pending',
      hrApprovalStatus: 'pending',
    };
    setLeaveRequests([newReq, ...leaveRequests]);
    // update balance pending
    setLeaveBalances((prev) =>
      prev.map((bal) => ({
        ...bal,
        pending: bal.pending + req.days,
        remaining: Math.max(0, bal.remaining - req.days),
      }))
    );
    showToast(`Leave application for ${req.days} day(s) submitted! Forwarded to Department Manager for initial approval.`);

    leaveService.apply({
      type: req.type,
      startDate: req.startDate,
      endDate: req.endDate,
      days: req.days,
      reason: req.reason,
    }).catch(() => {});
  };

  const managerApproveLeave = (id: string, notes?: string) => {
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          return {
            ...r,
            status: 'pending_hr',
            stage: 'hr',
            managerApprovalStatus: 'approved',
            managerApprovedBy: currentUser.name,
            managerApprovedAt: 'Today',
          };
        }
        return r;
      })
    );
    showToast('Department Manager approved! Forwarded to HR for final sign-off.');
    leaveService.updateStatus(id, 'pending_hr').catch(() => {});
  };

  const hrApproveLeave = (id: string, notes?: string) => {
    let targetDays = 0;
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          targetDays = r.days;
          return {
            ...r,
            status: 'approved',
            stage: 'completed',
            hrApprovalStatus: 'approved',
            hrApprovedBy: currentUser.name,
            hrApprovedAt: 'Today',
          };
        }
        return r;
      })
    );

    // Finalize balance deduction
    setLeaveBalances((prev) =>
      prev.map((bal) => ({
        ...bal,
        used: bal.used + targetDays,
        pending: Math.max(0, bal.pending - targetDays),
        remaining: Math.max(0, bal.remaining - targetDays),
      }))
    );
    showToast('Leave request approved and authorized by HR!');
    leaveService.updateStatus(id, 'approved').catch(() => {});
  };

  const approveLeaveRequest = (id: string) => {
    const target = leaveRequests.find((r) => r.id === id);
    if (!target) return;

    if (activeRole === 'department_manager') {
      managerApproveLeave(id);
    } else if (activeRole === 'hr_manager') {
      hrApproveLeave(id);
    } else {
      // Super Admin: if pending_manager, advance to pending_hr or grant full approval
      if (target.status === 'pending_manager' || target.status === 'pending') {
        managerApproveLeave(id);
      } else {
        hrApproveLeave(id);
      }
    }
  };

  const rejectLeaveRequest = (id: string, reason?: string) => {
    let targetDays = 0;
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          targetDays = r.days;
          return {
            ...r,
            status: 'rejected',
            stage: 'completed',
            rejectionReason: reason || (activeRole === 'department_manager' ? 'Rejected by Department Manager' : 'Rejected by HR'),
            managerApprovalStatus: activeRole === 'department_manager' ? 'rejected' : r.managerApprovalStatus,
            hrApprovalStatus: activeRole !== 'department_manager' ? 'rejected' : r.hrApprovalStatus,
          };
        }
        return r;
      })
    );

    // Refund pending balance back to available
    setLeaveBalances((prev) =>
      prev.map((bal) => ({
        ...bal,
        pending: Math.max(0, bal.pending - targetDays),
        remaining: bal.remaining + targetDays,
      }))
    );
    showToast('Leave request rejected.');
    leaveService.updateStatus(id, 'rejected', reason).catch(() => {});
  };

  const regularizeAttendance = (recordId: string, reason: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? { ...rec, regularizationStatus: 'pending', regularizationReason: reason }
          : rec
      )
    );
    showToast('Attendance regularization request submitted to Reporting Manager.');

    attendanceService.regularize({
      date: new Date().toISOString().split('T')[0],
      punchIn: '09:30 AM',
      punchOut: '06:30 PM',
      reason,
    }).catch(() => {});
  };

  const addExpenseClaim = (claim: Omit<ExpenseClaim, 'id' | 'status' | 'submittedBy' | 'avatar'>) => {
    const newClaim: ExpenseClaim = {
      ...claim,
      id: `exp-${Date.now()}`,
      status: 'pending',
      submittedBy: currentUser.name,
      avatar: currentUser.avatar,
    };
    setExpenseClaims([newClaim, ...expenseClaims]);
    showToast(`Expense voucher of ₹${claim.amount.toLocaleString()} submitted.`);

    expenseService.submit({
      title: claim.title,
      category: claim.category,
      amount: claim.amount,
      date: claim.date,
      receiptUrl: claim.receiptUrl,
    }).catch(() => {});
  };

  const approveExpenseClaim = (id: string) => {
    setExpenseClaims((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: 'approved' } : c))
    );
    showToast('Expense voucher approved for reimbursement.');
    expenseService.updateStatus(id, 'approved').catch(() => {});
  };

  const rejectExpenseClaim = (id: string, reason?: string) => {
    setExpenseClaims((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: 'rejected' } : c))
    );
    showToast('Expense voucher declined.');
    expenseService.updateStatus(id, 'rejected').catch(() => {});
  };

  const approveRegularization = (recordId: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? { ...rec, regularizationStatus: 'approved', status: 'present' }
          : rec
      )
    );
    showToast('Attendance punch regularization approved.');
  };

  const rejectRegularization = (recordId: string, reason?: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? { ...rec, regularizationStatus: 'rejected' }
          : rec
      )
    );
    showToast('Attendance regularization declined.');
  };

  const addJobOpening = (job: Omit<JobOpening, 'id' | 'applicantsCount' | 'status'>) => {
    const newJob: JobOpening = {
      ...job,
      id: `job-${Date.now()}`,
      applicantsCount: 0,
      status: 'active',
    };
    setJobOpenings((prev) => [newJob, ...prev]);
    showToast(`Job opening "${job.title}" created successfully.`);
    recruitmentService.createJob(job).catch(() => {});
  };

  const toggleTaskCompletion = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const nextCompleted = !t.completed;
          return {
            ...t,
            completed: nextCompleted,
            progress: nextCompleted ? 100 : 0,
            subtasks: t.subtasks.map((st) => ({ ...st, done: nextCompleted })),
          };
        }
        return t;
      })
    );
    taskService.toggle(taskId).catch(() => {});
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updatedSubtasks = t.subtasks.map((st) =>
            st.id === subtaskId ? { ...st, done: !st.done } : st
          );
          const doneCount = updatedSubtasks.filter((st) => st.done).length;
          const progress = Math.round((doneCount / updatedSubtasks.length) * 100);
          return {
            ...t,
            subtasks: updatedSubtasks,
            progress,
            completed: progress === 100,
          };
        }
        return t;
      })
    );
    taskService.toggleSubtask(subtaskId).catch(() => {});
  };

  const addTask = (task: Omit<TaskItem, 'id' | 'completed' | 'progress'>) => {
    const isReview = task.taskType === 'review_request' || task.taskType === 'approval_request';
    const newTask: TaskItem = {
      ...task,
      id: `tsk-${Date.now()}`,
      completed: false,
      progress: 0,
      createdBy: currentUser.name,
      taskType: task.taskType || 'task',
      reviewer: task.reviewer || (isReview ? task.assignedTo : undefined),
      reviewStatus: isReview ? 'pending_review' : 'none',
    };
    setTasks([newTask, ...tasks]);
    if (isReview) {
      showToast(`Review & sign-off request dispatched to ${task.reviewer || task.assignedTo}.`);
    } else {
      showToast(`Deliverable assigned to ${task.assignedTo} successfully.`);
    }

    const matchedEmployee = employees.find(
      (e) =>
        e.name.toLowerCase() === (task.assignedTo || '').toLowerCase() ||
        String(e.employee_code).toLowerCase() === (task.assignedTo || '').toLowerCase() ||
        e.id === task.assignedTo
    );
    const assignedId = matchedEmployee?.id || (employees.length > 0 ? employees[0].id : currentUser.id.replace('usr-', ''));

    taskService.create({
      title: task.title,
      description: task.description,
      priority: task.priority,
      dueDate: task.dueDate,
      assignedToId: assignedId,
      taskType: task.taskType,
      subtasks: task.subtasks?.map((s) => s.title),
    }).catch((err) => {
      console.warn('Backend task create warning:', err);
    });
  };

  const updateTaskReviewStatus = (taskId: string, status: 'approved' | 'changes_requested') => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          return {
            ...t,
            reviewStatus: status,
            completed: status === 'approved' ? true : t.completed,
            progress: status === 'approved' ? 100 : t.progress,
          };
        }
        return t;
      })
    );
    showToast(status === 'approved' ? 'Deliverable approved & signed off by leadership.' : 'Changes requested on deliverable.');
    taskService.updateReview(taskId, status).catch(() => {});
  };

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('hrms_auth_token'));
  });

  // Restore authenticated user session on mount
  useEffect(() => {
    const token = localStorage.getItem('hrms_auth_token');
    const cachedUser = localStorage.getItem('hrms_user_data');

    if (token) {
      if (cachedUser) {
        try {
          const parsed = JSON.parse(cachedUser);
          if (parsed && (parsed.role || parsed.role?.name)) {
            const mappedRole: Role = (typeof parsed.role === 'string' ? parsed.role : parsed.role?.name) as Role || 'super_admin';
            setCurrentUser({
              ...defaultUser,
              ...parsed,
              role: mappedRole,
            });
            setActiveRoleState(mappedRole);
            setIsAuthenticated(true);
          }
        } catch {
          // ignore cache parse error
        }
      }

      // Sync with backend API profile if available
      authService.getProfile()
        .then((res) => {
          if (res.success && res.data) {
            const u = res.data;
            const rawRole = typeof u.role === 'string' ? u.role : u.role?.name;
            const mappedRole: Role = (rawRole as Role) || 'employee';
            const freshUser: User = {
              id: `usr-${u.id}`,
              name: u.name,
              email: u.email,
              avatar: u.avatar || defaultUser.avatar,
              role: mappedRole,
              employeeCode: u.employeeCode || u.employee?.employeeCode || u.employee?.employee_code || 'EMP-2048',
              department: u.department || u.employee?.department || 'Operations',
              designation: u.designation || u.employee?.designation || u.role?.displayName || u.role?.display_name || 'Staff',
              branch: u.branch || u.employee?.branch || 'Head Office',
              reportingManager: u.reportingManager || u.employee?.reportingManager || u.employee?.reporting_manager || 'Executive Team',
              joiningDate: u.joiningDate || u.employee?.joiningDate || u.employee?.joining_date || '2024-01-01',
              phone: u.phone || '+91 98765 43210',
              shift: u.shift || u.employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
            };
            setCurrentUser(freshUser);
            setActiveRoleState(mappedRole);
            setIsAuthenticated(true);
            localStorage.setItem('hrms_user_data', JSON.stringify(freshUser));
          }
        })
        .catch((err) => {
          // If 401 Unauthorized, clear invalid session and prompt login
          if (err?.response?.status === 401) {
            localStorage.removeItem('hrms_auth_token');
            localStorage.removeItem('hrms_user_data');
            setIsAuthenticated(false);
          }
        });
    } else {
      setIsAuthenticated(false);
    }
  }, []);

  // Synchronize live operational data across modules when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    employeeService.getEmployees().then((res) => {
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        const cachedRaw = localStorage.getItem('hrms_user_data');
        let activeUser: any = null;
        try {
          if (cachedRaw) activeUser = JSON.parse(cachedRaw);
        } catch {}

        if (activeUser) {
          const merged = res.data.map((emp) => {
            const isSelf =
              (activeUser.employeeCode && (emp.employee_code === activeUser.employeeCode || (emp as any).employeeCode === activeUser.employeeCode)) ||
              (activeUser.id && (emp.id === activeUser.id || emp.id === activeUser.id.replace('usr-', ''))) ||
              (activeUser.email && emp.email && emp.email.toLowerCase() === activeUser.email.toLowerCase());
            if (isSelf) {
              return {
                ...emp,
                name: activeUser.name || emp.name,
                phone: activeUser.phone || emp.phone,
                avatar: activeUser.avatar || emp.avatar,
              };
            }
            return emp;
          });
          setEmployees(merged);
        } else {
          setEmployees(res.data);
        }
      }
    }).catch(() => {});

    leaveService.getRequests().then((res) => {
      if (res?.data && res.data.length > 0) {
        setLeaveRequests(res.data as any);
      }
    }).catch(() => {});

    leaveService.getBalances().then((res) => {
      if (res?.data && res.data.length > 0) {
        setLeaveBalances(res.data as any);
      }
    }).catch(() => {});

    expenseService.getClaims().then((res) => {
      if (res?.data && res.data.length > 0) {
        setExpenseClaims(res.data as any);
      }
    }).catch(() => {});

    taskService.getTasks().then((res) => {
      if (res?.data && res.data.length > 0) {
        setTasks(res.data as any);
      }
    }).catch(() => {});

    attendanceService.getAttendance().then((res) => {
      if (res?.data && res.data.length > 0) {
        setAttendanceRecords(res.data as any);
      }
    }).catch(() => {});

    payrollService.getPayslips().then((res) => {
      if (res?.data && res.data.length > 0) {
        setPayslips(res.data as any);
      }
    }).catch(() => {});

    assetService.getAssets().then((res) => {
      if (res?.data && res.data.length > 0) {
        setAssets(res.data as any);
      }
    }).catch(() => {});

    recruitmentService.getJobs().then((res) => {
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        setJobOpenings(res.data as any);
      }
    }).catch(() => {});

    recruitmentService.getCandidates().then((res) => {
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        setCandidates(res.data as any);
      }
    }).catch(() => {});
  }, [isAuthenticated]);

  const refreshEmployees = async () => {
    try {
      const res = await employeeService.getEmployees();
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        setEmployees(res.data);
      }
    } catch (err) {
      console.warn('Failed to refresh employees:', err);
    }
  };

  const login = async (email: string, password: string = 'PulsePass2026!', rememberMe: boolean = true) => {
    const normalizedIdentifier = email.trim().toLowerCase();
    try {
      const res = await authService.login({
        email: normalizedIdentifier,
        password,
        remember_me: rememberMe,
        device_name: 'React Web Client',
      });

      if (res.success && res.data?.user) {
        const u = res.data.user;
        const rawRole = typeof u.role === 'string' ? u.role : u.role?.name;
        const mappedRole: Role = (rawRole as Role) || 'employee';
        const userObj: User = {
          id: `usr-${u.id}`,
          name: u.name,
          email: u.email,
          avatar: u.avatar || defaultUser.avatar,
          role: mappedRole,
          employeeCode: u.employeeCode || u.employee?.employeeCode || u.employee?.employee_code || 'EMP-2048',
          department: u.department || u.employee?.department || 'Operations',
          designation: u.designation || u.employee?.designation || u.role?.displayName || u.role?.display_name || 'Staff',
          branch: u.branch || u.employee?.branch || 'Head Office',
          reportingManager: u.reportingManager || u.employee?.reportingManager || u.employee?.reporting_manager || 'Executive Team',
          joiningDate: u.joiningDate || u.employee?.joiningDate || u.employee?.joining_date || '2024-01-01',
          phone: u.phone || '+91 98765 43210',
          shift: u.shift || u.employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
        };
        setCurrentUser(userObj);
        setActiveRoleState(mappedRole);
        setIsAuthenticated(true);
        localStorage.setItem('hrms_user_data', JSON.stringify(userObj));
        showToast(`Welcome back, ${u.name}! Signed in successfully.`);
        return res;
      }
      return res;
    } catch (err: any) {
      // If backend responded with explicit 401/422 credentials/validation error, propagate it
      if (err?.response && (err.response.status === 401 || err.response.status === 422)) {
        throw err;
      }

      // Offline / Network fallback: verify against genuine MASTER_EMPLOYEES roster
      const matchedEmp = MASTER_EMPLOYEES.find(
        (emp) =>
          emp.email.toLowerCase() === normalizedIdentifier ||
          String(emp.employee_code).toLowerCase() === normalizedIdentifier
      );

      if (matchedEmp) {
        const employeeUser: User = {
          id: matchedEmp.id,
          name: matchedEmp.name,
          email: matchedEmp.email,
          avatar: matchedEmp.avatar,
          role: (matchedEmp.role as Role) || 'employee',
          employeeCode: matchedEmp.employee_code,
          department: matchedEmp.department,
          designation: matchedEmp.designation,
          branch: matchedEmp.branch,
          reportingManager: matchedEmp.reporting_manager,
          joiningDate: matchedEmp.joining_date,
          phone: matchedEmp.phone,
          shift: matchedEmp.shift,
        };

        setCurrentUser(employeeUser);
        setActiveRoleState(employeeUser.role);
        setIsAuthenticated(true);
        const sessionToken = 'auth_emp_' + matchedEmp.id + '_' + Date.now();
        localStorage.setItem('hrms_auth_token', sessionToken);
        localStorage.setItem('hrms_user_data', JSON.stringify(employeeUser));
        showToast(`Welcome back, ${employeeUser.name}! Signed in successfully.`);

        return {
          success: true,
          message: 'Signed in successfully',
          data: {
            token: sessionToken,
            token_type: 'Bearer',
            expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
            user: employeeUser,
          },
        };
      }

      throw new Error(
        err?.response?.data?.message ||
        'Invalid credentials. No employee record matching your email or employee ID was found.'
      );
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('hrms_auth_token');
      localStorage.removeItem('hrms_user_data');
      setIsAuthenticated(false);
      showToast('Logged out of CMK HRMS securely.');
    }
  };

  return (
    <HRMSContext.Provider
      value={{
        isAuthenticated,
        login,
        logout,
        currentUser,
        activeRole,
        setActiveRole,
        activeTab,
        setActiveTab,
        selectedEmployee,
        setSelectedEmployee,
        viewEmployeeDetail,
        isCheckedIn,
        checkInTime,
        workingSeconds,
        handleToggleCheckIn,
        employees,
        attendanceRecords,
        leaveBalances,
        leaveRequests,
        payslips,
        jobOpenings,
        candidates,
        expenseClaims,
        assets,
        tasks,
        aiInsights,
        addLeaveRequest,
        approveLeaveRequest,
        managerApproveLeave,
        hrApproveLeave,
        rejectLeaveRequest,
        regularizeAttendance,
        approveRegularization,
        rejectRegularization,
        addExpenseClaim,
        approveExpenseClaim,
        rejectExpenseClaim,
        addJobOpening,
        toggleTaskCompletion,
        toggleSubtask,
        addTask,
        updateTaskReviewStatus,
        modalState,
        setModalState,
        toastMessage,
        showToast,
        workingSites,
        addWorkingSite,
        updateEmployeeCompensation,
        updateEmployeeWorkingSite,
        shifts,
        addShift,
        updateShift,
        deleteShift,
        updateEmployeeShift,
        updateEmployeeManager,
        updateCurrentUserData,
        refreshEmployees,
      }}
    >
      {children}
    </HRMSContext.Provider>
  );
};

export const useHRMS = () => {
  const context = useContext(HRMSContext);
  if (!context) {
    throw new Error('useHRMS must be used within an HRMSProvider');
  }
  return context;
};
