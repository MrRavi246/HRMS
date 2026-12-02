
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.CompanyScalarFieldEnum = {
  id: 'id',
  name: 'name',
  slug: 'slug',
  domain: 'domain',
  status: 'status',
  notifyHrOnPunch: 'notifyHrOnPunch',
  hrPunchNotificationCopy: 'hrPunchNotificationCopy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RoleScalarFieldEnum = {
  id: 'id',
  name: 'name',
  displayName: 'displayName',
  description: 'description',
  permissions: 'permissions',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  roleId: 'roleId',
  name: 'name',
  email: 'email',
  password: 'password',
  phone: 'phone',
  avatar: 'avatar',
  status: 'status',
  customPermissions: 'customPermissions',
  lastLoginAt: 'lastLoginAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DepartmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  code: 'code',
  hodName: 'hodName',
  hodDesignation: 'hodDesignation',
  membersCount: 'membersCount',
  budget: 'budget',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  employeeCode: 'employeeCode',
  departmentId: 'departmentId',
  department: 'department',
  designationId: 'designationId',
  designation: 'designation',
  branchId: 'branchId',
  branch: 'branch',
  workingSite: 'workingSite',
  workingSiteId: 'workingSiteId',
  weeklyOff: 'weeklyOff',
  reportingManagerId: 'reportingManagerId',
  reportingManagerName: 'reportingManagerName',
  joiningDate: 'joiningDate',
  phone: 'phone',
  shift: 'shift',
  shiftId: 'shiftId',
  status: 'status',
  payType: 'payType',
  payTypeSource: 'payTypeSource',
  alwaysPresent: 'alwaysPresent',
  allowMobilePunch: 'allowMobilePunch',
  panNumber: 'panNumber',
  aadharNumber: 'aadharNumber',
  uanNumber: 'uanNumber',
  esicNumber: 'esicNumber',
  drivingLicense: 'drivingLicense',
  passportNumber: 'passportNumber',
  voterId: 'voterId',
  kycStatus: 'kycStatus',
  kycVerifiedAt: 'kycVerifiedAt',
  kycVerifiedBy: 'kycVerifiedBy',
  probationMonths: 'probationMonths',
  probationStartDate: 'probationStartDate',
  probationEndDate: 'probationEndDate',
  confirmationStatus: 'confirmationStatus',
  confirmedAt: 'confirmedAt',
  sourceCandidateId: 'sourceCandidateId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  date: 'date',
  punchIn: 'punchIn',
  lunchOut: 'lunchOut',
  lunchIn: 'lunchIn',
  lunchMinutes: 'lunchMinutes',
  punchOut: 'punchOut',
  workingHours: 'workingHours',
  status: 'status',
  location: 'location',
  geofenceValid: 'geofenceValid',
  regularizationStatus: 'regularizationStatus',
  regularizationReason: 'regularizationReason',
  missedPunchOut: 'missedPunchOut',
  missedPunchOutAt: 'missedPunchOutAt',
  approvedById: 'approvedById',
  isManualOverride: 'isManualOverride',
  manualModifiedAt: 'manualModifiedAt',
  manualModifiedById: 'manualModifiedById',
  manualRemarks: 'manualRemarks',
  source: 'source',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendancePermissionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  type: 'type',
  date: 'date',
  durationMinutes: 'durationMinutes',
  expectedTime: 'expectedTime',
  shiftTiming: 'shiftTiming',
  reason: 'reason',
  status: 'status',
  currentStage: 'currentStage',
  approvedById: 'approvedById',
  approvedByName: 'approvedByName',
  approvedAt: 'approvedAt',
  managerApprovalStatus: 'managerApprovalStatus',
  managerApprovedById: 'managerApprovedById',
  managerApprovedByName: 'managerApprovedByName',
  managerApprovedAt: 'managerApprovedAt',
  hrApprovalStatus: 'hrApprovalStatus',
  hrApprovedById: 'hrApprovedById',
  hrApprovedByName: 'hrApprovedByName',
  hrApprovedAt: 'hrApprovedAt',
  rejectedStage: 'rejectedStage',
  rejectedByName: 'rejectedByName',
  rejectionReason: 'rejectionReason',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveBalanceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  type: 'type',
  name: 'name',
  allocated: 'allocated',
  used: 'used',
  pending: 'pending',
  remaining: 'remaining',
  monthlyAccrual: 'monthlyAccrual',
  year: 'year',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveRequestScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  substituteEmployeeId: 'substituteEmployeeId',
  type: 'type',
  startDate: 'startDate',
  endDate: 'endDate',
  days: 'days',
  session: 'session',
  reason: 'reason',
  status: 'status',
  substituteApprovalStatus: 'substituteApprovalStatus',
  substituteRequestedAt: 'substituteRequestedAt',
  substituteRespondedAt: 'substituteRespondedAt',
  substituteRemarks: 'substituteRemarks',
  handoverNotes: 'handoverNotes',
  currentStage: 'currentStage',
  rejectedStage: 'rejectedStage',
  appliedOn: 'appliedOn',
  managerApprovalStatus: 'managerApprovalStatus',
  managerApprovedAt: 'managerApprovedAt',
  managerApprovedById: 'managerApprovedById',
  hrApprovalStatus: 'hrApprovalStatus',
  hrApprovedAt: 'hrApprovedAt',
  hrApprovedById: 'hrApprovedById',
  approvedById: 'approvedById',
  rejectionReason: 'rejectionReason',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveApprovalStepScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  leaveRequestId: 'leaveRequestId',
  stage: 'stage',
  action: 'action',
  actorUserId: 'actorUserId',
  actorEmployeeId: 'actorEmployeeId',
  actorName: 'actorName',
  actorRole: 'actorRole',
  remarks: 'remarks',
  fromStatus: 'fromStatus',
  toStatus: 'toStatus',
  createdAt: 'createdAt'
};

exports.Prisma.LeaveAccrualLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  days: 'days',
  source: 'source',
  createdAt: 'createdAt'
};

exports.Prisma.BulkLeaveUploadScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  token: 'token',
  fileName: 'fileName',
  uploadedBy: 'uploadedBy',
  status: 'status',
  mode: 'mode',
  asOfDate: 'asOfDate',
  rowsJson: 'rowsJson',
  totalRows: 'totalRows',
  matchedCount: 'matchedCount',
  unmatchedCount: 'unmatchedCount',
  warningCount: 'warningCount',
  expiresAt: 'expiresAt',
  appliedAt: 'appliedAt',
  createdAt: 'createdAt'
};

exports.Prisma.LeaveAdjustmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  leaveBalanceId: 'leaveBalanceId',
  type: 'type',
  mode: 'mode',
  beforeAllocated: 'beforeAllocated',
  beforeUsed: 'beforeUsed',
  beforePending: 'beforePending',
  beforeRemaining: 'beforeRemaining',
  afterAllocated: 'afterAllocated',
  afterUsed: 'afterUsed',
  afterPending: 'afterPending',
  afterRemaining: 'afterRemaining',
  delta: 'delta',
  reason: 'reason',
  asOfDate: 'asOfDate',
  bulkUploadId: 'bulkUploadId',
  createdById: 'createdById',
  createdAt: 'createdAt'
};

exports.Prisma.PayslipScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  month: 'month',
  year: 'year',
  grossSalary: 'grossSalary',
  basicSalary: 'basicSalary',
  hra: 'hra',
  conveyance: 'conveyance',
  specialAllowance: 'specialAllowance',
  advanceBonus: 'advanceBonus',
  overtimePay: 'overtimePay',
  diwaliBonusPayout: 'diwaliBonusPayout',
  totalEarnings: 'totalEarnings',
  pf: 'pf',
  employerPf: 'employerPf',
  esic: 'esic',
  pt: 'pt',
  tds: 'tds',
  loanEmi: 'loanEmi',
  salaryAdvance: 'salaryAdvance',
  otherDeductions: 'otherDeductions',
  diwaliBonusDeduction: 'diwaliBonusDeduction',
  bonusProvision: 'bonusProvision',
  employerEsic: 'employerEsic',
  lopDeduction: 'lopDeduction',
  gratuity: 'gratuity',
  totalDeductions: 'totalDeductions',
  netSalary: 'netSalary',
  monthlyCtc: 'monthlyCtc',
  periodKey: 'periodKey',
  payType: 'payType',
  dailyWageRate: 'dailyWageRate',
  paidDays: 'paidDays',
  payBreakdown: 'payBreakdown',
  workingDays: 'workingDays',
  unpaidDays: 'unpaidDays',
  remarks: 'remarks',
  status: 'status',
  paidOn: 'paidOn',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PayrollPeriodOverrideScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  payType: 'payType',
  sourceCode: 'sourceCode',
  sourceType: 'sourceType',
  sourceFilename: 'sourceFilename',
  workingDays: 'workingDays',
  paidDays: 'paidDays',
  absentDays: 'absentDays',
  presentDays: 'presentDays',
  paidLeaveDays: 'paidLeaveDays',
  unpaidLeaveDays: 'unpaidLeaveDays',
  weeklyOffDays: 'weeklyOffDays',
  holidayDays: 'holidayDays',
  monthlyCtc: 'monthlyCtc',
  dailyWageRate: 'dailyWageRate',
  grossBasic: 'grossBasic',
  grossHra: 'grossHra',
  grossOtherAllowance: 'grossOtherAllowance',
  basicSalary: 'basicSalary',
  hra: 'hra',
  otherAllowance: 'otherAllowance',
  advanceBonus: 'advanceBonus',
  grossSalary: 'grossSalary',
  pf: 'pf',
  employerPf: 'employerPf',
  esic: 'esic',
  employerEsic: 'employerEsic',
  pt: 'pt',
  tds: 'tds',
  loanEmi: 'loanEmi',
  salaryAdvance: 'salaryAdvance',
  gratuity: 'gratuity',
  otherDeductions: 'otherDeductions',
  totalDeductions: 'totalDeductions',
  netSalary: 'netSalary',
  isFnf: 'isFnf',
  componentSnapshot: 'componentSnapshot',
  approvedById: 'approvedById',
  approvedAt: 'approvedAt',
  importedAt: 'importedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SalaryStructureScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  ctc: 'ctc',
  grossSalary: 'grossSalary',
  basicSalary: 'basicSalary',
  hra: 'hra',
  conveyance: 'conveyance',
  specialAllowance: 'specialAllowance',
  pfApplicable: 'pfApplicable',
  pfType: 'pfType',
  pfValue: 'pfValue',
  employerPfApplicable: 'employerPfApplicable',
  employerPfType: 'employerPfType',
  employerPfValue: 'employerPfValue',
  esicApplicable: 'esicApplicable',
  esicType: 'esicType',
  esicValue: 'esicValue',
  employerEsicApplicable: 'employerEsicApplicable',
  employerEsicType: 'employerEsicType',
  employerEsicValue: 'employerEsicValue',
  advanceBonusApplicable: 'advanceBonusApplicable',
  advanceBonusAmount: 'advanceBonusAmount',
  ptApplicable: 'ptApplicable',
  ptAmount: 'ptAmount',
  tdsMonthly: 'tdsMonthly',
  otherDeductions: 'otherDeductions',
  otherDeductionsRemarks: 'otherDeductionsRemarks',
  gratuityApplicable: 'gratuityApplicable',
  gratuityType: 'gratuityType',
  gratuityValue: 'gratuityValue',
  diwaliBonusApplicable: 'diwaliBonusApplicable',
  diwaliBonusType: 'diwaliBonusType',
  diwaliBonusValue: 'diwaliBonusValue',
  diwaliBonusMonthlyDeduction: 'diwaliBonusMonthlyDeduction',
  bankName: 'bankName',
  accountNumber: 'accountNumber',
  ifscCode: 'ifscCode',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SalaryRevisionScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  ctc: 'ctc',
  basicSalary: 'basicSalary',
  hra: 'hra',
  otherAllowance: 'otherAllowance',
  pfEmployee: 'pfEmployee',
  pfEmployer: 'pfEmployer',
  pt: 'pt',
  tds: 'tds',
  bonus: 'bonus',
  employeeType: 'employeeType',
  effectiveFrom: 'effectiveFrom',
  effectiveTo: 'effectiveTo',
  status: 'status',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SalaryStructureMonthScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  monthlyCtc: 'monthlyCtc',
  yearlyCtc: 'yearlyCtc',
  basicDa: 'basicDa',
  hra: 'hra',
  advanceBonus: 'advanceBonus',
  grossSalary: 'grossSalary',
  pfEmployee: 'pfEmployee',
  pfEmployer: 'pfEmployer',
  pt: 'pt',
  bonusAnnual: 'bonusAnnual',
  bonusMonthly: 'bonusMonthly',
  employerEsic: 'employerEsic',
  employeeEsic: 'employeeEsic',
  employerContribution: 'employerContribution',
  totalDeductions: 'totalDeductions',
  netSalary: 'netSalary',
  source: 'source',
  reason: 'reason',
  createdById: 'createdById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BulkCtcUploadScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  token: 'token',
  uploadedById: 'uploadedById',
  fileName: 'fileName',
  mode: 'mode',
  status: 'status',
  rowsInFile: 'rowsInFile',
  matchedCount: 'matchedCount',
  missingCount: 'missingCount',
  notInSystemCount: 'notInSystemCount',
  errorCount: 'errorCount',
  payloadJson: 'payloadJson',
  expiresAt: 'expiresAt',
  appliedAt: 'appliedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BulkAttendanceUploadScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  token: 'token',
  uploadedById: 'uploadedById',
  fileName: 'fileName',
  status: 'status',
  rowsInFile: 'rowsInFile',
  validCount: 'validCount',
  newCount: 'newCount',
  updateCount: 'updateCount',
  unchangedCount: 'unchangedCount',
  conflictCount: 'conflictCount',
  missingEmpCount: 'missingEmpCount',
  errorCount: 'errorCount',
  payloadJson: 'payloadJson',
  expiresAt: 'expiresAt',
  appliedAt: 'appliedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CtcChangeHistoryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  bulkUploadId: 'bulkUploadId',
  previousCtc: 'previousCtc',
  newCtc: 'newCtc',
  previousBasic: 'previousBasic',
  newBasic: 'newBasic',
  effectiveFrom: 'effectiveFrom',
  reason: 'reason',
  changedById: 'changedById',
  createdAt: 'createdAt'
};

exports.Prisma.LoanScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  loanType: 'loanType',
  amount: 'amount',
  monthlyEmi: 'monthlyEmi',
  tenureMonths: 'tenureMonths',
  paidMonths: 'paidMonths',
  deferredMonths: 'deferredMonths',
  totalPaid: 'totalPaid',
  balanceAmount: 'balanceAmount',
  status: 'status',
  disbursedDate: 'disbursedDate',
  reason: 'reason',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LoanRepaymentScalarFieldEnum = {
  id: 'id',
  loanId: 'loanId',
  payslipId: 'payslipId',
  amount: 'amount',
  deductedMonth: 'deductedMonth',
  periodKey: 'periodKey',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.JobOpeningScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  title: 'title',
  department: 'department',
  location: 'location',
  experience: 'experience',
  vacancies: 'vacancies',
  applicantsCount: 'applicantsCount',
  status: 'status',
  salaryRange: 'salaryRange',
  requiredSkills: 'requiredSkills',
  preferredSkills: 'preferredSkills',
  minExperienceYears: 'minExperienceYears',
  maxExperienceYears: 'maxExperienceYears',
  educationRequired: 'educationRequired',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CandidateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  jobOpeningId: 'jobOpeningId',
  name: 'name',
  role: 'role',
  email: 'email',
  phone: 'phone',
  phoneNormalized: 'phoneNormalized',
  experience: 'experience',
  totalExperienceYears: 'totalExperienceYears',
  currentDesignation: 'currentDesignation',
  currentLocation: 'currentLocation',
  skills: 'skills',
  education: 'education',
  currentCtc: 'currentCtc',
  expectedCtc: 'expectedCtc',
  noticePeriodDays: 'noticePeriodDays',
  resumeFileName: 'resumeFileName',
  resumeFileHash: 'resumeFileHash',
  resumeText: 'resumeText',
  parseStatus: 'parseStatus',
  parseConfidence: 'parseConfidence',
  parseNotes: 'parseNotes',
  needsReview: 'needsReview',
  source: 'source',
  createdById: 'createdById',
  employeeId: 'employeeId',
  matchScore: 'matchScore',
  status: 'status',
  aiRecommendation: 'aiRecommendation',
  avatar: 'avatar',
  isArchived: 'isArchived',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.JobApplicationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  candidateId: 'candidateId',
  jobOpeningId: 'jobOpeningId',
  stage: 'stage',
  shortlistedAt: 'shortlistedAt',
  shortlistedById: 'shortlistedById',
  callStatus: 'callStatus',
  calledAt: 'calledAt',
  calledById: 'calledById',
  callNotes: 'callNotes',
  rejectionReason: 'rejectionReason',
  matchScore: 'matchScore',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CandidateActivityScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  candidateId: 'candidateId',
  applicationId: 'applicationId',
  type: 'type',
  fromStage: 'fromStage',
  toStage: 'toStage',
  note: 'note',
  performedById: 'performedById',
  createdAt: 'createdAt'
};

exports.Prisma.InterviewScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  applicationId: 'applicationId',
  round: 'round',
  roundName: 'roundName',
  scheduledAt: 'scheduledAt',
  durationMinutes: 'durationMinutes',
  mode: 'mode',
  location: 'location',
  meetingLink: 'meetingLink',
  status: 'status',
  notes: 'notes',
  createdById: 'createdById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.InterviewPanelistScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  interviewId: 'interviewId',
  employeeId: 'employeeId',
  createdAt: 'createdAt'
};

exports.Prisma.InterviewFeedbackScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  interviewId: 'interviewId',
  interviewerEmployeeId: 'interviewerEmployeeId',
  rating: 'rating',
  recommendation: 'recommendation',
  strengths: 'strengths',
  concerns: 'concerns',
  comments: 'comments',
  submittedAt: 'submittedAt'
};

exports.Prisma.GeneratedLetterScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  letterType: 'letterType',
  refNo: 'refNo',
  applicationId: 'applicationId',
  employeeId: 'employeeId',
  payload: 'payload',
  fileUrl: 'fileUrl',
  fileName: 'fileName',
  version: 'version',
  generatedById: 'generatedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LetterSequenceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  letterType: 'letterType',
  lastNumber: 'lastNumber',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ExpenseClaimScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  title: 'title',
  category: 'category',
  amount: 'amount',
  date: 'date',
  status: 'status',
  receiptUrl: 'receiptUrl',
  approvedById: 'approvedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AssetScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  assetCode: 'assetCode',
  name: 'name',
  category: 'category',
  serialNumber: 'serialNumber',
  assignedDate: 'assignedDate',
  warrantyExpiry: 'warrantyExpiry',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TaskScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'dueDate',
  deadline: 'deadline',
  progress: 'progress',
  completed: 'completed',
  assignedToId: 'assignedToId',
  assignedById: 'assignedById',
  createdById: 'createdById',
  department: 'department',
  attachments: 'attachments',
  comments: 'comments',
  isDeleted: 'isDeleted',
  taskType: 'taskType',
  reviewerId: 'reviewerId',
  reviewStatus: 'reviewStatus',
  projectId: 'projectId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProjectScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  description: 'description',
  status: 'status',
  color: 'color',
  department: 'department',
  ownerId: 'ownerId',
  ownerName: 'ownerName',
  startDate: 'startDate',
  deadline: 'deadline',
  isDeleted: 'isDeleted',
  createdById: 'createdById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProjectMemberScalarFieldEnum = {
  id: 'id',
  projectId: 'projectId',
  employeeId: 'employeeId',
  role: 'role',
  createdAt: 'createdAt'
};

exports.Prisma.TaskAssigneeScalarFieldEnum = {
  id: 'id',
  taskId: 'taskId',
  employeeId: 'employeeId',
  role: 'role',
  createdAt: 'createdAt'
};

exports.Prisma.SubtaskScalarFieldEnum = {
  id: 'id',
  taskId: 'taskId',
  title: 'title',
  done: 'done',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AuditLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  event: 'event',
  category: 'category',
  action: 'action',
  targetType: 'targetType',
  targetId: 'targetId',
  targetName: 'targetName',
  summary: 'summary',
  result: 'result',
  source: 'source',
  actorRole: 'actorRole',
  ipAddress: 'ipAddress',
  userAgent: 'userAgent',
  payload: 'payload',
  createdAt: 'createdAt'
};

exports.Prisma.NotificationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  type: 'type',
  title: 'title',
  body: 'body',
  data: 'data',
  entityType: 'entityType',
  entityId: 'entityId',
  actorName: 'actorName',
  isRead: 'isRead',
  readAt: 'readAt',
  createdAt: 'createdAt'
};

exports.Prisma.PushDeviceScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  companyId: 'companyId',
  token: 'token',
  platform: 'platform',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.NotificationPreferenceScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  waterReminders: 'waterReminders',
  engagementMessages: 'engagementMessages',
  punchConfirmations: 'punchConfirmations',
  leaveUpdates: 'leaveUpdates',
  soundEnabled: 'soundEnabled',
  waterIntervalMinutes: 'waterIntervalMinutes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AppReleaseConfigScalarFieldEnum = {
  id: 'id',
  platform: 'platform',
  latestVersion: 'latestVersion',
  minSupportedVersion: 'minSupportedVersion',
  storeUrl: 'storeUrl',
  message: 'message',
  updatedAt: 'updatedAt',
  createdAt: 'createdAt'
};

exports.Prisma.BranchScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  name: 'name',
  address: 'address',
  city: 'city',
  state: 'state',
  country: 'country',
  timezone: 'timezone',
  geofenceLat: 'geofenceLat',
  geofenceLng: 'geofenceLng',
  geofenceRadius: 'geofenceRadius',
  status: 'status',
  weeklyOff: 'weeklyOff',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WorkingSiteScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  code: 'code',
  type: 'type',
  address: 'address',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DesignationScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  departmentId: 'departmentId',
  title: 'title',
  code: 'code',
  level: 'level',
  description: 'description',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  title: 'title',
  category: 'category',
  subCategory: 'subCategory',
  filePath: 'filePath',
  fileName: 'fileName',
  fileType: 'fileType',
  fileSize: 'fileSize',
  uploadedById: 'uploadedById',
  expiryDate: 'expiryDate',
  verificationStatus: 'verificationStatus',
  verifiedAt: 'verifiedAt',
  verifiedBy: 'verifiedBy',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentTypeScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  name: 'name',
  code: 'code',
  description: 'description',
  isMandatory: 'isMandatory',
  hasExpiryDate: 'hasExpiryDate',
  hasDocumentNumber: 'hasDocumentNumber',
  allowedFormats: 'allowedFormats',
  isActive: 'isActive',
  sortOrder: 'sortOrder',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeDocumentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  documentTypeId: 'documentTypeId',
  title: 'title',
  documentNumber: 'documentNumber',
  issueDate: 'issueDate',
  expiryDate: 'expiryDate',
  fileName: 'fileName',
  originalName: 'originalName',
  mimeType: 'mimeType',
  sizeBytes: 'sizeBytes',
  storagePath: 'storagePath',
  uploadedById: 'uploadedById',
  uploadedByRole: 'uploadedByRole',
  status: 'status',
  rejectionReason: 'rejectionReason',
  verifiedById: 'verifiedById',
  verifiedAt: 'verifiedAt',
  version: 'version',
  isDeleted: 'isDeleted',
  deletedAt: 'deletedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeLifecycleEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  eventType: 'eventType',
  previousValue: 'previousValue',
  newValue: 'newValue',
  effectiveDate: 'effectiveDate',
  reason: 'reason',
  approvedById: 'approvedById',
  createdAt: 'createdAt'
};

exports.Prisma.UserPreferenceScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  themeMode: 'themeMode',
  accentColor: 'accentColor',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ShiftScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  code: 'code',
  name: 'name',
  inTime: 'inTime',
  outTime: 'outTime',
  cutoffTime: 'cutoffTime',
  workingHours: 'workingHours',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeMasterScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  avatar: 'avatar',
  firstName: 'firstName',
  middleName: 'middleName',
  lastName: 'lastName',
  fullName: 'fullName',
  gender: 'gender',
  dateOfBirth: 'dateOfBirth',
  age: 'age',
  bloodGroup: 'bloodGroup',
  maritalStatus: 'maritalStatus',
  marriageDate: 'marriageDate',
  nationality: 'nationality',
  personalMobile: 'personalMobile',
  personalEmail: 'personalEmail',
  officialEmail: 'officialEmail',
  aadhaarNumber: 'aadhaarNumber',
  panNumber: 'panNumber',
  drivingLicenseNumber: 'drivingLicenseNumber',
  passportNumber: 'passportNumber',
  passportExpiryDate: 'passportExpiryDate',
  currentAddressLine1: 'currentAddressLine1',
  currentAddressLine2: 'currentAddressLine2',
  currentCity: 'currentCity',
  currentState: 'currentState',
  currentDistrict: 'currentDistrict',
  currentPincode: 'currentPincode',
  currentCountry: 'currentCountry',
  permanentAddressLine1: 'permanentAddressLine1',
  permanentAddressLine2: 'permanentAddressLine2',
  permanentCity: 'permanentCity',
  permanentState: 'permanentState',
  permanentDistrict: 'permanentDistrict',
  permanentPincode: 'permanentPincode',
  permanentCountry: 'permanentCountry',
  isPermanentSameAsCurrent: 'isPermanentSameAsCurrent',
  emergencyContact1Name: 'emergencyContact1Name',
  emergencyContact1Relation: 'emergencyContact1Relation',
  emergencyContact1Mobile: 'emergencyContact1Mobile',
  emergencyContact1Alternate: 'emergencyContact1Alternate',
  emergencyContact1Address: 'emergencyContact1Address',
  emergencyContact1Email: 'emergencyContact1Email',
  emergencyContact1Priority: 'emergencyContact1Priority',
  emergencyContact2Name: 'emergencyContact2Name',
  emergencyContact2Relation: 'emergencyContact2Relation',
  emergencyContact2Mobile: 'emergencyContact2Mobile',
  emergencyContact2Alternate: 'emergencyContact2Alternate',
  emergencyContact2Address: 'emergencyContact2Address',
  emergencyContact2Email: 'emergencyContact2Email',
  emergencyContact2Priority: 'emergencyContact2Priority',
  employmentType: 'employmentType',
  subDepartment: 'subDepartment',
  grade: 'grade',
  jobLevel: 'jobLevel',
  functionalHead: 'functionalHead',
  location: 'location',
  zone: 'zone',
  costCentre: 'costCentre',
  businessUnit: 'businessUnit',
  probationPeriod: 'probationPeriod',
  probationEndDate: 'probationEndDate',
  confirmationDate: 'confirmationDate',
  employmentCategory: 'employmentCategory',
  weeklyOff: 'weeklyOff',
  workMode: 'workMode',
  companyName: 'companyName',
  division: 'division',
  region: 'region',
  secondLevelManager: 'secondLevelManager',
  departmentHead: 'departmentHead',
  hrBusinessPartner: 'hrBusinessPartner',
  recruitmentSource: 'recruitmentSource',
  referredBy: 'referredBy',
  recruitmentAgency: 'recruitmentAgency',
  applicationDate: 'applicationDate',
  interviewDate: 'interviewDate',
  selectedDate: 'selectedDate',
  offerLetterDate: 'offerLetterDate',
  offerLetterNumber: 'offerLetterNumber',
  joiningLocation: 'joiningLocation',
  joiningDesignation: 'joiningDesignation',
  previousExperienceYears: 'previousExperienceYears',
  totalExperienceYears: 'totalExperienceYears',
  relevantExperienceYears: 'relevantExperienceYears',
  joiningDocuments: 'joiningDocuments',
  educationList: 'educationList',
  certificationsList: 'certificationsList',
  previousEmployments: 'previousEmployments',
  completionPercentage: 'completionPercentage',
  isCompleted: 'isCompleted',
  pendingItems: 'pendingItems',
  verificationStatus: 'verificationStatus',
  verifiedBy: 'verifiedBy',
  verifiedAt: 'verifiedAt',
  rejectionReason: 'rejectionReason',
  notes: 'notes',
  lastRemindedAt: 'lastRemindedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.HolidayScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  branchId: 'branchId',
  branchName: 'branchName',
  name: 'name',
  date: 'date',
  dayOfWeek: 'dayOfWeek',
  type: 'type',
  description: 'description',
  year: 'year',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DailyActivityReportScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  date: 'date',
  tasksCompleted: 'tasksCompleted',
  totalHoursWorked: 'totalHoursWorked',
  summary: 'summary',
  challenges: 'challenges',
  nextDayPlan: 'nextDayPlan',
  attachments: 'attachments',
  status: 'status',
  submittedAt: 'submittedAt',
  reviewedById: 'reviewedById',
  reviewedByName: 'reviewedByName',
  reviewedAt: 'reviewedAt',
  reviewRemarks: 'reviewRemarks',
  rejectionReason: 'rejectionReason',
  revisionCount: 'revisionCount',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompanyEventScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  title: 'title',
  description: 'description',
  eventType: 'eventType',
  eventDate: 'eventDate',
  startTime: 'startTime',
  endTime: 'endTime',
  isAllDay: 'isAllDay',
  venue: 'venue',
  targetAudience: 'targetAudience',
  branchId: 'branchId',
  departmentId: 'departmentId',
  bannerUrl: 'bannerUrl',
  themeColor: 'themeColor',
  organizer: 'organizer',
  dressCode: 'dressCode',
  status: 'status',
  createdById: 'createdById',
  createdByName: 'createdByName',
  rsvpCount: 'rsvpCount',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeeAchievementScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  employeeCode: 'employeeCode',
  employeeName: 'employeeName',
  department: 'department',
  title: 'title',
  category: 'category',
  description: 'description',
  awardDate: 'awardDate',
  badgeIcon: 'badgeIcon',
  awardedBy: 'awardedBy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PersonalTodoScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  userId: 'userId',
  title: 'title',
  description: 'description',
  category: 'category',
  priority: 'priority',
  dueDate: 'dueDate',
  dueTime: 'dueTime',
  completed: 'completed',
  completedAt: 'completedAt',
  order: 'order',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceIntegrationDeviceScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  deviceId: 'deviceId',
  deviceName: 'deviceName',
  apiKeyHash: 'apiKeyHash',
  apiKeyPrefix: 'apiKeyPrefix',
  status: 'status',
  agentVersion: 'agentVersion',
  hostname: 'hostname',
  osInfo: 'osInfo',
  ipAddress: 'ipAddress',
  lastSeenAt: 'lastSeenAt',
  lastSuccessfulSyncAt: 'lastSuccessfulSyncAt',
  recordsSynced: 'recordsSynced',
  pendingRecords: 'pendingRecords',
  lastError: 'lastError',
  syncRequested: 'syncRequested',
  syncRequestedAt: 'syncRequestedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceSyncLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  deviceId: 'deviceId',
  integrationDeviceId: 'integrationDeviceId',
  requestId: 'requestId',
  startedAt: 'startedAt',
  completedAt: 'completedAt',
  recordsReceived: 'recordsReceived',
  recordsInserted: 'recordsInserted',
  recordsDuplicate: 'recordsDuplicate',
  recordsRejected: 'recordsRejected',
  errorCount: 'errorCount',
  status: 'status',
  errorMessage: 'errorMessage',
  cursorBefore: 'cursorBefore',
  cursorAfter: 'cursorAfter',
  createdAt: 'createdAt'
};

exports.Prisma.AttendanceSyncErrorScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  deviceId: 'deviceId',
  integrationDeviceId: 'integrationDeviceId',
  syncLogId: 'syncLogId',
  sourceRecordId: 'sourceRecordId',
  employeeCode: 'employeeCode',
  errorCode: 'errorCode',
  errorMessage: 'errorMessage',
  rawData: 'rawData',
  receivedAt: 'receivedAt',
  resolved: 'resolved',
  resolvedAt: 'resolvedAt',
  resolvedNotes: 'resolvedNotes'
};

exports.Prisma.AttendancePunchLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  employeeCode: 'employeeCode',
  deviceId: 'deviceId',
  integrationDeviceId: 'integrationDeviceId',
  sourceRecordId: 'sourceRecordId',
  punchDateTime: 'punchDateTime',
  direction: 'direction',
  punchType: 'punchType',
  punchNumber: 'punchNumber',
  source: 'source',
  deviceSerialNumber: 'deviceSerialNumber',
  deviceIpAddress: 'deviceIpAddress',
  rawPayload: 'rawPayload',
  attendanceId: 'attendanceId',
  createdAt: 'createdAt'
};

exports.Prisma.FaceEnrollmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  faceDescriptor: 'faceDescriptor',
  facePhotoUrl: 'facePhotoUrl',
  confidenceThreshold: 'confidenceThreshold',
  totalPunches: 'totalPunches',
  lastPunchAt: 'lastPunchAt',
  lastMatchedAt: 'lastMatchedAt',
  enrolledAt: 'enrolledAt',
  updatedAt: 'updatedAt',
  enrolledBy: 'enrolledBy'
};

exports.Prisma.FingerprintEnrollmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  fingerIndex: 'fingerIndex',
  fingerName: 'fingerName',
  encryptedTemplate: 'encryptedTemplate',
  templateFormat: 'templateFormat',
  qualityScore: 'qualityScore',
  totalPunches: 'totalPunches',
  lastPunchAt: 'lastPunchAt',
  enrolledAt: 'enrolledAt',
  updatedAt: 'updatedAt',
  enrolledBy: 'enrolledBy'
};

exports.Prisma.BiometricAuditLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  action: 'action',
  modality: 'modality',
  deviceId: 'deviceId',
  performedBy: 'performedBy',
  status: 'status',
  details: 'details',
  createdAt: 'createdAt'
};

exports.Prisma.BonusRecordScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  employeeName: 'employeeName',
  employeeCode: 'employeeCode',
  year: 'year',
  cycleName: 'cycleName',
  monthlyAmounts: 'monthlyAmounts',
  totalAmount: 'totalAmount',
  status: 'status',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AppVersionScalarFieldEnum = {
  id: 'id',
  platform: 'platform',
  latestVersion: 'latestVersion',
  minimumSupportedVersion: 'minimumSupportedVersion',
  forceUpdate: 'forceUpdate',
  updateUrl: 'updateUrl',
  title: 'title',
  message: 'message',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ReportScheduleScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  reportType: 'reportType',
  enabled: 'enabled',
  sendTime: 'sendTime',
  timezone: 'timezone',
  toEmails: 'toEmails',
  ccEmails: 'ccEmails',
  mode: 'mode',
  sendOnHolidays: 'sendOnHolidays',
  updatedById: 'updatedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ReportRunLogScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  reportType: 'reportType',
  reportDate: 'reportDate',
  scheduledFor: 'scheduledFor',
  status: 'status',
  attempts: 'attempts',
  recipients: 'recipients',
  messageId: 'messageId',
  attachmentName: 'attachmentName',
  summaryJson: 'summaryJson',
  error: 'error',
  startedAt: 'startedAt',
  sentAt: 'sentAt',
  triggeredBy: 'triggeredBy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmployeePayTypeHistoryScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  payType: 'payType',
  payTypeSource: 'payTypeSource',
  effectiveFromMonth: 'effectiveFromMonth',
  changedById: 'changedById',
  reason: 'reason',
  createdAt: 'createdAt'
};

exports.Prisma.DailyWageRateScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  ratePerDay: 'ratePerDay',
  setById: 'setById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WorkerPayrollOptionsScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  applyPf: 'applyPf',
  applyEsic: 'applyEsic',
  applyPt: 'applyPt',
  recoverLoanEmi: 'recoverLoanEmi',
  lateHandling: 'lateHandling',
  notes: 'notes',
  updatedById: 'updatedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CompanySettingScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  key: 'key',
  value: 'value',
  updatedById: 'updatedById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BulkDailyWageUploadScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  token: 'token',
  uploadedById: 'uploadedById',
  fileName: 'fileName',
  periodKey: 'periodKey',
  status: 'status',
  rowsInFile: 'rowsInFile',
  matchedCount: 'matchedCount',
  missingCount: 'missingCount',
  notInSystemCount: 'notInSystemCount',
  notWorkerCount: 'notWorkerCount',
  errorCount: 'errorCount',
  payloadJson: 'payloadJson',
  expiresAt: 'expiresAt',
  appliedAt: 'appliedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DailyWageAdjustmentScalarFieldEnum = {
  id: 'id',
  companyId: 'companyId',
  employeeId: 'employeeId',
  periodKey: 'periodKey',
  source: 'source',
  beforeRate: 'beforeRate',
  afterRate: 'afterRate',
  bulkUploadId: 'bulkUploadId',
  reason: 'reason',
  changedById: 'changedById',
  createdAt: 'createdAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.JsonNullValueInput = {
  JsonNull: Prisma.JsonNull
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};


exports.Prisma.ModelName = {
  Company: 'Company',
  Role: 'Role',
  User: 'User',
  Department: 'Department',
  Employee: 'Employee',
  Attendance: 'Attendance',
  AttendancePermission: 'AttendancePermission',
  LeaveBalance: 'LeaveBalance',
  LeaveRequest: 'LeaveRequest',
  LeaveApprovalStep: 'LeaveApprovalStep',
  LeaveAccrualLog: 'LeaveAccrualLog',
  BulkLeaveUpload: 'BulkLeaveUpload',
  LeaveAdjustment: 'LeaveAdjustment',
  Payslip: 'Payslip',
  PayrollPeriodOverride: 'PayrollPeriodOverride',
  SalaryStructure: 'SalaryStructure',
  SalaryRevision: 'SalaryRevision',
  SalaryStructureMonth: 'SalaryStructureMonth',
  BulkCtcUpload: 'BulkCtcUpload',
  BulkAttendanceUpload: 'BulkAttendanceUpload',
  CtcChangeHistory: 'CtcChangeHistory',
  Loan: 'Loan',
  LoanRepayment: 'LoanRepayment',
  JobOpening: 'JobOpening',
  Candidate: 'Candidate',
  JobApplication: 'JobApplication',
  CandidateActivity: 'CandidateActivity',
  Interview: 'Interview',
  InterviewPanelist: 'InterviewPanelist',
  InterviewFeedback: 'InterviewFeedback',
  GeneratedLetter: 'GeneratedLetter',
  LetterSequence: 'LetterSequence',
  ExpenseClaim: 'ExpenseClaim',
  Asset: 'Asset',
  Task: 'Task',
  Project: 'Project',
  ProjectMember: 'ProjectMember',
  TaskAssignee: 'TaskAssignee',
  Subtask: 'Subtask',
  AuditLog: 'AuditLog',
  Notification: 'Notification',
  PushDevice: 'PushDevice',
  NotificationPreference: 'NotificationPreference',
  AppReleaseConfig: 'AppReleaseConfig',
  Branch: 'Branch',
  WorkingSite: 'WorkingSite',
  Designation: 'Designation',
  Document: 'Document',
  DocumentType: 'DocumentType',
  EmployeeDocument: 'EmployeeDocument',
  EmployeeLifecycleEvent: 'EmployeeLifecycleEvent',
  UserPreference: 'UserPreference',
  Shift: 'Shift',
  EmployeeMaster: 'EmployeeMaster',
  Holiday: 'Holiday',
  DailyActivityReport: 'DailyActivityReport',
  CompanyEvent: 'CompanyEvent',
  EmployeeAchievement: 'EmployeeAchievement',
  PersonalTodo: 'PersonalTodo',
  AttendanceIntegrationDevice: 'AttendanceIntegrationDevice',
  AttendanceSyncLog: 'AttendanceSyncLog',
  AttendanceSyncError: 'AttendanceSyncError',
  AttendancePunchLog: 'AttendancePunchLog',
  FaceEnrollment: 'FaceEnrollment',
  FingerprintEnrollment: 'FingerprintEnrollment',
  BiometricAuditLog: 'BiometricAuditLog',
  BonusRecord: 'BonusRecord',
  AppVersion: 'AppVersion',
  ReportSchedule: 'ReportSchedule',
  ReportRunLog: 'ReportRunLog',
  EmployeePayTypeHistory: 'EmployeePayTypeHistory',
  DailyWageRate: 'DailyWageRate',
  WorkerPayrollOptions: 'WorkerPayrollOptions',
  CompanySetting: 'CompanySetting',
  BulkDailyWageUpload: 'BulkDailyWageUpload',
  DailyWageAdjustment: 'DailyWageAdjustment'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
