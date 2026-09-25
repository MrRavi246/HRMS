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
  phone: string;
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
}

export interface WorkingSite {
  id: string;
  name: string;
  code?: string;
  type: 'plant' | 'office' | 'warehouse' | 'other';
  address?: string;
  status: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day' | 'on_leave' | 'holiday' | 'weekly_off';

export interface AttendanceRecord {
  id: string;
  date: string;
  punchIn: string;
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
  employeeName: string;
  avatar: string;
  department: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'pending';
  stage?: 'manager' | 'hr' | 'completed';
  managerApprovalStatus?: 'pending' | 'approved' | 'rejected';
  managerApprovedAt?: string | null;
  managerApprovedBy?: string;
  hrApprovalStatus?: 'pending' | 'approved' | 'rejected';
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
  overtimePay?: number;
  totalEarnings?: number;
  pf: number;
  esic?: number;
  pt: number;
  tds: number;
  loanEmi: number;
  diwaliBonusDeduction?: number;
  lopDeduction?: number;
  employerPf?: number;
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
}

export interface SalaryStructureItem {
  id?: string;
  employeeId?: string;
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
  ptApplicable?: boolean;
  ptAmount?: number;
  gratuityApplicable?: boolean;
  gratuityType?: 'percentage' | 'amount';
  gratuityValue?: number;
  tdsMonthly?: number;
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
}

export interface Candidate {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  experience: string;
  source: 'Naukri' | 'LinkedIn' | 'Career Portal' | 'Referral' | 'WorkIndia';
  matchScore: number;
  skills: string[];
  status: 'recommended' | 'shortlisted' | 'in_interview' | 'offered' | 'rejected';
  aiRecommendation: string;
  avatar: string;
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

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  dueDate: string;
  progress: number;
  completed: boolean;
  assignedTo: string;
  createdBy?: string;
  taskType?: TaskType;
  reviewer?: string;
  reviewStatus?: 'none' | 'pending_review' | 'approved' | 'changes_requested';
  subtasks: { id: string; title: string; done: boolean }[];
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

