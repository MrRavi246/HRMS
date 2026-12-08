export type Role = 'super_admin' | 'hr_manager' | 'department_manager' | 'employee';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: Role;
  employeeCode: string;
  department: string;
  designation: string;
  branch: string;
  workingSite?: string;
  workingSiteId?: string;
  reportingManager: string;
  reportingManagerId?: string;
  joiningDate: string;
  phone?: string | null;
  allowMobilePunch?: boolean;
  canMobilePunch?: boolean;
  shift: string;
  shiftId?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  panNumber?: string;
  aadharNumber?: string;
  uanNumber?: string;
  esicNumber?: string;
  drivingLicense?: string;
  passportNumber?: string;
  voterId?: string;
  kycStatus?: 'pending' | 'verified' | 'rejected';
  kycVerifiedAt?: string;
  kycVerifiedBy?: string;
  companyId?: string;
}

export interface WorkingSite {
  id: string;
  name: string;
  code?: string;
  type: 'plant' | 'office' | 'warehouse' | 'other';
  address?: string;
  status: string;
}

export interface BranchItem {
  id: string;
  code: string;
  name: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string;
  timezone?: string;
  geofenceLat?: number | null;
  geofenceLng?: number | null;
  geofenceRadius?: number;
  status: string;
  weeklyOff?: string;
  employeeCount: number;
  holidayCount?: number;
  createdAt?: string;
}

export interface HolidayItem {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: string;
  type: string;
  description?: string | null;
  year: number;
  branchId?: string | null;
  branchName?: string | null;
  status: string;
  createdAt?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'on_leave' | 'holiday' | 'weekly_off';

export type PunchStateValue = 'not_punched' | 'working' | 'pending_punch_out' | 'completed' | 'missed_punch_out';

export interface AttendanceRecord {
  id: string;
  date: string;
  punchIn: string;
  lunchOut?: string | null;
  lunchIn?: string | null;
  lunchMinutes?: number | null;
  punchOut: string;
  workingHours: string;
  status: AttendanceStatus;
  location: string;
  geofenceValid: boolean;
  regularizationStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  regularizationReason?: string;
  employeeCode?: string;
  employeeName?: string;
  employeeId?: string;
  department?: string;
  designation?: string;
  branch?: string;
  shift?: string;
  source?: string;
  sourceLabel?: string;
  punchState?: PunchStateValue;
  shiftEnd?: string | null;
  missedPunchOut?: boolean;
  missedPunchOutAt?: string | null;
}

export interface MissedPunchOutRecord {
  id: string;
  date: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  designation: string;
  punchIn: string;
  shiftEnd?: string | null;
  missedPunchOutAt?: string | null;
  regularizationStatus?: string;
  avatar?: string | null;
}

export interface TodayAttendanceStatus {
  isCheckedIn: boolean;
  isOnBreak?: boolean;
  punchIn: string | null;
  punchOut: string | null;
  workingHours: string;
  status: string;
  shift?: string;
  quotaSeconds?: number;
  elapsedSeconds?: number;
  station?: string;
  breaks?: any[];
  sessions?: any[];
  punchState?: PunchStateValue;
  shiftEnd?: string | null;
  missedPunchOut?: boolean;
  missedPunchOutAt?: string | null;
}

export interface AttendancePermissionItem {
  id: string;
  companyId: string;
  employeeId: string;
  type: 'late_coming' | 'early_going';
  date: string;
  durationMinutes: number;
  expectedTime?: string;
  shiftTiming?: string;
  reason: string;
  status: 'pending' | 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | string;
  currentStage?: 'manager' | 'hr' | 'completed' | 'rejected' | string;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  managerApprovalStatus?: string;
  managerApprovedById?: string;
  managerApprovedByName?: string;
  managerApprovedAt?: string;
  hrApprovalStatus?: string;
  hrApprovedById?: string;
  hrApprovedByName?: string;
  hrApprovedAt?: string;
  rejectedStage?: string;
  rejectedByName?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    department: string;
    designation: string;
    shift?: string;
    user?: {
      name: string;
      email: string;
    };
  };
}

export interface PermissionQuota {
  totalAllowed: number;
  maxHoursPerPermission: number;
  approved: number;
  pending: number;
  used: number;
  remaining: number;
  remainingHours: number;
}

export interface PermissionBalanceResponse {
  month: number;
  year: number;
  shiftTiming: string;
  earlyGoing: PermissionQuota;
  lateComing: PermissionQuota;
  recentRequests: AttendancePermissionItem[];
}

export interface LeaveBalance {
  type: 'LEAVE' | 'PL' | 'CL' | 'SL' | 'LOP' | 'Comp-Off' | string;
  name: string;
  allocated: number;
  used: number;
  pending: number;
  remaining: number;
  monthlyAccrual?: number;
  accruedYTD?: number;
  rolloverNotice?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  rawEmployeeId?: string;
  employeeName: string;
  avatar: string;
  phone?: string | null;
  department: string;
  reportingManager?: string;
  reportingManagerId?: string | null;
  reporting_manager?: string;
  reporting_manager_id?: string | null;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  session?: 'full' | 'first_half' | 'second_half' | 'start_half' | 'end_half' | 'both_half';
  startSession?: 'full' | 'first_half' | 'second_half';
  endSession?: 'full' | 'first_half' | 'second_half';
  reason: string;
  status:
    | 'pending_substitute'
    | 'substitute_declined'
    | 'pending_manager'
    | 'pending_hr'
    | 'approved'
    | 'rejected'
    | 'pending'
    | 'cancelled'
    | (string & {});
  stage?: 'substitute' | 'manager' | 'hr' | 'completed' | (string & {});
  substituteEmployeeId?: string | null;
  substituteName?: string | null;
  substituteCode?: string | null;
  substituteDepartment?: string | null;
  substituteAvatar?: string | null;
  substituteApprovalStatus?: string;
  substituteRequestedAt?: string | null;
  substituteRespondedAt?: string | null;
  substituteRemarks?: string | null;
  handoverNotes?: string | null;
  currentStage?: string;
  rejectedStage?: string | null;
  pendingWith?: string;
  managerApprovalStatus?: 'pending' | 'approved' | 'rejected' | string;
  managerApprovedAt?: string | null;
  managerApprovedBy?: string;
  hrApprovalStatus?: 'pending' | 'approved' | 'rejected' | string;
  hrApprovedAt?: string | null;
  hrApprovedBy?: string;
  rejectionReason?: string;
  appliedOn: string;
}

export interface PayslipItem {
  id: string;
  employeeId?: string;
  employeeName?: string;
  employeeCode?: string;
  department?: string;
  designation?: string;
  avatar?: string;
  month: string;
  year: number;
  annualCtc?: number;
  grossSalary: number;
  basicSalary: number;
  hra: number;
  conveyance: number;
  specialAllowance: number;
  advanceBonus?: number;
  overtimePay?: number;
  totalEarnings?: number;
  pf: number;
  esic?: number;
  pt: number;
  tds: number;
  loanEmi: number;
  diwaliBonusDeduction?: number;
  bonusProvision?: number;
  lopDeduction?: number;
  employerPf?: number;
  employerEsic?: number;
  employerContribution?: number;
  monthlyCtc?: number;
  yearlyCtc?: number;
  periodKey?: string;
  gratuity?: number;
  totalDeductions?: number;
  netSalary: number;
  workingDays?: number;
  unpaidDays?: number;
  payableDays?: number;
  attendanceRate?: number;
  remarks?: string;
  status: 'paid' | 'processed' | 'pending';
  paidOn: string;
  bankAccount?: string;
  salaryStructure?: SalaryStructureItem;
  grade?: string;
  branch?: string;
  division?: string;
  uanNumber?: string;
  pfNumber?: string;
  panNumber?: string;
  paidDays?: number;
  presentDays?: number;
  halfDays?: number;
  lateMarks?: number;
  latePenaltyDays?: number;
  workedOnHoliday?: number;
  workedOnWeeklyOff?: number;
  missedPunchOutCount?: number;
  weeklyOffDays?: number;
  paidOffDays?: number;
  lwpDays?: number;
  plDays?: number;
  balPlDays?: number;
  payType?: 'monthly' | 'daily_wage';
  dailyWageRate?: number | null;
  payBreakdown?: any;
}

export interface SalaryStructureItem {
  id?: string;
  employeeId?: string;
  /** @deprecated Separate CTC concept removed. From now on, Annual CTC = grossSalary * 12, Monthly CTC = grossSalary */
  ctc?: number;
  grossSalary?: number;
  basicSalary?: number;
  hra?: number;
  conveyance?: number;
  specialAllowance?: number;
  pfApplicable?: boolean;
  pfType?: 'percentage' | 'amount';
  pfValue?: number;
  employerPfApplicable?: boolean;
  employerPfType?: 'percentage' | 'amount';
  employerPfValue?: number;
  esicApplicable?: boolean;
  esicType?: 'percentage' | 'amount';
  esicValue?: number;
  employerEsicApplicable?: boolean;
  employerEsicType?: 'percentage' | 'amount';
  employerEsicValue?: number;
  advanceBonusApplicable?: boolean;
  advanceBonusAmount?: number;
  advanceBonus?: number;
  ptApplicable?: boolean;
  ptAmount?: number;
  gratuityApplicable?: boolean;
  gratuityType?: 'percentage' | 'amount';
  gratuityValue?: number;
  tdsMonthly?: number;
  otherDeductions?: number;
  otherDeductionsRemarks?: string;
  diwaliBonusApplicable?: boolean;
  diwaliBonusType?: 'percentage' | 'amount';
  diwaliBonusValue?: number;
  diwaliBonusMonthlyDeduction?: number;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
}

export interface LoanItem {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  department?: string;
  avatar?: string;
  loanType: string;
  amount: number;
  monthlyEmi: number;
  tenureMonths: number;
  paidMonths: number;
  totalPaid: number;
  balanceAmount: number;
  status: 'pending' | 'active' | 'completed' | 'rejected';
  disbursedDate?: string | null;
  reason?: string;
  createdAt: string;
}

export interface JobOpening {
  id: string;
  title: string;
  department: string;
  location: string;
  experience: string;
  vacancies: number;
  applicantsCount: number;
  status: 'active' | 'draft' | 'closed';
  salaryRange: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  minExperienceYears?: number | null;
  maxExperienceYears?: number | null;
  educationRequired?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ApplicationStage =
  | 'new'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'interviewed'
  | 'selected'
  | 'rejected'
  | 'offer_sent'
  | 'offer_accepted'
  | 'offer_declined'
  | 'hired'
  | 'withdrawn';

export type CallStatus = 'pending' | 'called' | 'not_reachable' | 'callback_requested';

export interface JobApplication {
  id: string;
  candidateId: string;
  jobOpeningId: string;
  stage: ApplicationStage;
  shortlistedAt?: string | null;
  shortlistedById?: string | null;
  shortlistedByName?: string | null;
  callStatus: CallStatus;
  calledAt?: string | null;
  calledById?: string | null;
  calledByName?: string | null;
  callNotes?: string | null;
  rejectionReason?: string | null;
  matchScore?: number | null;
  canScheduleInterview?: boolean;
  candidate?: Candidate;
  jobOpening?: JobOpening;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateActivity {
  id: string;
  candidateId: string;
  applicationId?: string | null;
  type: string;
  fromStage?: string | null;
  toStage?: string | null;
  note?: string | null;
  performedById?: string | null;
  performedByName?: string | null;
  createdAt: string;
}

export type InterviewMode = 'in_person' | 'phone' | 'video';
export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export type InterviewRecommendation = 'select' | 'reject' | 'hold';

export interface InterviewFeedback {
  id?: string;
  interviewId?: string;
  interviewerEmployeeId: string;
  interviewerName?: string;
  rating: number; // 1-5
  recommendation: InterviewRecommendation;
  strengths?: string | null;
  concerns?: string | null;
  comments?: string | null;
  submittedAt?: string;
}

export interface InterviewPanelist {
  id?: string;
  employeeId: string;
  name?: string;
  department?: string;
  designation?: string;
  avatar?: string | null;
}

export interface Interview {
  id: string;
  applicationId: string;
  round: number;
  roundName?: string | null;
  scheduledAt: string;
  endsAt: string;
  durationMinutes: number;
  mode: InterviewMode;
  location?: string | null;
  meetingLink?: string | null;
  status: InterviewStatus;
  notes?: string | null;
  createdAt?: string;
  totalPanelists?: number;
  submittedFeedbackCount?: number;
  feedbackProgress?: string;
  canDecide?: boolean;
  applicationStage?: ApplicationStage;
  application?: {
    id: string;
    stage: ApplicationStage;
    callStatus: CallStatus;
  };
  job?: {
    id: string;
    title: string;
    department: string;
    location: string;
    description?: string;
    requiredSkills?: string[];
    minExperienceYears?: number | null;
    maxExperienceYears?: number | null;
  } | null;
  candidate?: {
    id: string;
    name: string;
    currentDesignation?: string | null;
    currentCompany?: string | null;
    currentLocation?: string | null;
    totalExperienceYears?: number | null;
    skills?: string[] | null;
    education?: any;
    hasResume?: boolean;
    email?: string;
    phone?: string;
    currentCtc?: number;
    expectedCtc?: number;
  } | null;
  panelists: InterviewPanelist[];
  feedbacks?: InterviewFeedback[];
  hrContact?: { name: string };
  myFeedbackSubmitted?: boolean;
  myFeedback?: Partial<InterviewFeedback> | null;
}

export interface MyInterviewsResponse {
  upcoming: Interview[];
  past: Interview[];
  pendingFeedbackCount: number;
  totalCount: number;
}

export interface ConflictWarning {
  panelistId: string;
  panelistName: string;
  type: 'leave' | 'interview';
  message: string;
  details?: any;
}

export interface JobMatchCandidate {
  candidateId: string;
  candidate: Candidate;
  overallScore: number;
  stage?: ApplicationStage | string;
  applicationId?: string;
  callStatus?: CallStatus;
  canScheduleInterview?: boolean;
  derivedFromJd?: boolean;
  breakdown: {
    requiredSkillsScore: number;
    matchedRequired: string[];
    missingRequired: string[];
    preferredSkillsScore: number;
    matchedPreferred: string[];
    missingPreferred: string[];
    experienceScore: number;
    experience: {
      candidate: number | null;
      min: number | null;
      max: number | null;
      fit: 'perfect' | 'under' | 'over' | 'unknown';
    };
    similarityScore: number;
    educationScore: number;
    educationMatch: boolean;
    locationScore: number;
    locationMatch: boolean;
  };
}

export interface CandidateEducation {
  degree: string;
  institute?: string;
  year?: string;
}

export interface Candidate {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  phoneNormalized?: string;
  experience: string;
  totalExperienceYears?: number;
  currentDesignation?: string;
  currentLocation?: string;
  source: string;
  matchScore: number;
  skills: string[];
  education?: CandidateEducation[];
  currentCtc?: number;
  expectedCtc?: number;
  noticePeriodDays?: number;
  status: 'recommended' | 'shortlisted' | 'in_interview' | 'offered' | 'rejected' | string;
  parseStatus?: 'parsed' | 'partial' | 'failed' | 'manual';
  parseConfidence?: number;
  parseNotes?: string;
  needsReview?: boolean;
  resumeFileName?: string;
  hasResume?: boolean;
  isArchived?: boolean;
  aiRecommendation: string;
  avatar: string;
  jobTitle?: string;
  jobDepartment?: string;
  jobOpeningId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CandidateFilters {
  search?: string;
  skill?: string;
  minExp?: number | string;
  maxExp?: number | string;
  location?: string;
  parseStatus?: string;
  needsReview?: boolean | string;
  jobOpeningId?: string;
  status?: string;
  includeArchived?: boolean | string;
  page?: number | string;
  limit?: number | string;
}

export interface CandidateListResponse {
  candidates: Candidate[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BulkUploadFileResult {
  fileName: string;
  result: 'created' | 'duplicate' | 'failed';
  candidateId?: string;
  duplicateOfCandidateId?: string;
  parseStatus?: 'parsed' | 'partial' | 'failed' | 'manual';
  confidence?: number;
  missingFields?: string[];
  error?: string;
}

export interface BulkUploadResponse {
  summary: {
    total: number;
    created: number;
    duplicate: number;
    failed: number;
  };
  results: BulkUploadFileResult[];
}

export interface ExpenseClaim {
  id: string;
  title: string;
  category: 'Travel' | 'Food' | 'Hotel' | 'Fuel' | 'Internet' | 'Office';
  amount: number;
  date: string;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  receiptUrl?: string;
  submittedBy: string;
  avatar: string;
}

export interface CompanyAsset {
  id: string;
  assetCode: string;
  name: string;
  category: 'Laptop' | 'Desktop' | 'Mobile' | 'SIM' | 'Accessory';
  serialNumber: string;
  assignedTo: string;
  assignedDate: string;
  warrantyExpiry: string;
  status: 'in_use' | 'available' | 'under_repair';
}

export type TaskType = 'task' | 'review_request' | 'approval_request' | 'delegation';
export type TaskStatus = 'todo' | 'in_progress' | 'under_review' | 'completed' | 'closed';
export type TaskPriority = 'high' | 'medium' | 'low' | 'urgent';

export interface TaskComment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  message: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  status?: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  deadline?: string | null;
  progress: number;
  completed: boolean;
  assignedTo: string;
  assignedToId?: string;
  assignedBy?: string;
  assignedById?: string;
  createdBy?: string;
  createdById?: string;
  department?: string;
  attachments?: string[];
  comments?: TaskComment[];
  isDeleted?: boolean;
  taskType?: TaskType;
  reviewer?: string;
  reviewStatus?: 'none' | 'pending_review' | 'approved' | 'changes_requested';
  subtasks: { id: string; title: string; done: boolean }[];
  projectId?: string | null;
  projectName?: string | null;
  projectColor?: string | null;
  assignees?: TaskAssigneeItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskAssigneeItem {
  employeeId: string;
  role: 'lead' | 'member';
  name: string;
  department?: string | null;
}

export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived';

export interface ProjectMemberItem {
  id?: string;
  employeeId: string;
  role: 'owner' | 'lead' | 'member';
  name: string;
  department?: string | null;
}

export interface ProjectItem {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  color?: string | null;
  department?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  startDate?: string | null;
  deadline?: string | null;
  members: ProjectMemberItem[];
  memberCount: number;
  taskCount: number;
  completedTaskCount: number;
  progress: number;
  createdAt?: string;
  updatedAt?: string;
}

export type NotificationType =
  | 'task_assigned'
  | 'task_review_requested'
  | 'task_approved'
  | 'task_changes_requested'
  | 'task_due_soon'
  | 'celebration_birthday'
  | 'celebration_work_anniversary'
  | 'celebration_marriage_anniversary'
  | 'mention';

export interface NotificationItem {
  id: string;
  type: NotificationType | string;
  title: string;
  body?: string | null;
  data?: any;
  entityType?: string | null;
  entityId?: string | null;
  actorName?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export type PersonalTodoCategory = 'work' | 'hr' | 'personal' | 'urgent' | 'meeting' | 'review' | 'follow_up';
export type PersonalTodoPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface PersonalTodoItem {
  id: string;
  companyId?: string;
  userId?: string;
  title: string;
  description?: string;
  category: PersonalTodoCategory;
  priority: PersonalTodoPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  completed: boolean;
  completedAt?: string | null;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AIInsight {
  id: string;
  title: string;
  description: string;
  type: 'recommendation' | 'alert' | 'prediction' | 'optimization';
  score?: number;
  actionLabel?: string;
}

export interface ShiftItem {
  id: string;
  companyId?: string;
  code: string;
  name: string;
  inTime: string;
  outTime: string;
  cutoffTime: string;
  workingHours: number;
  status: 'active' | 'inactive';
  assignedCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface KycDocumentItem {
  name?: string;
  mimeType?: string;
  fileSize?: number | string;
  id: string;
  title: string;
  category: string;
  subCategory?: string; // pan_proof, aadhar_proof, uan_proof, esic_proof, bank_proof, other
  fileName: string;
  filePath?: string;
  fileUrl?: string;
  fileType: string;
  fileSizeFormatted?: string;
  employeeId?: string;
  employeeName?: string;
  employeeCode?: string;
  verificationStatus: 'verified' | 'rejected' | 'pending';
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  expiryDate?: string | null;
  createdAt: string;
}

export interface MasterEducationItem {
  id: string;
  qualification: string;
  degreeCourse: string;
  specialization: string;
  instituteUniversity: string;
  passingYear: string;
  percentageCgpa: string;
  grade?: string;
  certificateUrl?: string;
}

export interface MasterCertificationItem {
  id: string;
  certificationName: string;
  issuingOrganization: string;
  issueDate: string;
  expiryDate?: string;
  certificateNumber?: string;
  certificateUrl?: string;
}

export interface MasterPreviousJobItem {
  id: string;
  company: string;
  designation: string;
  department?: string;
  joiningDate: string;
  leavingDate: string;
  totalExperience?: string;
  lastDrawnSalary?: string;
  reasonForLeaving?: string;
  experienceCertificateUrl?: string;
  relievingLetterUrl?: string;
}

export interface EmployeeMasterData {
  id?: string;
  companyId?: string;
  employeeId?: string;

  // 1. Employee Identity & Basic Information
  avatar?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string | null;
  age?: number | null;
  bloodGroup?: string;
  maritalStatus?: string;
  marriageDate?: string | null;
  marriageAnniversaryDate?: string | null;
  nationality?: string;
  personalMobile?: string;
  personalEmail?: string;
  officialEmail?: string;
  aadhaarNumber?: string;
  panNumber?: string;
  drivingLicenseNumber?: string;
  passportNumber?: string;
  passportExpiryDate?: string | null;

  // 2. Contact & Address
  currentAddressLine1?: string;
  currentAddressLine2?: string;
  currentCity?: string;
  currentState?: string;
  currentDistrict?: string;
  currentPincode?: string;
  currentCountry?: string;
  permanentAddressLine1?: string;
  permanentAddressLine2?: string;
  permanentCity?: string;
  permanentState?: string;
  permanentDistrict?: string;
  permanentPincode?: string;
  permanentCountry?: string;
  isPermanentSameAsCurrent?: boolean;

  // 3. Emergency Contact (Allow up to 2 Emergency Contacts)
  emergencyContact1Name?: string;
  emergencyContact1Relation?: string;
  emergencyContact1Mobile?: string;
  emergencyContact1Alternate?: string;
  emergencyContact1Address?: string;
  emergencyContact1Email?: string;
  emergencyContact1Priority?: boolean;

  emergencyContact2Name?: string;
  emergencyContact2Relation?: string;
  emergencyContact2Mobile?: string;
  emergencyContact2Alternate?: string;
  emergencyContact2Address?: string;
  emergencyContact2Email?: string;
  emergencyContact2Priority?: boolean;

  // 4. Employment Information
  employmentType?: string;
  subDepartment?: string;
  grade?: string;
  jobLevel?: string;
  functionalHead?: string;
  location?: string;
  zone?: string;
  costCentre?: string;
  businessUnit?: string;
  probationPeriod?: string;
  probationEndDate?: string | null;
  confirmationDate?: string | null;
  employmentCategory?: string;
  weeklyOff?: string;
  workMode?: string;

  // 5. Organizational Hierarchy
  companyName?: string;
  division?: string;
  region?: string;
  secondLevelManager?: string;
  departmentHead?: string;
  hrBusinessPartner?: string;

  // 6. Recruitment & Joining Information
  recruitmentSource?: string;
  referredBy?: string;
  recruitmentAgency?: string;
  applicationDate?: string | null;
  interviewDate?: string | null;
  selectedDate?: string | null;
  offerLetterDate?: string | null;
  offerLetterNumber?: string;
  joiningLocation?: string;
  joiningDesignation?: string;
  previousExperienceYears?: string;
  totalExperienceYears?: string;
  relevantExperienceYears?: string;
  joiningDocuments?: Record<string, { status: string; url?: string; uploadedAt?: string }>;

  // 7. Education & Qualification
  educationList?: MasterEducationItem[];
  certificationsList?: MasterCertificationItem[];

  // 8. Previous Employment
  previousEmployments?: MasterPreviousJobItem[];

  // Status & Tracking Metrics
  completionPercentage?: number;
  isCompleted?: boolean;
  pendingItems?: string[];
  verificationStatus?: 'pending' | 'verified' | 'rejected' | 'in_review';
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  lastRemindedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MasterTrackerRecord {
  id: string;
  masterId?: string | null;
  employeeCode: string;
  name: string;
  email: string;
  officialEmail?: string;
  avatar: string;
  department: string;
  designation: string;
  branch: string;
  phone: string;
  joiningDate: string;
  status: string;
  completionPercentage: number;
  isCompleted: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected' | 'in_review';
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  pendingItems: string[];
  pendingCount: number;
  lastRemindedAt?: string | null;
  aadhaarNumber?: string;
  panNumber?: string;
  hasEmergencyContact: boolean;
  hasAddress: boolean;
  hasEducation: boolean;
  hasPreviousExp: boolean;
  updatedAt?: string;
}

export interface MasterTrackerMetrics {
  totalEmployees: number;
  completedDossiers: number;
  pendingDossiers: number;
  inReviewQueue: number;
  verifiedDossiers: number;
  averageCompletion: number;
  missingEmergency: number;
  missingAddress: number;
  missingStatutory: number;
  missingEducation: number;
}

export interface DARTaskItem {
  id: string;
  title: string;
  description?: string;
  hours: number;
  status: 'completed' | 'in_progress' | 'blocked';
  category?: 'core_work' | 'client_meeting' | 'support' | 'documentation' | 'other';
}

export interface DailyActivityReport {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  branch?: string;
  avatar?: string;
  date: string; // YYYY-MM-DD
  reportDate?: string;
  tasksCompleted: DARTaskItem[];
  totalHoursWorked: number;
  summary: string;
  challenges?: string;
  nextDayPlan?: string;
  attachments?: string[];
  status: 'draft' | 'submitted' | 'pending' | 'reviewed' | 'late' | 'approved' | 'rejected';
  submittedAt: string; // ISO string
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  rejectionReason?: string;
  revisionCount?: number;
}

export interface PendingDARRecord {
  employeeId: string;
  employeeCode: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  department: string;
  designation: string;
  branch?: string;
  shift?: string;
  reportingManager?: string;
  status: 'pending' | 'overdue';
  date: string;
  windowIsOpen: boolean;
  cutoffTime: string;
}

export interface DARSummaryMetrics {
  date: string;
  totalExpected: number;
  totalWorkforce?: number;
  submittedCount: number;
  pendingCount: number;
  reviewedCount: number;
  approvedCount?: number;
  rejectedCount?: number;
  onLeaveCount?: number;
  complianceRate: number;
  averageHours: number;
  isWindowOpen: boolean;
  isToday: boolean;
  cutoffTime: string;
  isHoliday?: boolean;
  holidayName?: string;
}

export interface DARTrendDataPoint {
  date?: string;
  department?: string;
  submitted: number;
  reviewed: number;
  approved: number;
  rejected: number;
  late?: number;
  complianceRate?: number;
  avgHours: number;
}

export type EventCategory =
  | 'celebration'
  | 'festival'
  | 'townhall'
  | 'cultural'
  | 'sports'
  | 'milestone'
  | 'holiday';

export interface CompanyEvent {
  id: string;
  title: string;
  description?: string;
  eventType: EventCategory;
  eventDate: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  isAllDay?: boolean;
  venue?: string;
  targetAudience: 'all' | 'branch' | 'department';
  branchId?: string;
  departmentId?: string;
  bannerUrl?: string;
  themeColor?: string;
  organizer?: string;
  dressCode?: string;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  createdById?: string;
  createdByName?: string;
  rsvpCount?: number;
  isRsvpd?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface EmployeeAchievement {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  department?: string;
  avatar?: string;
  title: string;
  category: 'star_performer' | 'milestone' | 'innovation' | 'zero_defect' | 'leadership' | 'excellence';
  description?: string;
  awardDate: string; // YYYY-MM-DD
  badgeIcon?: 'trophy' | 'star' | 'medal' | 'award' | 'crown';
  awardedBy?: string;
  createdAt: string;
}

export interface CelebrationItem {
  employeeId: string;
  name: string;
  avatar: string;
  department: string;
  designation: string;
  branch?: string;
  day?: number;
  month?: number;
  nextDate?: string; // YYYY-MM-DD
  daysAway?: number;
  years?: number;
  // Optional / backwards-compatibility fields
  id?: string;
  employeeCode?: string;
  type?: 'birthday' | 'work_anniversary' | 'marriage_anniversary';
  eventDate?: string;
  daysLeft?: number;
  milestone?: string;
  yearsCompleted?: number;
  joiningDate?: string;
  anniversaryDate?: string;
  ageTurned?: number;
  wished?: boolean;
}

export interface CelebrationsSummary {
  windowDays: number;
  generatedFor: string;
  todayCount: number;
  counts: {
    birthdays: number;
    workAnniversaries: number;
    marriageAnniversaries: number;
  };
  birthdays: CelebrationItem[];
  workAnniversaries: CelebrationItem[];
  marriageAnniversaries: CelebrationItem[];
  companyEvents?: CompanyEvent[];
  achievements?: EmployeeAchievement[];
  totalCelebrationsThisMonth?: number;
}

export interface FaceKioskSummary {
  totalEmployees: number;
  enrolledCount: number;
  unenrolledCount: number;
  enrollmentRate: number;
  totalPunches: number;
  recentEnrollments: {
    enrollmentId: string;
    employeeId: string;
    employeeCode: string;
    name: string;
    department: string;
    designation: string;
    branch: string;
    avatar: string | null;
    facePhotoUrl: string | null;
    enrolledAt: string;
    totalPunches: number;
  }[];
}

export interface FaceEmployeeItem {
  id: string;
  employeeId: string;
  employeeCode: string;
  name: string;
  email: string;
  phone?: string;
  department: string;
  designation: string;
  branch: string;
  avatar: string | null;
  profileImage: string | null;
  facePhotoUrl: string | null;
  hasFaceLinked: boolean;
  faceEmbeddingId: string | null;
  confidenceThreshold?: number;
  totalPunches: number;
  enrolledAt: string | null;
  lastPunchAt: string | null;
  enrolledBy: string | null;
}
