import parsedEmployees from '../data/parsed_employees.json';
import { BackendEmployee, isManualPhoto, resolveAvatarUrl, getEffectiveAvatar } from '../services/api';

export interface ExtendedEmployeeDetails {
  // Core Info
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  personalEmail: string;
  phone: string;
  alternatePhone: string;
  avatar: string;
  facePhotoUrl?: string | null;
  role: string;
  department: string;
  designation: string;
  branch: string;
  workingSite: string;
  workingSiteId?: string;
  reportingManager: string;
  joiningDate: string;
  shift: string;
  status: string;
  grade: string;
  tenure: string;
  allowMobilePunch?: boolean;

  // Personal & Identity
  birthDate: string;
  age: number;
  gender: string;
  maritalStatus: string;
  bloodGroup: string;
  permanentAddress: string;
  currentAddress: string;
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };

  // Statutory & Compliance
  panNumber: string;
  aadharNumber: string;
  uanNumber: string;
  esicNumber: string;
  drivingLicense?: string;
  passportNumber?: string;
  voterId?: string;
  kycStatus?: string;
  pfApplicable: boolean;
  esicApplicable: boolean;
  ptApplicable: boolean;
  ptAmount?: number;
  employerPfApplicable?: boolean;
  employerPfType?: string;
  employerPfValue?: number;
  employerPfContribution: number;
  gratuityApplicable?: boolean;
  gratuityType?: string;
  gratuityValue?: number;
  gratuityAccrual: number;

  // Salary & Banking
  grossSalary: number;
  annualCtc: number;
  basicSalary: number;
  hra: number;
  conveyance: number;
  specialAllowance: number;
  advanceBonus?: number;
  advanceBonusApplicable?: boolean;
  pfDeduction: number;
  pfType?: string;
  pfValue?: number;
  esicDeduction: number;
  employerEsicApplicable?: boolean;
  employerEsicType?: string;
  employerEsicValue?: number;
  employerEsicContribution: number;
  ptDeduction: number;
  diwaliBonusSavings: number;
  diwaliBonusDeduction?: number;
  diwaliBonusType?: string;
  diwaliBonusValue?: number;
  tdsMonthly?: number;
  otherDeductions?: number;
  totalDeductions: number;
  netSalary: number;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  paymentMode: string;

  // Key KPI 4-Card Metrics
  metrics: {
    monthlyGrossFormatted: string;
    annualCtcFormatted: string;
    netInHandFormatted: string;
    attendanceRate: string;
    payableDays: string;
    overtimeHours: string;
    leaveBalanceDays: number;
    casualLeave: number;
    sickLeave: number;
    privilegeLeave: number;
    tenureYears: string;
    confirmationStatus: string;
  };

  // Assets
  assets: Array<{
    id: string;
    name: string;
    category: string;
    code: string;
    status: string;
    assignedDate: string;
  }>;

  // Career Lifecycle Events
  lifecycleEvents: Array<{
    title: string;
    type: string;
    date: string;
    description: string;
  }>;
}

// Pre-index parsed records by employee code for O(1) retrieval
const parsedMap = new Map<string, any>();
for (const p of parsedEmployees) {
  parsedMap.set(String(p.code).trim().toLowerCase(), p);
}

const BLOOD_GROUPS = ['B+', 'O+', 'A+', 'AB+', 'O-', 'A-', 'B-'];
const CITIES = ['Surat, Gujarat', 'Rajkot, Gujarat', 'Ahmedabad, Gujarat', 'Vadodara, Gujarat', 'Indore, Madhya Pradesh'];

function calculateTenure(joiningDateStr: string): string {
  try {
    const join = new Date(joiningDateStr);
    if (isNaN(join.getTime())) return '1 Year 6 Months';
    const now = new Date();
    let years = now.getFullYear() - join.getFullYear();
    let months = now.getMonth() - join.getMonth();
    if (months < 0) {
      years--;
      months += 12;
    }
    if (years <= 0) return `${Math.max(1, months)} Months`;
    return `${years} Yr${years > 1 ? 's' : ''} ${months} Mo${months !== 1 ? 's' : ''}`;
  } catch {
    return '2 Years';
  }
}

function calculateAge(birthDateStr?: string): number {
  if (!birthDateStr) return 26;
  try {
    const birth = new Date(birthDateStr);
    if (isNaN(birth.getTime())) return 26;
    const diff = Date.now() - birth.getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970) || 26;
  } catch {
    return 26;
  }
}

export function getExtendedEmployeeDetails(emp: BackendEmployee | null | undefined): ExtendedEmployeeDetails {
  const fallbackCode = emp?.employee_code || '12';
  const cleanCode = String(fallbackCode).trim().toLowerCase();
  const raw = parsedMap.get(cleanCode) || {};

  const name = emp?.name || raw.name || 'Ronak Rajeshbhai Chavda';
  const code = emp?.employee_code || raw.code || '12';
  const department = emp?.department || raw.department || 'ACCOUNT';
  const designation = emp?.designation || raw.designation || 'SR EXECUTIVE';
  const branch = emp?.branch || raw.branch || 'Head Office (Corporate Campus)';
  const email = emp?.email || raw.email || 'Not provided';
  const phone = (emp as any)?.master?.personalMobile || emp?.phone || raw.phone || 'Not provided';
  const joiningDate = emp?.joining_date || raw.joiningDate || '2022-11-23';
  const shift = emp?.shift || 'General Shift (09:30 AM - 06:30 PM)';
  const status = emp?.status || 'active';
  const role = emp?.role || raw.role || 'employee';

  // Seed numeric hash for consistent synthetic details
  const seed = (code.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0) % 50) + 1;

  // Default Salary Calculation from verified CTC Master or fallback benchmark
  let grossSalary = raw.grossSalary !== undefined ? raw.grossSalary : 35000;
  if (raw.grossSalary === undefined) {
    if (designation.toLowerCase().includes('director') || designation.toLowerCase().includes('ceo')) grossSalary = 175000;
    else if (designation.toLowerCase().includes('manager')) grossSalary = 85000;
    else if (designation.toLowerCase().includes('sr executive') || designation.toLowerCase().includes('senior')) grossSalary = 52000;
    else if (designation.toLowerCase().includes('executive')) grossSalary = 38000;
    else if (designation.toLowerCase().includes('supervisor')) grossSalary = 32000;
    else if (designation.toLowerCase().includes('helper') || designation.toLowerCase().includes('operator')) grossSalary = 24000;
    grossSalary += (seed % 10) * 1000;
  }

  let basicSalary = raw.basicSalary !== undefined ? raw.basicSalary : Math.round(grossSalary * 0.6);
  let hra = raw.hra !== undefined ? raw.hra : Math.round(grossSalary * 0.4);
  let conveyance = 0;
  let advanceBonusApplicable = false;
  let advanceBonus = 0;
  let specialAllowance = raw.specialAllowance !== undefined ? raw.specialAllowance : 0;
  let annualCtc = raw.annualCtc || grossSalary * 12;

  // Statutory Calculations (Basic >= 25,000: fixed ₹3,000 EE & ₹3,250 ER; Basic < 25,000: 12% EE & 13% ER; Diwali: 8.33% Basic)
  let pfApplicable = raw.pfDeduction !== undefined ? raw.pfDeduction > 0 : true;
  let pfType = basicSalary >= 25000 ? 'amount' : 'percentage';
  let pfValue = raw.pfDeduction !== undefined ? raw.pfDeduction : (basicSalary >= 25000 ? 3000 : 12);
  let pfDeduction = raw.pfDeduction !== undefined
    ? raw.pfDeduction
    : (pfApplicable ? (basicSalary >= 25000 ? 3000 : Math.round(basicSalary * 0.12)) : 0);
  let esicApplicable = raw.esicDeduction !== undefined ? raw.esicDeduction > 0 : false;
  let esicDeduction = raw.esicDeduction !== undefined ? raw.esicDeduction : (esicApplicable ? Math.round(basicSalary * 0.0075) : 0);
  let ptApplicable = raw.ptDeduction !== undefined ? raw.ptDeduction > 0 : (grossSalary >= 12000);
  let ptAmount = 200;
  let ptDeduction = raw.ptDeduction !== undefined ? raw.ptDeduction : (ptApplicable ? 200 : 0);
  let diwaliBonusType = 'percentage';
  let diwaliBonusValue = 8.33;
  let diwaliBonusSavings = Math.round(basicSalary * 0.0833);

  let employerPfApplicable = true;
  let employerPfType = basicSalary >= 25000 ? 'amount' : 'percentage';
  let employerPfValue = basicSalary >= 25000 ? 3250 : 13.0;
  let employerPfContribution = basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13);

  let employerEsicApplicable = false;
  let employerEsicType = 'percentage';
  let employerEsicValue = 3.25;
  let employerEsicContribution = 0;

  let gratuityApplicable = false;
  let gratuityType = 'percentage';
  let gratuityValue = 4.81;
  let gratuityAccrual = 0;

  // If live salaryStructure exists on employee, override with exact saved values
  const struct = emp?.salaryStructure;
  if (struct) {
    grossSalary = struct.grossSalary || grossSalary;
    basicSalary = struct.basicSalary || Math.round(grossSalary * 0.6);
    hra = struct.hra || Math.round(grossSalary * 0.4);
    conveyance = struct.conveyance ?? 0;
    advanceBonusApplicable = struct.advanceBonusApplicable ?? false;
    advanceBonus = advanceBonusApplicable ? Number(struct.advanceBonusAmount || 0) : 0;
    specialAllowance = struct.specialAllowance ?? 0;

    // Component balance: ensure components don't exceed gross
    if (basicSalary + hra + conveyance + advanceBonus + specialAllowance > grossSalary) {
      specialAllowance = Math.max(0, grossSalary - basicSalary - hra - conveyance - advanceBonus);
    }

    pfApplicable = struct.pfApplicable ?? true;
    pfType = struct.pfType || (basicSalary >= 25000 ? 'amount' : 'percentage');
    pfValue = struct.pfValue ?? (basicSalary >= 25000 ? 3000 : 12);
    if (pfApplicable) {
      if (pfType === 'amount') {
        pfDeduction = Math.round(pfValue || 0);
      } else if (basicSalary >= 25000) {
        pfDeduction = 3000;
      } else {
        pfDeduction = Math.round(basicSalary * ((pfValue || 12) / 100));
      }
    } else {
      pfDeduction = 0;
    }

    ptApplicable = struct.ptApplicable ?? true;
    ptAmount = struct.ptAmount !== undefined ? struct.ptAmount : 200;
    ptDeduction = ptApplicable ? ptAmount : 0;

    // ESIC: respect salaryStructure.esicApplicable if explicitly configured; default to false when unspecified (never auto-add)
    esicApplicable = struct.esicApplicable !== undefined && struct.esicApplicable !== null
      ? Boolean(struct.esicApplicable)
      : false;
    const structEsicType = struct.esicType || 'percentage';
    const structEsicValue = struct.esicValue !== undefined ? struct.esicValue : 0.75;
    if (esicApplicable) {
      if (structEsicType === 'amount') {
        esicDeduction = Math.round(structEsicValue || 0);
      } else {
        esicDeduction = Math.round(basicSalary * ((structEsicValue || 0.75) / 100));
      }
    } else {
      esicDeduction = 0;
    }

    employerPfApplicable = struct.employerPfApplicable ?? true;
    employerPfType = struct.employerPfType || (basicSalary >= 25000 ? 'amount' : 'percentage');
    employerPfValue = struct.employerPfValue ?? (basicSalary >= 25000 ? 3250 : 13.0);
    if (employerPfApplicable) {
      if (employerPfType === 'amount') {
        employerPfContribution = Math.round(employerPfValue || 0);
      } else if (basicSalary >= 25000) {
        employerPfContribution = 3250;
      } else {
        employerPfContribution = Math.round(basicSalary * ((employerPfValue || 13) / 100));
      }
    } else {
      employerPfContribution = 0;
    }

    employerEsicApplicable = esicApplicable && (struct.employerEsicApplicable ?? false);
    employerEsicType = struct.employerEsicType || 'percentage';
    employerEsicValue = struct.employerEsicValue ?? 3.25;
    if (employerEsicApplicable) {
      if (employerEsicType === 'amount') {
        employerEsicContribution = Math.round(employerEsicValue || 0);
      } else {
        employerEsicContribution = Math.round(basicSalary * ((employerEsicValue || 3.25) / 100));
      }
    } else {
      employerEsicContribution = 0;
    }

    gratuityApplicable = struct.gratuityApplicable ?? false;
    gratuityType = struct.gratuityType || 'percentage';
    gratuityValue = struct.gratuityValue ?? 4.81;
    if (gratuityApplicable) {
      if (gratuityType === 'amount') {
        gratuityAccrual = Math.round(gratuityValue || 0);
      } else {
        gratuityAccrual = Math.round(basicSalary * (gratuityValue / 100));
      }
    } else {
      gratuityAccrual = 0;
    }

    diwaliBonusType = struct.diwaliBonusType || 'percentage';
    diwaliBonusValue = struct.diwaliBonusValue ?? 8.33;
    if (struct.diwaliBonusApplicable !== false) {
      if (diwaliBonusType === 'amount') {
        diwaliBonusSavings = Math.round(diwaliBonusValue || 0);
      } else {
        diwaliBonusSavings = Math.round(basicSalary * ((diwaliBonusValue || 8.33) / 100));
      }
    } else {
      diwaliBonusSavings = 0;
    }

    annualCtc = grossSalary * 12;
  }

  // Statutory deductions cut from gross salary alongside other deductions
  const totalDeductions =
    pfDeduction +
    (employerPfApplicable ? employerPfContribution : 0) +
    esicDeduction +
    (employerEsicApplicable ? employerEsicContribution : 0) +
    ptDeduction +
    diwaliBonusSavings +
    Number(struct?.tdsMonthly || 0) +
    Number(struct?.otherDeductions || 0);
  const netSalary = Math.max(0, grossSalary - totalDeductions);

  // Master record fallback / override
  const master = (emp as any)?.master;

  // Personal Info
  const birthDate = master?.dateOfBirth ? String(master.dateOfBirth).split('T')[0] : (emp as any)?.birthDate || raw.birthDate || '2001-04-15';
  const age = master?.age || calculateAge(birthDate);
  const gender = master?.gender || (emp as any)?.gender || raw.gender || (seed % 3 === 0 ? 'Female' : 'Male');
  const maritalStatus = master?.maritalStatus || (emp as any)?.maritalStatus || raw.maritalStatus || (age > 28 ? 'Married' : 'Unmarried');
  const bloodGroup = master?.bloodGroup || (emp as any)?.bloodGroup || BLOOD_GROUPS[seed % BLOOD_GROUPS.length];
  const currentAddressParts = [
    master?.currentAddressLine1,
    master?.currentAddressLine2,
    master?.currentCity,
    master?.currentState,
    master?.currentPincode,
  ].filter(Boolean);
  const currentAddress =
    currentAddressParts.length > 0
      ? currentAddressParts.join(', ')
      : ((emp as any)?.currentAddress || 'Not provided');

  const permanentAddressParts = [
    master?.permanentAddressLine1,
    master?.permanentAddressLine2,
    master?.permanentCity,
    master?.permanentState,
    master?.permanentPincode,
  ].filter(Boolean);
  const permanentAddress =
    permanentAddressParts.length > 0
      ? permanentAddressParts.join(', ')
      : master?.isPermanentSameAsCurrent && currentAddressParts.length > 0
      ? currentAddressParts.join(', ')
      : ((emp as any)?.permanentAddress || 'Not provided');

  const emergencyContact = master?.emergencyContact1Name
    ? {
        name: master.emergencyContact1Name,
        relation: master.emergencyContact1Relation || 'Not provided',
        phone: master.emergencyContact1Mobile || 'Not provided',
      }
    : {
        name: 'Not provided',
        relation: 'Not provided',
        phone: 'Not provided',
      };

  // Statutory IDs
  const panNumber = (emp as any)?.panNumber || master?.panNumber || raw.pan || `ABCPS${1200 + seed}K`;
  const aadharNumber = (emp as any)?.aadharNumber || master?.aadhaarNumber || raw.aadhar || `4135 6749 ${String(1000 + seed * 12).padStart(4, '0')}`;
  const uanNumber = (emp as any)?.uanNumber || raw.uan || `10129${String(482910 + seed * 33).padStart(7, '0')}`;
  const esicNumber = (emp as any)?.esicNumber || raw.esic || `31298${String(492019 + seed * 21).padStart(7, '0')}`;
  const drivingLicense = (emp as any)?.drivingLicense || master?.drivingLicenseNumber || '';
  const passportNumber = (emp as any)?.passportNumber || master?.passportNumber || '';
  const voterId = (emp as any)?.voterId || '';
  const kycStatus = (emp as any)?.kycStatus || master?.verificationStatus || 'pending';

  // Banking
  const bankName = raw.bankName || 'HDFC Bank Ltd';
  const accountNumber = raw.accountNumber || `50100${String(seed).padStart(2, '0')}${code}894`;
  const ifscCode = raw.bankIfsc || 'HDFC0001234';

  const tenure = calculateTenure(joiningDate);

  return {
    id: emp?.id || `emp-${code}`,
    employeeCode: code,
    name,
    email,
    personalEmail: master?.personalEmail || (emp as any)?.personalEmail || raw.email || 'Not provided',
    phone,
    alternatePhone: master?.emergencyContact1Alternate || (emp as any)?.alternatePhone || 'Not provided',
    avatar: getEffectiveAvatar(
      emp?.avatar || (emp as any)?.user?.avatar || (emp as any)?.photoUrl || '',
      (emp as any)?.faceEnrollment?.facePhotoUrl || emp?.facePhotoUrl || null
    ),
    facePhotoUrl: (emp as any)?.faceEnrollment?.facePhotoUrl || emp?.facePhotoUrl || null,
    role,
    department,
    designation,
    branch,
    workingSite: (emp?.workingSite && !['office', 'plant'].includes(emp.workingSite.toLowerCase().trim()))
      ? emp.workingSite
      : (emp?.branch || branch || 'Head Office'),
    workingSiteId: emp?.workingSiteId,
    reportingManager:
      emp?.reporting_manager ||
      (emp as any)?.reportingManager ||
      (emp as any)?.reportingManagerName ||
      'Raviraj Mandaliya (Vice President)',
    joiningDate,
    shift,
    status,
    grade: raw.grade || 'STAFF',
    tenure,
    allowMobilePunch: Boolean(emp?.allowMobilePunch),

    birthDate,
    age,
    gender,
    maritalStatus,
    bloodGroup,
    permanentAddress,
    currentAddress,
    emergencyContact,

    panNumber,
    aadharNumber,
    uanNumber,
    esicNumber,
    drivingLicense,
    passportNumber,
    voterId,
    kycStatus,
    pfApplicable,
    esicApplicable,
    ptApplicable,
    ptAmount,
    employerPfApplicable,
    employerPfType,
    employerPfValue,
    employerPfContribution,
    gratuityApplicable,
    gratuityType,
    gratuityValue,
    gratuityAccrual,

    grossSalary,
    annualCtc,
    basicSalary,
    hra,
    conveyance,
    advanceBonus,
    advanceBonusApplicable,
    specialAllowance,
    pfDeduction,
    pfType,
    pfValue,
    esicDeduction,
    employerEsicApplicable,
    employerEsicType,
    employerEsicValue,
    employerEsicContribution,
    ptDeduction,
    diwaliBonusSavings,
    diwaliBonusDeduction: diwaliBonusSavings,
    diwaliBonusType,
    diwaliBonusValue,
    tdsMonthly: Number(struct?.tdsMonthly || 0),
    otherDeductions: Number(struct?.otherDeductions || 0),
    totalDeductions,
    netSalary,
    bankName,
    accountNumber,
    ifscCode,
    paymentMode: 'Automated NEFT Bank Direct',

    metrics: {
      monthlyGrossFormatted: `₹${grossSalary.toLocaleString('en-IN')}`,
      annualCtcFormatted: `₹${(annualCtc / 100000).toFixed(2)} LPA`,
      netInHandFormatted: `₹${netSalary.toLocaleString('en-IN')}`,
      attendanceRate: '96.4%',
      payableDays: '22 / 22 Days',
      overtimeHours: '4.5 hrs',
      leaveBalanceDays: (() => {
        const balances = Array.isArray((emp as any)?.leaveBalances) ? (emp as any).leaveBalances : [];
        if (balances.length === 0) return 0;
        const currentYear = new Date().getFullYear();
        const yearBalances = balances.filter((b: any) => Number(b.year) === currentYear);
        const target = yearBalances.length > 0 ? yearBalances : balances;
        const total = target.reduce((sum: number, b: any) => sum + Number(b.remaining ?? 0), 0);
        return Math.round(total * 10) / 10;
      })(),
      casualLeave: 0,
      sickLeave: 0,
      privilegeLeave: (() => {
        const balances = Array.isArray((emp as any)?.leaveBalances) ? (emp as any).leaveBalances : [];
        if (balances.length === 0) return 0;
        const currentYear = new Date().getFullYear();
        const yearBalances = balances.filter((b: any) => Number(b.year) === currentYear);
        const target = yearBalances.length > 0 ? yearBalances : balances;
        const total = target.reduce((sum: number, b: any) => sum + Number(b.remaining ?? 0), 0);
        return Math.round(total * 10) / 10;
      })(),
      tenureYears: tenure,
      confirmationStatus: (() => {
        if (emp?.status === 'resigned') return 'Resigned';
        if (emp?.status === 'terminated') return 'Terminated';
        if (emp?.status === 'probation' || (emp as any)?.confirmationStatus === 'probation') return 'Probation';
        const confirmedAt = (emp as any)?.confirmedAt;
        if (!confirmedAt && joiningDate) {
          const jDate = new Date(joiningDate);
          if (!isNaN(jDate.getTime())) {
            const pEnd = new Date(Date.UTC(jDate.getUTCFullYear(), jDate.getUTCMonth() + 3, jDate.getUTCDate()));
            if (new Date() < pEnd) return 'Probation';
          }
        }
        return 'Confirmed Permanent';
      })(),
    },

    assets: [
      {
        id: 'ast-1',
        name: department === 'IT' || department === 'MANAGEMENT' ? 'Apple MacBook Pro M2' : 'Lenovo ThinkPad Core i5',
        category: 'Laptop',
        code: `AST-LAP-${code}`,
        status: 'Active',
        assignedDate: joiningDate,
      },
      {
        id: 'ast-2',
        name: 'CMK Enterprise Access Card & NFC Tag',
        category: 'Security ID',
        code: `ID-${code}`,
        status: 'Active',
        assignedDate: joiningDate,
      },
    ],

    lifecycleEvents: [
      ...(emp?.status === 'resigned'
        ? [
            {
              title: 'Employee Resignation Formalized',
              type: 'Resignation',
              date: (emp as any).updated_at ? new Date((emp as any).updated_at).toLocaleDateString() : 'Recent',
              description: `Voluntary resignation recorded. Web portal and mobile app access permanently disabled. All employee records & historical payslips preserved for HR/Audit. ${(emp as any).notes || ''}`,
            },
          ]
        : emp?.status === 'terminated'
        ? [
            {
              title: 'Employment Termination Order',
              type: 'Termination',
              date: (emp as any).updated_at ? new Date((emp as any).updated_at).toLocaleDateString() : 'Recent',
              description: `Employment terminated by organization. Web portal and mobile app credentials immediately revoked. All records retained. ${(emp as any).notes || ''}`,
            },
          ]
        : []),
      ...(((emp as any)?.lifecycleEvents || []).map((ev: any) => ({
        title: ev.title || (ev.type === 'resignation' ? 'Resignation Formalized' : ev.type === 'exit_clearance' ? 'Separation & Clearance' : ev.type),
        type: ev.type || 'Milestone',
        date: ev.effectiveDate ? new Date(ev.effectiveDate).toLocaleDateString() : new Date(ev.createdAt).toLocaleDateString(),
        description: ev.description || (ev.metadata ? JSON.stringify(ev.metadata) : 'Official employee separation record.'),
      }))),
      {
        title: 'Probation Confirmation & Permanent Appointment',
        type: 'Confirmation',
        date: joiningDate,
        description: 'Successfully completed 6-month evaluation; confirmed into permanent enterprise staff grade.',
      },
      {
        title: 'Annual Performance Appraisal & Merit Revision',
        type: 'Compensation',
        date: '2025-04-01',
        description: 'Received Exceeds Expectations rating with a 12% grade revision.',
      },
      {
        title: 'Initial Onboarding & Background Verification',
        type: 'Onboarding',
        date: joiningDate,
        description: 'KYC verified, biometric enrollment completed, statutory PF & ESIC registered.',
      },
    ],
  };
}
