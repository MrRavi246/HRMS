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
  employerEsicDeduction?: number;
  ptDeduction: number;
  tdsMonthly: number;
  diwaliBonusDeduction: number;
  totalDeductions: number;
  netSalary: number;
  // Live accrual fields (earned up to current elapsed days)
  liveAccruedDays: number;
  liveAccruedGross: number;
  liveAccruedNet: number;
  liveAccruedGrossFormatted: string;
  liveAccruedNetFormatted: string;
  bankName?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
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
  daysInMonth: number;
  daysElapsed: number;
  daysPresent: number; // On-time present
  lateDays: number;    // Late arrivals
  halfDays: number;
  totalWorkingDays: number; // Present + Late + halfDays*0.5
  weeklyOffDays: number;
  leaveDays: number;
  offDays: number;     // Weekly offs + approved leaves
  absentDays: number;  // Loss of pay / unpunched
  payableDays: number; // 30 - absentDays
  attendanceRatePercent: number;
  shift: string;
  shiftStartTime: string;
  attendanceLogs: any[];
  salary: EmployeeSalaryBreakdown;
}

/**
 * Calculates dynamic current month Present Days, Late Days, Off Days, and Live Salary Accrual for an employee.
 */
export function calculateEmployeeAttendanceSalary(
  employee: BackendEmployee | User | null | undefined,
  attendanceRecords: AttendanceRecord[] = [],
  leaveRequests: LeaveRequest[] = [],
  apiStats?: any,
  isCheckedIn?: boolean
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
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysElapsed = Math.min(daysInMonth, now.getDate());

  // 1. Shift & Start Time Extraction
  const shift = (employee as any)?.shift || 'General Shift (09:30 AM - 06:30 PM)';
  let shiftStartTime = '09:30 AM';
  const shiftTimeMatch = shift.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
  if (shiftTimeMatch) {
    shiftStartTime = shiftTimeMatch[1].toUpperCase();
  }

  // 2. Identify employee codes/identifiers
  const empCode = String((employee as any)?.employee_code || (employee as any)?.employeeCode || '').trim();
  const empId = String(employee?.id || '').trim();
  const empName = (employee?.name || '').toLowerCase().trim();
  const empEmail = (employee?.email || '').toLowerCase().trim();

  // 3. Calculate weekly offs (Sundays) in the current month & to-date
  let weeklyOffDays = 0;
  let weeklyOffDaysToDate = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(currentYear, currentMonth, d);
    if (dt.getDay() === 0) {
      weeklyOffDays++;
      if (d <= daysElapsed) {
        weeklyOffDaysToDate++;
      }
    }
  }

  // 4. Count approved leaves in current month & to-date
  let leaveDays = 0;
  let leaveDaysToDate = 0;
  for (const req of leaveRequests) {
    const rEmpId = String(req.employeeId || '').toLowerCase().trim();
    const rEmpName = String(req.employeeName || '').toLowerCase().trim();

    const isSelf =
      (empCode && (rEmpId === empCode.toLowerCase() || rEmpId.includes(empCode.toLowerCase()))) ||
      (empId && (rEmpId === empId.toLowerCase() || rEmpId.includes(empId.toLowerCase()))) ||
      (empName && rEmpName === empName);

    if (isSelf && req.status === 'approved') {
      const daysCount = Number(req.days) || 1;
      leaveDays += daysCount;
      if (req.startDate) {
        const sDate = new Date(req.startDate);
        if (!isNaN(sDate.getTime()) && sDate.getMonth() === currentMonth) {
          if (sDate.getDate() <= daysElapsed) {
            leaveDaysToDate += Math.min(daysCount, Math.max(1, daysElapsed - sDate.getDate() + 1));
          }
        }
      }
    }
  }

  // 5. Count local attendance records for this employee in current month
  let localDaysPresent = 0;
  let localLateDays = 0;
  let localAbsentDays = 0;
  let localHalfDays = 0;
  const todayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let todayLogged = false;

  const matchedRecords = attendanceRecords.filter((rec: any) => {
    if (!rec) return false;
    const rCode = String(rec.employeeCode || rec.employee_code || '').trim().toLowerCase();
    const rId = String(rec.employeeId || (rec as any).id || '').trim().toLowerCase();
    const rName = String(rec.employeeName || rec.name || '').trim().toLowerCase();

    const codeMatch = empCode && (rCode === empCode.toLowerCase() || rId === empCode.toLowerCase() || rId.includes(empCode.toLowerCase()));
    const idMatch = empId && (rId === empId.toLowerCase() || rId.includes(empId.toLowerCase()));
    const nameMatch = empName && (rName === empName || rName.includes(empName));

    if (empCode || empName) {
      if (!codeMatch && !idMatch && !nameMatch) return false;
    }

    // Filter by current month
    if (rec.date) {
      const rawDateStr = String(rec.date).split(' ')[0].split('T')[0];
      const d = new Date(rawDateStr);
      if (!isNaN(d.getTime())) {
        if (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth) {
          return false;
        }
        if (rawDateStr === todayStr) {
          todayLogged = true;
        }
      }
    }
    return true;
  });

  for (const rec of matchedRecords) {
    const st = (rec.status || '').toLowerCase();
    if (st === 'present') {
      localDaysPresent++;
    } else if (st === 'late') {
      localLateDays++;
    } else if (st === 'half_day') {
      localHalfDays++;
    } else if (st === 'absent') {
      if (rec.regularizationStatus === 'approved') {
        localDaysPresent++;
      } else {
        localAbsentDays++;
      }
    }
  }

  // If currently clocked in and today's session is not yet counted in matched records
  if (isCheckedIn && !todayLogged) {
    const isLateNow = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 35);
    if (isLateNow) {
      localHalfDays++;
    } else {
      localDaysPresent++;
    }
  }

  // 6. Base statistics: prioritize authoritative backend API stats if available
  let daysPresent = localDaysPresent;
  let lateDays = localLateDays;
  let halfDays = localHalfDays;
  let absentDays = localAbsentDays;
  let attendanceLogs: any[] = matchedRecords;

  if (apiStats) {
    if (typeof apiStats.daysPresent === 'number') daysPresent = apiStats.daysPresent;
    if (typeof apiStats.lateDays === 'number') lateDays = apiStats.lateDays;
    if (typeof apiStats.halfDays === 'number') halfDays = apiStats.halfDays;
    if (typeof apiStats.absentDays === 'number') absentDays = apiStats.absentDays;
    if (typeof apiStats.leaveDays === 'number') leaveDays = apiStats.leaveDays;
    if (typeof apiStats.weeklyOffDays === 'number') weeklyOffDays = apiStats.weeklyOffDays;
    if (Array.isArray(apiStats.attendanceLogs) && apiStats.attendanceLogs.length > 0) {
      attendanceLogs = apiStats.attendanceLogs;
    }
    // If currently checked in and not yet recorded on server, add dynamically
    if (isCheckedIn) {
      const hasTodayOnServer = attendanceLogs.some((l) => String(l.date).startsWith(todayStr));
      if (!hasTodayOnServer) {
        const isLateNow = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 35);
        if (isLateNow) halfDays++;
        else daysPresent++;
      }
    }
  }

  const totalWorkingDays = daysPresent + lateDays + (halfDays * 0.5);
  const offDays = weeklyOffDays + leaveDays;

  // 7. Calculate payable days (out of standard 30-day payroll)
  const payableDays = Math.max(0, Math.min(totalMonthDays, totalMonthDays - absentDays));
  const attendanceRatePercent = Math.round((payableDays / totalMonthDays) * 100);

  // 8. Fetch employee salary structure
  const ext = getExtendedEmployeeDetails(employee as any);
  let grossSalary = ext.grossSalary || 35000;
  let basicSalary = ext.basicSalary || Math.round(grossSalary * 0.6);
  let hra = ext.hra || Math.round(grossSalary * 0.4);
  let conveyance = ext.conveyance || 0;
  let specialAllowance = ext.specialAllowance || 0;
  let bankName = ext.bankName || (employee as any)?.salaryStructure?.bankName || null;
  let accountNumber = (employee as any)?.salaryStructure?.accountNumber || null;
  let ifscCode = (employee as any)?.salaryStructure?.ifscCode || null;

  // If backend API provided salary, align with authoritative backend
  if (apiStats?.salary) {
    if (typeof apiStats.salary.grossSalary === 'number') grossSalary = apiStats.salary.grossSalary;
    if (typeof apiStats.salary.basicSalary === 'number') basicSalary = apiStats.salary.basicSalary;
    if (typeof apiStats.salary.hra === 'number') hra = apiStats.salary.hra;
    if (typeof apiStats.salary.conveyance === 'number') conveyance = apiStats.salary.conveyance;
    if (typeof apiStats.salary.specialAllowance === 'number') specialAllowance = apiStats.salary.specialAllowance;
    if (apiStats.salary.bankName) bankName = apiStats.salary.bankName;
    if (apiStats.salary.accountNumber) accountNumber = apiStats.salary.accountNumber;
    if (apiStats.salary.ifscCode) ifscCode = apiStats.salary.ifscCode;
  }

  // 9. Calculate Per-Day Wage & Attendance-based earnings
  const dailyWage = Math.round(grossSalary / totalMonthDays);
  const lopDeduction = Math.round(absentDays * dailyWage);
  const earnedGross = Math.max(0, grossSalary - lopDeduction);

  // 10. Deductions (both Employee PF & Employer PF are cut from gross salary)
  let pfDeduction = ext.pfDeduction;
  let employerPfDeduction = ext.employerPfContribution;
  let esicDeduction = ext.esicDeduction;
  let employerEsicDeduction = ext.employerEsicContribution;
  let ptDeduction = ext.ptDeduction;
  let diwaliBonusDeduction = ext.diwaliBonusSavings;
  let tdsMonthly = (employee as any)?.salaryStructure?.tdsMonthly || 0;
  let otherDeductions = (employee as any)?.salaryStructure?.otherDeductions || 0;

  if (apiStats?.salary) {
    if (typeof apiStats.salary.pfDeduction === 'number') pfDeduction = apiStats.salary.pfDeduction;
    if (typeof (apiStats.salary as any).employerPfDeduction === 'number') employerPfDeduction = (apiStats.salary as any).employerPfDeduction;
    if (typeof (apiStats.salary as any).employerPf === 'number') employerPfDeduction = (apiStats.salary as any).employerPf;
    if (typeof apiStats.salary.esicDeduction === 'number') esicDeduction = apiStats.salary.esicDeduction;
    if (typeof (apiStats.salary as any).esic === 'number') esicDeduction = (apiStats.salary as any).esic;
    if (typeof (apiStats.salary as any).employerEsicDeduction === 'number') employerEsicDeduction = (apiStats.salary as any).employerEsicDeduction;
    if (typeof (apiStats.salary as any).employerEsic === 'number') employerEsicDeduction = (apiStats.salary as any).employerEsic;
    if (typeof apiStats.salary.ptDeduction === 'number') ptDeduction = apiStats.salary.ptDeduction;
    if (typeof apiStats.salary.diwaliBonusDeduction === 'number') diwaliBonusDeduction = apiStats.salary.diwaliBonusDeduction;
    if (typeof apiStats.salary.tdsMonthly === 'number') tdsMonthly = apiStats.salary.tdsMonthly;
    if (typeof (apiStats.salary as any).otherDeductions === 'number') otherDeductions = (apiStats.salary as any).otherDeductions;
  }

  const totalDeductions =
    pfDeduction +
    employerPfDeduction +
    esicDeduction +
    employerEsicDeduction +
    ptDeduction +
    tdsMonthly +
    diwaliBonusDeduction +
    otherDeductions;
  const netSalary = Math.max(0, earnedGross - totalDeductions);

  // 11. Live Accrual: Earned so far to date (Day 1 to daysElapsed)
  let liveAccruedDays = Math.min(
    daysElapsed,
    daysPresent + lateDays + (halfDays * 0.5) + weeklyOffDaysToDate + leaveDaysToDate
  );
  let liveAccruedGross = Math.round(dailyWage * liveAccruedDays);
  let liveAccruedDeductions = Math.round((totalDeductions / totalMonthDays) * liveAccruedDays);
  let liveAccruedNet = Math.max(0, liveAccruedGross - liveAccruedDeductions);

  if (apiStats?.salary?.liveAccruedGross && typeof apiStats.salary.liveAccruedGross === 'number') {
    liveAccruedDays = apiStats.salary.liveAccruedDays || liveAccruedDays;
    liveAccruedGross = apiStats.salary.liveAccruedGross;
    liveAccruedNet = apiStats.salary.liveAccruedNet ?? liveAccruedNet;
  }

  return {
    currentMonthName,
    totalMonthDays,
    daysInMonth,
    daysElapsed,
    daysPresent,
    lateDays,
    halfDays,
    totalWorkingDays,
    weeklyOffDays,
    leaveDays,
    offDays,
    absentDays,
    payableDays,
    attendanceRatePercent,
    shift,
    shiftStartTime,
    attendanceLogs,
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
      employerEsicDeduction,
      ptDeduction,
      tdsMonthly,
      diwaliBonusDeduction,
      totalDeductions,
      netSalary,
      liveAccruedDays,
      liveAccruedGross,
      liveAccruedNet,
      liveAccruedGrossFormatted: `₹${liveAccruedGross.toLocaleString('en-IN')}`,
      liveAccruedNetFormatted: `₹${liveAccruedNet.toLocaleString('en-IN')}`,
      bankName,
      accountNumber,
      ifscCode,
      grossSalaryFormatted: `₹${grossSalary.toLocaleString('en-IN')}`,
      dailyWageFormatted: `₹${dailyWage.toLocaleString('en-IN')}`,
      lopDeductionFormatted: `₹${lopDeduction.toLocaleString('en-IN')}`,
      earnedGrossFormatted: `₹${earnedGross.toLocaleString('en-IN')}`,
      totalDeductionsFormatted: `₹${totalDeductions.toLocaleString('en-IN')}`,
      netSalaryFormatted: `₹${netSalary.toLocaleString('en-IN')}`,
    },
  };
}
