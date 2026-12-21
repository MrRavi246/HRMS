import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { TAB_ROUTES, PATH_TO_TAB } from "../routes/AppRouter";
import { socketManager } from "../services/socket";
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
  ProjectItem,
  AIInsight,
  WorkingSite,
  ShiftItem,
  DailyActivityReport,
  CompanyEvent,
  EmployeeAchievement,
  CelebrationItem,
  CelebrationsSummary,
  PersonalTodoItem,
  PersonalTodoCategory,
  PersonalTodoPriority,
  TaskStatus,
  TaskComment,
} from "../types/hrms";

import {
  authService,
  attendanceService,
  leaveService,
  expenseService,
  taskService,
  projectService,
  employeeService,
  employeeMasterService,
  workingSiteService,
  shiftService,
  recruitmentService,
  darApi,
  eventService,
  personalTodoService,
  BackendEmployee,
  ApiResponse,
  resolveAvatarUrl,
} from "../services/api";
import { initialDARs } from "../data/initialDARs";
import {
  INITIAL_COMPANY_EVENTS,
  INITIAL_ACHIEVEMENTS,
  generateUpcomingCelebrations,
} from "../data/initialEvents";
import { getInitialPersonalTodos } from "../data/initialPersonalTodos";
import { MASTER_EMPLOYEES } from "../data/masterEmployees";
import { canViewEmployeeProfile } from "../utils/employeeScoping";
import { useAuthStore } from "../store/useAuthStore";
import { queryClient } from "../queryClient";

interface HRMSContextType {
  currentUser: User;
  activeRole: Role;
  adminRole: Role;
  canSwitchDashboard: boolean;
  setActiveRole: (role: Role) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  dashboardViewMode: 'admin' | 'ess';
  setDashboardViewMode: (mode: 'admin' | 'ess') => void;
  switchDashboardView: (mode: 'admin' | 'ess') => void;
  selectedEmployee: BackendEmployee | null;
  setSelectedEmployee: (emp: BackendEmployee | null) => void;
  viewEmployeeDetail: (emp: BackendEmployee) => void;

  // Attendance Clock-in State
  isCheckedIn: boolean;
  checkInTime: string | null;
  workingSeconds: number;
  punchState?: 'not_punched' | 'working' | 'pending_punch_out' | 'completed' | 'missed_punch_out';
  shiftEnd?: string | null;
  isPunching?: boolean;
  handleToggleCheckIn: () => Promise<void> | void;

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
  dailyActivityReports: DailyActivityReport[];
  refreshDARs: (params?: { date?: string; startDate?: string; endDate?: string }) => Promise<void>;
  submitDAR: (
    dar: Partial<DailyActivityReport> & { isDraft?: boolean },
  ) => Promise<void>;
  reviewDAR: (
    id: string,
    status?: "reviewed" | "approved",
    remarks?: string,
  ) => Promise<void>;
  rejectDAR: (id: string, rejectionReason: string) => Promise<void>;
  remindPendingDAR: (employeeId: string, employeeName: string) => Promise<void>;
  companyEvents: CompanyEvent[];
  employeeAchievements: EmployeeAchievement[];
  createCompanyEvent: (event: Partial<CompanyEvent>) => Promise<CompanyEvent>;
  updateCompanyEvent: (
    id: string,
    updates: Partial<CompanyEvent>,
  ) => Promise<CompanyEvent>;
  deleteCompanyEvent: (id: string) => Promise<void>;
  rsvpCompanyEvent: (id: string) => Promise<void>;
  createEmployeeAchievement: (
    achievement: Partial<EmployeeAchievement>,
  ) => Promise<EmployeeAchievement>;
  sendCelebrationWish: (
    id: string,
    employeeName: string,
    eventType: string,
  ) => void;

  // Actions
  addLeaveRequest: (
    req: Omit<
      LeaveRequest,
      | "id"
      | "appliedOn"
      | "status"
      | "avatar"
      | "employeeName"
      | "employeeId"
      | "department"
    >,
  ) => void;
  approveLeaveRequest: (id: string) => void;
  managerApproveLeave: (id: string, notes?: string) => void;
  hrApproveLeave: (id: string, notes?: string) => void;
  substituteApproveLeave: (id: string, remarks?: string) => Promise<void>;
  substituteDeclineLeave: (id: string, remarks?: string) => Promise<void>;
  reassignLeaveSubstitute: (
    id: string,
    substituteEmployeeId: string,
    handoverNotes?: string,
    remarks?: string,
  ) => Promise<void>;
  rejectLeaveRequest: (id: string, reason?: string) => void;
  cancelLeaveRequest: (id: string) => void;
  regularizeAttendance: (recordId: string, reason: string) => void;
  approveRegularization: (recordId: string) => void;
  rejectRegularization: (recordId: string, reason?: string) => void;
  addExpenseClaim: (
    claim: Omit<ExpenseClaim, "id" | "status" | "submittedBy" | "avatar">,
  ) => void;
  approveExpenseClaim: (id: string) => void;
  rejectExpenseClaim: (id: string, reason?: string) => void;
  addJobOpening: (
    job: Omit<JobOpening, "id" | "applicantsCount" | "status">,
  ) => void;
  updateCandidateStatus: (
    candidateId: string,
    status: Candidate["status"],
  ) => Promise<void>;
  refreshRecruitment: () => Promise<void>;
  toggleTaskCompletion: (taskId: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addTask: (
    task: Omit<TaskItem, "id" | "completed" | "progress"> & {
      memberIds?: string[];
    },
  ) => void;
  projects: ProjectItem[];
  createProject: (payload: {
    name: string;
    description?: string;
    department?: string;
    deadline?: string;
    memberIds?: string[];
    color?: string;
  }) => Promise<ProjectItem | null>;
  refreshProjects: () => Promise<void>;
  updateTaskReviewStatus: (
    taskId: string,
    status: "approved" | "changes_requested",
  ) => Promise<void>;
  updateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  addTaskComment: (taskId: string, message: string) => Promise<void>;
  uploadTaskAttachment: (taskId: string, file: File) => Promise<void>;
  editTaskItem: (taskId: string, updates: Partial<TaskItem>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  clearCompletedTasks: () => Promise<void>;

  // Personal To-Do List (Scoped to authenticated user)
  personalTodos: PersonalTodoItem[];
  addPersonalTodo: (todo: {
    title: string;
    description?: string;
    category?: PersonalTodoCategory;
    priority?: PersonalTodoPriority;
    dueDate?: string;
    dueTime?: string;
  }) => Promise<PersonalTodoItem>;
  togglePersonalTodo: (id: string) => Promise<void>;
  updatePersonalTodo: (
    id: string,
    updates: Partial<PersonalTodoItem>,
  ) => Promise<void>;
  deletePersonalTodo: (id: string) => Promise<void>;
  clearCompletedPersonalTodos: () => Promise<void>;
  refreshPersonalTodos: () => Promise<void>;

  workingSites: WorkingSite[];
  addWorkingSite: (site: {
    name: string;
    code?: string;
    type?: string;
    address?: string;
  }) => Promise<any>;
  updateEmployeeCompensation: (employeeId: string, data: any) => Promise<any>;
  updateEmployeeWorkingSite: (
    employeeId: string,
    siteName: string,
    siteId?: string,
  ) => Promise<any>;

  shifts: ShiftItem[];
  addShift: (
    shift: Omit<ShiftItem, "id" | "companyId" | "createdAt" | "updatedAt">,
  ) => Promise<any>;
  updateShift: (id: string, shift: Partial<ShiftItem>) => Promise<any>;
  deleteShift: (id: string) => Promise<any>;
  updateEmployeeShift: (
    employeeId: string,
    shift: string,
    shiftId?: string,
  ) => Promise<any>;
  updateEmployeeManager: (
    employeeId: string,
    managerName: string,
    managerId?: string,
  ) => Promise<any>;

  // Modals
  modalState: {
    applyLeave: boolean;
    applyPermission: boolean;
    regularize: AttendanceRecord | null;
    claimExpense: boolean;
    createTask: boolean;
    taskDetail: TaskItem | null;
    editTask: TaskItem | null;
    viewPayslip: PayslipItem | null;
    candidateProfile: Candidate | null;
    addEmployee: boolean;
    createDepartment: boolean;
    editCompensation: any | null;
    viewIdCard: any | null;
    viewProfile: boolean;
    profileTab?: "basic" | "official" | "security";
    resetPasswordEmployee?: BackendEmployee | null;
    rejectLeave: LeaveRequest | null;
    exitEmployee: BackendEmployee | null;
  };
  setModalState: React.Dispatch<
    React.SetStateAction<{
      applyLeave: boolean;
      applyPermission: boolean;
      regularize: AttendanceRecord | null;
      claimExpense: boolean;
      createTask: boolean;
      taskDetail: TaskItem | null;
      editTask: TaskItem | null;
      viewPayslip: PayslipItem | null;
      candidateProfile: Candidate | null;
      addEmployee: boolean;
      createDepartment: boolean;
      editCompensation: any | null;
      viewIdCard: any | null;
      viewProfile: boolean;
      profileTab?: "basic" | "official" | "security";
      resetPasswordEmployee?: BackendEmployee | null;
      rejectLeave: LeaveRequest | null;
      exitEmployee: BackendEmployee | null;
    }>
  >;
  openRejectLeaveModal: (leave: LeaveRequest) => void;
  closeRejectLeaveModal: () => void;
  openExitEmployeeModal: (emp: BackendEmployee) => void;
  closeExitEmployeeModal: () => void;
  processEmployeeExit: (
    empId: string,
    exitData: {
      exitType: "resignation" | "termination";
      remarks: string;
      noticePeriod?: string;
      lastWorkingDate?: string;
    },
  ) => Promise<void>;

  // User Profile & Password
  updateCurrentUserData: (updated: Partial<User>) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<{ success: boolean; message?: string }>;
  resetEmployeePassword: (
    employeeId: string,
    newPassword?: string,
  ) => Promise<{
    success: boolean;
    message?: string;
    temporaryPassword?: string;
  }>;

  // Auth
  isAuthenticated: boolean;
  login: (
    email: string,
    password?: string,
    rememberMe?: boolean,
  ) => Promise<ApiResponse<any>>;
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
  role: (masterAdminEmployee.role as Role) || "super_admin",
  employeeCode: masterAdminEmployee.employee_code,
  department: masterAdminEmployee.department,
  designation: masterAdminEmployee.designation,
  branch: masterAdminEmployee.branch,
  reportingManager: masterAdminEmployee.reporting_manager,
  joiningDate: masterAdminEmployee.joining_date,
  phone: masterAdminEmployee.phone,
  shift: masterAdminEmployee.shift,
};

const initialAttendance: AttendanceRecord[] = [];

const currentCalendarMonth = new Date().getMonth() + 1; // 1-12
const defaultAccruedLeaves = Math.round(currentCalendarMonth * 1.5 * 10) / 10;
const initialLeaveBalances: LeaveBalance[] = [
  {
    type: "LEAVE",
    name: "Monthly Leave (1.5 Days/Mo)",
    allocated: 18,
    monthlyAccrual: 1.5,
    accruedYTD: defaultAccruedLeaves,
    used: 3,
    pending: 0,
    remaining: Math.max(0, defaultAccruedLeaves - 3),
    rolloverNotice:
      "1.5 days/month accrued. Unused days roll over and accumulate each month.",
  },
];

const initialLeaveRequests: LeaveRequest[] = [
  {
    id: "lvr-1",
    employeeId: "12",
    employeeName: "Ronak Rajeshbhai Chavda",
    avatar:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80",
    department: "ACCOUNT",
    type: "Monthly Leave (1.5 Days/Mo)",
    startDate: "16 Sep 2026",
    endDate: "17 Sep 2026",
    days: 2,
    reason: "Family wedding event in native town",
    status: "pending_manager",
    stage: "manager",
    managerApprovalStatus: "pending",
    hrApprovalStatus: "pending",
    appliedOn: "14 Sep 2026",
  },
  {
    id: "lvr-2",
    employeeId: "2002",
    employeeName: "Niraj Yadav",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
    department: "DISPATCH",
    type: "Monthly Leave (1.5 Days/Mo)",
    startDate: "20 Sep 2026",
    endDate: "24 Sep 2026",
    days: 5,
    reason: "Annual family festival visit",
    status: "pending_hr",
    stage: "hr",
    managerApprovalStatus: "approved",
    managerApprovedBy: "Nitin Malaviya (Dept Manager)",
    managerApprovedAt: "14 Sep 2026",
    hrApprovalStatus: "pending",
    appliedOn: "10 Sep 2026",
  },
  {
    id: "lvr-3",
    employeeId: "16",
    employeeName: "Jayeshkumar Premajibhai Chaudhari",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
    department: "QC_QA",
    type: "Monthly Leave (1.5 Days/Mo)",
    startDate: "08 Sep 2026",
    endDate: "09 Sep 2026",
    days: 2,
    reason: "Medical rest advised by physician",
    status: "approved",
    stage: "completed",
    managerApprovalStatus: "approved",
    managerApprovedBy: "Avesh Rathod (Dept Manager)",
    managerApprovedAt: "08 Sep 2026",
    hrApprovalStatus: "approved",
    hrApprovedBy: "Career HR Team",
    hrApprovedAt: "08 Sep 2026",
    appliedOn: "08 Sep 2026",
  },
];

const initialPayslips: PayslipItem[] = [
  {
    id: "pay-2026-08-1045",
    employeeId: "emp-1045",
    employeeName: "Riddhi Yogesh Puranik",
    employeeCode: "1045",
    department: "HR _ADMIN",
    designation: "EXECUTIVE",
    grade: "STAFF",
    branch: "Head Office",
    division: "Staff Bank Salary",
    uanNumber: "102089703960",
    pfNumber: "",
    panNumber: "XXXXXX070G",
    paidDays: 31,
    presentDays: 25,
    weeklyOffDays: 5,
    paidOffDays: 1,
    lwpDays: 0,
    plDays: 0,
    balPlDays: 5,
    month: "Aug",
    year: 2026,
    grossSalary: 26050,
    basicSalary: 17000,
    hra: 9050,
    conveyance: 0,
    specialAllowance: 0,
    pf: 1800,
    pt: 200,
    tds: 0,
    loanEmi: 0,
    diwaliBonusDeduction: 0,
    totalDeductions: 2000,
    netSalary: 24050,
    workingDays: 31,
    unpaidDays: 0,
    payableDays: 31,
    status: "paid",
    paidOn: "31 Aug 2026",
    bankAccount: "STATE BANK OF INDIA •••• 1337",
  },
  {
    id: "pay-2026-07",
    month: "July",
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
    status: "paid",
    paidOn: "31 Jul 2026",
  },
  {
    id: "pay-2026-06",
    month: "June",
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
    status: "paid",
    paidOn: "30 Jun 2026",
  },
  {
    id: "pay-2026-05",
    month: "May",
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
    status: "paid",
    paidOn: "31 May 2026",
  },
];

const initialJobOpenings: JobOpening[] = [
  {
    id: "job-1",
    title: "Senior Full Stack Engineer (React/Laravel)",
    department: "Engineering",
    location: "Bangalore (Hybrid)",
    experience: "4 - 7 Years",
    vacancies: 3,
    applicantsCount: 48,
    status: "active",
    salaryRange: "₹18 - ₹26 LPA",
  },
  {
    id: "job-2",
    title: "Product Design Lead (UI/UX)",
    department: "Design & UX",
    location: "Bangalore (On-site)",
    experience: "5 - 8 Years",
    vacancies: 1,
    applicantsCount: 32,
    status: "active",
    salaryRange: "₹22 - ₹30 LPA",
  },
  {
    id: "job-3",
    title: "HR Operations Executive",
    department: "People & Culture",
    location: "Mumbai (On-site)",
    experience: "2 - 4 Years",
    vacancies: 2,
    applicantsCount: 65,
    status: "active",
    salaryRange: "₹6 - ₹9 LPA",
  },
];

const initialCandidates: Candidate[] = [
  {
    id: "cand-1",
    name: "Vikram Sengupta",
    role: "Senior Full Stack Engineer",
    email: "vikram.sen@outlook.com",
    phone: "+91 99887 76655",
    experience: "5.5 Years",
    source: "LinkedIn",
    matchScore: 96,
    skills: [
      "React",
      "TypeScript",
      "Laravel",
      "PostgreSQL",
      "TailwindCSS",
      "Redis",
    ],
    status: "recommended",
    aiRecommendation:
      "96% Strong Match. Exceptional expertise in React architecture, Laravel Eloquent and Redis caching. Recommended for immediate technical round.",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  },
  {
    id: "cand-2",
    name: "Ananya Deshmukh",
    role: "Product Design Lead",
    email: "ananya.deshmukh@designhub.in",
    phone: "+91 98221 34567",
    experience: "6 Years",
    source: "Naukri",
    matchScore: 92,
    skills: [
      "Figma",
      "Design Systems",
      "Fintech UI",
      "User Research",
      "Prototyping",
    ],
    status: "shortlisted",
    aiRecommendation:
      "92% Strong Fit. Proven track record in B2B SaaS and Design Systems at Scale.",
    avatar:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
  },
  {
    id: "cand-3",
    name: "Karthik Raja",
    role: "Senior Full Stack Engineer",
    email: "karthik.raja@devmail.com",
    phone: "+91 97110 88223",
    experience: "4 Years",
    source: "Career Portal",
    matchScore: 84,
    skills: ["React", "Node.js", "MySQL", "Docker"],
    status: "in_interview",
    aiRecommendation:
      "84% Good Match. Solid backend background, minor gap in advanced state management.",
    avatar:
      "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80",
  },
];

const initialExpenses: ExpenseClaim[] = [
  {
    id: "exp-1",
    title: "Client Meeting Dinner & Factory Visit Supplies",
    category: "Food",
    amount: 4250,
    date: "28 Aug 2026",
    status: "pending",
    receiptUrl:
      "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=1000&auto=format&fit=crop&q=80",
    submittedBy: "Ronak Rajeshbhai Chavda",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  },
  {
    id: "exp-2",
    title: "Travel conveyance for Vendor Procurement Meeting",
    category: "Travel",
    amount: 1840,
    date: "25 Aug 2026",
    status: "approved",
    receiptUrl:
      "https://images.unsplash.com/photo-1554224154-26032ffc0d07?w=1000&auto=format&fit=crop&q=80",
    submittedBy: "Ronak Rajeshbhai Chavda",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  },
  {
    id: "exp-3",
    title: "Office IT & Telecom Broadband Utility",
    category: "Internet",
    amount: 1499,
    date: "20 Aug 2026",
    status: "paid",
    receiptUrl:
      "https://images.unsplash.com/photo-1450133064473-71024230f91b?w=1000&auto=format&fit=crop&q=80",
    submittedBy: "Ronak Rajeshbhai Chavda",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  },
];

const initialAssets: CompanyAsset[] = [
  {
    id: "ast-1",
    assetCode: "AST-LPT-0428",
    name: "Dell Latitude Enterprise Workstation (Intel i7, 32GB RAM, 1TB SSD)",
    category: "Laptop",
    serialNumber: "C02G901XMD6R",
    assignedTo: "Ronak Rajeshbhai Chavda",
    assignedDate: "12 Jan 2024",
    warrantyExpiry: "11 Jan 2027",
    status: "in_use",
  },
  {
    id: "ast-2",
    assetCode: "AST-MON-0812",
    name: 'Dell UltraSharp 27" 4K USB-C Hub Monitor',
    category: "Desktop",
    serialNumber: "CN-0K793H-74261",
    assignedTo: "Ronak Rajeshbhai Chavda",
    assignedDate: "15 Feb 2024",
    warrantyExpiry: "14 Feb 2027",
    status: "in_use",
  },
  {
    id: "ast-3",
    assetCode: "AST-SIM-0199",
    name: "Airtel Corporate Postpaid SIM (Unlimited 5G Data)",
    category: "SIM",
    serialNumber: "899187239100234",
    assignedTo: "Ronak Rajeshbhai Chavda",
    assignedDate: "12 Jan 2024",
    warrantyExpiry: "Lifetime Corporate",
    status: "in_use",
  },
];

const initialTasks: TaskItem[] = [
  {
    id: "tsk-1",
    title: "Q3 Plant Raw Material Audit & Supplier Sign-off",
    description:
      "Review updated Purchase requisitions and delivery schedules before production kickoff.",
    priority: "urgent",
    dueDate: "02 Sep 2026",
    progress: 75,
    completed: false,
    assignedTo: "Deshani Nikunj Ashokbhai",
    createdBy: "Ronak Rajeshbhai Chavda",
    taskType: "review_request",
    reviewer: "Deshani Nikunj Ashokbhai (Accounts Manager)",
    reviewStatus: "pending_review",
    subtasks: [
      {
        id: "st-1",
        title: "Review Material requisition slips from Store",
        done: true,
      },
      {
        id: "st-2",
        title: "Verify GST invoice matching in Tally / ERP",
        done: true,
      },
      { id: "st-3", title: "Sign off payment release vouchers", done: false },
    ],
  },
  {
    id: "tsk-2",
    title: "Finalize Shift Attendance Geofencing & Biometric Sync",
    description:
      "Ensure plant workers and office staff biometric punches reflect accurately in attendance reports.",
    priority: "high",
    dueDate: "04 Sep 2026",
    progress: 50,
    completed: false,
    assignedTo: "Ronak Rajeshbhai Chavda",
    createdBy: "Riddhi Yogesh Puranik",
    taskType: "review_request",
    reviewer: "Ghanshyambhai Chovatiya (Director)",
    reviewStatus: "pending_review",
    subtasks: [
      { id: "st-4", title: "Run database attendance sync checks", done: true },
      {
        id: "st-5",
        title: "Review shift timings for Production lines",
        done: false,
      },
    ],
  },
  {
    id: "tsk-3",
    title: "Prepare Statutory PF & ESIC Monthly Compliance Filing",
    description:
      "Verify employee EPF UAN numbers and generate Form 5 / 10 monthly summaries for all 106 staff.",
    priority: "medium",
    dueDate: "10 Sep 2026",
    progress: 100,
    completed: true,
    assignedTo: "Riddhi Yogesh Puranik",
    createdBy: "Ghanshyambhai Chovatiya",
    taskType: "approval_request",
    reviewer: "Ghanshyambhai Chovatiya (Director)",
    reviewStatus: "approved",
    subtasks: [
      {
        id: "st-7",
        title: "Verify August payroll deductions against bank receipts",
        done: true,
      },
      { id: "st-8", title: "Obtain digital signature token", done: true },
    ],
  },
  {
    id: "tsk-4",
    title: "Dispatch Logistics & Consignment Verification",
    description:
      "Verify dispatch challans, e-way bills and outward vehicle inspection logs for current batch.",
    priority: "high",
    dueDate: "08 Sep 2026",
    progress: 40,
    completed: false,
    assignedTo: "Rathod Aavesh Sazidbhai",
    createdBy: "Malaviya Nitinkumar Vishnubhai",
    taskType: "task",
    subtasks: [
      { id: "st-9", title: "Audit outward shipment gate passes", done: true },
      { id: "st-10", title: "Verify vehicle GPS tracking status", done: false },
      {
        id: "st-11",
        title: "Request management sign-off upon dispatch",
        done: false,
      },
    ],
  },
];

const initialAIInsights: AIInsight[] = [
  {
    id: "ai-1",
    title: "Recruitment Fast-Track Recommendation",
    description:
      "Candidate Vikram Sengupta matches 96% of Senior Full Stack criteria. 2 other companies are interviewing him — recommend issuing fast-track offer.",
    type: "recommendation",
    score: 96,
    actionLabel: "View Candidate Profile",
  },
  {
    id: "ai-2",
    title: "Workforce Overtime Spike Alert",
    description:
      "Engineering team logged 42% higher overtime hours this sprint. Potential burnout risk identified in Backend Squad.",
    type: "alert",
    score: 88,
    actionLabel: "Inspect Attendance Logs",
  },
  {
    id: "ai-3",
    title: "Leave Planning Optimization",
    description:
      "Upcoming festival season (10–18 Sep) has 7 overlapping leave requests in Product team. Recommend shift balancing.",
    type: "prediction",
    score: 91,
    actionLabel: "Open Leave Calendar",
  },
];

const HRMSContext = createContext<HRMSContextType | undefined>(undefined);

type ClockListener = (seconds: number) => void;
const clockListeners = new Set<ClockListener>();

export const subscribeLiveClock = (listener: ClockListener) => {
  clockListeners.add(listener);
  return () => {
    clockListeners.delete(listener);
  };
};

let liveWorkingSecondsHolder = 5 * 3600 + 42 * 60;
export const getLiveWorkingSeconds = () => liveWorkingSecondsHolder;

export const useLiveWorkingSeconds = (isCheckedIn: boolean = true) => {
  const [seconds, setSeconds] = useState<number>(getLiveWorkingSeconds);
  useEffect(() => {
    if (!isCheckedIn) return;
    const unsub = subscribeLiveClock((sec) => setSeconds(sec));
    return unsub;
  }, [isCheckedIn]);
  return seconds;
};

export const HRMSProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const cached = localStorage.getItem("hrms_user_data");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed) {
          const mappedRole: Role =
            ((typeof parsed.role === "string"
              ? parsed.role
              : parsed.role?.name) as Role) || "super_admin";
          return {
            ...defaultUser,
            ...parsed,
            avatar: resolveAvatarUrl(parsed.avatar || defaultUser.avatar),
            role: mappedRole,
          };
        }
      }
    } catch (e) {}
    return { ...defaultUser, avatar: resolveAvatarUrl(defaultUser.avatar) };
  });
  // User's base administrative role (super_admin | hr_manager | department_manager | employee)
  const [adminRole, setAdminRoleState] = useState<Role>(() => {
    try {
      const savedAdmin = localStorage.getItem("hrms_admin_role");
      if (
        savedAdmin &&
        ["super_admin", "hr_manager", "department_manager", "employee"].includes(savedAdmin)
      ) {
        return savedAdmin as Role;
      }
      const cached = localStorage.getItem("hrms_user_data");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed) {
          const r =
            ((typeof parsed.role === "string"
              ? parsed.role
              : parsed.role?.name) as Role) || "super_admin";
          return r;
        }
      }
    } catch (e) {}
    return "super_admin";
  });

  const updateAdminRole = (role: Role) => {
    setAdminRoleState(role);
    try {
      localStorage.setItem("hrms_admin_role", role);
    } catch (e) {}
  };

  // Dashboard View Mode: 'admin' (elevated overview) vs 'ess' (personal Employee Self-Service)
  const [dashboardViewMode, setDashboardViewModeState] = useState<'admin' | 'ess'>(() => {
    try {
      const cached = localStorage.getItem("hrms_dashboard_view_mode");
      if (cached === "admin" || cached === "ess") {
        return cached;
      }
    } catch (e) {}
    return "admin";
  });

  const canSwitchDashboard =
    adminRole === "super_admin" ||
    adminRole === "hr_manager" ||
    adminRole === "department_manager" ||
    currentUser.role === "super_admin" ||
    currentUser.role === "hr_manager" ||
    currentUser.role === "department_manager";

  // Effective activeRole across the app:
  // When in 'ess' mode, activeRole is 'employee' so that all pages (Sidebar, LeaveView, AttendanceView, DARView, etc.)
  // and permissions show the exact personal views that a normal employee sees.
  // When in 'admin' mode, activeRole is the user's elevated administrative role (super_admin, hr_manager, or department_manager).
  const activeRole: Role = useMemo(() => {
    if (dashboardViewMode === "ess" && canSwitchDashboard) {
      return "employee";
    }
    return adminRole;
  }, [dashboardViewMode, canSwitchDashboard, adminRole]);

  const [activeTab, setActiveTabState] = useState<string>(() => {
    return PATH_TO_TAB[window.location.pathname] || "overview";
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
    const targetPath =
      TAB_ROUTES[tab] || (tab === "overview" ? "/" : `/${tab}`);
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    }
  };

  const setDashboardViewMode = (mode: 'admin' | 'ess') => {
    setDashboardViewModeState(mode);
    try {
      localStorage.setItem("hrms_dashboard_view_mode", mode);
    } catch (e) {}
  };

  const switchDashboardView = (mode: 'admin' | 'ess') => {
    setDashboardViewMode(mode);
    setActiveTabState('overview');
    if (location.pathname !== '/' && location.pathname !== '/overview') {
      navigate('/overview');
    }
  };

  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem("hrms_auth_token"));
  });

  // Clock-in State
  const [isCheckedIn, setIsCheckedIn] = useState<boolean>(false);
  const [checkInTime, setCheckInTime] = useState<string | null>(null);
  const [workingSeconds, setWorkingSeconds] = useState<number>(0);
  const [punchState, setPunchState] = useState<
    'not_punched' | 'working' | 'pending_punch_out' | 'completed' | 'missed_punch_out'
  >('not_punched');
  const [shiftEnd, setShiftEnd] = useState<string | null>(null);

  const [isPunching, setIsPunching] = useState<boolean>(false);

  const syncTodayStatus = useCallback(async () => {
    try {
      const res = await attendanceService.getToday();
      if (res.success && res.data) {
        setIsCheckedIn(Boolean(res.data.isCheckedIn));
        if (res.data.punchIn) setCheckInTime(res.data.punchIn);
        if (typeof res.data.elapsedSeconds === 'number') {
          setWorkingSeconds(res.data.elapsedSeconds);
        }
        if (res.data.punchState) setPunchState(res.data.punchState);
        if (res.data.shiftEnd) setShiftEnd(res.data.shiftEnd);
        if (res.data.allowMobilePunch !== undefined || res.data.canMobilePunch !== undefined) {
          setCurrentUser((prev) => ({
            ...prev,
            allowMobilePunch: res.data.allowMobilePunch ?? prev.allowMobilePunch,
            canMobilePunch: res.data.canMobilePunch ?? (prev as any).canMobilePunch,
          }));
        }
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      syncTodayStatus();
    }
  }, [isAuthenticated, syncTodayStatus]);

  // Data Stores
  const [employees, setEmployees] =
    useState<BackendEmployee[]>(MASTER_EMPLOYEES);
  const [attendanceRecords, setAttendanceRecords] =
    useState<AttendanceRecord[]>(initialAttendance);
  const [leaveBalances, setLeaveBalances] =
    useState<LeaveBalance[]>(initialLeaveBalances);
  const [leaveRequests, setLeaveRequests] =
    useState<LeaveRequest[]>(initialLeaveRequests);
  const [payslips, setPayslips] = useState<PayslipItem[]>(initialPayslips);
  const [jobOpenings, setJobOpenings] =
    useState<JobOpening[]>(initialJobOpenings);
  const [candidates, setCandidates] = useState<Candidate[]>(initialCandidates);
  const [expenseClaims, setExpenseClaims] =
    useState<ExpenseClaim[]>(initialExpenses);
  const [assets, setAssets] = useState<CompanyAsset[]>(initialAssets);
  // Persistent tombstone tracking for permanently deleted deliverables
  const DELETED_TASKS_KEY = "cmk_hrms_deleted_task_ids";

  const getDeletedTaskIds = (): Set<string> => {
    try {
      const saved = localStorage.getItem(DELETED_TASKS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch (e) {}
    return new Set();
  };

  const saveDeletedTaskIds = (ids: Set<string>) => {
    try {
      // Maintain up to 500 tombstones to keep storage clean
      const arr = Array.from(ids).slice(-500);
      localStorage.setItem(DELETED_TASKS_KEY, JSON.stringify(arr));
    } catch (e) {}
  };

  const isTaskCompleted = (t: TaskItem): boolean => {
    if (!t) return false;
    if (t.completed) return true;
    if (t.progress === 100) return true;
    if (t.reviewStatus === "approved") return true;
    if (
      Array.isArray(t.subtasks) &&
      t.subtasks.length > 0 &&
      t.subtasks.every((s) => s.done)
    )
      return true;
    return false;
  };

  const normalizeTask = (t: TaskItem): TaskItem => {
    const completed = isTaskCompleted(t);
    const hasSubtasks = Array.isArray(t.subtasks) && t.subtasks.length > 0;
    const status: TaskStatus = t.status || (completed ? "completed" : "todo");

    if (completed) {
      return {
        ...t,
        status:
          status === "todo" || status === "in_progress" ? "completed" : status,
        completed: true,
        progress: 100,
        priority: t.priority || "medium",
        deadline: t.deadline || t.dueDate || null,
        department: t.department || "Operations",
        comments: Array.isArray(t.comments) ? t.comments : [],
        attachments: Array.isArray(t.attachments) ? t.attachments : [],
        subtasks: hasSubtasks
          ? t.subtasks.map((s) => ({ ...s, done: true }))
          : t.subtasks || [],
      };
    }

    if (hasSubtasks) {
      const doneCount = t.subtasks.filter((s) => s.done).length;
      const progress = Math.round((doneCount / t.subtasks.length) * 100);
      return {
        ...t,
        status: progress === 100 ? "completed" : status,
        progress,
        completed: progress === 100,
        priority: t.priority || "medium",
        deadline: t.deadline || t.dueDate || null,
        department: t.department || "Operations",
        comments: Array.isArray(t.comments) ? t.comments : [],
        attachments: Array.isArray(t.attachments) ? t.attachments : [],
      };
    }

    return {
      ...t,
      status,
      progress: t.progress ?? 0,
      completed: Boolean(t.completed),
      priority: t.priority || "medium",
      deadline: t.deadline || t.dueDate || null,
      department: t.department || "Operations",
      comments: Array.isArray(t.comments) ? t.comments : [],
      attachments: Array.isArray(t.attachments) ? t.attachments : [],
      subtasks: t.subtasks || [],
    };
  };

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const deletedIds = getDeletedTaskIds();
      const saved = localStorage.getItem("cmk_hrms_tasks");
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((t: any) => !deletedIds.has(t.id))
            .map(normalizeTask);
        }
      }
      return initialTasks
        .filter((t) => !deletedIds.has(t.id))
        .map(normalizeTask);
    } catch (e) {
      console.error("Error loading saved tasks:", e);
    }
    return initialTasks.map(normalizeTask);
  });

  // Persist sprint tasks to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem("cmk_hrms_tasks", JSON.stringify(tasks));
    } catch (e) {
      console.error("Error saving tasks to localStorage:", e);
    }
  }, [tasks]);

  // Real-time task synchronization via Socket.io, Window Focus & 12s Heartbeat Polling
  useEffect(() => {
    if (!isAuthenticated) return;
    const socket = socketManager.getSocket();
    let isSyncing = false;
    let lastSyncTime = 0;
    const handleTaskSync = () => {
      const now = Date.now();
      if (isSyncing || now - lastSyncTime < 8000) return;
      isSyncing = true;
      lastSyncTime = now;

      taskService
        .getTasks()
        .then((res) => {
          // Always honor a successful server response, including an empty list, so
          // role-scoped visibility holds (e.g. an employee with no assigned tasks
          // sees none rather than stale/demo data).
          if (res?.data && Array.isArray(res.data)) {
            const deletedIds = getDeletedTaskIds();
            const activeTasks = res.data
              .filter((t: any) => !deletedIds.has(t.id))
              .map(normalizeTask);
            setTasks(activeTasks);
            try {
              localStorage.setItem(
                "cmk_hrms_tasks",
                JSON.stringify(activeTasks),
              );
            } catch (e) {}
          }
        })
        .catch(() => {})
        .finally(() => {
          isSyncing = false;
        });
    };

    // Initial fetch on mount
    // Socket.io real-time listeners
    socket.on("task:created", handleTaskSync);
    socket.on("task:status_changed", handleTaskSync);
    socket.on("task:review_decided", handleTaskSync);
    socket.on("task:subtask_toggled", handleTaskSync);

    const handleTaskDeleted = (data: any) => {
      const deletedId =
        typeof data === "string" ? data : data?.id || data?.taskId;
      if (deletedId) {
        const deletedIds = getDeletedTaskIds();
        deletedIds.add(deletedId);
        saveDeletedTaskIds(deletedIds);

        setTasks((prev) => {
          const next = prev.filter((t) => t.id !== deletedId);
          try {
            localStorage.setItem("cmk_hrms_tasks", JSON.stringify(next));
          } catch (e) {}
          return next;
        });
      } else {
        handleTaskSync();
      }
    };
    socket.on("task:deleted", handleTaskDeleted);

    const handleEmployeeUpdated = (updatedEmp: any) => {
      if (!updatedEmp) return;
      const empId = updatedEmp.id;
      const empUserId = updatedEmp.userId || updatedEmp.user?.id;
      const empCode = updatedEmp.employee_code || updatedEmp.employeeCode;
      const rawNewAvatar = updatedEmp.avatar || updatedEmp.user?.avatar;
      const newAvatar = rawNewAvatar ? resolveAvatarUrl(rawNewAvatar) : undefined;
      const newFacePhotoUrl = updatedEmp.facePhotoUrl ? resolveAvatarUrl(updatedEmp.facePhotoUrl) : undefined;

      // 1. Update in employees state array
      setEmployees((prev) => {
        const index = prev.findIndex((e) => e.id === empId || (empCode && (e.employee_code === empCode || (e as any).employeeCode === empCode)));
        if (index === -1) return prev;
        const next = [...prev];
        const existing = next[index];
        next[index] = {
          ...existing,
          ...updatedEmp,
          avatar: newAvatar || existing.avatar,
          ...(newFacePhotoUrl ? { facePhotoUrl: newFacePhotoUrl } : {}),
          name: updatedEmp.name || updatedEmp.user?.name || existing.name,
        };
        return next;
      });

      // 1b. Update selectedEmployee & sessionStorage if currently viewing this employee
      setSelectedEmployee((prevSel) => {
        if (!prevSel) return prevSel;
        const selMatch =
          prevSel.id === empId ||
          (empCode &&
            (prevSel.employee_code === empCode ||
              (prevSel as any).employeeCode === empCode));
        if (!selMatch) return prevSel;
        const updatedSel = {
          ...prevSel,
          ...updatedEmp,
          avatar: newAvatar || prevSel.avatar,
          ...(newFacePhotoUrl ? { facePhotoUrl: newFacePhotoUrl } : {}),
          name: updatedEmp.name || updatedEmp.user?.name || prevSel.name,
        };
        try {
          sessionStorage.setItem("selected_employee_data", JSON.stringify(updatedSel));
        } catch {}
        return updatedSel;
      });

      // 2. If updated employee matches currentUser, immediately update currentUser in state & localStorage
      let matchedSelf = false;
      setCurrentUser((prevUser) => {
        if (!prevUser) return prevUser;
        const cleanPrevId = prevUser.id ? prevUser.id.replace(/^usr-/, '') : '';
        const isMatch =
          prevUser.id === empUserId ||
          cleanPrevId === empUserId ||
          prevUser.id === empId ||
          cleanPrevId === empId ||
          (prevUser as any).employeeId === empId ||
          (empCode && prevUser.employeeCode === empCode);

        if (isMatch) {
          matchedSelf = true;
          const updatedUser = {
            ...prevUser,
            ...(newAvatar ? { avatar: newAvatar } : {}),
            ...(newFacePhotoUrl ? { facePhotoUrl: newFacePhotoUrl } : {}),
            name: updatedEmp.name || updatedEmp.user?.name || prevUser.name,
            phone: updatedEmp.phone || updatedEmp.user?.phone || prevUser.phone,
          };
          try {
            localStorage.setItem("hrms_user_data", JSON.stringify(updatedUser));
            localStorage.setItem("hrms_user", JSON.stringify(updatedUser));
            localStorage.setItem("hrms_current_user", JSON.stringify(updatedUser));
          } catch (e) {}
          try {
            const authStore = useAuthStore.getState();
            if (authStore && authStore.setUser) {
              authStore.setUser(updatedUser);
            }
          } catch {}
          return updatedUser;
        }
        return prevUser;
      });

      if (matchedSelf) {
        authService.getProfile().then((res) => {
          if (res.success && res.data?.avatar) {
            const canonicalAvatar = resolveAvatarUrl(res.data.avatar);
            const canonicalFace = res.data.facePhotoUrl ? resolveAvatarUrl(res.data.facePhotoUrl) : undefined;
            setCurrentUser((prevUser) => {
              if (!prevUser) return prevUser;
              const synced = {
                ...prevUser,
                avatar: canonicalAvatar,
                ...(canonicalFace ? { facePhotoUrl: canonicalFace } : {}),
              };
              try {
                localStorage.setItem("hrms_user_data", JSON.stringify(synced));
                localStorage.setItem("hrms_user", JSON.stringify(synced));
              } catch {}
              return synced;
            });
          }
        }).catch(() => {});
      }
    };
    socket.on("employee:updated", handleEmployeeUpdated);

    const handleLeaveSync = () => {
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["leave-timeline"] });
    };
    socket.on("leave:status_changed", handleLeaveSync);

    // Sync on window focus and visibility change (sockets handle real-time updates)
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        handleTaskSync();
      }
    };
    window.addEventListener("focus", handleTaskSync);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("focus", handleTaskSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      socket.off("task:created", handleTaskSync);
      socket.off("task:status_changed", handleTaskSync);
      socket.off("task:review_decided", handleTaskSync);
      socket.off("task:subtask_toggled", handleTaskSync);
      socket.off("task:deleted", handleTaskDeleted);
      socket.off("employee:updated", handleEmployeeUpdated);
      socket.off("leave:status_changed", handleLeaveSync);
    };
  }, [isAuthenticated]);

  // ==================== PROJECTS ====================
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  const refreshProjects = async () => {
    try {
      const res = await projectService.getProjects();
      if (res?.data && Array.isArray(res.data)) {
        setProjects(res.data as ProjectItem[]);
      }
    } catch (err) {
      // Non-fatal: projects are optional for task creation
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    refreshProjects();
  }, [isAuthenticated]);

  const createProject: HRMSContextType["createProject"] = async (payload) => {
    try {
      const res = await projectService.create(payload);
      if (res?.data) {
        const created = res.data as ProjectItem;
        setProjects((prev) => [created, ...prev]);
        showToast(`Project "${created.name}" created.`);
        return created;
      }
    } catch (err: any) {
      showToast(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to create project.",
      );
    }
    return null;
  };

  const [aiInsights] = useState<AIInsight[]>(initialAIInsights);
  const [dailyActivityReports, setDailyActivityReports] = useState<DailyActivityReport[]>([]);

  // Fetch real Daily Activity Reports for authenticated user & role scope
  const refreshDARs = async (params?: { date?: string; startDate?: string; endDate?: string }) => {
    if (!isAuthenticated) return;
    try {
      const res = await darApi.getDARs(params);
      if (res.success && Array.isArray(res.data)) {
        setDailyActivityReports((prev) => {
          if (!params || (!params.date && !params.startDate)) {
            return res.data;
          }
          const map = new Map<string, DailyActivityReport>();
          prev.forEach((r) => map.set(r.id, r));
          res.data.forEach((r) => map.set(r.id, r));
          return Array.from(map.values());
        });
      }
    } catch (err) {
      console.warn('[HRMSContext] Failed to load DARs:', err);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.id) {
      setDailyActivityReports([]);
      return;
    }
    refreshDARs();

    const socket = socketManager.getSocket();
    const handleDARSubmitted = (data: any) => {
      refreshDARs();
      if (data?.employeeName) {
        showToast(`Daily Activity Report submitted by ${data.employeeName}`);
      }
    };
    const handleDARReviewed = () => {
      refreshDARs();
    };
    const handleDARRejected = () => {
      refreshDARs();
    };

    socket.on('dar:submitted', handleDARSubmitted);
    socket.on('dar:reviewed', handleDARReviewed);
    socket.on('dar:rejected', handleDARRejected);

    return () => {
      socket.off('dar:submitted', handleDARSubmitted);
      socket.off('dar:reviewed', handleDARReviewed);
      socket.off('dar:rejected', handleDARRejected);
    };
  }, [isAuthenticated, currentUser?.id]);

  const submitDAR = async (
    input: Partial<DailyActivityReport> & { isDraft?: boolean },
  ) => {
    const targetDate = input.date || new Date().toISOString().split("T")[0];
    const now = new Date();
    const [y, m, d] = targetDate.split("-").map(Number);
    const cutoff = new Date(y, m - 1, d, 23, 59, 59, 999);
    const isOnTime = now.getTime() <= cutoff.getTime();

    let status: DailyActivityReport["status"];
    if (input.isDraft) {
      status = "draft";
    } else {
      status = isOnTime ? "submitted" : "late";
    }

    const empId = currentUser.id || currentUser.employeeCode || '';
    const existingIndex = dailyActivityReports.findIndex(
      (r) =>
        r.date === targetDate &&
        (r.employeeId === empId ||
          r.employeeCode === (currentUser.employeeCode || ''))
    );

    const existingDAR =
      existingIndex >= 0 ? dailyActivityReports[existingIndex] : null;
    const isRevision = existingDAR?.status === "rejected" && !input.isDraft;
    const newRevisionCount = isRevision
      ? (existingDAR?.revisionCount || 0) + 1
      : existingDAR?.revisionCount || 0;

    // Don't overwrite reviewed/approved status on update
    if (
      existingDAR &&
      (existingDAR.status === "reviewed" || existingDAR.status === "approved")
    ) {
      status = existingDAR.status;
    }

    const validTasks = input.tasksCompleted || [];
    const calculatedHours = input.totalHoursWorked || (validTasks.length > 0 ? validTasks.reduce((s, t) => s + (Number(t.hours) || 0), 0) : 8.0);

    const reportData: DailyActivityReport = {
      id:
        existingIndex >= 0
          ? dailyActivityReports[existingIndex].id
          : `dar-${targetDate}-${empId}`,
      employeeId: empId,
      employeeCode: currentUser.employeeCode || '',
      employeeName: currentUser.name || '',
      department: currentUser.department || '',
      designation: currentUser.designation || '',
      branch: currentUser.branch || '',
      avatar: currentUser.avatar,
      date: targetDate,
      tasksCompleted: validTasks,
      totalHoursWorked: calculatedHours,
      summary: input.summary || "",
      challenges: input.challenges || "",
      nextDayPlan: input.nextDayPlan || "",
      attachments: input.attachments || [],
      status,
      submittedAt: input.isDraft
        ? existingDAR?.submittedAt || new Date().toISOString()
        : new Date().toISOString(),
      revisionCount: newRevisionCount,
      rejectionReason: isRevision ? undefined : existingDAR?.rejectionReason,
    };

    let updatedList: DailyActivityReport[];
    if (existingIndex >= 0) {
      updatedList = [...dailyActivityReports];
      updatedList[existingIndex] = {
        ...updatedList[existingIndex],
        ...reportData,
      };
    } else {
      updatedList = [reportData, ...dailyActivityReports];
    }

    setDailyActivityReports(updatedList);

    if (input.isDraft) {
      showToast("DAR saved as draft.");
    } else if (isRevision) {
      showToast("Revised DAR re-submitted successfully!");
    } else {
      showToast(
        existingIndex >= 0
          ? "Daily Activity Report updated successfully!"
          : "Daily Activity Report submitted successfully (Counted on time)!",
      );
    }

    try {
      const res = await darApi.submitDAR({
        date: targetDate,
        tasksCompleted: reportData.tasksCompleted,
        totalHoursWorked: reportData.totalHoursWorked,
        summary: reportData.summary,
        challenges: reportData.challenges,
        nextDayPlan: reportData.nextDayPlan,
        attachments: reportData.attachments,
        isDraft: input.isDraft,
      });
      if (res?.success && res.data) {
        setDailyActivityReports((prev) => {
          const idx = prev.findIndex((r) => r.id === res.data.id || (r.date === targetDate && r.employeeId === res.data.employeeId));
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = res.data;
            return next;
          }
          return [res.data, ...prev];
        });
      }
    } catch (err: any) {
      console.warn('[HRMSContext.submitDAR] Server submit error:', err);
    }
  };

  const reviewDAR = async (
    id: string,
    status: "reviewed" | "approved" = "reviewed",
    remarks?: string,
  ) => {
    try {
      const res = await darApi.reviewDAR(id, { status, remarks });
      if (res?.success) {
        setDailyActivityReports((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status, reviewedByName: currentUser.name, reviewRemarks: remarks } : r))
        );
        showToast(`DAR marked as ${status} successfully.`);
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to review DAR.');
    }
  };

  const rejectDAR = async (id: string, rejectionReason: string) => {
    try {
      const res = await darApi.rejectDAR(id, { rejectionReason });
      if (res?.success) {
        setDailyActivityReports((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: 'rejected', rejectionReason } : r))
        );
        showToast("DAR rejected and sent back to employee for revision.");
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to reject DAR.');
    }
  };

  const remindPendingDAR = async (employeeId: string, employeeName: string) => {
    try {
      const res = await darApi.sendReminder(employeeId);
      if (res?.success) {
        showToast(`DAR submission reminder sent to ${employeeName}`);
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to send reminder.');
    }
  };

  // Company Events & Celebrations State
  const [companyEvents, setCompanyEvents] = useState<CompanyEvent[]>(() => {
    try {
      const saved = localStorage.getItem("cmk_hrms_events");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return INITIAL_COMPANY_EVENTS;
  });

  const [employeeAchievements, setEmployeeAchievements] = useState<
    EmployeeAchievement[]
  >(() => {
    try {
      const saved = localStorage.getItem("cmk_hrms_achievements");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return INITIAL_ACHIEVEMENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem("cmk_hrms_events", JSON.stringify(companyEvents));
    } catch (e) {}
  }, [companyEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "cmk_hrms_achievements",
        JSON.stringify(employeeAchievements),
      );
    } catch (e) {}
  }, [employeeAchievements]);

  // Load live events from backend if available
  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchBackendEvents = async () => {
      try {
        const res = await eventService.getEvents();
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          setCompanyEvents(res.data);
        }
      } catch (err) {
        // Use seed/localStorage fallback
      }
    };
    fetchBackendEvents();
  }, [isAuthenticated]);

  const createCompanyEvent = async (
    eventData: Partial<CompanyEvent>,
  ): Promise<CompanyEvent> => {
    const newEvent: CompanyEvent = {
      id: `evt-${Date.now()}`,
      title: eventData.title || "Upcoming Event",
      description: eventData.description || "",
      eventType: eventData.eventType || "celebration",
      eventDate: eventData.eventDate || new Date().toISOString().split("T")[0],
      startTime: eventData.startTime || "10:00 AM",
      endTime: eventData.endTime || "05:00 PM",
      isAllDay: eventData.isAllDay || false,
      venue: eventData.venue || "Corporate Campus & Lawns",
      targetAudience: eventData.targetAudience || "all",
      themeColor: eventData.themeColor || "#EC4899",
      organizer: eventData.organizer || "HR Team",
      dressCode: eventData.dressCode || "",
      status: "upcoming",
      rsvpCount: 0,
      isRsvpd: false,
      createdByName: currentUser.name,
      createdAt: new Date().toISOString(),
    };

    setCompanyEvents((prev) => [newEvent, ...prev]);
    showToast(
      `🎉 "${newEvent.title}" event scheduled & published to all employees!`,
    );

    try {
      await eventService.createEvent(newEvent);
    } catch (e) {}

    return newEvent;
  };

  const updateCompanyEvent = async (
    id: string,
    updates: Partial<CompanyEvent>,
  ): Promise<CompanyEvent> => {
    let updatedEvent: any = null;
    setCompanyEvents((prev) =>
      prev.map((evt) => {
        if (evt.id === id) {
          updatedEvent = {
            ...evt,
            ...updates,
            updatedAt: new Date().toISOString(),
          };
          return updatedEvent;
        }
        return evt;
      }),
    );
    showToast("Upcoming event details updated successfully.");
    try {
      await eventService.updateEvent(id, updates);
    } catch (e) {}
    return updatedEvent;
  };

  const deleteCompanyEvent = async (id: string): Promise<void> => {
    setCompanyEvents((prev) => prev.filter((e) => e.id !== id));
    showToast("Event removed from schedule.");
    try {
      await eventService.deleteEvent(id);
    } catch (e) {}
  };

  const rsvpCompanyEvent = async (id: string): Promise<void> => {
    setCompanyEvents((prev) =>
      prev.map((e) => {
        if (e.id === id) {
          const nextRsvpd = !e.isRsvpd;
          return {
            ...e,
            isRsvpd: nextRsvpd,
            rsvpCount: (e.rsvpCount || 0) + (nextRsvpd ? 1 : -1),
          };
        }
        return e;
      }),
    );
    showToast("RSVP confirmed! See you at the celebration 🎉");
    try {
      await eventService.rsvpEvent(id);
    } catch (e) {}
  };

  const createEmployeeAchievement = async (
    data: Partial<EmployeeAchievement>,
  ): Promise<EmployeeAchievement> => {
    const newAch: EmployeeAchievement = {
      id: `ach-${Date.now()}`,
      employeeId: data.employeeId || "emp-unknown",
      employeeCode: data.employeeCode,
      employeeName: data.employeeName || "Staff Member",
      department: data.department || "GENERAL",
      avatar:
        data.avatar ||
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
      title: data.title || "Star Performer",
      category: data.category || "excellence",
      description: data.description || "",
      awardDate: data.awardDate || new Date().toISOString().split("T")[0],
      badgeIcon: data.badgeIcon || "trophy",
      awardedBy: data.awardedBy || currentUser.name,
      createdAt: new Date().toISOString(),
    };

    setEmployeeAchievements((prev) => [newAch, ...prev]);
    showToast(`🏆 Achievement recognized for ${newAch.employeeName}!`);

    try {
      await eventService.createAchievement(newAch);
    } catch (e) {}

    return newAch;
  };

  const sendCelebrationWish = (
    id: string,
    employeeName: string,
    eventType: string,
  ) => {
    showToast(`💖 Warm ${eventType} wishes sent to ${employeeName}!`);
  };

  // ============================================================
  // PERSONAL TO-DO LIST STATE (PER USER: EMPLOYEE & HR)
  // ============================================================
  const [personalTodos, setPersonalTodos] = useState<PersonalTodoItem[]>(() => {
    try {
      const storageKey = `cmk_personal_todos_${currentUser?.id || activeRole}`;
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return getInitialPersonalTodos(activeRole);
  });

  // Sync to localStorage
  useEffect(() => {
    try {
      const storageKey = `cmk_personal_todos_${currentUser?.id || activeRole}`;
      localStorage.setItem(storageKey, JSON.stringify(personalTodos));
    } catch (e) {}
  }, [personalTodos, currentUser?.id, activeRole]);

  // Load from backend REST API
  const refreshPersonalTodos = async () => {
    try {
      const res = await personalTodoService.getTodos();
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        setPersonalTodos(res.data);
      } else {
        const storageKey = `cmk_personal_todos_${currentUser?.id || activeRole}`;
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          setPersonalTodos(JSON.parse(saved));
        } else {
          setPersonalTodos(getInitialPersonalTodos(activeRole));
        }
      }
    } catch (err) {
      // Offline fallback
    }
  };

  const addPersonalTodo = async (input: {
    title: string;
    description?: string;
    category?: PersonalTodoCategory;
    priority?: PersonalTodoPriority;
    dueDate?: string;
    dueTime?: string;
  }): Promise<PersonalTodoItem> => {
    const tempId = `todo-${Date.now()}`;
    const newTodo: PersonalTodoItem = {
      id: tempId,
      userId: currentUser.id,
      title: input.title,
      description: input.description,
      category: input.category || (activeRole === "employee" ? "work" : "hr"),
      priority: input.priority || "medium",
      dueDate: input.dueDate || null,
      dueTime: input.dueTime || null,
      completed: false,
      completedAt: null,
      order: 0,
      createdAt: new Date().toISOString(),
    };

    setPersonalTodos((prev) => [newTodo, ...prev]);
    showToast(`Added to your personal to-do list: "${input.title}"`);

    try {
      const res = await personalTodoService.createTodo({
        title: input.title,
        description: input.description,
        category: input.category,
        priority: input.priority,
        dueDate: input.dueDate,
        dueTime: input.dueTime,
      });
      if (res?.data?.id) {
        setPersonalTodos((prev) =>
          prev.map((t) => (t.id === tempId ? { ...t, id: res.data.id } : t)),
        );
        return res.data;
      }
    } catch (e) {
      // Offline fallback
    }

    return newTodo;
  };

  const togglePersonalTodo = async (id: string) => {
    setPersonalTodos((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextCompleted = !t.completed;
          return {
            ...t,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : null,
          };
        }
        return t;
      }),
    );

    try {
      await personalTodoService.toggleTodo(id);
    } catch (e) {
      // Offline fallback
    }
  };

  const updatePersonalTodo = async (
    id: string,
    updates: Partial<PersonalTodoItem>,
  ) => {
    setPersonalTodos((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, ...updates, updatedAt: new Date().toISOString() }
          : t,
      ),
    );
    showToast("Personal to-do updated.");

    try {
      await personalTodoService.updateTodo(id, updates);
    } catch (e) {
      // Offline fallback
    }
  };

  const deletePersonalTodo = async (id: string) => {
    setPersonalTodos((prev) => prev.filter((t) => t.id !== id));
    showToast("To-do item removed.");

    try {
      await personalTodoService.deleteTodo(id);
    } catch (e) {
      // Offline fallback
    }
  };

  const clearCompletedPersonalTodos = async () => {
    setPersonalTodos((prev) => prev.filter((t) => !t.completed));
    showToast("Cleared completed personal to-dos.");

    try {
      await personalTodoService.clearCompleted();
    } catch (e) {
      // Offline fallback
    }
  };

  // Selected Employee for Detailed Dossier View
  const [selectedEmployee, setSelectedEmployee] =
    useState<BackendEmployee | null>(() => {
      try {
        const savedData = sessionStorage.getItem("selected_employee_data");
        if (savedData) {
          const parsed = JSON.parse(savedData);
          if (parsed && (parsed.id || parsed.employee_code)) return parsed;
        }
        const savedCode = sessionStorage.getItem("selected_employee_code");
        if (savedCode) {
          const found = MASTER_EMPLOYEES.find(
            (e) => String(e.employee_code) === String(savedCode),
          );
          if (found) return found;
        }
      } catch {}
      return MASTER_EMPLOYEES[1] || MASTER_EMPLOYEES[0];
    });

  const viewEmployeeDetail = (emp: BackendEmployee) => {
    if (!canViewEmployeeProfile(currentUser, emp)) {
      setToastMessage(
        `Access Restricted: You are not authorized to view ${emp.name}'s personnel dossier.`,
      );
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }
    try {
      sessionStorage.setItem(
        "selected_employee_code",
        String(emp.employee_code),
      );
      sessionStorage.setItem("selected_employee_id", String(emp.id));
      sessionStorage.setItem("selected_employee_data", JSON.stringify(emp));
    } catch {}
    setSelectedEmployee(emp);
    setActiveTab("employee_detail");
  };

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals
  const [modalState, setModalState] = useState<{
    applyLeave: boolean;
    applyPermission: boolean;
    regularize: AttendanceRecord | null;
    claimExpense: boolean;
    createTask: boolean;
    taskDetail: TaskItem | null;
    editTask: TaskItem | null;
    viewPayslip: PayslipItem | null;
    candidateProfile: Candidate | null;
    addEmployee: boolean;
    createDepartment: boolean;
    editCompensation: any | null;
    viewIdCard: any | null;
    viewProfile: boolean;
    profileTab?: "basic" | "official" | "security";
    resetPasswordEmployee?: BackendEmployee | null;
    rejectLeave: LeaveRequest | null;
    exitEmployee: BackendEmployee | null;
  }>({
    applyLeave: false,
    applyPermission: false,
    regularize: null,
    claimExpense: false,
    createTask: false,
    taskDetail: null,
    editTask: null,
    viewPayslip: null,
    candidateProfile: null,
    addEmployee: false,
    createDepartment: false,
    editCompensation: null,
    viewIdCard: null,
    viewProfile: false,
    profileTab: "basic",
    resetPasswordEmployee: null,
    rejectLeave: null,
    exitEmployee: null,
  });

  const [workingSites, setWorkingSites] = useState<WorkingSite[]>([
    {
      id: "ws-plant",
      name: "Plant",
      code: "PLANT-MAIN",
      type: "plant",
      status: "active",
    },
    {
      id: "ws-office",
      name: "Office",
      code: "OFFICE-HQ",
      type: "office",
      status: "active",
    },
  ]);

  // Load working sites on mount
  useEffect(() => {
    if (!isAuthenticated) return;
    workingSiteService
      .getWorkingSites()
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setWorkingSites(res.data);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const addWorkingSite = async (siteData: {
    name: string;
    code?: string;
    type?: string;
    address?: string;
  }) => {
    try {
      const res = await workingSiteService.createWorkingSite(siteData);
      if (res.success && res.data) {
        setWorkingSites((prev) => {
          const exists = prev.some(
            (s) =>
              s.id === res.data.id ||
              s.name.toLowerCase() === res.data.name.toLowerCase(),
          );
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
        type: (siteData.type as any) || "plant",
        status: "active",
      };
      setWorkingSites((prev) => [...prev, newSite]);
      showToast(`Working site '${newSite.name}' added!`);
      return newSite;
    }
  };

  const updateEmployeeCompensation = async (employeeId: string, data: any) => {
    try {
      const res = await employeeService.updateCompensation(employeeId, data);
      showToast("Salary & compensation structure updated successfully!");

      const cleanTargetId = String(employeeId)
        .replace(/^emp[-_](cmk[-_])?/i, "")
        .trim()
        .toLowerCase();
      const updatedStructure = (res && res.data) ? res.data : data;

      // Update selected employee in state
      setSelectedEmployee((prev: any) => {
        if (!prev) return null;
        const cleanSelectedId = String(prev.employee_code || prev.id || "")
          .replace(/^emp[-_](cmk[-_])?/i, "")
          .trim()
          .toLowerCase();
        if (
          cleanSelectedId === cleanTargetId ||
          prev.id === employeeId ||
          prev.employee_code === employeeId
        ) {
          return {
            ...prev,
            grossSalary: updatedStructure.grossSalary ?? prev.grossSalary,
            salaryStructure: {
              ...(prev.salaryStructure || {}),
              ...updatedStructure,
            },
          };
        }
        return prev;
      });

      // Update employee list in state
      setEmployees((prevEmps) =>
        prevEmps.map((emp) => {
          const cleanEmpId = String(emp.employee_code || emp.id || "")
            .replace(/^emp[-_](cmk[-_])?/i, "")
            .trim()
            .toLowerCase();
          if (
            cleanEmpId === cleanTargetId ||
            emp.id === employeeId ||
            emp.employee_code === employeeId
          ) {
            return {
              ...emp,
              grossSalary: updatedStructure.grossSalary ?? emp.grossSalary,
              salaryStructure: {
                ...(emp.salaryStructure || {}),
                ...updatedStructure,
              },
            };
          }
          return emp;
        }),
      );

      // Invalidate queries so TanStack Query refetches fresh data immediately
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee"] });
      queryClient.invalidateQueries({ queryKey: ["payroll"] });
      queryClient.invalidateQueries({ queryKey: ["payslips"] });

      return res?.data;
    } catch (err: any) {
      showToast(err.message || "Failed to update compensation");
      throw err;
    }
  };

  const updateEmployeeWorkingSite = async (
    employeeId: string,
    siteName: string,
    siteId?: string,
  ) => {
    try {
      await employeeService.updateWorkingSite(employeeId, {
        workingSite: siteName,
        workingSiteId: siteId,
      });
      showToast(`Working site updated to '${siteName}'!`);
      if (
        selectedEmployee &&
        (selectedEmployee.id === employeeId ||
          selectedEmployee.employee_code === employeeId)
      ) {
        setSelectedEmployee((prev: any) =>
          prev
            ? {
                ...prev,
                workingSite: siteName,
                workingSiteId: siteId,
              }
            : null,
        );
      }
    } catch (err: any) {
      showToast(err.message || "Failed to update working site");
    }
  };

  const [shifts, setShifts] = useState<ShiftItem[]>([
    {
      id: "shift-a",
      code: "A",
      name: "Shift A (08:30 AM - 07:00 PM)",
      inTime: "08:30 AM",
      outTime: "07:00 PM",
      cutoffTime: "07:30 AM",
      workingHours: 10.5,
      status: "active",
    },
    {
      id: "shift-b",
      code: "B",
      name: "Shift B (10:00 AM - 07:30 PM)",
      inTime: "10:00 AM",
      outTime: "07:30 PM",
      cutoffTime: "09:00 AM",
      workingHours: 9.5,
      status: "active",
    },
    {
      id: "shift-c",
      code: "C",
      name: "Shift C (10:00 AM - 07:00 PM)",
      inTime: "10:00 AM",
      outTime: "07:00 PM",
      cutoffTime: "09:00 AM",
      workingHours: 9.0,
      status: "active",
    },
    {
      id: "shift-d",
      code: "D",
      name: "Shift D (08:30 AM - 06:00 PM)",
      inTime: "08:30 AM",
      outTime: "06:00 PM",
      cutoffTime: "07:30 AM",
      workingHours: 9.5,
      status: "active",
    },
    {
      id: "shift-f",
      code: "F",
      name: "Shift F (09:00 AM - 06:00 PM)",
      inTime: "09:00 AM",
      outTime: "06:00 PM",
      cutoffTime: "06:00 AM",
      workingHours: 9.0,
      status: "active",
    },
    {
      id: "shift-o",
      code: "O",
      name: "Shift O (09:00 AM - 06:30 PM)",
      inTime: "09:00 AM",
      outTime: "06:30 PM",
      cutoffTime: "07:00 AM",
      workingHours: 9.5,
      status: "active",
    },
    {
      id: "shift-sp",
      code: "SP",
      name: "Shift SP (08:30 AM - 05:30 PM)",
      inTime: "08:30 AM",
      outTime: "05:30 PM",
      cutoffTime: "07:30 AM",
      workingHours: 9.0,
      status: "active",
    },
  ]);

  // Load shifts from backend on mount
  useEffect(() => {
    if (!isAuthenticated) return;
    shiftService
      .getShifts()
      .then((res) => {
        if (res.success && res.data && res.data.length > 0) {
          setShifts(res.data);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const addShift = async (
    shiftData: Omit<ShiftItem, "id" | "companyId" | "createdAt" | "updatedAt">,
  ) => {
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
      setShifts((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...shiftData } : s)),
      );
      showToast("Shift updated!");
    }
  };

  const deleteShift = async (id: string) => {
    try {
      await shiftService.deleteShift(id);
      setShifts((prev) => prev.filter((s) => s.id !== id));
      showToast("Shift deleted successfully!");
    } catch (err: any) {
      showToast(err.message || "Failed to delete shift");
      throw err;
    }
  };

  const updateEmployeeShift = async (
    employeeId: string,
    shift: string,
    shiftId?: string,
  ) => {
    try {
      const res = await employeeService.updateEmployee(employeeId, {
        shift,
        shiftId,
      });
      showToast(`Work shift updated to '${shift}'!`);
      if (
        selectedEmployee &&
        (selectedEmployee.id === employeeId ||
          selectedEmployee.employee_code === employeeId)
      ) {
        setSelectedEmployee((prev: any) =>
          prev
            ? {
                ...prev,
                shift,
                shiftId,
              }
            : null,
        );
      }
      if (
        currentUser &&
        (currentUser.id === employeeId ||
          currentUser.employeeCode === employeeId)
      ) {
        setCurrentUser((prev) => ({
          ...prev,
          shift,
          shiftId,
        }));
      }
      return res.data;
    } catch (err: any) {
      showToast(err.message || "Failed to update employee shift");
      throw err;
    }
  };

  const updateEmployeeManager = async (
    employeeId: string,
    managerName: string,
    managerId?: string,
  ) => {
    try {
      const res = await employeeService.updateEmployee(employeeId, {
        reportingManager: managerName,
        reporting_manager: managerName,
        reportingManagerName: managerName,
        reportingManagerId: managerId,
        reporting_manager_id: managerId,
      });
      showToast(`Reporting manager updated to '${managerName}'!`);

      // 1. Update employees list in context so all views reflect it immediately
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === employeeId || emp.employee_code === employeeId
            ? {
                ...emp,
                reporting_manager: managerName,
                reportingManager: managerName,
                reportingManagerName: managerName,
                reporting_manager_id: managerId,
                reportingManagerId: managerId,
              }
            : emp,
        ),
      );

      // 2. Update selectedEmployee if open and persist
      if (
        selectedEmployee &&
        (selectedEmployee.id === employeeId ||
          selectedEmployee.employee_code === employeeId)
      ) {
        const updatedSelected = {
          ...selectedEmployee,
          reporting_manager: managerName,
          reportingManager: managerName,
          reportingManagerName: managerName,
          reporting_manager_id: managerId,
          reportingManagerId: managerId,
        };
        setSelectedEmployee(updatedSelected);
        try {
          sessionStorage.setItem(
            "selected_employee_data",
            JSON.stringify(updatedSelected),
          );
          sessionStorage.setItem(
            "selected_employee_code",
            String(updatedSelected.employee_code),
          );
        } catch {}
      }

      // 3. Update currentUser & persist in localStorage if editing self
      if (
        currentUser &&
        (currentUser.id === employeeId ||
          currentUser.employeeCode === employeeId ||
          currentUser.id === `usr-${employeeId}`)
      ) {
        const nextUser = {
          ...currentUser,
          reportingManager: managerName,
          reporting_manager: managerName,
          reportingManagerName: managerName,
          reportingManagerId: managerId,
          reporting_manager_id: managerId,
        };
        setCurrentUser(nextUser);
        localStorage.setItem("hrms_user_data", JSON.stringify(nextUser));
      }
      return res.data;
    } catch (err: any) {
      showToast(err.message || "Failed to update reporting manager");
      throw err;
    }
  };

  // Working timer effect — isolated from Provider state to avoid tree re-rendering every second
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isCheckedIn) {
      interval = setInterval(() => {
        liveWorkingSecondsHolder += 1;
        clockListeners.forEach((fn) => fn(liveWorkingSecondsHolder));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isCheckedIn]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  const setActiveRole = (role: Role) => {
    if (role === 'employee') {
      setDashboardViewModeState('ess');
      try { localStorage.setItem('hrms_dashboard_view_mode', 'ess'); } catch (e) {}
    } else {
      updateAdminRole(role);
      setDashboardViewModeState('admin');
      try { localStorage.setItem('hrms_dashboard_view_mode', 'admin'); } catch (e) {}
    }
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
      localStorage.setItem("hrms_user_data", JSON.stringify(updatedUser));
    } else {
      setCurrentUser((prev) => ({
        ...prev,
        role,
      }));
    }
    showToast(`Switched view to: ${role.replace("_", " ").toUpperCase()}`);
  };

  const updateCurrentUserData = async (updated: Partial<User>) => {
    // 1. Strictly enforce rule: employee CANNOT change their email
    const { email: _disallowedEmail, ...allowedUpdates } = updated;

    const nextUser: User = {
      ...currentUser,
      ...allowedUpdates,
      avatar: allowedUpdates.avatar ? resolveAvatarUrl(allowedUpdates.avatar) : currentUser.avatar,
    };

    // 2. Immediate state update for snappy UI
    setCurrentUser(nextUser);

    // 3. Persist across ALL local storage keys used across the app
    try {
      localStorage.setItem("hrms_user_data", JSON.stringify(nextUser));
      localStorage.setItem("hrms_user", JSON.stringify(nextUser));
    } catch (err) {
      console.warn("Failed to write to localStorage", err);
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
          (currentUser.employeeCode &&
            (emp.employee_code === currentUser.employeeCode ||
              (emp as any).employeeCode === currentUser.employeeCode)) ||
          (currentUser.id &&
            (emp.id === currentUser.id ||
              emp.id === currentUser.id.replace("usr-", ""))) ||
          (currentUser.email &&
            emp.email &&
            emp.email.toLowerCase() === currentUser.email.toLowerCase()) ||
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
      }),
    );

    // 6. Persist to Backend API if user is logged in and sync canonical avatar URL back
    try {
      const token = localStorage.getItem("hrms_auth_token");
      if (token) {
        const profileRes = await authService.updateProfile({
          name: allowedUpdates.name,
          phone: allowedUpdates.phone || undefined,
          avatar: allowedUpdates.avatar,
        });
        const targetId = currentUser.employeeCode || currentUser.id || 'me';
        const masterRes = await employeeMasterService.updateMaster(targetId, {
          avatar: allowedUpdates.avatar || undefined,
          fullName: allowedUpdates.name || undefined,
          personalMobile: allowedUpdates.phone || undefined,
          currentAddressLine1: allowedUpdates.address || undefined,
          emergencyContact1Name: allowedUpdates.emergencyContactName || undefined,
          emergencyContact1Mobile: allowedUpdates.emergencyContactPhone || undefined,
        });

        const canonicalAvatar = resolveAvatarUrl(
          profileRes?.data?.avatar || masterRes?.data?.avatar || nextUser.avatar
        );
        const canonicalFace = profileRes?.data?.facePhotoUrl
          ? resolveAvatarUrl(profileRes.data.facePhotoUrl)
          : (nextUser as any).facePhotoUrl;

        if (canonicalAvatar) {
          const syncedUser: User = {
            ...nextUser,
            avatar: canonicalAvatar,
            ...(canonicalFace ? { facePhotoUrl: canonicalFace } : {}),
          };
          setCurrentUser(syncedUser);
          try {
            localStorage.setItem("hrms_user_data", JSON.stringify(syncedUser));
            localStorage.setItem("hrms_user", JSON.stringify(syncedUser));
          } catch {}
          try {
            const authStore = useAuthStore.getState();
            if (authStore && authStore.setUser) {
              authStore.setUser(syncedUser);
            }
          } catch {}
          setEmployees((prev) =>
            prev.map((emp) => {
              const isTarget =
                (currentUser.employeeCode &&
                  (emp.employee_code === currentUser.employeeCode ||
                    (emp as any).employeeCode === currentUser.employeeCode)) ||
                (currentUser.id &&
                  (emp.id === currentUser.id ||
                    emp.id === currentUser.id.replace("usr-", "")));
              return isTarget ? { ...emp, avatar: canonicalAvatar } : emp;
            })
          );
          setSelectedEmployee((prevSel) => {
            if (!prevSel) return prevSel;
            const isSelTarget =
              (currentUser.employeeCode &&
                (prevSel.employee_code === currentUser.employeeCode ||
                  (prevSel as any).employeeCode === currentUser.employeeCode)) ||
              (currentUser.id &&
                (prevSel.id === currentUser.id ||
                  prevSel.id === currentUser.id.replace("usr-", "")));
            return isSelTarget ? { ...prevSel, avatar: canonicalAvatar } : prevSel;
          });
        }
      }
    } catch (err) {
      console.warn("Backend profile update notice:", err);
    }

    showToast("Profile updated! Basic information saved successfully.");
  };

  const handleToggleCheckIn = async () => {
    const hasPermission = Boolean(currentUser.allowMobilePunch || (currentUser as any).canMobilePunch);
    if (!hasPermission) {
      showToast(
        "Clock In / Out restricted: Mobile & Web punch permission is not enabled for your account. Please contact HR."
      );
      return;
    }

    if (isPunching) return;
    setIsPunching(true);

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const nextType = (isCheckedIn || punchState === 'pending_punch_out') ? 'out' : 'in';
    const location = `${currentUser.branch || "Head Office"} (Web Verified)`;
    const empTarget = currentUser.employeeCode || currentUser.id;

    try {
      const res = await attendanceService.punch(
        nextType,
        location,
        empTarget,
        'web'
      );

      if (res.success) {
        if (nextType === 'out') {
          setIsCheckedIn(false);
          setPunchState('completed');
          showToast(`Clocked Out successfully at ${timeStr}. Total working hours recorded.`);

          const currentSecs = liveWorkingSecondsHolder;
          const hours = Math.floor(currentSecs / 3600);
          const mins = Math.floor((currentSecs % 3600) / 60);
          const dur = `${hours.toString().padStart(2, "0")}h ${mins.toString().padStart(2, "0")}m`;

          setAttendanceRecords((prev) => {
            const idx = prev.findIndex(
              (r) =>
                (r.date.startsWith(todayStr) || r.date.includes("Today")) &&
                (!r.employeeCode ||
                  r.employeeCode === currentUser.employeeCode ||
                  (r as any).employeeId === empTarget),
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
        } else {
          setIsCheckedIn(true);
          setCheckInTime(timeStr);
          setPunchState('working');
          showToast(`Clocked In successfully at ${timeStr} (Web Verified: ${currentUser.branch || "Head Office"})`);

          const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 35);
          const newRec: AttendanceRecord = {
            id: `att-live-${Date.now()}`,
            date: `${todayStr} (Today)`,
            punchIn: timeStr,
            punchOut: "--:--",
            workingHours: "Active",
            status: isLate ? "half_day" : "present",
            location: `${currentUser.branch || "Head Office"} (Web Verified)`,
            geofenceValid: true,
            regularizationStatus: "none",
            employeeCode: currentUser.employeeCode,
            employeeName: currentUser.name,
            department: currentUser.department,
          };

          setAttendanceRecords((prev) => {
            const filtered = prev.filter(
              (r) =>
                !(
                  (r.date.startsWith(todayStr) || r.date.includes("Today")) &&
                  (r.employeeCode === currentUser.employeeCode ||
                    (r as any).employeeId === empTarget)
                ),
            );
            return [newRec, ...filtered];
          });
        }
        await syncTodayStatus();
      } else {
        showToast(res.message || 'Failed to record punch');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to record punch';
      showToast(msg);
    } finally {
      setIsPunching(false);
    }
  };

  const isUnpaidLeaveType = (type?: string) => {
    const t = (type || "").toLowerCase().trim();
    return (
      t.includes("without pay") ||
      t === "lwp" ||
      t.includes("loss of pay") ||
      t === "lop"
    );
  };

  const addLeaveRequest = (
    req: Omit<
      LeaveRequest,
      | "id"
      | "appliedOn"
      | "status"
      | "avatar"
      | "employeeName"
      | "employeeId"
      | "department"
    >,
  ) => {
    const isOD =
      req.type.toLowerCase().includes("outdoor") ||
      req.type.trim().toUpperCase() === "OD";
    const isLwp = isUnpaidLeaveType(req.type);

    if (!isOD && !isLwp && req.days > 3) {
      showToast(
        "Error: Maximum 3 leaves can be taken per application, even with a larger quota.",
      );
      return;
    }

    const assignedMgr = currentUser.reportingManager || "Executive Management";
    const assignedMgrId = currentUser.reportingManagerId;
    const hasSubstitute = Boolean(req.substituteEmployeeId);
    const initialStatus = hasSubstitute ? ("pending_substitute" as const) : ("pending_manager" as const);
    const initialStage = hasSubstitute ? "substitute" : "manager";

    const newReq: LeaveRequest = {
      ...req,
      id: `lvr-${Date.now()}`,
      employeeId: currentUser.employeeCode,
      employeeName: currentUser.name,
      avatar: currentUser.avatar,
      department: currentUser.department,
      reportingManager: assignedMgr,
      reporting_manager: assignedMgr,
      reportingManagerId: assignedMgrId,
      appliedOn: "Today",
      status: initialStatus,
      stage: initialStage,
      substituteApprovalStatus: hasSubstitute ? "pending" : "not_required",
      managerApprovalStatus: "pending",
      hrApprovalStatus: "pending",
    };
    setLeaveRequests([newReq, ...leaveRequests]);

    // Update balance pending ONLY for regular paid leaves. Outdoor Duty & LWP do NOT cut leave balance.
    if (!isOD && !isLwp) {
      setLeaveBalances((prev) =>
        prev.map((bal) => ({
          ...bal,
          pending: bal.pending + req.days,
          remaining: Math.max(0, bal.remaining - req.days),
        })),
      );
      if (hasSubstitute) {
        showToast(
          `Leave application for ${req.days} day(s) submitted! Forwarded to covering colleague for confirmation first.`,
        );
      } else {
        showToast(
          `Leave application for ${req.days} day(s) submitted! Forwarded to Reporting Manager (${assignedMgr}) for initial approval.`,
        );
      }
    } else if (isLwp) {
      if (hasSubstitute) {
        showToast(
          `LWP application for ${req.days} day(s) submitted! Forwarded to covering colleague for confirmation first.`,
        );
      } else {
        showToast(
          `LWP application for ${req.days} day(s) submitted! Forwarded to Reporting Manager (${assignedMgr}) for initial approval.`,
        );
      }
    } else {
      showToast(
        `Outdoor Duty request for ${req.days} day(s) submitted! Forwarded to Reporting Manager (${assignedMgr}) for initial review.`,
      );
    }

    leaveService
      .apply({
        type: req.type,
        startDate: req.startDate,
        endDate: req.endDate,
        days: req.days,
        session: req.session || "full",
        reason: req.reason,
        substituteEmployeeId: req.substituteEmployeeId || undefined,
        handoverNotes: req.handoverNotes || undefined,
      })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
        queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
        queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      })
      .catch((err) => {
        showToast(err?.response?.data?.message || err?.message || "Failed to submit leave to backend");
      });
  };

  const substituteApproveLeave = async (id: string, remarks?: string) => {
    try {
      await leaveService.updateStatus(id, "pending_manager", undefined, "substitute_approve", remarks);
      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: "pending_manager",
                stage: "manager",
                substituteApprovalStatus: "approved",
                substituteRemarks: remarks,
              }
            : r,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["leave-timeline"] });
      showToast("Coverage accepted! The request has moved to reporting manager review.");
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || "Failed to accept coverage");
      throw err;
    }
  };

  const substituteDeclineLeave = async (id: string, remarks?: string) => {
    try {
      await leaveService.updateStatus(id, "substitute_declined", remarks, "substitute_decline", remarks);
      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: "substitute_declined",
                stage: "substitute",
                substituteApprovalStatus: "rejected",
                substituteRemarks: remarks,
              }
            : r,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["leave-timeline"] });
      showToast("Coverage request declined. The applicant will be notified to nominate another substitute.");
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || "Failed to decline coverage");
      throw err;
    }
  };

  const reassignLeaveSubstitute = async (
    id: string,
    substituteEmployeeId: string,
    handoverNotes?: string,
    remarks?: string,
  ) => {
    try {
      await leaveService.reassignSubstitute(id, {
        substituteEmployeeId,
        handoverNotes,
        remarks,
      });
      setLeaveRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                substituteEmployeeId,
                status: "pending_substitute",
                stage: "substitute",
                substituteApprovalStatus: "pending",
                handoverNotes: handoverNotes || r.handoverNotes,
              }
            : r,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["leave-timeline"] });
      showToast("Substitute updated! Request sent for new covering confirmation.");
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || "Failed to reassign substitute");
      throw err;
    }
  };

  const managerApproveLeave = (id: string, notes?: string) => {
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          return {
            ...r,
            status: "pending_hr",
            stage: "hr",
            managerApprovalStatus: "approved",
            managerApprovedBy: currentUser.name,
            managerApprovedAt: "Today",
          };
        }
        return r;
      }),
    );
    showToast(
      "Reporting Manager approved! Forwarded to HR for final sign-off.",
    );
    leaveService
      .updateStatus(id, "pending_hr", undefined, "manager_approve")
      .catch((err) => {
        showToast(
          err.response?.data?.message ||
            err.message ||
            "Failed to update leave status",
        );
      });
  };

  const hrApproveLeave = (id: string, notes?: string) => {
    let targetDays = 0;
    let isOD = false;
    let isLwp = false;
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          targetDays = r.days;
          isOD =
            r.type.toLowerCase().includes("outdoor") ||
            r.type.trim().toUpperCase() === "OD";
          isLwp = isUnpaidLeaveType(r.type);
          return {
            ...r,
            status: "approved",
            stage: "completed",
            hrApprovalStatus: "approved",
            hrApprovedBy: currentUser.name,
            hrApprovedAt: "Today",
          };
        }
        return r;
      }),
    );

    // Finalize balance deduction ONLY for standard paid leaves. Outdoor Duty & LWP do not reduce leave balance.
    if (!isOD && !isLwp) {
      setLeaveBalances((prev) =>
        prev.map((bal) => ({
          ...bal,
          used: bal.used + targetDays,
          pending: Math.max(0, bal.pending - targetDays),
          remaining: Math.max(0, bal.remaining - targetDays),
        })),
      );
      showToast("Leave request authorized and finalized by HR!");
    } else {
      showToast(
        "Outdoor Duty authorized and approved by HR! Marked as Present (Gone for Outdoor Duty).",
      );
    }

    leaveService
      .updateStatus(id, "approved", undefined, "hr_approve")
      .catch((err) => {
        showToast(
          err.response?.data?.message ||
            err.message ||
            "Failed to update leave status",
        );
      });
  };

  const approveLeaveRequest = (id: string) => {
    const target = leaveRequests.find((r) => r.id === id);
    if (!target) return;

    if (target.status === "pending_manager" || target.status === "pending") {
      // Stage 1: Reporting Manager forwards to HR
      managerApproveLeave(id);
    } else if (target.status === "pending_hr") {
      // Stage 2: HR final authorization
      hrApproveLeave(id);
    } else {
      showToast(`Leave request is already ${target.status}`);
    }
  };

  const rejectLeaveRequest = (id: string, reason?: string) => {
    let targetDays = 0;
    let isOD = false;
    let isLwp = false;
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          targetDays = r.days;
          isOD =
            r.type.toLowerCase().includes("outdoor") ||
            r.type.trim().toUpperCase() === "OD";
          isLwp = isUnpaidLeaveType(r.type);
          const isManagerStage =
            r.status === "pending_manager" || r.status === "pending";
          return {
            ...r,
            status: "rejected",
            stage: "completed",
            rejectionReason:
              reason ||
              (isManagerStage
                ? "Rejected by Reporting Manager"
                : "Rejected by HR"),
            managerApprovalStatus: isManagerStage
              ? "rejected"
              : r.managerApprovalStatus,
            hrApprovalStatus: !isManagerStage ? "rejected" : r.hrApprovalStatus,
          };
        }
        return r;
      }),
    );

    // Refund pending balance back to available ONLY for regular paid leaves
    if (!isOD && !isLwp) {
      setLeaveBalances((prev) =>
        prev.map((bal) => ({
          ...bal,
          pending: Math.max(0, bal.pending - targetDays),
          remaining: bal.remaining + targetDays,
        })),
      );
    }
    showToast(reason ? `Request declined: "${reason}"` : "Request declined.");
    leaveService.updateStatus(id, "rejected", reason, "reject").catch((err) => {
      showToast(
        err.response?.data?.message ||
          err.message ||
          "Failed to update leave status",
      );
    });
  };

  const cancelLeaveRequest = (id: string) => {
    let targetDays = 0;
    let isOD = false;
    let isLwp = false;
    setLeaveRequests((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          targetDays = r.days;
          isOD =
            r.type.toLowerCase().includes("outdoor") ||
            r.type.trim().toUpperCase() === "OD";
          isLwp = isUnpaidLeaveType(r.type);
          return {
            ...r,
            status: "cancelled" as const,
            stage: "completed" as const,
            rejectionReason: "Withdrawn by employee",
          };
        }
        return r;
      }),
    );

    if (!isOD && !isLwp) {
      setLeaveBalances((prev) =>
        prev.map((bal) => ({
          ...bal,
          pending: Math.max(0, bal.pending - targetDays),
          remaining: bal.remaining + targetDays,
        })),
      );
    }
    showToast("Leave request withdrawn successfully.");
    leaveService
      .updateStatus(id, "cancelled", undefined, "cancel")
      .catch((err) => {
        showToast(
          err.response?.data?.message ||
            err.message ||
            "Failed to cancel leave request",
        );
      });
  };

  const openRejectLeaveModal = (leave: LeaveRequest) => {
    setModalState((prev) => ({ ...prev, rejectLeave: leave }));
  };

  const closeRejectLeaveModal = () => {
    setModalState((prev) => ({ ...prev, rejectLeave: null }));
  };

  const openExitEmployeeModal = (emp: BackendEmployee) => {
    setModalState((prev) => ({ ...prev, exitEmployee: emp }));
  };

  const closeExitEmployeeModal = () => {
    setModalState((prev) => ({ ...prev, exitEmployee: null }));
  };

  const processEmployeeExit = async (
    empId: string,
    exitData: {
      exitType: "resignation" | "termination";
      remarks: string;
      noticePeriod?: string;
      lastWorkingDate?: string;
    },
  ) => {
    try {
      const res = await employeeService.exitEmployee(empId, exitData);
      const targetStatus =
        exitData.exitType === "termination" ? "terminated" : "resigned";

      setEmployees((prev) =>
        prev.map((e) => (e.id === empId ? { ...e, status: targetStatus } : e)),
      );
      if (selectedEmployee && selectedEmployee.id === empId) {
        setSelectedEmployee((prev) =>
          prev ? { ...prev, status: targetStatus } : null,
        );
      }

      showToast(
        res?.message ||
          `Employee marked as ${exitData.exitType}. Enterprise access revoked.`,
      );
      closeExitEmployeeModal();
      refreshEmployees();
    } catch (err: any) {
      showToast(`Exit processing failed: ${err?.message || "Server error"}`);
      throw err;
    }
  };

  const regularizeAttendance = (recordId: string, reason: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              regularizationStatus: "pending",
              regularizationReason: reason,
            }
          : rec,
      ),
    );
    showToast(
      "Attendance regularization request submitted to Reporting Manager.",
    );

    attendanceService
      .regularize({
        date: new Date().toISOString().split("T")[0],
        punchIn: "09:30 AM",
        punchOut: "06:30 PM",
        reason,
      })
      .catch(() => {});
  };

  const addExpenseClaim = (
    claim: Omit<ExpenseClaim, "id" | "status" | "submittedBy" | "avatar">,
  ) => {
    const newClaim: ExpenseClaim = {
      ...claim,
      id: `exp-${Date.now()}`,
      status: "pending",
      submittedBy: currentUser.name,
      avatar: currentUser.avatar,
    };
    setExpenseClaims([newClaim, ...expenseClaims]);
    showToast(
      `Expense voucher of ₹${claim.amount.toLocaleString()} submitted.`,
    );

    expenseService
      .submit({
        title: claim.title,
        category: claim.category,
        amount: claim.amount,
        date: claim.date,
        receiptUrl: claim.receiptUrl,
      })
      .catch(() => {});
  };

  const approveExpenseClaim = (id: string) => {
    setExpenseClaims((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: "approved" } : c)),
    );
    showToast("Expense voucher approved for reimbursement.");
    expenseService.updateStatus(id, "approved").catch(() => {});
  };

  const rejectExpenseClaim = (id: string, reason?: string) => {
    setExpenseClaims((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: "rejected" } : c)),
    );
    showToast("Expense voucher declined.");
    expenseService.updateStatus(id, "rejected").catch(() => {});
  };

  const approveRegularization = (recordId: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? { ...rec, regularizationStatus: "approved", status: "present" }
          : rec,
      ),
    );
    attendanceService.updateRegularization(recordId, "approved").catch((err) => {
      console.warn("Failed to approve regularization on backend:", err);
    });
    showToast("Attendance punch regularization approved.");
  };

  const rejectRegularization = (recordId: string, reason?: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? { ...rec, regularizationStatus: "rejected" }
          : rec,
      ),
    );
    attendanceService.updateRegularization(recordId, "rejected").catch((err) => {
      console.warn("Failed to reject regularization on backend:", err);
    });
    showToast("Attendance regularization declined.");
  };

  const addJobOpening = (
    job: Omit<JobOpening, "id" | "applicantsCount" | "status">,
  ) => {
    const newJob: JobOpening = {
      ...job,
      id: `job-${Date.now()}`,
      applicantsCount: 0,
      status: "active",
    };
    setJobOpenings((prev) => [newJob, ...prev]);
    showToast(`Job opening "${job.title}" created successfully.`);
    recruitmentService.createJob(job).catch(() => {});
  };

  const updateCandidateStatus = async (
    candidateId: string,
    status: Candidate["status"],
  ) => {
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, status } : c)),
    );
    try {
      await recruitmentService.updateCandidateStatus(candidateId, status);
    } catch (err) {
      console.warn("Failed to update candidate status on backend:", err);
    }
  };

  const refreshRecruitment = async () => {
    try {
      const [jobsRes, candRes] = await Promise.all([
        recruitmentService.getJobs(),
        recruitmentService.getCandidates(),
      ]);
      if (
        jobsRes?.data &&
        Array.isArray(jobsRes.data) &&
        jobsRes.data.length > 0
      ) {
        setJobOpenings(jobsRes.data);
      }
      if (
        candRes?.data &&
        Array.isArray(candRes.data) &&
        candRes.data.length > 0
      ) {
        setCandidates(candRes.data);
      }
    } catch (err) {
      console.warn("Failed to refresh recruitment data:", err);
    }
  };

  const toggleTaskCompletion = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const nextCompleted = !isTaskCompleted(t);
          return {
            ...t,
            completed: nextCompleted,
            progress: nextCompleted ? 100 : 0,
            subtasks: t.subtasks
              ? t.subtasks.map((st) => ({ ...st, done: nextCompleted }))
              : [],
          };
        }
        return t;
      }),
    );
    taskService.toggle(taskId).catch(() => {});
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updatedSubtasks = t.subtasks.map((st) =>
            st.id === subtaskId ? { ...st, done: !st.done } : st,
          );
          const doneCount = updatedSubtasks.filter((st) => st.done).length;
          const progress = Math.round(
            (doneCount / updatedSubtasks.length) * 100,
          );
          return {
            ...t,
            subtasks: updatedSubtasks,
            progress,
            completed: progress === 100,
          };
        }
        return t;
      }),
    );
    taskService.toggleSubtask(subtaskId).catch(() => {});
  };

  const addTask = (
    task: Omit<TaskItem, "id" | "completed" | "progress"> & {
      memberIds?: string[];
    },
  ) => {
    const { memberIds, ...taskData } = task;
    const isReview =
      taskData.taskType === "review_request" ||
      taskData.taskType === "approval_request";
    const newTask: TaskItem = {
      ...taskData,
      id: `tsk-${Date.now()}`,
      status: task.status || "todo",
      priority: task.priority || "medium",
      completed: false,
      progress: 0,
      assignedBy: currentUser.name,
      assignedById: currentUser.id,
      createdBy: currentUser.name,
      createdById: currentUser.id,
      department: task.department || "Operations",
      attachments: task.attachments || [],
      comments: [],
      isDeleted: false,
      taskType: task.taskType || "task",
      reviewer: task.reviewer || (isReview ? task.assignedTo : undefined),
      reviewStatus: isReview ? "pending_review" : "none",
      subtasks: task.subtasks || [],
    };
    setTasks([newTask, ...tasks]);
    if (isReview) {
      showToast(
        `Review & sign-off request dispatched to ${task.reviewer || task.assignedTo}.`,
      );
    } else {
      showToast(`Task assigned to ${task.assignedTo} successfully.`);
    }

    const matchedEmployee = employees.find(
      (e) =>
        e.name.toLowerCase() === (task.assignedTo || "").toLowerCase() ||
        String(e.employee_code).toLowerCase() ===
          (task.assignedTo || "").toLowerCase() ||
        e.id === task.assignedTo ||
        e.id === task.assignedToId,
    );
    const assignedId =
      task.assignedToId ||
      matchedEmployee?.id ||
      (employees.length > 0
        ? employees[0].id
        : currentUser.id.replace("usr-", ""));

    taskService
      .create({
        title: task.title,
        description: task.description,
        priority: task.priority,
        deadline: task.deadline || task.dueDate,
        dueDate: task.dueDate || task.deadline || undefined,
        assignedTo: assignedId,
        assignedToId: assignedId,
        attachments: task.attachments,
        taskType: task.taskType,
        subtasks: task.subtasks?.map((s) => s.title),
        projectId: task.projectId || null,
        memberIds: memberIds && memberIds.length > 0 ? memberIds : undefined,
      })
      .then(() => {
        taskService
          .getTasks()
          .then((res) => {
            if (res?.data && Array.isArray(res.data)) {
              const deletedIds = getDeletedTaskIds();
              const activeTasks = res.data
                .filter((t: any) => !deletedIds.has(t.id))
                .map(normalizeTask);
              setTasks(activeTasks);
            }
          })
          .catch(() => {});
      })
      .catch((err) => {
        console.warn("Backend task create warning:", err);
      });
  };

  const updateTaskReviewStatus = async (
    taskId: string,
    status: "approved" | "changes_requested",
  ) => {
    const isApproved = status === "approved";
    const previousTasks = tasks;
    const applyDecision = (t: TaskItem): TaskItem => ({
      ...t,
      reviewStatus: status,
      status: isApproved ? "completed" : "in_progress",
      completed: isApproved ? true : t.completed,
      progress: isApproved ? 100 : t.progress,
      subtasks:
        isApproved && t.subtasks
          ? t.subtasks.map((s) => ({ ...s, done: true }))
          : t.subtasks,
    });

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updated = applyDecision(t);
          if (modalState.taskDetail?.id === taskId) {
            setModalState((ms) => ({ ...ms, taskDetail: updated }));
          }
          return updated;
        }
        return t;
      }),
    );
    showToast(
      status === "approved"
        ? "Deliverable approved & signed off."
        : "Changes requested on deliverable.",
    );

    try {
      await taskService.updateReview(taskId, status);
    } catch (err: any) {
      // Revert optimistic change if the server rejects (e.g. not the reviewer)
      setTasks(previousTasks);
      const reverted = previousTasks.find((t) => t.id === taskId);
      if (reverted && modalState.taskDetail?.id === taskId) {
        setModalState((ms) => ({ ...ms, taskDetail: reverted }));
      }
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to submit review decision.";
      showToast(message);
      throw new Error(message);
    }
  };

  const updateTaskStatus = async (taskId: string, newStatus: TaskStatus) => {
    const isDone = newStatus === "completed" || newStatus === "closed";
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updated = {
            ...t,
            status: newStatus,
            completed: isDone,
            progress: isDone
              ? 100
              : newStatus === "under_review"
                ? 75
                : newStatus === "in_progress"
                  ? 50
                  : 0,
          };
          if (modalState.taskDetail?.id === taskId) {
            setModalState((ms) => ({ ...ms, taskDetail: updated }));
          }
          return updated;
        }
        return t;
      }),
    );
    showToast(`Status updated to ${newStatus.replace("_", " ")}.`);

    try {
      await taskService.updateStatus(taskId, newStatus);
    } catch (err: any) {
      console.warn("Backend updateStatus error:", err?.message || err);
    }
  };

  const addTaskComment = async (taskId: string, message: string) => {
    if (!message || !message.trim()) return;
    const newComment: TaskComment = {
      id: `cmt-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };

    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const currentComments = t.comments || [];
          const updated = { ...t, comments: [...currentComments, newComment] };
          if (modalState.taskDetail?.id === taskId) {
            setModalState((ms) => ({ ...ms, taskDetail: updated }));
          }
          return updated;
        }
        return t;
      }),
    );
    showToast("Comment added.");

    try {
      await taskService.addComment(taskId, message);
    } catch (err: any) {
      console.warn("Backend addComment error:", err?.message || err);
    }
  };

  const uploadTaskAttachment = async (taskId: string, file: File) => {
    const formData = new FormData();
    formData.append("files", file);

    try {
      const res = await taskService.uploadAttachments(taskId, formData);
      const urls: string[] = res.data?.attachments || [];
      if (urls.length > 0) {
        setTasks((prev) =>
          prev.map((t) => {
            if (t.id === taskId) {
              const updated = { ...t, attachments: urls };
              if (modalState.taskDetail?.id === taskId) {
                setModalState((ms) => ({ ...ms, taskDetail: updated }));
              }
              return updated;
            }
            return t;
          }),
        );
        showToast("Attachment uploaded.");
      }
    } catch (err: any) {
      console.warn("Upload attachment error:", err);
      showToast("Failed to upload attachment.");
    }
  };

  const editTaskItem = async (taskId: string, updates: Partial<TaskItem>) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updated = { ...t, ...updates };
          if (modalState.taskDetail?.id === taskId) {
            setModalState((ms) => ({ ...ms, taskDetail: updated }));
          }
          return updated;
        }
        return t;
      }),
    );
    showToast("Task updated successfully.");

    try {
      await taskService.update(taskId, updates);
    } catch (err: any) {
      console.warn("Backend edit task error:", err?.message || err);
    }
  };

  const deleteTask = async (taskId: string) => {
    // 1. Record ID in persistent tombstone set immediately
    const deletedIds = getDeletedTaskIds();
    deletedIds.add(taskId);
    saveDeletedTaskIds(deletedIds);

    // 2. Optimistically update local state & localStorage
    const previousTasks = [...tasks];
    const updated = previousTasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    try {
      localStorage.setItem("cmk_hrms_tasks", JSON.stringify(updated));
    } catch (e) {}

    // 3. Await server deletion
    try {
      await taskService.delete(taskId);
      showToast("Deliverable removed permanently.");
    } catch (err: any) {
      console.error("Task delete error:", err);
      if (err.response && err.response.status !== 404) {
        deletedIds.delete(taskId);
        saveDeletedTaskIds(deletedIds);
        setTasks(previousTasks);
        try {
          localStorage.setItem("cmk_hrms_tasks", JSON.stringify(previousTasks));
        } catch (e) {}
        showToast(
          "Failed to delete deliverable from server. Please try again.",
        );
      } else {
        showToast("Deliverable removed successfully.");
      }
    }
  };

  const clearCompletedTasks = async () => {
    const completedTasks = tasks.filter(isTaskCompleted);
    if (completedTasks.length === 0) return;

    const completedIds = completedTasks.map((t) => t.id);
    const previousTasks = [...tasks];

    // 1. Record IDs in persistent tombstone set immediately
    const deletedIds = getDeletedTaskIds();
    completedIds.forEach((id) => deletedIds.add(id));
    saveDeletedTaskIds(deletedIds);

    // 2. Optimistically update local state & localStorage
    const remainingTasks = previousTasks.filter(
      (t) => !completedIds.includes(t.id),
    );
    setTasks(remainingTasks);
    try {
      localStorage.setItem("cmk_hrms_tasks", JSON.stringify(remainingTasks));
    } catch (e) {}

    // 3. Await server bulk delete
    try {
      await taskService.bulkDelete(completedIds);
      showToast(
        `${completedTasks.length} completed deliverable(s) removed permanently.`,
      );
    } catch (err: any) {
      console.error("Bulk delete tasks error:", err);
      if (err.response && err.response.status !== 404) {
        completedIds.forEach((id) => deletedIds.delete(id));
        saveDeletedTaskIds(deletedIds);
        setTasks(previousTasks);
        try {
          localStorage.setItem("cmk_hrms_tasks", JSON.stringify(previousTasks));
        } catch (e) {}
        showToast("Failed to clear completed deliverables. Please try again.");
      } else {
        showToast(`${completedTasks.length} completed deliverable(s) removed.`);
      }
    }
  };

  // Restore authenticated user session on mount
  useEffect(() => {
    const token = localStorage.getItem("hrms_auth_token");
    const cachedUser = localStorage.getItem("hrms_user_data");

    if (token) {
      if (cachedUser) {
        try {
          const parsed = JSON.parse(cachedUser);
          if (parsed && (parsed.role || parsed.role?.name)) {
            const mappedRole: Role =
              ((typeof parsed.role === "string"
                ? parsed.role
                : parsed.role?.name) as Role) || "super_admin";
            setCurrentUser({
              ...defaultUser,
              ...parsed,
              role: mappedRole,
            });
            updateAdminRole(mappedRole);
            setIsAuthenticated(true);
          }
        } catch {
          // ignore cache parse error
        }
      }

      // Sync with backend API profile if available
      authService
        .getProfile()
        .then((res) => {
          if (res.success && res.data) {
            const u = res.data;
            const rawRole = typeof u.role === "string" ? u.role : u.role?.name;
            const mappedRole: Role = (rawRole as Role) || "employee";
            const freshUser: User = {
              id: `usr-${u.id}`,
              name: u.name,
              email: u.email,
              avatar: resolveAvatarUrl(u.avatar || defaultUser.avatar),
              role: mappedRole,
              employeeCode:
                u.employeeCode ||
                u.employee?.employeeCode ||
                u.employee?.employee_code ||
                "EMP-2048",
              department:
                u.department || u.employee?.department || "Operations",
              designation:
                u.designation ||
                u.employee?.designation ||
                u.role?.displayName ||
                u.role?.display_name ||
                "Staff",
              branch: u.branch || u.employee?.branch || "Head Office",
              reportingManager:
                u.reportingManager ||
                u.employee?.reportingManager ||
                u.employee?.reporting_manager ||
                "Executive Team",
              joiningDate:
                u.joiningDate ||
                u.employee?.joiningDate ||
                u.employee?.joining_date ||
                "2024-01-01",
              ...(u.confirmationStatus ? { confirmationStatus: u.confirmationStatus } : {}),
              ...(u.probationEndDate ? { probationEndDate: u.probationEndDate } : {}),
              ...(u.confirmedAt ? { confirmedAt: u.confirmedAt } : {}),
              phone: u.phone || "+91 98765 43210",
              shift:
                u.shift ||
                u.employee?.shift ||
                "General Shift (09:30 AM - 06:30 PM)",
            };
            setCurrentUser(freshUser);
            updateAdminRole(mappedRole);
            setIsAuthenticated(true);
            localStorage.setItem("hrms_user_data", JSON.stringify(freshUser));
          }
        })
        .catch((err) => {
          // If 401 Unauthorized, clear invalid session and prompt login
          if (err?.response?.status === 401) {
            localStorage.removeItem("hrms_auth_token");
            localStorage.removeItem("hrms_user_data");
            socketManager.disconnect();
            setIsAuthenticated(false);
          }
        });
    } else {
      setIsAuthenticated(false);
    }

    const handleSessionExpired = () => {
      socketManager.disconnect();
      setIsAuthenticated(false);
    };
    window.addEventListener("hrms:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("hrms:session-expired", handleSessionExpired);
    };
  }, []);

  // Synchronize live operational data across modules when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    // 1. Core workspace identity & employee roster (Primary visible dependency)
    employeeService
      .getEmployees()
      .then((res) => {
        const rawList = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || (res?.data as any)?.employees || [];
        if (rawList.length > 0) {
          // Backend data is authoritative over localStorage; sync self's canonical avatar back to currentUser
          setEmployees(rawList);
          const cachedRaw = localStorage.getItem("hrms_user_data");
          let activeUser: any = null;
          try {
            if (cachedRaw) activeUser = JSON.parse(cachedRaw);
          } catch {}

          if (activeUser) {
            const selfEmp = rawList.find((emp: any) =>
              (activeUser.employeeCode &&
                (emp.employee_code === activeUser.employeeCode ||
                  (emp as any).employeeCode === activeUser.employeeCode)) ||
              (activeUser.id &&
                (emp.id === activeUser.id ||
                  emp.id === activeUser.id.replace(/^usr-/, ""))) ||
              (activeUser.email &&
                emp.email &&
                emp.email.toLowerCase() === activeUser.email.toLowerCase())
            );
            if (selfEmp && selfEmp.avatar && selfEmp.avatar !== activeUser.avatar) {
              const resolvedSelfFace = (selfEmp as any).facePhotoUrl || activeUser.facePhotoUrl;
              const syncedUser = {
                ...activeUser,
                avatar: selfEmp.avatar,
                ...(resolvedSelfFace ? { facePhotoUrl: resolvedSelfFace } : {}),
              };
              setCurrentUser((prev) => ({
                ...prev,
                avatar: selfEmp.avatar,
                ...(resolvedSelfFace ? { facePhotoUrl: resolvedSelfFace } : {}),
              }));
              try {
                localStorage.setItem("hrms_user_data", JSON.stringify(syncedUser));
                localStorage.setItem("hrms_user", JSON.stringify(syncedUser));
              } catch {}
            }
          }

          const employeeList = rawList;

          // Synchronize selectedEmployee from live backend data on hard refresh
          const savedCode = sessionStorage.getItem("selected_employee_code");
          const savedId = sessionStorage.getItem("selected_employee_id");
          setSelectedEmployee((prev) => {
            const targetCode = savedCode || prev?.employee_code;
            const targetId = savedId || prev?.id;
            const fresh = employeeList.find(
              (e: any) =>
                (targetCode &&
                  String(e.employee_code).toLowerCase() ===
                    String(targetCode).toLowerCase()) ||
                (targetId &&
                  (e.id === targetId ||
                    e.id === `emp-cmk-${targetCode}` ||
                    e.id === `emp-${targetCode}`)),
            );
            if (fresh) {
              try {
                sessionStorage.setItem(
                  "selected_employee_data",
                  JSON.stringify(fresh),
                );
              } catch {}
              return fresh;
            }
            return prev;
          });
        }
      })
      .catch(() => {});

    // 2. Active leave balances and requests (deduplicated: fired once)
    leaveService
      .getBalances()
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || [];
        if (raw.length > 0) setLeaveBalances(raw as any);
      })
      .catch(() => {});

    leaveService
      .getRequests()
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || [];
        if (raw.length > 0) setLeaveRequests(raw as any);
      })
      .catch(() => {});

    // 3. User tasks & personal todos
    taskService
      .getTasks()
      .then((res) => {
        const raw = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || [];
        if (raw.length > 0) setTasks(raw as any);
      })
      .catch(() => {});

    refreshPersonalTodos().catch(() => {});

    // 4. Deferred secondary modules: recruitment & general attendance loaded in background without blocking initial paint
    const idleTimer = setTimeout(() => {
      attendanceService
        .getAttendance({ take: 100 })
        .then((res) => {
          const raw = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || [];
          if (raw.length > 0) setAttendanceRecords(raw as any);
        })
        .catch(() => {});

      recruitmentService
        .getJobs()
        .then((res) => {
          if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
            setJobOpenings(res.data as any);
          }
        })
        .catch(() => {});

      recruitmentService
        .getCandidates()
        .then((res) => {
          if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
            setCandidates(res.data as any);
          }
        })
        .catch(() => {});
    }, 150);

    return () => clearTimeout(idleTimer);
  }, [isAuthenticated, activeRole, currentUser?.id]);

  const refreshEmployees = async () => {
    try {
      const res = await employeeService.getEmployees();
      const raw = Array.isArray(res?.data) ? res.data : (res?.data as any)?.data || (res?.data as any)?.employees || [];
      if (raw.length > 0) {
        setEmployees(raw);
      }
    } catch (err) {
      console.warn("Failed to refresh employees:", err);
    }
  };

  const login = async (
    email: string,
    password: string = "PulsePass2026!",
    rememberMe: boolean = true,
  ) => {
    const normalizedIdentifier = email.trim().toLowerCase();
    try {
      const res = await authService.login({
        email: normalizedIdentifier,
        password,
        remember_me: rememberMe,
        device_name: "React Web Client",
      });

      if (res.success && res.data?.user) {
        const u = res.data.user;
        const rawRole = typeof u.role === "string" ? u.role : u.role?.name;
        const mappedRole: Role = (rawRole as Role) || "employee";
        const userObj: User = {
          id: `usr-${u.id}`,
          name: u.name,
          email: u.email,
          avatar: resolveAvatarUrl(u.avatar || defaultUser.avatar),
          role: mappedRole,
          employeeCode:
            u.employeeCode ||
            u.employee?.employeeCode ||
            u.employee?.employee_code ||
            "EMP-2048",
          department: u.department || u.employee?.department || "Operations",
          designation:
            u.designation ||
            u.employee?.designation ||
            u.role?.displayName ||
            u.role?.display_name ||
            "Staff",
          branch: u.branch || u.employee?.branch || "Head Office",
          reportingManager:
            u.reportingManager ||
            u.employee?.reportingManager ||
            u.employee?.reporting_manager ||
            "Executive Team",
          joiningDate:
            u.joiningDate ||
            u.employee?.joiningDate ||
            u.employee?.joining_date ||
            "2024-01-01",
          ...(u.confirmationStatus ? { confirmationStatus: u.confirmationStatus } : {}),
          ...(u.probationEndDate ? { probationEndDate: u.probationEndDate } : {}),
          ...(u.confirmedAt ? { confirmedAt: u.confirmedAt } : {}),
          phone: u.phone || "+91 98765 43210",
          shift:
            u.shift ||
            u.employee?.shift ||
            "General Shift (09:30 AM - 06:30 PM)",
        };
        setCurrentUser(userObj);
        updateAdminRole(mappedRole);
        setIsAuthenticated(true);
        localStorage.setItem("hrms_user_data", JSON.stringify(userObj));
        socketManager.authenticate(
          res.data?.token || localStorage.getItem("hrms_auth_token") || "",
        );
        showToast(`Welcome back, ${u.name}! Signed in successfully.`);
        return res;
      }
      return res;
    } catch (err: any) {
      // If backend responded with an explicit HTTP error (4xx/5xx), propagate it cleanly instead of minting an offline demo token
      if (err?.response) {
        throw err;
      }

      // Offline / Network fallback: verify against genuine MASTER_EMPLOYEES roster
      const matchedEmp = MASTER_EMPLOYEES.find(
        (emp) =>
          emp.email.toLowerCase() === normalizedIdentifier ||
          String(emp.employee_code).toLowerCase() === normalizedIdentifier,
      );

      if (matchedEmp) {
        const employeeUser: User = {
          id: matchedEmp.id,
          name: matchedEmp.name,
          email: matchedEmp.email,
          avatar: matchedEmp.avatar,
          role: (matchedEmp.role as Role) || "employee",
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
        updateAdminRole(employeeUser.role);
        setIsAuthenticated(true);
        const sessionToken = "auth_emp_" + matchedEmp.id + "_" + Date.now();
        localStorage.setItem("hrms_auth_token", sessionToken);
        localStorage.setItem("hrms_user_data", JSON.stringify(employeeUser));
        showToast(
          `Welcome back, ${employeeUser.name}! Signed in successfully.`,
        );

        return {
          success: true,
          message: "Signed in successfully",
          data: {
            token: sessionToken,
            token_type: "Bearer",
            expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
            user: employeeUser,
          },
        };
      }

      throw new Error(
        err?.response?.data?.message ||
          "Invalid credentials. No employee record matching your email or employee ID was found.",
      );
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    } finally {
      localStorage.removeItem("hrms_auth_token");
      localStorage.removeItem("hrms_user_data");
      // Clear per-user cached data so the next account on this browser never
      // inherits the previous user's tasks/projects.
      localStorage.removeItem("cmk_hrms_tasks");
      socketManager.disconnect();
      setTasks([]);
      setProjects([]);
      setIsAuthenticated(false);
      showToast("Logged out of CMK HRMS securely.");
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string,
  ) => {
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
      });
      showToast("Account password updated successfully!");
      return {
        success: true,
        message: res?.message || "Password updated successfully",
      };
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update account password";
      showToast(msg);
      return { success: false, message: msg };
    }
  };

  const resetEmployeePassword = async (
    employeeId: string,
    newPassword?: string,
  ) => {
    try {
      const res = await employeeService.resetPassword(employeeId, {
        newPassword,
      });
      const pass =
        res?.data?.temporaryPassword || newPassword || "Employee@2026";
      showToast(
        `Password for ${res?.data?.employeeName || "employee"} reset to: ${pass}`,
      );
      return {
        success: true,
        message: res?.message || "Password reset successfully",
        temporaryPassword: pass,
      };
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to reset employee password";
      showToast(msg);
      return { success: false, message: msg };
    }
  };

  const contextValue = useMemo<HRMSContextType>(() => ({
    isAuthenticated,
    login,
    logout,
    currentUser,
    activeRole,
    adminRole,
    canSwitchDashboard,
    setActiveRole,
    activeTab,
    setActiveTab,
    dashboardViewMode,
    setDashboardViewMode,
    switchDashboardView,
    selectedEmployee,
    setSelectedEmployee,
    viewEmployeeDetail,
    isCheckedIn,
    checkInTime,
    workingSeconds,
    punchState,
    shiftEnd,
    isPunching,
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
    substituteApproveLeave,
    substituteDeclineLeave,
    reassignLeaveSubstitute,
    rejectLeaveRequest,
    cancelLeaveRequest,
    openRejectLeaveModal,
    closeRejectLeaveModal,
    openExitEmployeeModal,
    closeExitEmployeeModal,
    processEmployeeExit,
    regularizeAttendance,
    approveRegularization,
    rejectRegularization,
    addExpenseClaim,
    approveExpenseClaim,
    rejectExpenseClaim,
    addJobOpening,
    updateCandidateStatus,
    refreshRecruitment,
    toggleTaskCompletion,
    toggleSubtask,
    addTask,
    projects,
    createProject,
    refreshProjects,
    updateTaskReviewStatus,
    updateTaskStatus,
    addTaskComment,
    uploadTaskAttachment,
    editTaskItem,
    deleteTask,
    clearCompletedTasks,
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
    changePassword,
    resetEmployeePassword,
    refreshEmployees,
    dailyActivityReports,
    refreshDARs,
    submitDAR,
    reviewDAR,
    rejectDAR,
    remindPendingDAR,
    companyEvents,
    employeeAchievements,
    createCompanyEvent,
    updateCompanyEvent,
    deleteCompanyEvent,
    rsvpCompanyEvent,
    createEmployeeAchievement,
    sendCelebrationWish,
    personalTodos,
    addPersonalTodo,
    togglePersonalTodo,
    updatePersonalTodo,
    deletePersonalTodo,
    clearCompletedPersonalTodos,
    refreshPersonalTodos,
  }), [
    isAuthenticated, currentUser, activeRole, adminRole, canSwitchDashboard,
    activeTab, dashboardViewMode, setDashboardViewMode, switchDashboardView,
    selectedEmployee, isCheckedIn, checkInTime, workingSeconds, punchState, shiftEnd,
    employees, attendanceRecords, leaveBalances, leaveRequests, payslips,
    jobOpenings, candidates, expenseClaims, assets, tasks, aiInsights,
    projects, modalState, toastMessage, workingSites, shifts,
    dailyActivityReports, companyEvents, employeeAchievements, personalTodos,
  ]);

  return (
    <HRMSContext.Provider value={contextValue}>
      {children}
    </HRMSContext.Provider>
  );
};

export const useHRMS = () => {
  const context = useContext(HRMSContext);
  if (!context) {
    throw new Error("useHRMS must be used within an HRMSProvider");
  }
  return context;
};