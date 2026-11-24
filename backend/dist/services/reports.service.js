import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { logger } from '../utils/logger.js';
import { isEmployedOn, isEmployedInMonth } from '../utils/employmentWindow.js';
import { isAlwaysPresentEmployee, isDirectorOrCeo, resolveEmployeeShift, parseTimeToMinutes, LATE_GRACE_MINUTES, ALWAYS_PRESENT_CODES_ARRAY } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
export const REPORT_CATALOG = [
    // --- Category 1: Employee Reports (8) ---
    {
        key: 'employee-master',
        title: 'Employee Master Report',
        category: 'employee',
        description: 'Master dossier containing complete personal, professional, statutory KYC, and banking profiles.',
        icon: 'Users',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'branch', label: 'Branch / Site' },
            { key: 'joiningDate', label: 'Joining Date', type: 'date' },
            { key: 'status', label: 'Status', type: 'badge' },
            { key: 'phone', label: 'Contact Phone' },
            { key: 'panNumber', label: 'PAN No' },
            { key: 'aadharNumber', label: 'Aadhar No' },
            { key: 'uanNumber', label: 'UAN No' },
            { key: 'bankName', label: 'Bank Name' },
            { key: 'accountNumber', label: 'Account No' },
        ],
        filters: ['department', 'branch', 'status'],
    },
    {
        key: 'active-employees',
        title: 'Active Employee Report',
        category: 'employee',
        description: 'Active workforce register with shift assignments, reporting lines, and current site allocations.',
        icon: 'UserCheck',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Name' },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'branch', label: 'Branch' },
            { key: 'shift', label: 'Shift Timing' },
            { key: 'joiningDate', label: 'Joining Date', type: 'date' },
            { key: 'tenure', label: 'Tenure (Months)', type: 'number' },
            { key: 'monthlyCtc', label: 'Monthly CTC', type: 'currency' },
        ],
        filters: ['department', 'branch'],
    },
    {
        key: 'inactive-employees',
        title: 'Inactive Employee Report',
        category: 'employee',
        description: 'List of separated, resigned, terminated, or on-leave personnel with status details.',
        icon: 'UserMinus',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'branch', label: 'Branch' },
            { key: 'status', label: 'Status', type: 'badge' },
            { key: 'joiningDate', label: 'Joining Date', type: 'date' },
            { key: 'remarks', label: 'Exit / Separation Status' },
        ],
        filters: ['department', 'branch', 'status'],
    },
    {
        key: 'new-joinings',
        title: 'New Joining Report',
        category: 'employee',
        description: 'New recruits onboarded within selected timeframe with department and KYC verification state.',
        icon: 'UserPlus',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Name' },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'branch', label: 'Branch' },
            { key: 'joiningDate', label: 'Joining Date', type: 'date' },
            { key: 'kycStatus', label: 'KYC Status', type: 'badge' },
            { key: 'monthlySalary', label: 'Monthly Wage', type: 'currency' },
        ],
        filters: ['dateRange', 'department', 'branch'],
    },
    {
        key: 'employee-exit',
        title: 'Employee Exit Report',
        category: 'employee',
        description: 'Separation and attrition analysis showing exit events, clearance states, and reasons.',
        icon: 'UserX',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'exitDate', label: 'Exit Date', type: 'date' },
            { key: 'reason', label: 'Separation Reason' },
            { key: 'clearanceStatus', label: 'Clearance Status', type: 'badge' },
        ],
        filters: ['dateRange', 'department'],
    },
    {
        key: 'department-wise-employee',
        title: 'Department-wise Employee Report',
        category: 'employee',
        description: 'Departmental staff roll breakdown with active headcount, supervisor ratios, and wage sums.',
        icon: 'Building2',
        columns: [
            { key: 'department', label: 'Department' },
            { key: 'totalEmployees', label: 'Headcount', type: 'number' },
            { key: 'activeCount', label: 'Active Staff', type: 'number' },
            { key: 'inactiveCount', label: 'Inactive / On Leave', type: 'number' },
            { key: 'totalMonthlyPayroll', label: 'Monthly Payroll Pool', type: 'currency' },
            { key: 'averageMonthlyCtc', label: 'Avg Monthly CTC', type: 'currency' },
        ],
        filters: ['branch'],
    },
    {
        key: 'branch-wise-employee',
        title: 'Branch-wise Employee Report',
        category: 'employee',
        description: 'Facility and branch headcount distribution across Head Office, Plants, and Regional Hubs.',
        icon: 'MapPin',
        columns: [
            { key: 'branch', label: 'Branch / Facility' },
            { key: 'headcount', label: 'Total Personnel', type: 'number' },
            { key: 'activeCount', label: 'Active Personnel', type: 'number' },
            { key: 'departmentsCovered', label: 'Departments Represented', type: 'number' },
            { key: 'totalMonthlySpend', label: 'Total Monthly Payroll', type: 'currency' },
        ],
        filters: [],
    },
    {
        key: 'designation-wise-employee',
        title: 'Designation-wise Employee Report',
        category: 'employee',
        description: 'Hierarchical headcount grouping and salary roll distribution across company designations.',
        icon: 'Briefcase',
        columns: [
            { key: 'designation', label: 'Designation' },
            { key: 'count', label: 'Total Staff', type: 'number' },
            { key: 'topDepartment', label: 'Primary Department' },
            { key: 'minSalary', label: 'Min Wage', type: 'currency' },
            { key: 'maxSalary', label: 'Max Wage', type: 'currency' },
            { key: 'avgSalary', label: 'Avg Wage', type: 'currency' },
        ],
        filters: ['department'],
    },
    // --- Category 2: Attendance Reports (9) ---
    {
        key: 'daily-attendance',
        title: 'Daily Attendance',
        category: 'attendance',
        description: 'Comprehensive day punches, verified biometric logs, and real-time status across workforce.',
        icon: 'Calendar',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'branch', label: 'Branch' },
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'punchIn', label: 'Check In' },
            { key: 'punchOut', label: 'Check Out' },
            { key: 'workingHours', label: 'Logged Hours' },
            { key: 'status', label: 'Attendance Status', type: 'badge' },
        ],
        filters: ['dateRange', 'department', 'branch', 'status', 'attendance'],
    },
    {
        key: 'monthly-attendance',
        title: 'Monthly Attendance',
        category: 'attendance',
        description: 'Monthly muster roll tracking present, absent, half-day, and payable days per employee.',
        icon: 'CalendarDays',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'presentDays', label: 'Present Days', type: 'number' },
            { key: 'absentDays', label: 'Absent Days', type: 'number' },
            { key: 'halfDays', label: 'Half Days', type: 'number' },
            { key: 'lateDays', label: 'Late Punches', type: 'number' },
            { key: 'payableDays', label: 'Total Payable Days', type: 'number' },
            { key: 'attendanceRate', label: 'Attendance %' },
        ],
        filters: ['monthYear', 'department', 'branch'],
    },
    {
        key: 'employee-wise-attendance',
        title: 'Employee-wise Attendance',
        category: 'attendance',
        description: 'Historical date-by-date punch card and biometric trail for an individual employee.',
        icon: 'UserCheck2',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'dayOfWeek', label: 'Day' },
            { key: 'punchIn', label: 'In Time' },
            { key: 'lunchDuration', label: 'Lunch Duration' },
            { key: 'punchOut', label: 'Out Time' },
            { key: 'workingHours', label: 'Working Hours' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['employee', 'monthYear', 'dateRange'],
    },
    {
        key: 'branch-wise-attendance',
        title: 'Branch-wise Attendance',
        category: 'attendance',
        description: 'Site and branch comparison of presence rates, late arrivals, and absence metrics.',
        icon: 'Building',
        columns: [
            { key: 'branch', label: 'Branch Name' },
            { key: 'totalStaff', label: 'Total Staff', type: 'number' },
            { key: 'avgPresentRate', label: 'Avg Attendance %' },
            { key: 'totalPresentDays', label: 'Total Present Days', type: 'number' },
            { key: 'totalAbsentDays', label: 'Total Absent Days', type: 'number' },
            { key: 'totalLateInstances', label: 'Late Punch Instances', type: 'number' },
        ],
        filters: ['monthYear'],
    },
    {
        key: 'department-wise-attendance',
        title: 'Department-wise Attendance',
        category: 'attendance',
        description: 'Departmental punctuality index, presenteeism, and average recorded daily working hours.',
        icon: 'Briefcase',
        columns: [
            { key: 'department', label: 'Department' },
            { key: 'headcount', label: 'Staff Count', type: 'number' },
            { key: 'presenceRate', label: 'Presence Rate' },
            { key: 'avgWorkHours', label: 'Avg Work Hours / Day' },
            { key: 'lateCount', label: 'Late Instances', type: 'number' },
            { key: 'absentCount', label: 'Absent Instances', type: 'number' },
        ],
        filters: ['monthYear', 'branch'],
    },
    {
        key: 'late-coming',
        title: 'Late Coming Report',
        category: 'attendance',
        description: 'Punches logged after scheduled shift grace limits with late duration and frequency count.',
        icon: 'ClockAlert',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'shift', label: 'Scheduled Shift' },
            { key: 'punchIn', label: 'Actual Punch In' },
            { key: 'minutesLate', label: 'Delay (Minutes)', type: 'number' },
        ],
        filters: ['dateRange', 'department', 'branch'],
    },
    {
        key: 'absent-report',
        title: 'Absent Report',
        category: 'attendance',
        description: 'Daily and date-range unauthorized absences with manager notification status.',
        icon: 'UserX',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'branch', label: 'Branch' },
            { key: 'phone', label: 'Contact Phone' },
            { key: 'consecutiveAbsents', label: 'Consecutive Days', type: 'number' },
        ],
        filters: ['dateRange', 'department', 'branch'],
    },
    {
        key: 'overtime-report',
        title: 'Overtime Report',
        category: 'attendance',
        description: 'Audit of hours rendered beyond standard shifts, approved OT hours, and site location.',
        icon: 'Timer',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'totalHours', label: 'Total Shift Hours' },
            { key: 'overtimeHours', label: 'Overtime Clocked' },
            { key: 'overtimePay', label: 'Est. OT Payout', type: 'currency' },
        ],
        filters: ['dateRange', 'department', 'branch'],
    },
    {
        key: 'attendance-regularization',
        title: 'Attendance Regularization Report',
        category: 'attendance',
        description: 'Audit log of manual punch adjustments, missed badge corrections, and supervisor approvals.',
        icon: 'CheckCheck',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'originalPunch', label: 'Original Recorded' },
            { key: 'adjustedPunch', label: 'Adjusted Punch' },
            { key: 'reason', label: 'Reason / Justification' },
            { key: 'status', label: 'Audit Status', type: 'badge' },
        ],
        filters: ['dateRange', 'department'],
    },
    // --- Category 3: Leave Reports (5) ---
    {
        key: 'leave-application',
        title: 'Leave Application Report',
        category: 'leave',
        description: 'All submitted leave requests with date spans, reasons, manager sign-off, and HR approval.',
        icon: 'FileText',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'leaveType', label: 'Leave Type' },
            { key: 'startDate', label: 'From Date', type: 'date' },
            { key: 'endDate', label: 'To Date', type: 'date' },
            { key: 'days', label: 'Days Requested', type: 'number' },
            { key: 'reason', label: 'Reason' },
            { key: 'status', label: 'Approval Status', type: 'badge' },
            { key: 'appliedOn', label: 'Applied On', type: 'date' },
        ],
        filters: ['dateRange', 'department', 'status'],
    },
    {
        key: 'leave-balance',
        title: 'Leave Balance Report',
        category: 'leave',
        description: 'Statutory leave credit balance analysis: Casual (CL), Sick (SL), and Earned/Privilege (EL).',
        icon: 'Scale',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'casualLeave', label: 'Casual (CL) Balance', type: 'number' },
            { key: 'sickLeave', label: 'Sick (SL) Balance', type: 'number' },
            { key: 'earnedLeave', label: 'Earned (EL) Balance', type: 'number' },
            { key: 'totalBalance', label: 'Total Days Available', type: 'number' },
        ],
        filters: ['department', 'branch'],
    },
    {
        key: 'leave-utilization',
        title: 'Leave Utilization Report',
        category: 'leave',
        description: 'Workforce consumption ratios showing percentage of allotted leave pools consumed vs remaining.',
        icon: 'PieChart',
        columns: [
            { key: 'department', label: 'Department' },
            { key: 'totalAllotted', label: 'Total Allotted Days', type: 'number' },
            { key: 'totalConsumed', label: 'Total Days Consumed', type: 'number' },
            { key: 'totalRemaining', label: 'Total Days Remaining', type: 'number' },
            { key: 'utilizationRate', label: 'Utilization %' },
        ],
        filters: ['branch'],
    },
    {
        key: 'employee-wise-leave',
        title: 'Employee-wise Leave Report',
        category: 'leave',
        description: 'Complete leave ledger for a selected staff member across financial/calendar cycles.',
        icon: 'User',
        columns: [
            { key: 'appliedOn', label: 'Applied Date', type: 'date' },
            { key: 'leaveType', label: 'Leave Type' },
            { key: 'startDate', label: 'Start Date', type: 'date' },
            { key: 'endDate', label: 'End Date', type: 'date' },
            { key: 'days', label: 'Days', type: 'number' },
            { key: 'reason', label: 'Reason' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['employee', 'status'],
    },
    {
        key: 'department-wise-leave',
        title: 'Department-wise Leave Report',
        category: 'leave',
        description: 'Aggregated department leave requests and volume breakdown to highlight absence peaks.',
        icon: 'Building2',
        columns: [
            { key: 'department', label: 'Department' },
            { key: 'applicationsCount', label: 'Total Requests', type: 'number' },
            { key: 'approvedDaysTaken', label: 'Approved Days Taken', type: 'number' },
            { key: 'pendingRequests', label: 'Pending Queue', type: 'number' },
            { key: 'rejectedRequests', label: 'Rejected Requests', type: 'number' },
        ],
        filters: ['monthYear'],
    },
    // --- Category 4: Payroll Reports (9) ---
    {
        key: 'monthly-payroll',
        title: 'Monthly Payroll Report',
        category: 'payroll',
        description: 'Comprehensive monthly payroll statement displaying complete CTC salary structure components, earnings, statutory deductions, and net payout.',
        icon: 'CreditCard',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'branch', label: 'Branch' },
            { key: 'month', label: 'Cycle' },
            { key: 'monthlyCtc', label: 'Monthly CTC', type: 'currency' },
            { key: 'basicSalary', label: 'Basic Pay', type: 'currency' },
            { key: 'hra', label: 'HRA', type: 'currency' },
            { key: 'advanceBonus', label: 'Advance Bonus', type: 'currency' },
            { key: 'specialAllowance', label: 'Special Allowance', type: 'currency' },
            { key: 'grossSalary', label: 'Gross Salary', type: 'currency' },
            { key: 'pf', label: 'PF (Employee)', type: 'currency' },
            { key: 'employerPf', label: 'PF (Employer)', type: 'currency' },
            { key: 'esic', label: 'ESIC (Employee)', type: 'currency' },
            { key: 'employerEsic', label: 'ESIC (Employer)', type: 'currency' },
            { key: 'pt', label: 'Prof Tax (PT)', type: 'currency' },
            { key: 'tds', label: 'TDS (Tax)', type: 'currency' },
            { key: 'bonusMonthly', label: 'Diwali Bonus Cut', type: 'currency' },
            { key: 'loanEmi', label: 'Loan EMI', type: 'currency' },
            { key: 'lopDeduction', label: 'LOP Cut', type: 'currency' },
            { key: 'totalDeductions', label: 'Total Deductions', type: 'currency' },
            { key: 'netSalary', label: 'Net Take-Home', type: 'currency' },
            { key: 'status', label: 'Payment Status', type: 'badge' },
        ],
        filters: ['monthYear', 'department', 'branch'],
    },
    {
        key: 'salary-register',
        title: 'Salary Register',
        category: 'payroll',
        description: 'Comprehensive statutory payroll register with full component breakdowns and EPF/ESIC/PT cuts.',
        icon: 'Receipt',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'branch', label: 'Branch' },
            { key: 'basicSalary', label: 'Basic Pay', type: 'currency' },
            { key: 'hra', label: 'HRA', type: 'currency' },
            { key: 'advanceBonus', label: 'Advance Bonus', type: 'currency' },
            { key: 'allowances', label: 'Special Allowance', type: 'currency' },
            { key: 'grossSalary', label: 'Gross Salary', type: 'currency' },
            { key: 'pf', label: 'PF (Employee)', type: 'currency' },
            { key: 'employerPf', label: 'PF (Employer)', type: 'currency' },
            { key: 'esic', label: 'ESIC (Employee)', type: 'currency' },
            { key: 'employerEsic', label: 'ESIC (Employer)', type: 'currency' },
            { key: 'pt', label: 'Prof Tax', type: 'currency' },
            { key: 'tds', label: 'TDS (Tax)', type: 'currency' },
            { key: 'diwaliCut', label: 'Diwali Bonus Cut', type: 'currency' },
            { key: 'loanEmi', label: 'Loan EMI', type: 'currency' },
            { key: 'lopDeduction', label: 'LOP Cut', type: 'currency' },
            { key: 'totalDeductions', label: 'Total Deductions', type: 'currency' },
            { key: 'netSalary', label: 'Net Payable', type: 'currency' },
        ],
        filters: ['monthYear', 'department', 'branch'],
    },
    {
        key: 'salary-component',
        title: 'Salary Component Report',
        category: 'payroll',
        description: 'Component-by-component workforce analysis (Basic, HRA, Conveyance, Allowances).',
        icon: 'Coins',
        columns: [
            { key: 'department', label: 'Department' },
            { key: 'headcount', label: 'Staff Count', type: 'number' },
            { key: 'totalBasic', label: 'Total Basic', type: 'currency' },
            { key: 'totalHra', label: 'Total HRA', type: 'currency' },
            { key: 'totalAdvanceBonus', label: 'Total Advance Bonus', type: 'currency' },
            { key: 'totalSpecial', label: 'Total Special Allowances', type: 'currency' },
            { key: 'totalGross', label: 'Total Monthly Gross', type: 'currency' },
        ],
        filters: ['monthYear'],
    },
    {
        key: 'deduction-report',
        title: 'Deduction Report',
        category: 'payroll',
        description: 'Statutory and voluntary monthly salary deductions across PF, ESIC, PT, TDS, Loan EMIs, Festive cuts, and LOP.',
        icon: 'Scissors',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'branch', label: 'Branch' },
            { key: 'grossSalary', label: 'Gross Salary', type: 'currency' },
            { key: 'pf', label: 'Employee PF', type: 'currency' },
            { key: 'esic', label: 'ESIC (Employee)', type: 'currency' },
            { key: 'employerEsic', label: 'ESIC (Employer)', type: 'currency' },
            { key: 'pt', label: 'Prof Tax', type: 'currency' },
            { key: 'tds', label: 'TDS Withholding', type: 'currency' },
            { key: 'diwaliCut', label: 'Diwali Bonus Fund Cut', type: 'currency' },
            { key: 'loanEmi', label: 'Loan EMI Cut', type: 'currency' },
            { key: 'lopDeduction', label: 'LOP Cut', type: 'currency' },
            { key: 'totalDeductions', label: 'Total Deductions', type: 'currency' },
            { key: 'netSalary', label: 'Net Take-Home', type: 'currency' },
        ],
        filters: ['monthYear', 'department', 'branch'],
    },
    {
        key: 'loan-report',
        title: 'Loan Report',
        category: 'payroll',
        description: 'Active employee loan register showing total principal, monthly recovery, paid, and balance.',
        icon: 'HandCoins',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'loanType', label: 'Loan Type' },
            { key: 'amount', label: 'Sanctioned Amount', type: 'currency' },
            { key: 'monthlyEmi', label: 'Monthly EMI', type: 'currency' },
            { key: 'paidMonths', label: 'Tenure Progress' },
            { key: 'totalPaid', label: 'Total Repaid', type: 'currency' },
            { key: 'balanceAmount', label: 'Remaining Balance', type: 'currency' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['status'],
    },
    {
        key: 'salary-advance',
        title: 'Salary Advance Report',
        category: 'payroll',
        description: 'Festival and temporary emergency advances issued to employees with repayment status.',
        icon: 'Wallet',
        columns: [
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'advanceAmount', label: 'Advance Amount', type: 'currency' },
            { key: 'disbursedDate', label: 'Disbursed Date', type: 'date' },
            { key: 'tenureMonths', label: 'Recovery Period (Months)', type: 'number' },
            { key: 'balanceAmount', label: 'Unrecovered Balance', type: 'currency' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['status'],
    },
    {
        key: 'overtime-salary',
        title: 'Overtime Salary Report',
        category: 'payroll',
        description: 'Monetary compensation disbursed for overtime hours logged in monthly payroll cycles.',
        icon: 'Clock',
        columns: [
            { key: 'month', label: 'Cycle' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'overtimePay', label: 'Overtime Earnings', type: 'currency' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['monthYear', 'department'],
    },
    {
        key: 'payroll-adjustment',
        title: 'Payroll Adjustment Report',
        category: 'payroll',
        description: 'LOP (Loss of Pay) deductions, attendance penalties, and manual arrears in salary computation.',
        icon: 'FileSpreadsheet',
        columns: [
            { key: 'month', label: 'Cycle' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'unpaidDays', label: 'Unpaid / LOP Days', type: 'number' },
            { key: 'lopDeduction', label: 'LOP Salary Deduction', type: 'currency' },
            { key: 'remarks', label: 'Audit Remarks' },
        ],
        filters: ['monthYear', 'department'],
    },
    {
        key: 'payslip-report',
        title: 'Payslip',
        category: 'payroll',
        description: 'Certified salary slip inventory with digital sign-offs, NEFT bank readiness, and dispatch audit.',
        icon: 'FileCheck',
        columns: [
            { key: 'month', label: 'Cycle' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'grossSalary', label: 'Gross', type: 'currency' },
            { key: 'netSalary', label: 'Net Paid', type: 'currency' },
            { key: 'status', label: 'Status', type: 'badge' },
            { key: 'paidOn', label: 'Disbursement Date' },
        ],
        filters: ['monthYear', 'department', 'status'],
    },
    {
        key: 'department-wise-salary',
        title: 'Department Wise Salary',
        category: 'payroll',
        description: 'Consolidated department-level salary breakdown showing total employee headcount, net salary paid, and average net pay.',
        icon: 'Briefcase',
        columns: [
            { key: 'department', label: 'Department Name' },
            { key: 'employeeCount', label: 'No. of Employees', type: 'number' },
            { key: 'netSalaryPaid', label: 'Net Salary Paid', type: 'currency' },
            { key: 'avgNetSalary', label: 'Avg Net Salary', type: 'currency' },
        ],
        filters: ['monthYear', 'branch'],
    },
    {
        key: 'branch-wise-salary',
        title: 'Branch Wise Salary',
        category: 'payroll',
        description: 'Consolidated branch and location salary breakdown showing total employee headcount, net salary paid, and average net pay.',
        icon: 'Building2',
        columns: [
            { key: 'branch', label: 'Branch Name' },
            { key: 'employeeCount', label: 'No. of Employees', type: 'number' },
            { key: 'netSalaryPaid', label: 'Net Salary Paid', type: 'currency' },
            { key: 'avgNetSalary', label: 'Avg Net Salary', type: 'currency' },
        ],
        filters: ['monthYear', 'department'],
    },
    // --- Category 5: Expense Reports (6) ---
    {
        key: 'employee-expense',
        title: 'Employee Expense Report',
        category: 'expense',
        description: 'Complete listing of reimbursement claims submitted across workforce with receipts.',
        icon: 'Receipt',
        columns: [
            { key: 'date', label: 'Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'title', label: 'Expense Title' },
            { key: 'category', label: 'Category' },
            { key: 'amount', label: 'Amount', type: 'currency' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['dateRange', 'department', 'status'],
    },
    {
        key: 'category-wise-expense',
        title: 'Category-wise Expense',
        category: 'expense',
        description: 'Aggregated claims spend grouped by category (Travel, Fuel, Food, Lodging, Office Supplies).',
        icon: 'Tags',
        columns: [
            { key: 'category', label: 'Expense Category' },
            { key: 'claimsCount', label: 'Total Claims Filed', type: 'number' },
            { key: 'totalClaimed', label: 'Total Claimed Amount', type: 'currency' },
            { key: 'approvedAmount', label: 'Total Approved Amount', type: 'currency' },
            { key: 'averageClaim', label: 'Avg Claim Amount', type: 'currency' },
        ],
        filters: ['dateRange'],
    },
    {
        key: 'pending-reimbursement',
        title: 'Pending Reimbursement',
        category: 'expense',
        description: 'Active claim queue awaiting managerial review or HR approval.',
        icon: 'Hourglass',
        columns: [
            { key: 'date', label: 'Submitted Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'department', label: 'Department' },
            { key: 'title', label: 'Expense Title' },
            { key: 'category', label: 'Category' },
            { key: 'amount', label: 'Amount', type: 'currency' },
        ],
        filters: ['department'],
    },
    {
        key: 'approved-expense',
        title: 'Approved Expense',
        category: 'expense',
        description: 'Sanctioned claims verified by leadership, ready for accounts bank disbursement.',
        icon: 'CheckCircle2',
        columns: [
            { key: 'date', label: 'Expense Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'title', label: 'Expense Title' },
            { key: 'category', label: 'Category' },
            { key: 'amount', label: 'Approved Amount', type: 'currency' },
            { key: 'approvedBy', label: 'Approved By' },
        ],
        filters: ['dateRange', 'department'],
    },
    {
        key: 'rejected-expense',
        title: 'Rejected Expense',
        category: 'expense',
        description: 'Disallowed expense claims with refusal reasons and reviewer comments.',
        icon: 'XCircle',
        columns: [
            { key: 'date', label: 'Expense Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'title', label: 'Expense Title' },
            { key: 'category', label: 'Category' },
            { key: 'amount', label: 'Amount', type: 'currency' },
            { key: 'rejectionReason', label: 'Reason for Rejection' },
        ],
        filters: ['dateRange', 'department'],
    },
    {
        key: 'reimbursement-report',
        title: 'Reimbursement Report',
        category: 'expense',
        description: 'Settled claims disbursement register showing paid accounts entries and reference numbers.',
        icon: 'Banknote',
        columns: [
            { key: 'date', label: 'Paid Date', type: 'date' },
            { key: 'employeeCode', label: 'Emp Code' },
            { key: 'name', label: 'Employee Name' },
            { key: 'title', label: 'Expense Description' },
            { key: 'category', label: 'Category' },
            { key: 'amount', label: 'Paid Amount', type: 'currency' },
            { key: 'paymentRef', label: 'Payment Mode / Ref' },
        ],
        filters: ['dateRange', 'department'],
    },
    // --- Category 6: Asset Reports (5) ---
    {
        key: 'asset-register',
        title: 'Asset Register',
        category: 'asset',
        description: 'Full company hardware and property register with serial numbers, warranty, and current status.',
        icon: 'Laptop',
        columns: [
            { key: 'assetCode', label: 'Asset Code' },
            { key: 'name', label: 'Asset Name' },
            { key: 'category', label: 'Category' },
            { key: 'serialNumber', label: 'Serial Number' },
            { key: 'assignedTo', label: 'Assigned Custodian' },
            { key: 'department', label: 'Department' },
            { key: 'status', label: 'Asset Status', type: 'badge' },
            { key: 'warrantyExpiry', label: 'Warranty Expiry', type: 'date' },
        ],
        filters: ['status'],
    },
    {
        key: 'employee-wise-asset',
        title: 'Employee-wise Asset',
        category: 'asset',
        description: 'Hardware, laptops, and equipment assigned to a specific employee.',
        icon: 'UserCheck',
        columns: [
            { key: 'assetCode', label: 'Asset Code' },
            { key: 'name', label: 'Asset Name' },
            { key: 'category', label: 'Category' },
            { key: 'serialNumber', label: 'Serial Number' },
            { key: 'assignedDate', label: 'Assigned Date', type: 'date' },
            { key: 'status', label: 'Status', type: 'badge' },
        ],
        filters: ['employee'],
    },
    {
        key: 'assigned-asset',
        title: 'Assigned Asset',
        category: 'asset',
        description: 'Listing of all assets currently allocated to employees across offices and plants.',
        icon: 'Share2',
        columns: [
            { key: 'assetCode', label: 'Asset Code' },
            { key: 'name', label: 'Asset Name' },
            { key: 'category', label: 'Category' },
            { key: 'serialNumber', label: 'Serial Number' },
            { key: 'employeeCode', label: 'Custodian Code' },
            { key: 'employeeName', label: 'Custodian Name' },
            { key: 'department', label: 'Department' },
            { key: 'assignedDate', label: 'Handover Date', type: 'date' },
        ],
        filters: ['department'],
    },
    {
        key: 'returned-asset',
        title: 'Returned Asset',
        category: 'asset',
        description: 'Equipment checked back into inventory from separated staff or replaced hardware.',
        icon: 'ArchiveRestore',
        columns: [
            { key: 'assetCode', label: 'Asset Code' },
            { key: 'name', label: 'Asset Name' },
            { key: 'category', label: 'Category' },
            { key: 'serialNumber', label: 'Serial Number' },
            { key: 'status', label: 'Condition / Status', type: 'badge' },
            { key: 'returnedDate', label: 'Return Date', type: 'date' },
        ],
        filters: [],
    },
    {
        key: 'asset-history',
        title: 'Asset History',
        category: 'asset',
        description: 'Lifecycle audit trail of equipment allocations, transfers between personnel, and maintenance.',
        icon: 'History',
        columns: [
            { key: 'assetCode', label: 'Asset Code' },
            { key: 'name', label: 'Asset Name' },
            { key: 'serialNumber', label: 'Serial No' },
            { key: 'category', label: 'Category' },
            { key: 'event', label: 'Lifecycle Action' },
            { key: 'assignedTo', label: 'Assigned To' },
            { key: 'eventDate', label: 'Event Date', type: 'date' },
            { key: 'notes', label: 'Audit Notes' },
        ],
        filters: [],
    },
];
export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
/**
 * Format any Date/timestamp to YYYY-MM-DD in Asia/Kolkata timezone
 */
export function formatDateIST(date) {
    if (!date)
        return '—';
    const d = new Date(date);
    if (isNaN(d.getTime()))
        return '—';
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
/**
 * Returns UTC Date object representing UTC midnight of an IST calendar date YYYY-MM-DD
 */
export function parseISTDate(dateStr) {
    const parts = dateStr.split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    return new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
}
/**
 * Parses date range into start and end Date objects in IST
 */
export function parseISTDateRange(startDateStr, endDateStr) {
    let startDate;
    let endDate;
    if (startDateStr) {
        const sParts = startDateStr.split('-');
        if (sParts.length === 3) {
            const y = parseInt(sParts[0], 10);
            const m = parseInt(sParts[1], 10) - 1;
            const d = parseInt(sParts[2], 10);
            startDate = new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
        }
    }
    if (endDateStr) {
        const eParts = endDateStr.split('-');
        if (eParts.length === 3) {
            const y = parseInt(eParts[0], 10);
            const m = parseInt(eParts[1], 10) - 1;
            const d = parseInt(eParts[2], 10);
            endDate = new Date(Date.UTC(y, m, d, 23, 59, 59, 999));
        }
    }
    return { startDate, endDate };
}
/**
 * Resolves month and year parameters to IST boundaries
 */
export function resolveMonthYear(monthParam, yearParam) {
    const now = new Date();
    const year = yearParam || now.getFullYear();
    let monthIndex = now.getMonth();
    if (monthParam) {
        const mLower = monthParam.trim().toLowerCase();
        const foundIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === mLower || m.toLowerCase().startsWith(mLower));
        if (foundIdx !== -1) {
            monthIndex = foundIdx;
        }
        else {
            const num = parseInt(monthParam, 10);
            if (!isNaN(num) && num >= 1 && num <= 12) {
                monthIndex = num - 1;
            }
        }
    }
    const monthName = MONTH_NAMES[monthIndex];
    const startDate = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const endDate = new Date(Date.UTC(year, monthIndex, lastDay, 23, 59, 59, 999));
    return { monthName, monthIndex, year, startDate, endDate };
}
/**
 * Helper to determine department filter taking into account role scoping
 */
export function resolveDepartmentFilter(userRole, userDept, filterDept) {
    return filterDept && filterDept !== 'all' ? filterDept : undefined;
}
export class ReportsService {
    /**
     * Returns list of all report definitions with category counts and dynamic department/branch filters
     */
    static async getCatalog(companyId, userRole = 'super_admin') {
        let reports = REPORT_CATALOG;
        if (userRole === 'department_manager') {
            reports = reports.filter((r) => r.category !== 'payroll');
        }
        const categories = [
            { id: 'employee', label: 'Employee Reports', count: 0 },
            { id: 'attendance', label: 'Attendance Reports', count: 0 },
            { id: 'leave', label: 'Leave Reports', count: 0 },
            ...(userRole === 'department_manager' ? [] : [{ id: 'payroll', label: 'Payroll Reports', count: 0 }]),
            { id: 'expense', label: 'Expense Reports', count: 0 },
            { id: 'asset', label: 'Asset Reports', count: 0 },
        ];
        for (const report of reports) {
            const cat = categories.find((c) => c.id === report.category);
            if (cat)
                cat.count++;
        }
        let departments = [];
        let branches = [];
        if (companyId) {
            try {
                const [deptList, branchList] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active' },
                        select: { name: true },
                        orderBy: { name: 'asc' },
                    }),
                    prisma.branch.findMany({
                        where: { companyId, status: 'active' },
                        select: { name: true },
                        orderBy: { name: 'asc' },
                    }),
                ]);
                departments = deptList.map((d) => d.name);
                branches = branchList.map((b) => b.name);
            }
            catch (err) {
                logger.warn('Failed to load dynamic departments/branches for catalog', err);
            }
        }
        return {
            totalReports: reports.length,
            categories,
            reports,
            departments,
            branches,
        };
    }
    /**
     * Helper function to compute prospective compensation and deductions for an employee
     * Used as fallback for payroll reports when payslips are not yet generated.
     */
    static computeProspectiveCompensation(emp, loanMap) {
        const ss = emp.salaryStructure;
        const grossSalary = ss?.grossSalary || 0;
        const monthlyCtc = grossSalary;
        const basicSalary = ss?.basicSalary || Math.round(grossSalary * 0.6);
        const advanceBonus = ss?.advanceBonusApplicable ? (ss?.advanceBonusAmount || 0) : 0;
        const hra = ss?.hra || Math.max(0, grossSalary - basicSalary - advanceBonus);
        const allowances = (ss?.specialAllowance || 0) + (ss?.conveyance || 0);
        let pf = 0;
        if (ss?.pfApplicable) {
            if (ss?.pfType === 'amount') {
                pf = Math.round(ss.pfValue || 0);
            }
            else if (basicSalary >= 25000) {
                pf = 3000;
            }
            else {
                pf = Math.round(basicSalary * ((ss?.pfValue || 12) / 100));
            }
        }
        let employerPf = 0;
        if (ss?.employerPfApplicable) {
            if (ss?.employerPfType === 'amount') {
                employerPf = Math.round(ss.employerPfValue || 0);
            }
            else if (basicSalary >= 25000) {
                employerPf = 3250;
            }
            else {
                employerPf = Math.round(basicSalary * ((ss?.employerPfValue || 13) / 100));
            }
        }
        let esic = 0;
        const isEsicApp = ss?.esicApplicable !== undefined && ss?.esicApplicable !== null
            ? Boolean(ss.esicApplicable)
            : grossSalary <= 21000;
        if (isEsicApp) {
            if (ss?.esicType === 'amount') {
                esic = Math.round(ss.esicValue || 0);
            }
            else {
                esic = Math.round(basicSalary * ((ss?.esicValue !== undefined && ss?.esicValue !== null ? ss.esicValue : 0.75) / 100));
            }
        }
        let employerEsic = 0;
        if (ss?.employerEsicApplicable) {
            if (ss?.employerEsicType === 'amount') {
                employerEsic = Math.round(ss.employerEsicValue || 0);
            }
            else {
                employerEsic = Math.round(basicSalary * ((ss?.employerEsicValue !== undefined && ss?.employerEsicValue !== null ? ss.employerEsicValue : 3.25) / 100));
            }
        }
        const pt = ss?.ptApplicable ? (ss?.ptAmount || (grossSalary >= 12000 ? 200 : 0)) : 0;
        const tds = ss?.tdsMonthly || 0;
        const diwaliCut = ss?.diwaliBonusMonthlyDeduction || 0;
        const loanEmi = loanMap?.get(emp.id) || 0;
        const lopDeduction = 0;
        const totalDeductions = pf + esic + employerEsic + pt + tds + diwaliCut + loanEmi + lopDeduction;
        const netSalary = Math.max(0, grossSalary - totalDeductions);
        return {
            monthlyCtc,
            grossSalary,
            basicSalary,
            hra,
            advanceBonus,
            allowances,
            pf,
            employerPf,
            esic,
            employerEsic,
            pt,
            tds,
            diwaliCut,
            loanEmi,
            lopDeduction,
            totalDeductions,
            netSalary,
        };
    }
    /**
     * Generates dynamic real data for any of the 42 reports
     */
    static async generateReport(companyId, reportKey, filters = {}, userRole = 'super_admin', userDept, scope) {
        const definition = REPORT_CATALOG.find((r) => r.key === reportKey);
        if (!definition) {
            throw new Error(`Report "${reportKey}" not found in catalog.`);
        }
        // Restrict sensitive payroll reports for department managers
        if (userRole === 'department_manager' && definition.category === 'payroll') {
            throw new Error('Access denied: Payroll reports are restricted to HR and Super Admin.');
        }
        let rows = [];
        let summary = {};
        switch (reportKey) {
            // ==========================================
            // CATEGORY 1: EMPLOYEE REPORTS (8)
            // ==========================================
            case 'employee-master': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = { companyId, status: { notIn: ['terminated', 'resigned'] } };
                if (dept)
                    where.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    where.branch = filters.branch;
                if (filters.status && filters.status !== 'all' && filters.status !== 'terminated' && filters.status !== 'resigned') {
                    where.status = filters.status;
                }
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    where.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                        { user: { email: { contains: q } } },
                    ];
                }
                const emps = await prisma.employee.findMany({
                    where,
                    include: { user: true, salaryStructure: true, master: true },
                    orderBy: { employeeCode: 'asc' },
                });
                rows = emps.map((e) => ({
                    employeeCode: e.employeeCode,
                    name: e.user?.name || e.employeeCode,
                    department: e.department,
                    designation: e.designation,
                    branch: e.branch,
                    joiningDate: formatDateIST(e.joiningDate),
                    status: e.status,
                    phone: e.phone || e.user?.phone || '—',
                    panNumber: e.panNumber || e.master?.panNumber || '—',
                    aadharNumber: e.aadharNumber || e.master?.aadhaarNumber || '—',
                    uanNumber: e.uanNumber || '—',
                    bankName: e.salaryStructure?.bankName || '—',
                    accountNumber: e.salaryStructure?.accountNumber || '—',
                }));
                summary = {
                    totalCount: rows.length,
                    activeCount: rows.filter((r) => r.status === 'active').length,
                    departmentsCount: new Set(rows.map((r) => r.department)).size,
                };
                break;
            }
            case 'active-employees': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = { companyId, status: { in: ['active', 'probation'] } };
                if (dept)
                    where.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    where.branch = filters.branch;
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    where.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const emps = await prisma.employee.findMany({
                    where,
                    include: { user: true, salaryStructure: true },
                    orderBy: { employeeCode: 'asc' },
                });
                const now = new Date();
                rows = emps.map((e) => {
                    const join = e.joiningDate ? new Date(e.joiningDate) : now;
                    const tenureMonths = Math.max(0, (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth()));
                    const monthlyCtc = e.salaryStructure
                        ? (e.salaryStructure.grossSalary > 0
                            ? e.salaryStructure.grossSalary
                            : (e.salaryStructure.ctc > 0 ? Math.round(e.salaryStructure.ctc / 12) : 0))
                        : 0;
                    return {
                        employeeCode: e.employeeCode,
                        name: e.user?.name || e.employeeCode,
                        department: e.department,
                        designation: e.designation,
                        branch: e.branch,
                        shift: e.shift,
                        joiningDate: formatDateIST(e.joiningDate),
                        tenure: tenureMonths,
                        monthlyCtc,
                    };
                });
                const totalCtc = rows.reduce((sum, r) => sum + (r.monthlyCtc || 0), 0);
                summary = {
                    totalActive: rows.length,
                    totalMonthlyPayroll: totalCtc,
                    avgTenureMonths: rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.tenure, 0) / rows.length) : 0,
                };
                break;
            }
            case 'inactive-employees': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = {
                    companyId,
                    status: filters.status && filters.status !== 'all' ? filters.status : { not: 'active' },
                };
                if (dept)
                    where.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    where.branch = filters.branch;
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    where.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const emps = await prisma.employee.findMany({
                    where,
                    include: {
                        user: true,
                        lifecycleEvents: {
                            where: { eventType: { in: ['resignation', 'termination', 'exit_clearance'] } },
                            orderBy: { createdAt: 'desc' },
                            take: 1,
                        },
                    },
                    orderBy: { employeeCode: 'asc' },
                });
                rows = emps.map((e) => {
                    const lastEvent = e.lifecycleEvents[0];
                    const reason = lastEvent?.reason;
                    const statusLabel = e.status === 'terminated' ? 'Terminated' : e.status === 'resigned' ? 'Resigned' : e.status === 'on_leave' ? 'On Leave' : 'Separated';
                    return {
                        employeeCode: e.employeeCode,
                        name: e.user?.name || e.employeeCode,
                        department: e.department,
                        designation: e.designation,
                        branch: e.branch,
                        status: e.status,
                        joiningDate: formatDateIST(e.joiningDate),
                        remarks: reason ? `${statusLabel}: ${reason}` : statusLabel,
                    };
                });
                summary = {
                    totalInactive: rows.length,
                    resignedCount: rows.filter((r) => r.status === 'resigned').length,
                    terminatedCount: rows.filter((r) => r.status === 'terminated').length,
                    onLeaveCount: rows.filter((r) => r.status === 'on_leave').length,
                };
                break;
            }
            case 'new-joinings': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = { companyId, status: { notIn: ['terminated', 'resigned'] } };
                if (dept)
                    where.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    where.branch = filters.branch;
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                if (startDate || endDate) {
                    where.joiningDate = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    where.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const emps = await prisma.employee.findMany({
                    where,
                    include: { user: true, salaryStructure: true },
                    orderBy: { joiningDate: 'desc' },
                });
                rows = emps.map((e) => ({
                    employeeCode: e.employeeCode,
                    name: e.user?.name || e.employeeCode,
                    department: e.department,
                    designation: e.designation,
                    branch: e.branch,
                    joiningDate: formatDateIST(e.joiningDate),
                    kycStatus: e.kycStatus || 'pending',
                    monthlySalary: e.salaryStructure?.grossSalary || 0,
                }));
                summary = {
                    totalNewJoiners: rows.length,
                    totalInvestment: rows.reduce((sum, r) => sum + r.monthlySalary, 0),
                    verifiedKyc: rows.filter((r) => r.kycStatus === 'verified').length,
                };
                break;
            }
            case 'employee-exit': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const eventWhere = {
                    companyId,
                    eventType: { in: ['resignation', 'termination', 'exit_clearance'] },
                };
                if (startDate || endDate) {
                    eventWhere.effectiveDate = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept) {
                    eventWhere.employee = { department: dept };
                }
                const events = await prisma.employeeLifecycleEvent.findMany({
                    where: {
                        ...eventWhere,
                        employee: {
                            ...(eventWhere.employee || {}),
                        },
                    },
                    include: { employee: { include: { user: true } } },
                    orderBy: { effectiveDate: 'desc' },
                });
                rows = events.map((ev) => ({
                    employeeCode: ev.employee.employeeCode,
                    name: ev.employee.user?.name || ev.employee.employeeCode,
                    department: ev.employee.department,
                    designation: ev.employee.designation,
                    exitDate: formatDateIST(ev.effectiveDate),
                    reason: ev.reason || ev.eventType.replace('_', ' '),
                    clearanceStatus: ev.eventType === 'exit_clearance' ? 'Complete' : 'In Progress',
                }));
                summary = {
                    totalExits: rows.length,
                    clearanceCompleted: rows.filter((r) => r.clearanceStatus === 'Complete').length,
                };
                break;
            }
            case 'department-wise-employee': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const whereEmp = { companyId, status: { notIn: ['terminated', 'resigned'] } };
                if (dept)
                    whereEmp.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    whereEmp.branch = filters.branch;
                const emps = await prisma.employee.findMany({
                    where: whereEmp,
                    include: { salaryStructure: true },
                });
                const deptMap = new Map();
                for (const e of emps) {
                    const d = e.department || 'GENERAL';
                    if (!deptMap.has(d)) {
                        deptMap.set(d, {
                            department: d,
                            totalEmployees: 0,
                            activeCount: 0,
                            inactiveCount: 0,
                            totalMonthlyPayroll: 0,
                        });
                    }
                    const item = deptMap.get(d);
                    item.totalEmployees++;
                    if (e.status === 'active')
                        item.activeCount++;
                    else
                        item.inactiveCount++;
                    const gross = e.salaryStructure?.grossSalary || (e.salaryStructure?.ctc ? Math.round(e.salaryStructure.ctc / 12) : 0);
                    item.totalMonthlyPayroll += gross;
                }
                rows = Array.from(deptMap.values()).map((d) => ({
                    ...d,
                    averageMonthlyCtc: d.totalEmployees > 0 ? Math.round(d.totalMonthlyPayroll / d.totalEmployees) : 0,
                }));
                rows.sort((a, b) => b.totalEmployees - a.totalEmployees);
                summary = {
                    departmentsCount: rows.length,
                    totalHeadcount: emps.length,
                    totalMonthlySpend: rows.reduce((s, r) => s + r.totalMonthlyPayroll, 0),
                };
                break;
            }
            case 'branch-wise-employee': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const [branches, emps] = await Promise.all([
                    prisma.branch.findMany({ where: { companyId }, select: { name: true } }),
                    prisma.employee.findMany({
                        where: { companyId, status: { notIn: ['terminated', 'resigned'] }, ...(dept ? { department: dept } : {}) },
                        include: { salaryStructure: true },
                    }),
                ]);
                const branchMap = new Map();
                for (const b of branches) {
                    branchMap.set(b.name, {
                        branch: b.name,
                        headcount: 0,
                        activeCount: 0,
                        depts: new Set(),
                        totalMonthlySpend: 0,
                    });
                }
                for (const e of emps) {
                    const bName = e.branch || 'Head Office';
                    if (!branchMap.has(bName)) {
                        branchMap.set(bName, {
                            branch: bName,
                            headcount: 0,
                            activeCount: 0,
                            depts: new Set(),
                            totalMonthlySpend: 0,
                        });
                    }
                    const item = branchMap.get(bName);
                    item.headcount++;
                    if (e.status === 'active')
                        item.activeCount++;
                    item.depts.add(e.department);
                    const gross = e.salaryStructure?.grossSalary || (e.salaryStructure?.ctc ? Math.round(e.salaryStructure.ctc / 12) : 0);
                    item.totalMonthlySpend += gross;
                }
                rows = Array.from(branchMap.values()).map((b) => ({
                    branch: b.branch,
                    headcount: b.headcount,
                    activeCount: b.activeCount,
                    departmentsCovered: b.depts.size,
                    totalMonthlySpend: b.totalMonthlySpend,
                }));
                rows.sort((a, b) => b.headcount - a.headcount);
                summary = {
                    totalBranches: rows.length,
                    totalWorkforce: emps.length,
                };
                break;
            }
            case 'designation-wise-employee': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = { companyId, status: { notIn: ['terminated', 'resigned'] } };
                if (dept)
                    where.department = dept;
                const emps = await prisma.employee.findMany({
                    where,
                    include: { salaryStructure: true },
                });
                const desigMap = new Map();
                for (const e of emps) {
                    const desig = e.designation || 'Staff';
                    if (!desigMap.has(desig)) {
                        desigMap.set(desig, {
                            designation: desig,
                            count: 0,
                            departments: new Map(),
                            salaries: [],
                        });
                    }
                    const item = desigMap.get(desig);
                    item.count++;
                    const curDeptCount = item.departments.get(e.department) || 0;
                    item.departments.set(e.department, curDeptCount + 1);
                    const salary = e.salaryStructure?.grossSalary || (e.salaryStructure?.ctc ? Math.round(e.salaryStructure.ctc / 12) : 0);
                    if (salary > 0)
                        item.salaries.push(salary);
                }
                rows = Array.from(desigMap.values()).map((d) => {
                    let topDept = 'General';
                    let topCount = 0;
                    for (const [deptName, count] of d.departments.entries()) {
                        if (count > topCount) {
                            topCount = count;
                            topDept = deptName;
                        }
                    }
                    const min = d.salaries.length > 0 ? Math.min(...d.salaries) : 0;
                    const max = d.salaries.length > 0 ? Math.max(...d.salaries) : 0;
                    const avg = d.salaries.length > 0 ? Math.round(d.salaries.reduce((a, b) => a + b, 0) / d.salaries.length) : 0;
                    return {
                        designation: d.designation,
                        count: d.count,
                        topDepartment: topDept,
                        minSalary: min,
                        maxSalary: max,
                        avgSalary: avg,
                    };
                });
                rows.sort((a, b) => b.count - a.count);
                summary = {
                    totalDesignations: rows.length,
                    totalEmployees: emps.length,
                };
                break;
            }
            // ==========================================
            // CATEGORY 2: ATTENDANCE REPORTS (9)
            // ==========================================
            case 'daily-attendance': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate: rangeStartUtc, endDate: rangeEndUtc } = parseISTDateRange(filters.startDate, filters.endDate);
                const targetDateStr = filters.startDate || formatDateIST(new Date());
                const targetDateUtc = parseISTDate(targetDateStr);
                const whereEmp = {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                };
                if (dept)
                    whereEmp.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    whereEmp.branch = filters.branch;
                if (filters.status && filters.status !== 'all') {
                    const empStatus = filters.status.toLowerCase();
                    if (['active', 'probation', 'on_leave', 'notice_period'].includes(empStatus)) {
                        whereEmp.status = empStatus;
                    }
                }
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    whereEmp.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const rawEmps = await prisma.employee.findMany({
                    where: whereEmp,
                    include: { user: true, lifecycleEvents: true, shiftRel: true },
                    orderBy: { employeeCode: 'asc' },
                });
                // Determine if single day or date range
                const isRange = Boolean(filters.startDate &&
                    filters.endDate &&
                    filters.startDate !== filters.endDate &&
                    rangeStartUtc &&
                    rangeEndUtc);
                if (!isRange) {
                    // Single day (by default: today)
                    const emps = rawEmps.filter((e) => isEmployedOn(e, targetDateUtc));
                    const empIds = emps.map((e) => e.id);
                    const attendances = await prisma.attendance.findMany({
                        where: {
                            companyId,
                            employeeId: { in: empIds },
                            date: targetDateUtc,
                        },
                    });
                    const attMap = new Map(attendances.map((a) => [a.employeeId, a]));
                    const todayISTStr = formatDateIST(new Date());
                    const isFuture = targetDateStr > todayISTStr;
                    rows = emps.map((e) => {
                        const att = attMap.get(e.id);
                        const isExec = isDirectorOrCeo(e);
                        const isEmpOff = isWeeklyOffForEmployee(targetDateUtc, e);
                        let punchIn = att?.punchIn || '—';
                        let punchOut = att?.punchOut || '—';
                        let workingHours = att?.workingHours || '0 hrs';
                        const hasPunch = Boolean(punchIn && punchIn !== '—' && punchIn !== '--:--' && punchIn.trim() !== '');
                        let status = att ? att.status : (isFuture ? '—' : isEmpOff ? 'weekly_off' : 'absent');
                        // CRITICAL FIX: If employee has a valid punchIn, they can NEVER be absent!
                        if (hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                            const punchInMinutes = parseTimeToMinutes(punchIn);
                            const shift = resolveEmployeeShift(e.shiftRel, e.shift);
                            const graceCutoff = shift.inMinutes + LATE_GRACE_MINUTES;
                            status = (punchInMinutes !== null && punchInMinutes > graceCutoff) ? 'late' : 'present';
                        }
                        if (isExec) {
                            status = 'present';
                            if (!punchIn || punchIn === '—')
                                punchIn = '09:30 AM';
                            if (!punchOut || punchOut === '—')
                                punchOut = '06:30 PM';
                            if (!workingHours || workingHours === '0 hrs')
                                workingHours = '9.0 hrs';
                        }
                        return {
                            employeeCode: e.employeeCode,
                            name: e.user?.name || e.employeeCode,
                            department: e.department,
                            branch: e.branch,
                            date: targetDateStr,
                            punchIn,
                            punchOut,
                            workingHours,
                            status,
                        };
                    });
                }
                else {
                    // Multiple days date range
                    const empIds = rawEmps.map((e) => e.id);
                    const empMap = new Map(rawEmps.map((e) => [e.id, e]));
                    const attendances = await prisma.attendance.findMany({
                        where: {
                            companyId,
                            employeeId: { in: empIds },
                            date: { gte: rangeStartUtc, lte: rangeEndUtc },
                        },
                        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
                    });
                    const recordedRows = attendances.map((att) => {
                        const emp = empMap.get(att.employeeId);
                        const isExec = isDirectorOrCeo(emp);
                        let punchIn = isExec && (!att.punchIn || att.punchIn === '—') ? '09:30 AM' : (att.punchIn || '—');
                        let punchOut = isExec && (!att.punchOut || att.punchOut === '—') ? '06:30 PM' : (att.punchOut || '—');
                        let workingHours = isExec && (!att.workingHours || att.workingHours === '0 hrs') ? '9.0 hrs' : (att.workingHours || '0 hrs');
                        let status = isExec ? 'present' : att.status;
                        const hasPunch = Boolean(punchIn && punchIn !== '—' && punchIn !== '--:--' && punchIn.trim() !== '');
                        if (!isExec && hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                            const punchInMinutes = parseTimeToMinutes(punchIn);
                            const shift = resolveEmployeeShift(emp?.shiftRel, emp?.shift);
                            const graceCutoff = shift.inMinutes + LATE_GRACE_MINUTES;
                            status = (punchInMinutes !== null && punchInMinutes > graceCutoff) ? 'late' : 'present';
                        }
                        return {
                            employeeCode: emp?.employeeCode || '—',
                            name: emp?.user?.name || emp?.employeeCode || '—',
                            department: emp?.department || '—',
                            branch: emp?.branch || '—',
                            date: formatDateIST(att.date),
                            punchIn,
                            punchOut,
                            workingHours,
                            status,
                        };
                    });
                    // Ensure Director and CEO have everyday of the date range represented (30/30)
                    const execEmps = rawEmps.filter((e) => isDirectorOrCeo(e));
                    const execSyntheticRows = [];
                    if (execEmps.length > 0 && rangeStartUtc && rangeEndUtc) {
                        const recordedExecDates = new Set(recordedRows.map((r) => `${r.employeeCode}_${r.date}`));
                        for (const exec of execEmps) {
                            const cur = new Date(rangeStartUtc);
                            while (cur <= rangeEndUtc) {
                                const dateStr = formatDateIST(cur);
                                const key = `${exec.employeeCode}_${dateStr}`;
                                if (!recordedExecDates.has(key) && isEmployedOn(exec, cur)) {
                                    execSyntheticRows.push({
                                        employeeCode: exec.employeeCode,
                                        name: exec.user?.name || exec.employeeCode,
                                        department: exec.department,
                                        branch: exec.branch,
                                        date: dateStr,
                                        punchIn: '09:30 AM',
                                        punchOut: '06:30 PM',
                                        workingHours: '9.0 hrs',
                                        status: 'present',
                                    });
                                }
                                cur.setUTCDate(cur.getUTCDate() + 1);
                            }
                        }
                    }
                    rows = [...recordedRows, ...execSyntheticRows];
                    rows.sort((a, b) => (a.date > b.date ? -1 : 1));
                }
                // Attendance status filter (from ATTENDANCE dropdown: 'all' | 'present' | 'absent' | 'half_day' | 'late')
                const fallbackStatus = (filters.status && ['present', 'absent', 'late', 'half_day'].includes(filters.status.toLowerCase())) ? filters.status : 'all';
                const attFilter = (filters.attendance || fallbackStatus || 'all').toLowerCase();
                if (attFilter && attFilter !== 'all') {
                    rows = rows.filter((r) => {
                        if (attFilter === 'present')
                            return r.status === 'present';
                        if (attFilter === 'absent')
                            return r.status === 'absent';
                        if (attFilter === 'half_day' || attFilter === 'half day')
                            return r.status === 'half_day';
                        if (attFilter === 'late' || attFilter === 'late_coming' || attFilter === 'late coming')
                            return r.status === 'late';
                        return r.status.toLowerCase() === attFilter;
                    });
                }
                summary = {
                    dateRange: isRange ? `${filters.startDate} to ${filters.endDate}` : targetDateStr,
                    totalHeadcount: rows.length,
                    presentCount: rows.filter((r) => r.status === 'present' || r.status === 'late' || r.status === 'half_day').length,
                    absentCount: rows.filter((r) => r.status === 'absent').length,
                    lateCount: rows.filter((r) => r.status === 'late').length,
                    halfDayCount: rows.filter((r) => r.status === 'half_day').length,
                };
                break;
            }
            case 'monthly-attendance': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year, startDate, endDate } = resolveMonthYear(filters.month, filters.year);
                const whereEmp = {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                };
                if (dept)
                    whereEmp.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    whereEmp.branch = filters.branch;
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    whereEmp.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const rawEmps = await prisma.employee.findMany({
                    where: whereEmp,
                    include: { user: true, lifecycleEvents: true },
                    orderBy: { employeeCode: 'asc' },
                });
                const emps = rawEmps.filter((e) => isEmployedInMonth(e, monthName, year));
                const empIds = emps.map((e) => e.id);
                const atts = await prisma.attendance.findMany({
                    where: {
                        companyId,
                        employeeId: { in: empIds },
                        date: { gte: startDate, lte: endDate },
                    },
                    select: { employeeId: true, status: true, punchIn: true },
                });
                const empAttMap = new Map();
                for (const a of atts) {
                    if (!empAttMap.has(a.employeeId)) {
                        empAttMap.set(a.employeeId, { present: 0, absent: 0, halfDay: 0, late: 0, onLeave: 0, weeklyOff: 0 });
                    }
                    const rec = empAttMap.get(a.employeeId);
                    let status = a.status;
                    const hasPunch = Boolean(a.punchIn && a.punchIn.trim() !== '' && a.punchIn !== '—' && a.punchIn !== '--:--');
                    if (hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                        status = 'present';
                    }
                    if (status === 'present')
                        rec.present++;
                    else if (status === 'late') {
                        rec.late++;
                        rec.present++;
                    }
                    else if (status === 'half_day')
                        rec.halfDay++;
                    else if (status === 'absent')
                        rec.absent++;
                    else if (status === 'on_leave')
                        rec.onLeave++;
                    else if (status === 'weekly_off')
                        rec.weeklyOff++;
                }
                const monthDate = new Date(`${monthName} 1, ${year}`);
                const totalDaysInMonth = new Date(year, monthDate.getMonth() + 1, 0).getDate();
                rows = emps.map((e) => {
                    const counts = empAttMap.get(e.id) || { present: 0, absent: 0, halfDay: 0, late: 0, onLeave: 0, weeklyOff: 0 };
                    const isExec = isDirectorOrCeo(e);
                    const presentDays = isExec ? totalDaysInMonth : counts.present;
                    const absentDays = isExec ? 0 : counts.absent;
                    const halfDays = isExec ? 0 : counts.halfDay;
                    const lateDays = isExec ? 0 : counts.late;
                    const payableDays = isExec ? totalDaysInMonth : Math.round(presentDays + (halfDays * 0.5) + counts.onLeave + counts.weeklyOff);
                    const workingRecorded = presentDays + absentDays + halfDays;
                    const rate = isExec ? 100 : (workingRecorded > 0 ? Math.round((presentDays / workingRecorded) * 100) : 0);
                    return {
                        employeeCode: e.employeeCode,
                        name: e.user?.name || e.employeeCode,
                        department: e.department,
                        presentDays,
                        absentDays,
                        halfDays,
                        lateDays,
                        payableDays: Math.round(payableDays),
                        attendanceRate: `${rate}%`,
                    };
                });
                summary = {
                    month: `${monthName} ${year}`,
                    totalStaff: rows.length,
                    avgPayableDays: rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.payableDays, 0) / rows.length) : 0,
                    avgAttendanceRate: rows.length > 0 ? `${Math.round(rows.reduce((s, r) => s + parseInt(r.attendanceRate), 0) / rows.length)}%` : '0%',
                };
                break;
            }
            case 'employee-wise-attendance': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                let targetEmpId = filters.employeeId;
                if (!targetEmpId || targetEmpId === 'all') {
                    const firstEmp = await prisma.employee.findFirst({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(dept ? { department: dept } : {}),
                        },
                        select: { id: true },
                        orderBy: { employeeCode: 'asc' },
                    });
                    targetEmpId = firstEmp?.id;
                }
                if (!targetEmpId) {
                    rows = [];
                    summary = { employeeName: 'None', code: '—', presentDays: 0, lateDays: 0, leavesTaken: 0 };
                    break;
                }
                const emp = await prisma.employee.findUnique({
                    where: { id: targetEmpId },
                    include: { user: true },
                });
                const { startDate, endDate } = filters.startDate && filters.endDate
                    ? parseISTDateRange(filters.startDate, filters.endDate)
                    : resolveMonthYear(filters.month, filters.year);
                const atts = await prisma.attendance.findMany({
                    where: {
                        companyId,
                        employeeId: targetEmpId,
                        date: {
                            ...(startDate ? { gte: startDate } : {}),
                            ...(endDate ? { lte: endDate } : {}),
                        },
                    },
                    orderBy: { date: 'asc' },
                });
                const isExec = isDirectorOrCeo(emp);
                const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                if (isExec && startDate && endDate) {
                    const existingMap = new Map(atts.map((a) => [formatDateIST(a.date), a]));
                    const fullRows = [];
                    const cur = new Date(startDate);
                    const end = new Date(endDate);
                    while (cur <= end) {
                        const curDateStr = formatDateIST(cur);
                        const existing = existingMap.get(curDateStr);
                        const dayIndex = cur.getUTCDay();
                        const punchIn = existing?.punchIn && existing.punchIn !== '--:--' && existing.punchIn !== '—' ? existing.punchIn : '09:30 AM';
                        const punchOut = existing?.punchOut && existing.punchOut !== '--:--' && existing.punchOut !== '—' ? existing.punchOut : '06:30 PM';
                        const workingHours = existing?.workingHours && existing.workingHours !== '0 hrs' ? existing.workingHours : '9.0 hrs';
                        fullRows.push({
                            date: curDateStr,
                            dayOfWeek: dayNames[dayIndex],
                            punchIn,
                            lunchDuration: existing?.lunchMinutes ? `${existing.lunchMinutes} mins` : '45 mins',
                            punchOut,
                            workingHours,
                            status: 'present',
                        });
                        cur.setUTCDate(cur.getUTCDate() + 1);
                    }
                    rows = fullRows;
                    summary = {
                        employeeName: emp?.user?.name || emp?.employeeCode || 'Employee',
                        code: emp?.employeeCode || '—',
                        presentDays: rows.length,
                        weeklyOffs: 0,
                        leavesTaken: 0,
                    };
                    break;
                }
                rows = atts.map((a) => {
                    const dt = new Date(a.date);
                    const dayIndex = dt.getUTCDay();
                    let status = a.status;
                    const punchIn = a.punchIn || '—';
                    const hasPunch = Boolean(punchIn !== '—' && punchIn !== '--:--' && punchIn.trim() !== '');
                    if (hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                        status = 'present';
                    }
                    return {
                        date: formatDateIST(a.date),
                        dayOfWeek: dayNames[dayIndex],
                        punchIn,
                        lunchDuration: a.lunchMinutes ? `${a.lunchMinutes} mins` : '—',
                        punchOut: a.punchOut || '—',
                        workingHours: a.workingHours || '0 hrs',
                        status,
                    };
                });
                summary = {
                    employeeName: emp?.user?.name || emp?.employeeCode || 'Employee',
                    code: emp?.employeeCode || '—',
                    presentDays: rows.filter((r) => r.status === 'present' || r.status === 'late').length,
                    weeklyOffs: rows.filter((r) => r.status === 'weekly_off').length,
                    leavesTaken: rows.filter((r) => r.status === 'on_leave').length,
                };
                break;
            }
            case 'branch-wise-attendance': {
                const { monthName, year, startDate, endDate } = resolveMonthYear(filters.month, filters.year);
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const [branches, atts] = await Promise.all([
                    prisma.branch.findMany({ where: { companyId }, select: { name: true } }),
                    prisma.attendance.findMany({
                        where: {
                            companyId,
                            date: { gte: startDate, lte: endDate },
                            employee: {
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                            },
                        },
                        include: { employee: { select: { branch: true, id: true, status: true, lifecycleEvents: true, updatedAt: true } } },
                    }),
                ]);
                const validAtts = atts.filter((a) => isEmployedOn(a.employee, a.date));
                const bMap = new Map();
                for (const b of branches) {
                    bMap.set(b.name, { totalStaff: new Set(), present: 0, absent: 0, late: 0 });
                }
                for (const a of validAtts) {
                    const bName = a.employee.branch || 'Head Office';
                    if (!bMap.has(bName)) {
                        bMap.set(bName, { totalStaff: new Set(), present: 0, absent: 0, late: 0 });
                    }
                    const item = bMap.get(bName);
                    item.totalStaff.add(a.employee.id);
                    let status = a.status;
                    const hasPunch = Boolean(a.punchIn && a.punchIn.trim() !== '' && a.punchIn !== '—' && a.punchIn !== '--:--');
                    if (hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                        status = 'present';
                    }
                    if (status === 'present' || status === 'half_day')
                        item.present++;
                    else if (status === 'late') {
                        item.late++;
                        item.present++;
                    }
                    else if (status === 'absent')
                        item.absent++;
                }
                rows = Array.from(bMap.entries()).map(([branch, item]) => {
                    const totalLogged = item.present + item.absent;
                    const rate = totalLogged > 0 ? Math.round((item.present / totalLogged) * 100) : 0;
                    return {
                        branch,
                        totalStaff: item.totalStaff.size,
                        avgPresentRate: `${rate}%`,
                        totalPresentDays: item.present,
                        totalAbsentDays: item.absent,
                        totalLateInstances: item.late,
                    };
                });
                rows.sort((a, b) => b.totalStaff - a.totalStaff);
                summary = {
                    month: `${monthName} ${year}`,
                    totalBranches: rows.length,
                    bestBranch: rows.length > 0 ? rows[0].branch : '—',
                };
                break;
            }
            case 'department-wise-attendance': {
                const { monthName, year, startDate, endDate } = resolveMonthYear(filters.month, filters.year);
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const [depts, atts] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active', ...(dept ? { name: dept } : {}) },
                        select: { name: true },
                    }),
                    prisma.attendance.findMany({
                        where: {
                            companyId,
                            date: { gte: startDate, lte: endDate },
                            employee: {
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                                ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                            },
                        },
                        include: { employee: { select: { department: true, id: true, status: true, lifecycleEvents: true, updatedAt: true } } },
                    }),
                ]);
                const validDeptAtts = atts.filter((a) => isEmployedOn(a.employee, a.date));
                const dMap = new Map();
                for (const d of depts) {
                    dMap.set(d.name, { totalStaff: new Set(), present: 0, absent: 0, late: 0, totalHours: 0, countHours: 0 });
                }
                for (const a of validDeptAtts) {
                    const dName = a.employee.department || 'GENERAL';
                    if (!dMap.has(dName)) {
                        dMap.set(dName, { totalStaff: new Set(), present: 0, absent: 0, late: 0, totalHours: 0, countHours: 0 });
                    }
                    const item = dMap.get(dName);
                    item.totalStaff.add(a.employee.id);
                    let status = a.status;
                    const hasPunch = Boolean(a.punchIn && a.punchIn.trim() !== '' && a.punchIn !== '—' && a.punchIn !== '--:--');
                    if (hasPunch && (status === 'absent' || status === 'not_punched' || status === 'unpunched' || !status)) {
                        status = 'present';
                    }
                    if (status === 'present' || status === 'half_day')
                        item.present++;
                    else if (status === 'late') {
                        item.late++;
                        item.present++;
                    }
                    else if (status === 'absent')
                        item.absent++;
                    if (a.workingHours && a.workingHours.includes('h')) {
                        const match = a.workingHours.match(/(\d+)h(?:\s*(\d+)m)?/);
                        if (match) {
                            const h = parseInt(match[1], 10);
                            const m = match[2] ? parseInt(match[2], 10) : 0;
                            item.totalHours += h + (m / 60);
                            item.countHours++;
                        }
                    }
                }
                rows = Array.from(dMap.entries()).map(([department, item]) => {
                    const totalLogged = item.present + item.absent;
                    const rate = totalLogged > 0 ? Math.round((item.present / totalLogged) * 100) : 0;
                    const avgHours = item.countHours > 0 ? (item.totalHours / item.countHours).toFixed(1) : '0.0';
                    return {
                        department,
                        headcount: item.totalStaff.size,
                        presenceRate: `${rate}%`,
                        avgWorkHours: `${avgHours} hrs`,
                        lateCount: item.late,
                        absentCount: item.absent,
                    };
                });
                rows.sort((a, b) => b.headcount - a.headcount);
                summary = {
                    month: `${monthName} ${year}`,
                    departmentsCount: rows.length,
                    overallPresenceRate: rows.length > 0 ? `${Math.round(rows.reduce((s, r) => s + parseInt(r.presenceRate), 0) / rows.length)}%` : '0%',
                };
                break;
            }
            case 'late-coming': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = {
                    companyId,
                    status: 'late',
                };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                // Exclude terminated, resigned, and always-present employees
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const atts = await prisma.attendance.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                const filteredAtts = atts.filter((a) => !isDirectorOrCeo(a.employee) && !isWeeklyOffForEmployee(a.date, a.employee));
                rows = filteredAtts.map((a) => {
                    let minutesLate = 15;
                    if (a.punchIn) {
                        const match = a.punchIn.match(/(\d+):(\d+)\s*(AM|PM)/i);
                        if (match) {
                            let h = parseInt(match[1], 10);
                            const m = parseInt(match[2], 10);
                            const period = match[3].toUpperCase();
                            if (period === 'PM' && h !== 12)
                                h += 12;
                            if (period === 'AM' && h === 12)
                                h = 0;
                            const punchTotalMinutes = h * 60 + m;
                            const shiftStartMinutes = 570; // 09:30 AM
                            minutesLate = Math.max(1, punchTotalMinutes - shiftStartMinutes);
                        }
                    }
                    return {
                        date: formatDateIST(a.date),
                        employeeCode: a.employee.employeeCode,
                        name: a.employee.user?.name || a.employee.employeeCode,
                        department: a.employee.department,
                        shift: a.employee.shift || 'General Shift (09:30 AM - 06:30 PM)',
                        punchIn: a.punchIn || '—',
                        minutesLate,
                    };
                });
                summary = {
                    totalLateInstances: rows.length,
                    avgMinutesDelayed: rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.minutesLate, 0) / rows.length) : 0,
                };
                break;
            }
            case 'absent-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = {
                    companyId,
                    status: 'absent',
                };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                // Exclude terminated, resigned, and always-present employees
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                    employeeCode: { notIn: ALWAYS_PRESENT_CODES_ARRAY },
                    alwaysPresent: false,
                };
                const atts = await prisma.attendance.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: [{ employeeId: 'asc' }, { date: 'asc' }],
                });
                const filteredAtts = atts.filter((a) => {
                    if (isAlwaysPresentEmployee(a.employee) || isDirectorOrCeo(a.employee) || isWeeklyOffForEmployee(a.date, a.employee))
                        return false;
                    const hasPunch = Boolean(a.punchIn && a.punchIn.trim() !== '' && a.punchIn !== '—' && a.punchIn !== '--:--');
                    if (hasPunch)
                        return false;
                    return true;
                });
                const consecutiveMap = new Map();
                rows = filteredAtts.map((a) => {
                    const cur = (consecutiveMap.get(a.employeeId) || 0) + 1;
                    consecutiveMap.set(a.employeeId, cur);
                    return {
                        date: formatDateIST(a.date),
                        employeeCode: a.employee.employeeCode,
                        name: a.employee.user?.name || a.employee.employeeCode,
                        department: a.employee.department,
                        branch: a.employee.branch,
                        phone: a.employee.phone || a.employee.user?.phone || '—',
                        consecutiveAbsents: cur,
                    };
                });
                rows.sort((a, b) => (a.date > b.date ? -1 : 1));
                summary = {
                    totalAbsentInstances: rows.length,
                    criticalAbsences: rows.filter((r) => r.consecutiveAbsents >= 3).length,
                };
                break;
            }
            case 'overtime-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                // Exclude terminated, resigned, and always-present employees
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const atts = await prisma.attendance.findMany({
                    where,
                    include: { employee: { include: { user: true, salaryStructure: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = [];
                for (const a of atts) {
                    if (!a.workingHours || !a.workingHours.includes('h'))
                        continue;
                    const match = a.workingHours.match(/(\d+)h(?:\s*(\d+)m)?/);
                    if (!match)
                        continue;
                    const h = parseInt(match[1], 10);
                    const m = match[2] ? parseInt(match[2], 10) : 0;
                    const totalH = h + (m / 60);
                    const standardHours = 9.0;
                    if (totalH > standardHours) {
                        const otHours = Math.round((totalH - standardHours) * 10) / 10;
                        const basic = a.employee.salaryStructure?.basicSalary || 15000;
                        const hourlyRate = (basic / 26) / 8;
                        const overtimePay = Math.round(otHours * hourlyRate * 1.5);
                        rows.push({
                            date: formatDateIST(a.date),
                            employeeCode: a.employee.employeeCode,
                            name: a.employee.user?.name || a.employee.employeeCode,
                            department: a.employee.department,
                            totalHours: a.workingHours,
                            overtimeHours: `${otHours} hrs`,
                            overtimePay,
                        });
                    }
                }
                summary = {
                    totalOtHours: Math.round(rows.reduce((s, r) => s + parseFloat(r.overtimeHours), 0) * 10) / 10,
                    totalOtPayout: rows.reduce((s, r) => s + r.overtimePay, 0),
                };
                break;
            }
            case 'attendance-regularization': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = {
                    companyId,
                    OR: [
                        { regularizationStatus: { in: ['pending', 'approved', 'rejected'] } },
                        { missedPunchOut: true },
                    ],
                };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const atts = await prisma.attendance.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = atts.map((a) => {
                    const original = a.punchIn ? `In: ${a.punchIn}${a.punchOut ? ` | Out: ${a.punchOut}` : ' (Missing Out)'}` : 'No Badging Recorded';
                    const adjusted = a.punchIn && a.punchOut ? `${a.punchIn} - ${a.punchOut}` : 'Awaiting Badging Entry';
                    return {
                        date: formatDateIST(a.date),
                        employeeCode: a.employee.employeeCode,
                        name: a.employee.user?.name || a.employee.employeeCode,
                        originalPunch: original,
                        adjustedPunch: adjusted,
                        reason: a.regularizationReason || (a.missedPunchOut ? 'Missed punch-out auto-detected' : 'Manual Regularization Request'),
                        status: a.regularizationStatus !== 'none' ? a.regularizationStatus : (a.missedPunchOut ? 'pending' : 'approved'),
                    };
                });
                summary = {
                    totalRequests: rows.length,
                    approvedCount: rows.filter((r) => r.status === 'approved').length,
                };
                break;
            }
            // ==========================================
            // CATEGORY 3: LEAVE REPORTS (5)
            // ==========================================
            case 'leave-application': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                if (startDate || endDate) {
                    where.startDate = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const leaves = await prisma.leaveRequest.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { appliedOn: 'desc' },
                });
                rows = leaves.map((l) => ({
                    employeeCode: l.employee.employeeCode,
                    name: l.employee.user?.name || l.employee.employeeCode,
                    leaveType: l.type,
                    startDate: formatDateIST(l.startDate),
                    endDate: formatDateIST(l.endDate),
                    days: l.days,
                    reason: l.reason,
                    status: l.status,
                    appliedOn: formatDateIST(l.appliedOn),
                }));
                summary = {
                    totalApplications: rows.length,
                    approvedCount: rows.filter((r) => r.status === 'approved').length,
                    pendingCount: rows.filter((r) => r.status.includes('pending')).length,
                    totalDays: rows.reduce((s, r) => s + r.days, 0),
                };
                break;
            }
            case 'leave-balance': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const whereEmp = {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                };
                if (dept)
                    whereEmp.department = dept;
                if (filters.branch && filters.branch !== 'all')
                    whereEmp.branch = filters.branch;
                if (filters.search && filters.search.trim()) {
                    const q = filters.search.trim();
                    whereEmp.OR = [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ];
                }
                const emps = await prisma.employee.findMany({
                    where: whereEmp,
                    include: { user: true, leaveBalances: true },
                    orderBy: { employeeCode: 'asc' },
                });
                rows = emps.map((e) => {
                    let casual = 0;
                    let sick = 0;
                    let earned = 0;
                    for (const b of e.leaveBalances) {
                        const t = (b.type || '').toUpperCase();
                        if (t === 'CL' || t.includes('CASUAL'))
                            casual += b.remaining;
                        else if (t === 'SL' || t.includes('SICK') || t.includes('MEDICAL'))
                            sick += b.remaining;
                        else if (t === 'PL' || t === 'EL' || t.includes('EARNED') || t.includes('PRIVILEGE'))
                            earned += b.remaining;
                        else
                            casual += b.remaining;
                    }
                    return {
                        employeeCode: e.employeeCode,
                        name: e.user?.name || e.employeeCode,
                        department: e.department,
                        casualLeave: casual,
                        sickLeave: sick,
                        earnedLeave: earned,
                        totalBalance: casual + sick + earned,
                    };
                });
                summary = {
                    totalStaff: rows.length,
                    totalAvailableLeaveDays: rows.reduce((s, r) => s + r.totalBalance, 0),
                };
                break;
            }
            case 'leave-utilization': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const [depts, balances] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active', ...(dept ? { name: dept } : {}) },
                        select: { name: true },
                    }),
                    prisma.leaveBalance.findMany({
                        where: {
                            companyId,
                            employee: {
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                                ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                            },
                        },
                        include: { employee: { select: { department: true } } },
                    }),
                ]);
                const dMap = new Map();
                for (const d of depts) {
                    dMap.set(d.name, { allocated: 0, used: 0, remaining: 0 });
                }
                for (const b of balances) {
                    const dName = b.employee?.department || 'GENERAL';
                    if (!dMap.has(dName)) {
                        dMap.set(dName, { allocated: 0, used: 0, remaining: 0 });
                    }
                    const item = dMap.get(dName);
                    item.allocated += b.allocated;
                    item.used += b.used;
                    item.remaining += b.remaining;
                }
                rows = Array.from(dMap.entries()).map(([department, item]) => {
                    const rate = item.allocated > 0 ? Math.round((item.used / item.allocated) * 100) : 0;
                    return {
                        department,
                        totalAllotted: Math.round(item.allocated),
                        totalConsumed: Math.round(item.used),
                        totalRemaining: Math.round(item.remaining),
                        utilizationRate: `${rate}%`,
                    };
                });
                rows.sort((a, b) => b.totalAllotted - a.totalAllotted);
                const sumAllotted = rows.reduce((s, r) => s + r.totalAllotted, 0);
                const sumConsumed = rows.reduce((s, r) => s + r.totalConsumed, 0);
                summary = {
                    overallUtilizationRate: sumAllotted > 0 ? `${Math.round((sumConsumed / sumAllotted) * 100)}%` : '0%',
                    departmentsTracked: rows.length,
                };
                break;
            }
            case 'employee-wise-leave': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                let targetEmpId = filters.employeeId;
                if (!targetEmpId || targetEmpId === 'all') {
                    const firstEmp = await prisma.employee.findFirst({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(dept ? { department: dept } : {}),
                        },
                        select: { id: true },
                        orderBy: { employeeCode: 'asc' },
                    });
                    targetEmpId = firstEmp?.id;
                }
                if (!targetEmpId) {
                    rows = [];
                    summary = { employeeName: 'None', totalApplications: 0, totalDaysTaken: 0 };
                    break;
                }
                const emp = await prisma.employee.findUnique({
                    where: { id: targetEmpId },
                    include: {
                        user: true,
                        leaveRequests: {
                            where: filters.status && filters.status !== 'all' ? { status: filters.status } : {},
                            orderBy: { appliedOn: 'desc' },
                        },
                    },
                });
                rows = (emp?.leaveRequests || []).map((l) => ({
                    appliedOn: formatDateIST(l.appliedOn),
                    leaveType: l.type,
                    startDate: formatDateIST(l.startDate),
                    endDate: formatDateIST(l.endDate),
                    days: l.days,
                    reason: l.reason,
                    status: l.status,
                }));
                summary = {
                    employeeName: emp?.user?.name || emp?.employeeCode || 'Employee',
                    totalApplications: rows.length,
                    totalDaysTaken: rows.reduce((s, r) => s + r.days, 0),
                };
                break;
            }
            case 'department-wise-leave': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const { monthName, year, startDate, endDate } = resolveMonthYear(filters.month, filters.year);
                const [depts, leaves] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active', ...(dept ? { name: dept } : {}) },
                        select: { name: true },
                    }),
                    prisma.leaveRequest.findMany({
                        where: {
                            companyId,
                            appliedOn: { gte: startDate, lte: endDate },
                            employee: {
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                            },
                        },
                        include: { employee: { select: { department: true } } },
                    }),
                ]);
                const dMap = new Map();
                for (const d of depts) {
                    dMap.set(d.name, { count: 0, approvedDays: 0, pending: 0, rejected: 0 });
                }
                for (const l of leaves) {
                    const dName = l.employee?.department || 'GENERAL';
                    if (!dMap.has(dName)) {
                        dMap.set(dName, { count: 0, approvedDays: 0, pending: 0, rejected: 0 });
                    }
                    const item = dMap.get(dName);
                    item.count++;
                    if (l.status === 'approved')
                        item.approvedDays += l.days;
                    else if (l.status.includes('pending'))
                        item.pending++;
                    else if (l.status === 'rejected')
                        item.rejected++;
                }
                rows = Array.from(dMap.entries()).map(([department, item]) => ({
                    department,
                    applicationsCount: item.count,
                    approvedDaysTaken: Math.round(item.approvedDays),
                    pendingRequests: item.pending,
                    rejectedRequests: item.rejected,
                }));
                rows.sort((a, b) => b.applicationsCount - a.applicationsCount);
                summary = {
                    month: `${monthName} ${year}`,
                    totalLeavesTaken: rows.reduce((s, r) => s + r.approvedDaysTaken, 0),
                    activeDepartments: rows.length,
                };
                break;
            }
            // ==========================================
            // CATEGORY 4: PAYROLL REPORTS (9)
            // ==========================================
            case 'monthly-payroll': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true, lifecycleEvents: true, salaryStructure: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                if (validPayslips.length > 0) {
                    rows = validPayslips.map((p) => {
                        const emp = p.employee;
                        const ss = emp?.salaryStructure;
                        const monthlyCtc = p.monthlyCtc || p.grossSalary || ss?.grossSalary || 0;
                        const basicSalary = p.basicSalary || 0;
                        const hra = p.hra || 0;
                        const advanceBonus = p.advanceBonus || 0;
                        const specialAllowance = (p.specialAllowance || 0) + (p.conveyance || 0);
                        const grossSalary = p.grossSalary || (basicSalary + hra + advanceBonus + specialAllowance);
                        const pf = p.pf || 0;
                        const employerPf = p.employerPf || (pf > 0 ? (basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13)) : 0);
                        const esic = p.esic || 0;
                        const employerEsic = p.employerEsic || 0;
                        const pt = p.pt || 0;
                        const tds = p.tds || 0;
                        const bonusMonthly = p.diwaliBonusDeduction || p.bonusProvision || 0;
                        const loanEmi = p.loanEmi || 0;
                        const lopDeduction = p.lopDeduction || 0;
                        const totalDeductions = p.totalDeductions !== undefined && p.totalDeductions !== null
                            ? p.totalDeductions
                            : (pf + esic + employerEsic + pt + tds + bonusMonthly + loanEmi + lopDeduction);
                        const netSalary = p.netSalary;
                        return {
                            employeeCode: emp?.employeeCode || '—',
                            name: emp?.user?.name || emp?.employeeCode || '—',
                            department: emp?.department || '—',
                            branch: emp?.branch || '—',
                            month: p.month,
                            monthlyCtc,
                            basicSalary,
                            hra,
                            advanceBonus,
                            specialAllowance,
                            grossSalary,
                            pf,
                            employerPf,
                            esic,
                            employerEsic,
                            pt,
                            tds,
                            bonusMonthly,
                            loanEmi,
                            lopDeduction,
                            totalDeductions,
                            netSalary,
                            status: p.status,
                        };
                    });
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and their salary structure
                    const [activeEmployees, activeLoans] = await Promise.all([
                        prisma.employee.findMany({
                            where: {
                                companyId,
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                                ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                            },
                            include: { user: true, salaryStructure: true, lifecycleEvents: true },
                            orderBy: { employeeCode: 'asc' },
                        }),
                        prisma.loan.findMany({
                            where: {
                                companyId,
                                status: 'active',
                                balanceAmount: { gt: 0 },
                            },
                        }),
                    ]);
                    const loanMap = new Map();
                    for (const l of activeLoans) {
                        loanMap.set(l.employeeId, (loanMap.get(l.employeeId) || 0) + Math.min(l.monthlyEmi, l.balanceAmount));
                    }
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    rows = eligibleEmps.map((emp) => {
                        const comp = ReportsService.computeProspectiveCompensation(emp, loanMap);
                        return {
                            employeeCode: emp.employeeCode,
                            name: emp.user?.name || emp.employeeCode,
                            department: emp.department || '—',
                            branch: emp.branch || '—',
                            month: `${monthName} ${year}`,
                            monthlyCtc: comp.monthlyCtc,
                            basicSalary: comp.basicSalary,
                            hra: comp.hra,
                            advanceBonus: comp.advanceBonus,
                            specialAllowance: comp.allowances,
                            grossSalary: comp.grossSalary,
                            pf: comp.pf,
                            employerPf: comp.employerPf,
                            esic: comp.esic,
                            employerEsic: comp.employerEsic,
                            pt: comp.pt,
                            tds: comp.tds,
                            bonusMonthly: comp.diwaliCut,
                            loanEmi: comp.loanEmi,
                            lopDeduction: comp.lopDeduction,
                            totalDeductions: comp.totalDeductions,
                            netSalary: comp.netSalary,
                            status: 'projected',
                        };
                    });
                }
                summary = {
                    cycle: `${monthName} ${year}`,
                    staffCount: rows.length,
                    totalMonthlyCtc: rows.reduce((s, r) => s + (r.monthlyCtc || 0), 0),
                    totalBasic: rows.reduce((s, r) => s + (r.basicSalary || 0), 0),
                    totalGross: rows.reduce((s, r) => s + (r.grossSalary || 0), 0),
                    totalPf: rows.reduce((s, r) => s + (r.pf || 0), 0),
                    totalPfEmployer: rows.reduce((s, r) => s + (r.employerPf || 0), 0),
                    totalDeductions: rows.reduce((s, r) => s + (r.totalDeductions || 0), 0),
                    totalDisbursed: rows.reduce((s, r) => s + (r.netSalary || 0), 0),
                };
                break;
            }
            case 'salary-register': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true, lifecycleEvents: true, salaryStructure: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                if (validPayslips.length > 0) {
                    rows = validPayslips.map((p) => {
                        const pf = p.pf || 0;
                        const employerPf = p.employerPf || (pf > 0 ? (p.basicSalary >= 25000 ? 3250 : Math.round(p.basicSalary * 0.13)) : 0);
                        const esic = p.esic || 0;
                        const employerEsic = p.employerEsic || 0;
                        const pt = p.pt || 0;
                        const tds = p.tds || 0;
                        const diwaliCut = p.diwaliBonusDeduction || 0;
                        const loanEmi = p.loanEmi || 0;
                        const lopDeduction = p.lopDeduction || 0;
                        const totalDeductions = p.totalDeductions !== undefined && p.totalDeductions !== null
                            ? p.totalDeductions
                            : (pf + esic + employerEsic + pt + tds + diwaliCut + loanEmi + lopDeduction);
                        return {
                            employeeCode: p.employee.employeeCode,
                            name: p.employee.user?.name || p.employee.employeeCode,
                            department: p.employee.department || '—',
                            branch: p.employee.branch || '—',
                            basicSalary: p.basicSalary,
                            hra: p.hra,
                            advanceBonus: p.advanceBonus || 0,
                            allowances: (p.conveyance || 0) + (p.specialAllowance || 0),
                            grossSalary: p.grossSalary,
                            pf,
                            employerPf,
                            esic,
                            employerEsic,
                            pt,
                            tds,
                            diwaliCut,
                            loanEmi,
                            lopDeduction,
                            totalDeductions,
                            netSalary: p.netSalary,
                        };
                    });
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and salary structure
                    const [activeEmployees, activeLoans] = await Promise.all([
                        prisma.employee.findMany({
                            where: {
                                companyId,
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                                ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                            },
                            include: { user: true, salaryStructure: true, lifecycleEvents: true },
                            orderBy: { employeeCode: 'asc' },
                        }),
                        prisma.loan.findMany({
                            where: {
                                companyId,
                                status: 'active',
                                balanceAmount: { gt: 0 },
                            },
                        }),
                    ]);
                    const loanMap = new Map();
                    for (const l of activeLoans) {
                        loanMap.set(l.employeeId, (loanMap.get(l.employeeId) || 0) + Math.min(l.monthlyEmi, l.balanceAmount));
                    }
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    rows = eligibleEmps.map((emp) => {
                        const comp = ReportsService.computeProspectiveCompensation(emp, loanMap);
                        return {
                            employeeCode: emp.employeeCode,
                            name: emp.user?.name || emp.employeeCode,
                            department: emp.department || '—',
                            branch: emp.branch || '—',
                            basicSalary: comp.basicSalary,
                            hra: comp.hra,
                            advanceBonus: comp.advanceBonus,
                            allowances: comp.allowances,
                            grossSalary: comp.grossSalary,
                            pf: comp.pf,
                            employerPf: comp.employerPf,
                            esic: comp.esic,
                            employerEsic: comp.employerEsic,
                            pt: comp.pt,
                            tds: comp.tds,
                            diwaliCut: comp.diwaliCut,
                            loanEmi: comp.loanEmi,
                            lopDeduction: comp.lopDeduction,
                            totalDeductions: comp.totalDeductions,
                            netSalary: comp.netSalary,
                        };
                    });
                }
                summary = {
                    employeeCount: rows.length,
                    totalBasic: rows.reduce((s, r) => s + (r.basicSalary || 0), 0),
                    totalGross: rows.reduce((s, r) => s + (r.grossSalary || 0), 0),
                    totalPfEmployee: rows.reduce((s, r) => s + (r.pf || 0), 0),
                    totalPfEmployer: rows.reduce((s, r) => s + (r.employerPf || 0), 0),
                    totalEsicEmployee: rows.reduce((s, r) => s + (r.esic || 0), 0),
                    totalDeductions: rows.reduce((s, r) => s + (r.totalDeductions || 0), 0),
                    totalNetSalary: rows.reduce((s, r) => s + (r.netSalary || 0), 0),
                };
                break;
            }
            case 'salary-component': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const [depts, payslips] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active', ...(dept ? { name: dept } : {}) },
                        select: { name: true },
                    }),
                    prisma.payslip.findMany({
                        where: {
                            companyId,
                            year,
                            month: { contains: monthName },
                            employee: {
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                            },
                        },
                        include: { employee: { select: { department: true, lifecycleEvents: true, status: true, joiningDate: true } } },
                    }),
                ]);
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                const dMap = new Map();
                for (const d of depts) {
                    dMap.set(d.name, { headcount: 0, totalBasic: 0, totalHra: 0, totalAdvanceBonus: 0, totalSpecial: 0, totalGross: 0 });
                }
                if (validPayslips.length > 0) {
                    for (const p of validPayslips) {
                        const dName = p.employee?.department || 'GENERAL';
                        if (!dMap.has(dName)) {
                            dMap.set(dName, { headcount: 0, totalBasic: 0, totalHra: 0, totalAdvanceBonus: 0, totalSpecial: 0, totalGross: 0 });
                        }
                        const item = dMap.get(dName);
                        item.headcount++;
                        item.totalBasic += p.basicSalary;
                        item.totalHra += p.hra;
                        item.totalAdvanceBonus += p.advanceBonus || 0;
                        item.totalSpecial += (p.specialAllowance || 0) + (p.conveyance || 0);
                        item.totalGross += p.grossSalary;
                    }
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and salary structure
                    const activeEmployees = await prisma.employee.findMany({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(dept ? { department: dept } : {}),
                        },
                        include: { salaryStructure: true, lifecycleEvents: true },
                    });
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    for (const emp of eligibleEmps) {
                        const dName = emp.department || 'GENERAL';
                        if (!dMap.has(dName)) {
                            dMap.set(dName, { headcount: 0, totalBasic: 0, totalHra: 0, totalAdvanceBonus: 0, totalSpecial: 0, totalGross: 0 });
                        }
                        const item = dMap.get(dName);
                        const ss = emp.salaryStructure;
                        const gross = ss?.grossSalary || 0;
                        const basic = ss?.basicSalary || Math.round(gross * 0.6);
                        const adv = ss?.advanceBonusApplicable ? (ss?.advanceBonusAmount || 0) : 0;
                        const hra = ss?.hra || Math.max(0, gross - basic - adv);
                        const special = (ss?.specialAllowance || 0) + (ss?.conveyance || 0);
                        item.headcount++;
                        item.totalBasic += basic;
                        item.totalHra += hra;
                        item.totalAdvanceBonus += adv;
                        item.totalSpecial += special;
                        item.totalGross += gross;
                    }
                }
                rows = Array.from(dMap.entries()).map(([department, item]) => ({
                    department,
                    headcount: item.headcount,
                    totalBasic: Math.round(item.totalBasic),
                    totalHra: Math.round(item.totalHra),
                    totalAdvanceBonus: Math.round(item.totalAdvanceBonus),
                    totalSpecial: Math.round(item.totalSpecial),
                    totalGross: Math.round(item.totalGross),
                }));
                rows.sort((a, b) => b.totalGross - a.totalGross);
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalGrossPool: rows.reduce((s, r) => s + r.totalGross, 0),
                    totalBasicPool: rows.reduce((s, r) => s + r.totalBasic, 0),
                    totalHraPool: rows.reduce((s, r) => s + r.totalHra, 0),
                    totalAdvanceBonusPool: rows.reduce((s, r) => s + r.totalAdvanceBonus, 0),
                };
                break;
            }
            case 'deduction-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (dept || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true, lifecycleEvents: true, salaryStructure: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                if (validPayslips.length > 0) {
                    rows = validPayslips.map((p) => {
                        const pf = p.pf || 0;
                        const esic = p.esic || 0;
                        const employerEsic = p.employerEsic || 0;
                        const pt = p.pt || 0;
                        const tds = p.tds || 0;
                        const diwaliCut = p.diwaliBonusDeduction || 0;
                        const loanEmi = p.loanEmi || 0;
                        const lopDeduction = p.lopDeduction || 0;
                        const totalDeductions = p.totalDeductions !== undefined && p.totalDeductions !== null
                            ? p.totalDeductions
                            : (pf + esic + employerEsic + pt + tds + diwaliCut + loanEmi + lopDeduction);
                        return {
                            employeeCode: p.employee.employeeCode,
                            name: p.employee.user?.name || p.employee.employeeCode,
                            department: p.employee.department || '—',
                            branch: p.employee.branch || '—',
                            grossSalary: p.grossSalary,
                            pf,
                            esic,
                            employerEsic,
                            pt,
                            tds,
                            diwaliCut,
                            loanEmi,
                            lopDeduction,
                            totalDeductions,
                            netSalary: p.netSalary,
                        };
                    });
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and salary structure
                    const [activeEmployees, activeLoans] = await Promise.all([
                        prisma.employee.findMany({
                            where: {
                                companyId,
                                status: { notIn: ['terminated', 'resigned'] },
                                ...(dept ? { department: dept } : {}),
                                ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                            },
                            include: { user: true, salaryStructure: true, lifecycleEvents: true },
                            orderBy: { employeeCode: 'asc' },
                        }),
                        prisma.loan.findMany({
                            where: {
                                companyId,
                                status: 'active',
                                balanceAmount: { gt: 0 },
                            },
                        }),
                    ]);
                    const loanMap = new Map();
                    for (const l of activeLoans) {
                        loanMap.set(l.employeeId, (loanMap.get(l.employeeId) || 0) + Math.min(l.monthlyEmi, l.balanceAmount));
                    }
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    rows = eligibleEmps.map((emp) => {
                        const comp = ReportsService.computeProspectiveCompensation(emp, loanMap);
                        return {
                            employeeCode: emp.employeeCode,
                            name: emp.user?.name || emp.employeeCode,
                            department: emp.department || '—',
                            branch: emp.branch || '—',
                            grossSalary: comp.grossSalary,
                            pf: comp.pf,
                            esic: comp.esic,
                            employerEsic: comp.employerEsic,
                            pt: comp.pt,
                            tds: comp.tds,
                            diwaliCut: comp.diwaliCut,
                            loanEmi: comp.loanEmi,
                            lopDeduction: comp.lopDeduction,
                            totalDeductions: comp.totalDeductions,
                            netSalary: comp.netSalary,
                        };
                    });
                }
                summary = {
                    totalDeductionsPool: rows.reduce((s, r) => s + (r.totalDeductions || 0), 0),
                    totalPfCollected: rows.reduce((s, r) => s + (r.pf || 0), 0),
                    totalEsicCollected: rows.reduce((s, r) => s + (r.esic || 0) + (r.employerEsic || 0), 0),
                    totalPtCollected: rows.reduce((s, r) => s + (r.pt || 0), 0),
                    totalTdsCollected: rows.reduce((s, r) => s + (r.tds || 0), 0),
                    totalLoanEmiCollected: rows.reduce((s, r) => s + (r.loanEmi || 0), 0),
                    totalDiwaliCutCollected: rows.reduce((s, r) => s + (r.diwaliCut || 0), 0),
                    totalLopDeducted: rows.reduce((s, r) => s + (r.lopDeduction || 0), 0),
                    totalGross: rows.reduce((s, r) => s + (r.grossSalary || 0), 0),
                    totalNetDisbursed: rows.reduce((s, r) => s + (r.netSalary || 0), 0),
                };
                break;
            }
            case 'loan-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const where = { companyId };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const loans = await prisma.loan.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { createdAt: 'desc' },
                });
                rows = loans.map((l) => ({
                    employeeCode: l.employee?.employeeCode || 'N/A',
                    name: l.employee?.user?.name || l.employee?.employeeCode || 'Former Employee',
                    loanType: l.loanType,
                    amount: l.amount,
                    monthlyEmi: l.monthlyEmi,
                    paidMonths: `${l.paidMonths} / ${l.tenureMonths} Mo`,
                    totalPaid: l.totalPaid,
                    balanceAmount: l.balanceAmount,
                    status: l.status,
                }));
                summary = {
                    activeLoanCount: rows.filter((r) => r.status === 'active').length,
                    totalSanctionedAmount: rows.reduce((s, r) => s + r.amount, 0),
                    totalOutstandingBalance: rows.reduce((s, r) => s + r.balanceAmount, 0),
                };
                break;
            }
            case 'salary-advance': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const where = {
                    companyId,
                    loanType: { in: ['festival_advance', 'emergency'] },
                };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const loans = await prisma.loan.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { createdAt: 'desc' },
                });
                rows = loans.map((l) => ({
                    employeeCode: l.employee?.employeeCode || 'N/A',
                    name: l.employee?.user?.name || l.employee?.employeeCode || 'Former Employee',
                    advanceAmount: l.amount,
                    disbursedDate: formatDateIST(l.disbursedDate),
                    tenureMonths: l.tenureMonths,
                    balanceAmount: l.balanceAmount,
                    status: l.status,
                }));
                summary = {
                    advancesIssued: rows.length,
                    totalDisbursed: rows.reduce((s, r) => s + r.advanceAmount, 0),
                    outstandingBalance: rows.reduce((s, r) => s + r.balanceAmount, 0),
                };
                break;
            }
            case 'overtime-salary': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                    overtimePay: { gt: 0 },
                };
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                rows = payslips.map((p) => ({
                    month: p.month,
                    employeeCode: p.employee.employeeCode,
                    name: p.employee.user?.name || p.employee.employeeCode,
                    department: p.employee.department,
                    overtimePay: p.overtimePay,
                    status: p.status,
                }));
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalOvertimePaid: rows.reduce((s, r) => s + r.overtimePay, 0),
                    eligibleStaffCount: rows.length,
                };
                break;
            }
            case 'payroll-adjustment': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                    OR: [
                        { lopDeduction: { gt: 0 } },
                        { unpaidDays: { gt: 0 } },
                    ],
                };
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true, lifecycleEvents: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                rows = validPayslips.map((p) => ({
                    month: p.month,
                    employeeCode: p.employee.employeeCode,
                    name: p.employee.user?.name || p.employee.employeeCode,
                    unpaidDays: p.unpaidDays,
                    lopDeduction: p.lopDeduction,
                    remarks: p.remarks || `Deduction for ${p.unpaidDays} unpaid loss-of-pay day(s)`,
                }));
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalAdjustedRecords: rows.length,
                    totalLopSaved: rows.reduce((s, r) => s + r.lopDeduction, 0),
                };
                break;
            }
            case 'payslip-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const payslips = await prisma.payslip.findMany({
                    where,
                    include: { employee: { include: { user: true, lifecycleEvents: true } } },
                    orderBy: { employee: { employeeCode: 'asc' } },
                });
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                rows = validPayslips.map((p) => ({
                    month: p.month,
                    employeeCode: p.employee.employeeCode,
                    name: p.employee.user?.name || p.employee.employeeCode,
                    department: p.employee.department,
                    grossSalary: p.grossSalary,
                    netSalary: p.netSalary,
                    status: p.status,
                    paidOn: p.paidOn ? formatDateIST(p.paidOn) : '—',
                }));
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalPayslips: rows.length,
                    totalDisbursed: rows.reduce((s, r) => s + r.netSalary, 0),
                    neftReady: rows.filter((r) => r.status === 'paid').length,
                };
                break;
            }
            case 'department-wise-salary': {
                const deptFilter = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (deptFilter || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (deptFilter)
                        where.employee.department = deptFilter;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                            { department: { contains: q } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const [depts, payslips] = await Promise.all([
                    prisma.department.findMany({
                        where: { companyId, status: 'active', ...(deptFilter ? { name: deptFilter } : {}) },
                        select: { name: true },
                        orderBy: { name: 'asc' },
                    }),
                    prisma.payslip.findMany({
                        where,
                        include: { employee: { select: { id: true, employeeCode: true, department: true, branch: true, user: true, lifecycleEvents: true, joiningDate: true, status: true } } },
                    }),
                ]);
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                const dMap = new Map();
                for (const d of depts) {
                    dMap.set(d.name, { employeeIds: new Set(), netSalaryPaid: 0 });
                }
                if (validPayslips.length > 0) {
                    for (const p of validPayslips) {
                        const dName = p.employee?.department || 'GENERAL';
                        if (!dMap.has(dName)) {
                            dMap.set(dName, { employeeIds: new Set(), netSalaryPaid: 0 });
                        }
                        const item = dMap.get(dName);
                        item.employeeIds.add(p.employeeId);
                        item.netSalaryPaid += p.netSalary;
                    }
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and their salary structure
                    const activeEmployees = await prisma.employee.findMany({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(deptFilter ? { department: deptFilter } : {}),
                            ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                        },
                        include: { salaryStructure: true, user: true, lifecycleEvents: true },
                    });
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    for (const emp of eligibleEmps) {
                        const dName = emp.department || 'GENERAL';
                        if (!dMap.has(dName)) {
                            dMap.set(dName, { employeeIds: new Set(), netSalaryPaid: 0 });
                        }
                        const item = dMap.get(dName);
                        item.employeeIds.add(emp.id);
                        if (emp.salaryStructure?.grossSalary) {
                            const comp = ReportsService.computeProspectiveCompensation(emp);
                            item.netSalaryPaid += comp.netSalary;
                        }
                    }
                }
                rows = Array.from(dMap.entries())
                    .filter(([deptName, item]) => {
                    if (filters.search && filters.search.trim()) {
                        return deptName.toLowerCase().includes(filters.search.trim().toLowerCase());
                    }
                    if (filters.branch && filters.branch !== 'all') {
                        return item.employeeIds.size > 0;
                    }
                    return true;
                })
                    .map(([department, item]) => {
                    const count = item.employeeIds.size;
                    const net = Math.round(item.netSalaryPaid);
                    const avg = count > 0 ? Math.round(net / count) : 0;
                    return {
                        department,
                        employeeCount: count,
                        netSalaryPaid: net,
                        avgNetSalary: avg,
                    };
                });
                rows.sort((a, b) => b.netSalaryPaid - a.netSalaryPaid);
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalDepartments: rows.filter((r) => r.employeeCount > 0).length,
                    totalEmployees: rows.reduce((s, r) => s + r.employeeCount, 0),
                    totalNetSalaryPaid: rows.reduce((s, r) => s + r.netSalaryPaid, 0),
                };
                break;
            }
            case 'branch-wise-salary': {
                const deptFilter = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { monthName, year } = resolveMonthYear(filters.month, filters.year);
                const where = {
                    companyId,
                    year,
                    month: { contains: monthName },
                };
                if (deptFilter || (filters.branch && filters.branch !== 'all') || filters.search) {
                    where.employee = {};
                    if (deptFilter)
                        where.employee.department = deptFilter;
                    if (filters.branch && filters.branch !== 'all')
                        where.employee.branch = filters.branch;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                            { branch: { contains: q } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const [branches, payslips] = await Promise.all([
                    prisma.branch.findMany({
                        where: { companyId, status: 'active', ...(filters.branch && filters.branch !== 'all' ? { name: filters.branch } : {}) },
                        select: { name: true },
                        orderBy: { name: 'asc' },
                    }),
                    prisma.payslip.findMany({
                        where,
                        include: { employee: { select: { id: true, employeeCode: true, department: true, branch: true, user: true, lifecycleEvents: true, joiningDate: true, status: true } } },
                    }),
                ]);
                const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
                const bMap = new Map();
                for (const b of branches) {
                    bMap.set(b.name, { employeeIds: new Set(), netSalaryPaid: 0 });
                }
                if (validPayslips.length > 0) {
                    for (const p of validPayslips) {
                        const bName = p.employee?.branch || 'Head Office';
                        if (!bMap.has(bName)) {
                            bMap.set(bName, { employeeIds: new Set(), netSalaryPaid: 0 });
                        }
                        const item = bMap.get(bName);
                        item.employeeIds.add(p.employeeId);
                        item.netSalaryPaid += p.netSalary;
                    }
                }
                else {
                    // Fallback: If no payslips exist yet for the selected month, compute from active employees and their salary structure
                    const activeEmployees = await prisma.employee.findMany({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(deptFilter ? { department: deptFilter } : {}),
                            ...(filters.branch && filters.branch !== 'all' ? { branch: filters.branch } : {}),
                        },
                        include: { salaryStructure: true, user: true, lifecycleEvents: true },
                    });
                    const eligibleEmps = activeEmployees.filter((emp) => isEmployedInMonth(emp, monthName, year));
                    for (const emp of eligibleEmps) {
                        const bName = emp.branch || 'Head Office';
                        if (!bMap.has(bName)) {
                            bMap.set(bName, { employeeIds: new Set(), netSalaryPaid: 0 });
                        }
                        const item = bMap.get(bName);
                        item.employeeIds.add(emp.id);
                        if (emp.salaryStructure?.grossSalary) {
                            const comp = ReportsService.computeProspectiveCompensation(emp);
                            item.netSalaryPaid += comp.netSalary;
                        }
                    }
                }
                rows = Array.from(bMap.entries())
                    .filter(([branchName, item]) => {
                    if (filters.search && filters.search.trim()) {
                        return branchName.toLowerCase().includes(filters.search.trim().toLowerCase());
                    }
                    if (deptFilter && deptFilter !== 'all') {
                        return item.employeeIds.size > 0;
                    }
                    return true;
                })
                    .map(([branch, item]) => {
                    const count = item.employeeIds.size;
                    const net = Math.round(item.netSalaryPaid);
                    const avg = count > 0 ? Math.round(net / count) : 0;
                    return {
                        branch,
                        employeeCount: count,
                        netSalaryPaid: net,
                        avgNetSalary: avg,
                    };
                });
                rows.sort((a, b) => b.netSalaryPaid - a.netSalaryPaid);
                summary = {
                    cycle: `${monthName} ${year}`,
                    totalBranches: rows.filter((r) => r.employeeCount > 0).length,
                    totalEmployees: rows.reduce((s, r) => s + r.employeeCount, 0),
                    totalNetSalaryPaid: rows.reduce((s, r) => s + r.netSalaryPaid, 0),
                };
                break;
            }
            // ==========================================
            // CATEGORY 5: EXPENSE REPORTS (6)
            // ==========================================
            case 'employee-expense': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const claims = await prisma.expenseClaim.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = claims.map((c) => ({
                    date: formatDateIST(c.date),
                    employeeCode: c.employee.employeeCode,
                    name: c.employee.user?.name || c.employee.employeeCode,
                    title: c.title,
                    category: c.category,
                    amount: c.amount,
                    status: c.status,
                }));
                summary = {
                    totalClaims: rows.length,
                    totalAmount: rows.reduce((s, r) => s + r.amount, 0),
                    approvedAmount: rows.filter((r) => r.status === 'approved' || r.status === 'paid').reduce((s, r) => s + r.amount, 0),
                };
                break;
            }
            case 'category-wise-expense': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = {
                    companyId,
                    employee: {
                        status: { notIn: ['terminated', 'resigned'] },
                        ...(dept ? { department: dept } : {}),
                    },
                };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                const claims = await prisma.expenseClaim.findMany({ where });
                const catMap = new Map();
                for (const c of claims) {
                    const cat = c.category || 'General';
                    if (!catMap.has(cat)) {
                        catMap.set(cat, {
                            category: cat,
                            claimsCount: 0,
                            totalClaimed: 0,
                            approvedAmount: 0,
                        });
                    }
                    const item = catMap.get(cat);
                    item.claimsCount++;
                    item.totalClaimed += c.amount;
                    if (c.status === 'approved' || c.status === 'paid')
                        item.approvedAmount += c.amount;
                }
                rows = Array.from(catMap.values()).map((c) => ({
                    ...c,
                    averageClaim: c.claimsCount > 0 ? Math.round(c.totalClaimed / c.claimsCount) : 0,
                }));
                rows.sort((a, b) => b.totalClaimed - a.totalClaimed);
                summary = {
                    totalCategories: rows.length,
                    totalSpend: rows.reduce((s, r) => s + r.totalClaimed, 0),
                    totalApproved: rows.reduce((s, r) => s + r.approvedAmount, 0),
                };
                break;
            }
            case 'pending-reimbursement': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = { companyId, status: 'pending' };
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const claims = await prisma.expenseClaim.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = claims.map((c) => ({
                    date: formatDateIST(c.date),
                    employeeCode: c.employee.employeeCode,
                    name: c.employee.user?.name || c.employee.employeeCode,
                    department: c.employee.department,
                    title: c.title,
                    category: c.category,
                    amount: c.amount,
                }));
                summary = {
                    pendingCount: rows.length,
                    pendingTotalAmount: rows.reduce((s, r) => s + r.amount, 0),
                };
                break;
            }
            case 'approved-expense': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId, status: { in: ['approved', 'paid'] } };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const claims = await prisma.expenseClaim.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = claims.map((c) => ({
                    date: formatDateIST(c.date),
                    employeeCode: c.employee.employeeCode,
                    name: c.employee.user?.name || c.employee.employeeCode,
                    title: c.title,
                    category: c.category,
                    amount: c.amount,
                    approvedBy: c.approvedById || 'Operations',
                }));
                summary = {
                    approvedCount: rows.length,
                    totalApprovedPayout: rows.reduce((s, r) => s + r.amount, 0),
                };
                break;
            }
            case 'rejected-expense': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId, status: 'rejected' };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const claims = await prisma.expenseClaim.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = claims.map((c) => ({
                    date: formatDateIST(c.date),
                    employeeCode: c.employee.employeeCode,
                    name: c.employee.user?.name || c.employee.employeeCode,
                    title: c.title,
                    category: c.category,
                    amount: c.amount,
                    rejectionReason: '—',
                }));
                summary = {
                    rejectedCount: rows.length,
                    rejectedSum: rows.reduce((s, r) => s + r.amount, 0),
                };
                break;
            }
            case 'reimbursement-report': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const { startDate, endDate } = parseISTDateRange(filters.startDate, filters.endDate);
                const where = { companyId, status: 'paid' };
                if (startDate || endDate) {
                    where.date = {
                        ...(startDate ? { gte: startDate } : {}),
                        ...(endDate ? { lte: endDate } : {}),
                    };
                }
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                where.employee = {
                    ...(where.employee || {}),
                    status: { notIn: ['terminated', 'resigned'] },
                };
                const claims = await prisma.expenseClaim.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                });
                rows = claims.map((c) => ({
                    date: formatDateIST(c.date),
                    employeeCode: c.employee.employeeCode,
                    name: c.employee.user?.name || c.employee.employeeCode,
                    title: c.title,
                    category: c.category,
                    amount: c.amount,
                    paymentRef: 'Settled via Payroll / Bank',
                }));
                summary = {
                    settledCount: rows.length,
                    totalReimbursed: rows.reduce((s, r) => s + r.amount, 0),
                };
                break;
            }
            // ==========================================
            // CATEGORY 6: ASSET REPORTS (5)
            // ==========================================
            case 'asset-register': {
                const where = { companyId };
                if (filters.status && filters.status !== 'all')
                    where.status = filters.status;
                const rawAssets = await prisma.asset.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { assetCode: 'asc' },
                });
                const assets = rawAssets.filter((a) => !a.employee || (a.employee.status !== 'terminated' && a.employee.status !== 'resigned'));
                rows = assets.map((a) => ({
                    assetCode: a.assetCode,
                    name: a.name,
                    category: a.category,
                    serialNumber: a.serialNumber,
                    assignedTo: a.employee ? (a.employee.user?.name || a.employee.employeeCode) : 'Unassigned',
                    department: a.employee?.department || '—',
                    status: a.status,
                    warrantyExpiry: formatDateIST(a.warrantyExpiry),
                }));
                summary = {
                    totalAssets: rows.length,
                    inUseCount: rows.filter((r) => r.status === 'in_use').length,
                    availableCount: rows.filter((r) => r.status === 'available').length,
                };
                break;
            }
            case 'employee-wise-asset': {
                const dept = resolveDepartmentFilter(userRole, userDept, undefined);
                let targetEmpId = filters.employeeId;
                if (!targetEmpId || targetEmpId === 'all') {
                    const firstEmpWithAsset = await prisma.employee.findFirst({
                        where: {
                            companyId,
                            status: { notIn: ['terminated', 'resigned'] },
                            ...(dept ? { department: dept } : {}),
                            assets: { some: {} },
                        },
                        select: { id: true },
                        orderBy: { employeeCode: 'asc' },
                    });
                    targetEmpId = firstEmpWithAsset?.id;
                }
                if (!targetEmpId) {
                    rows = [];
                    summary = { employeeName: 'None', assignedAssetCount: 0 };
                    break;
                }
                const emp = await prisma.employee.findUnique({
                    where: { id: targetEmpId },
                    include: { assets: { orderBy: { assetCode: 'asc' } }, user: true },
                });
                rows = (emp?.assets || []).map((a) => ({
                    assetCode: a.assetCode,
                    name: a.name,
                    category: a.category,
                    serialNumber: a.serialNumber,
                    assignedDate: formatDateIST(a.assignedDate),
                    status: a.status,
                }));
                summary = {
                    employeeName: emp?.user?.name || emp?.employeeCode || 'Employee',
                    assignedAssetCount: rows.length,
                };
                break;
            }
            case 'assigned-asset': {
                const dept = resolveDepartmentFilter(userRole, userDept, filters.department);
                const where = {
                    companyId,
                    status: 'in_use',
                    employee: {
                        status: { notIn: ['terminated', 'resigned'] },
                    },
                };
                if (dept || filters.search) {
                    where.employee = {};
                    if (dept)
                        where.employee.department = dept;
                    if (filters.search && filters.search.trim()) {
                        const q = filters.search.trim();
                        where.employee.OR = [
                            { employeeCode: { contains: q } },
                            { user: { name: { contains: q } } },
                        ];
                    }
                }
                const assets = await prisma.asset.findMany({
                    where,
                    include: { employee: { include: { user: true } } },
                    orderBy: { assetCode: 'asc' },
                });
                rows = assets.map((a) => ({
                    assetCode: a.assetCode,
                    name: a.name,
                    category: a.category,
                    serialNumber: a.serialNumber,
                    employeeCode: a.employee?.employeeCode || '—',
                    employeeName: a.employee ? (a.employee.user?.name || a.employee.employeeCode) : '—',
                    department: a.employee?.department || '—',
                    assignedDate: formatDateIST(a.assignedDate),
                }));
                summary = {
                    totalAssigned: rows.length,
                    activeCustodians: new Set(rows.map((r) => r.employeeCode).filter((c) => c !== '—')).size,
                };
                break;
            }
            case 'returned-asset': {
                const assets = await prisma.asset.findMany({
                    where: { companyId, status: { in: ['available', 'under_repair'] } },
                    orderBy: { updatedAt: 'desc' },
                });
                rows = assets.map((a) => ({
                    assetCode: a.assetCode,
                    name: a.name,
                    category: a.category,
                    serialNumber: a.serialNumber,
                    status: a.status,
                    returnedDate: formatDateIST(a.updatedAt),
                }));
                summary = {
                    inventoryReturnedCount: rows.length,
                    readyToReassign: rows.filter((r) => r.status === 'available').length,
                };
                break;
            }
            case 'asset-history': {
                const auditLogs = await prisma.auditLog.findMany({
                    where: {
                        companyId,
                        event: { contains: 'asset' },
                    },
                    include: { user: true },
                    orderBy: { createdAt: 'desc' },
                    take: 50,
                });
                if (auditLogs.length > 0) {
                    rows = auditLogs.map((log) => {
                        const payload = (log.payload && typeof log.payload === 'object' ? log.payload : {});
                        return {
                            assetCode: payload.assetCode || 'AST-LOG',
                            name: payload.name || payload.assetName || log.event,
                            serialNumber: payload.serialNumber || '—',
                            category: payload.category || 'Asset Event',
                            event: log.event,
                            assignedTo: log.user?.name || 'System Administrator',
                            eventDate: formatDateIST(log.createdAt),
                            notes: payload.notes || payload.reason || (typeof log.payload === 'string' ? log.payload : 'Logged system event'),
                        };
                    });
                }
                else {
                    // Represent real asset state from Asset table
                    const assets = await prisma.asset.findMany({
                        where: { companyId },
                        include: { employee: { include: { user: true } } },
                        orderBy: { updatedAt: 'desc' },
                    });
                    rows = assets.map((a) => ({
                        assetCode: a.assetCode,
                        name: a.name,
                        serialNumber: a.serialNumber,
                        category: a.category,
                        event: a.status === 'in_use' ? 'Assigned' : a.status === 'under_repair' ? 'Under Repair' : 'Inventory Available',
                        assignedTo: a.employee ? (a.employee.user?.name || a.employee.employeeCode) : 'In IT Store',
                        eventDate: formatDateIST(a.assignedDate || a.updatedAt),
                        notes: `Asset status: ${a.status.replace('_', ' ')}`,
                    }));
                }
                summary = {
                    totalAuditEvents: rows.length,
                };
                break;
            }
            default:
                rows = [];
        }
        // Enforce team-level scoping for non-company-wide roles (e.g. department_manager)
        if (scope && !scope.isCompanyWide) {
            rows = rows.filter((r) => {
                const empId = r.employeeId || r.id;
                if (!empId)
                    return true;
                return scope.isEmployeeAuthorized(empId, { allowSelf: true });
            });
            summary = {
                ...summary,
                totalCount: rows.length,
                totalRows: rows.length,
            };
        }
        return {
            definition,
            filters,
            summary,
            totalRows: rows.length,
            data: rows,
        };
    }
    /**
     * Generates downloadable spreadsheet buffer (.xlsx or .csv) for any report
     */
    static async exportReport(companyId, reportKey, filters = {}, userRole = 'super_admin', userDept, format = 'xlsx', scope) {
        const reportData = await this.generateReport(companyId, reportKey, filters, userRole, userDept, scope);
        const def = reportData.definition;
        // Build tabular array with headers (including Sr. No.)
        const headers = ['Sr. No.', ...def.columns.map((c) => c.label)];
        const rows = [headers];
        for (let i = 0; i < reportData.data.length; i++) {
            const item = reportData.data[i];
            const row = [
                i + 1,
                ...def.columns.map((c) => {
                    const val = item[c.key];
                    return val === undefined || val === null ? '' : val;
                }),
            ];
            rows.push(row);
        }
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.aoa_to_sheet(rows);
        // Auto-fit column widths (with Sr. No. column)
        ws['!cols'] = [
            { wch: 8 },
            ...def.columns.map((col) => ({
                wch: Math.max(col.label.length + 4, 14),
            })),
        ];
        xlsx.utils.book_append_sheet(wb, ws, def.title.slice(0, 31));
        const dateStamp = formatDateIST(new Date());
        const cleanTitle = def.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        if (format === 'csv') {
            const csvStr = xlsx.utils.sheet_to_csv(ws);
            return {
                buffer: Buffer.from(csvStr, 'utf-8'),
                filename: `${cleanTitle}_${dateStamp}.csv`,
                mimeType: 'text/csv',
            };
        }
        const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
        return {
            buffer,
            filename: `${cleanTitle}_${dateStamp}.xlsx`,
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        };
    }
}
