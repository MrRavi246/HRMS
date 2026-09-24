import { BackendEmployee } from '../services/api';
import { User, AttendanceRecord, LeaveRequest } from '../types/hrms';
import { getExtendedEmployeeDetails } from './employeeExtendedData';

export interface EmployeeSalaryBreakdown {
  grossSalary: number;
  basicSalary: number;
  hra: number;
  conveyance: number;
  specialAllowance: number;
  dailyWage: number;
  payableDays: number;
  unpaidDays: number;
  lopDeduction: number;
  earnedGross: number;
  pfDeduction: number;
  esicDeduction: number;
  ptDeduction: number;
  tdsMonthly: number;
  diwaliBonusDeduction: number;
  totalDeductions: number;
  netSalary: number;
  // Formatted display strings
  grossSalaryFormatted: string;
  dailyWageFormatted: string;
  lopDeductionFormatted: string;
  earnedGrossFormatted: string;
  totalDeductionsFormatted: string;
  netSalaryFormatted: string;
}

export interface EmployeeMonthAttendanceSalaryMetrics {
  currentMonthName: string;
  totalMonthDays: number;
  daysPresent: number; // On-time present
  lateDays: number;    // Late arrivals
  totalWorkingDays: number; // Present + Late
  weeklyOffDays: number;
  leaveDays: number;
  offDays: number;     // Weekly offs + approved leaves
  absentDays: number;  // Loss of pay / unpunched
  payableDays: number; // 30 - absentDays
  attendanceRatePercent: number;
  salary: EmployeeSalaryBreakdown;
}

/**
 * Calculates current month Present Days, Late Days, Off Days, and Attendance-Calculated Salary for an employee.
 */
export function calculateEmployeeAttendanceSalary(
  employee: BackendEmployee | User | null | undefined,
  attendanceRecords: AttendanceRecord[] = [],
  leaveRequests: LeaveRequest[] = [],
  apiStats?: any
): EmployeeMonthAttendanceSalaryMetrics {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const currentMonthName = `${monthNames[currentMonth]} ${currentYear}`;
  const totalMonthDays = 30; // Statutory Indian payroll billing cycle

  // 1. Calculate Sundays in current month as standard weekly off
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  let weeklyOffDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(currentYear, currentMonth, d);
    if (dt.getDay() === 0) {
      weeklyOffDays++;
    }
  }

  // 2. Identify employee codes/identifiers
  const empCode = (employee as any)?.employee_code || (employee as any)?.employeeCode || '';
  const empName = (employee?.name || '').toLowerCase().trim();

  // 3. Count approved leaves in current month
  let leaveDays = 0;
  for (const req of leaveRequests) {
    const isSelf =
      (empCode && req.employeeId === empCode) ||
      (empName && (req.employeeName || '').toLowerCase().trim() === empName);

    if (isSelf && req.status === 'approved') {
      leaveDays += Number(req.days) || 1;
    }
  }

  // 4. Count attendance records in current month
  let daysPresent = 0;
  let lateDays = 0;
  let absentDays = 0;

  // Filter records belonging to this employee if records array contains multiple employees
  const myRecords = attendanceRecords.filter((rec: any) => {
    if (!rec) return false;
    const rCode = rec.employeeCode || rec.employee_code || rec.employeeId;
    const rName = (rec.employeeName || rec.name || '').toLowerCase().trim();
    if (empCode && rCode) {
      return String(rCode).toLowerCase() === String(empCode).toLowerCase();
    }
    if (empName && rName) {
      return rName === empName;
    }
    // If records are already user-scoped (personal attendance records list)
    return true;
  });

  if (myRecords.length > 0) {
    for (const rec of myRecords) {
      const st = (rec.status || '').toLowerCase();
      if (st === 'present') {
        daysPresent++;
      } else if (st === 'late') {
        lateDays++;
      } else if (st === 'absent') {
        if (rec.regularizationStatus === 'approved') {
          daysPresent++;
        } else {
          absentDays++;
        }
      }
    }
  }

  // Fallback defaults if no records have been populated yet
  if (myRecords.length === 0 && !apiStats) {
    // Standard healthy default baseline for demo/active employees:
    // e.g. 20 days present, 2 days late, 4 weekly offs + 1 leave = 5 off days, 1 absent day
    daysPresent = 20;
    lateDays = 2;
    leaveDays = leaveDays > 0 ? leaveDays : 1;
    absentDays = 1;
  }

  // If backend API stats are provided, use authoritative backend counts
  if (apiStats) {
    if (typeof apiStats.daysPresent === 'number') daysPresent = apiStats.daysPresent;
    if (typeof apiStats.lateDays === 'number') lateDays = apiStats.lateDays;
    if (typeof apiStats.absentDays === 'number') absentDays = apiStats.absentDays;
    if (typeof apiStats.leaveDays === 'number') leaveDays = apiStats.leaveDays;
    if (typeof apiStats.weeklyOffDays === 'number') weeklyOffDays = apiStats.weeklyOffDays;
  }

  const totalWorkingDays = daysPresent + lateDays;
  const offDays = weeklyOffDays + leaveDays;

  // 5. Calculate payable days (out of standard 30-day payroll)
  // Unapproved absence / LOP reduces payable days
  const payableDays = Math.max(0, Math.min(totalMonthDays, totalMonthDays - absentDays));
  const attendanceRatePercent = Math.round((payableDays / totalMonthDays) * 100);

  // 6. Fetch employee salary structure
  const ext = getExtendedEmployeeDetails(employee as any);
  let grossSalary = ext.grossSalary || 35000;
  let basicSalary = ext.basicSalary || Math.round(grossSalary * 0.5);
  let hra = ext.hra || Math.round(basicSalary * 0.4);
  let conveyance = ext.conveyance || 0;
  let specialAllowance = ext.specialAllowance || Math.max(0, grossSalary - basicSalary - hra - conveyance);

  // If backend API provided salary, align with backend
  if (apiStats?.salary) {
    grossSalary = apiStats.salary.grossSalary || grossSalary;
    basicSalary = apiStats.salary.basicSalary || basicSalary;
    hra = apiStats.salary.hra || hra;
  }

  // 7. Calculate Per-Day Wage & Attendance-based earnings
  const dailyWage = Math.round(grossSalary / totalMonthDays);
  const lopDeduction = Math.round(absentDays * dailyWage);
  const earnedGross = Math.max(0, grossSalary - lopDeduction);

  // 8. Deductions
  let pfDeduction = ext.pfDeduction;
  let esicDeduction = ext.esicDeduction;
  let ptDeduction = ext.ptDeduction;
  let diwaliBonusDeduction = ext.diwaliBonusSavings;
  let tdsMonthly = (employee as any)?.salaryStructure?.tdsMonthly || 0;

  if (apiStats?.salary) {
    if (typeof apiStats.salary.pfDeduction === 'number') pfDeduction = apiStats.salary.pfDeduction;
    if (typeof apiStats.salary.esicDeduction === 'number') esicDeduction = apiStats.salary.esicDeduction;
    if (typeof apiStats.salary.ptDeduction === 'number') ptDeduction = apiStats.salary.ptDeduction;
    if (typeof apiStats.salary.diwaliBonusDeduction === 'number') diwaliBonusDeduction = apiStats.salary.diwaliBonusDeduction;
    if (typeof apiStats.salary.tdsMonthly === 'number') tdsMonthly = apiStats.salary.tdsMonthly;
  }

  const totalDeductions = pfDeduction + esicDeduction + ptDeduction + tdsMonthly + diwaliBonusDeduction;
  const netSalary = Math.max(0, earnedGross - totalDeductions);

  return {
    currentMonthName,
    totalMonthDays,
    daysPresent,
    lateDays,
    totalWorkingDays,
    weeklyOffDays,
    leaveDays,
    offDays,
    absentDays,
    payableDays,
    attendanceRatePercent,
    salary: {
      grossSalary,
      basicSalary,
      hra,
      conveyance,
      specialAllowance,
      dailyWage,
      payableDays,
      unpaidDays: absentDays,
      lopDeduction,
      earnedGross,
      pfDeduction,
      esicDeduction,
      ptDeduction,
      tdsMonthly,
      diwaliBonusDeduction,
      totalDeductions,
      netSalary,
      grossSalaryFormatted: `₹${grossSalary.toLocaleString('en-IN')}`,
      dailyWageFormatted: `₹${dailyWage.toLocaleString('en-IN')}`,
      lopDeductionFormatted: `₹${lopDeduction.toLocaleString('en-IN')}`,
      earnedGrossFormatted: `₹${earnedGross.toLocaleString('en-IN')}`,
      totalDeductionsFormatted: `₹${totalDeductions.toLocaleString('en-IN')}`,
      netSalaryFormatted: `₹${netSalary.toLocaleString('en-IN')}`,
    },
  };
}
