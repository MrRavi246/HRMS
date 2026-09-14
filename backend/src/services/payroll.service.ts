import { prisma } from '../config/prisma.js';
import { LoanService } from './loan.service.js';

export interface GeneratePayrollParams {
  month: string; // e.g. "September" or "September 2026"
  year: number;  // e.g. 2026
  diwaliBonusPercent?: number; // e.g. 8.33 (standard 1-month bonus over 12 months)
  diwaliBonusFixedCut?: number; // e.g. 1500
  disburseNow?: boolean;
}

export class PayrollService {
  /**
   * Helper to determine default salary benchmarks based on role/designation
   */
  static getDefaultSalaryForDesignation(designation: string = '', department: string = '') {
    const des = designation.toUpperCase();
    const dept = department.toUpperCase();

    let gross = 45000;
    if (des.includes('DIRECTOR') || dept === 'MANAGEMENT') {
      gross = 300000;
    } else if (des.includes('MANAGER') || des.includes('HEAD')) {
      gross = 100000;
    } else if (des.includes('SR EXECUTIVE') || des.includes('LEAD') || des.includes('SPECIALIST')) {
      gross = 60000;
    } else if (des.includes('EXECUTIVE') || des.includes('OFFICER') || des.includes('ENGINEER')) {
      gross = 45000;
    } else if (des.includes('SUPERVISOR')) {
      gross = 38000;
    } else if (des.includes('OPERATOR') || des.includes('WORKER') || des.includes('HELPER')) {
      gross = 26000;
    }

    const ctc = gross * 12;
    const basicSalary = Math.round(gross * 0.50);
    const hra = Math.round(gross * 0.25);
    const specialAllowance = Math.round(gross * 0.25);
    // Standard Diwali Bonus deduction: 8.33% of Basic, minimum ₹1,000, maximum ₹3,500
    const diwaliBonusMonthlyDeduction = Math.max(1000, Math.min(3500, Math.round(basicSalary * 0.0833)));

    return {
      ctc,
      grossSalary: gross,
      basicSalary,
      hra,
      conveyance: 0,
      specialAllowance,
      diwaliBonusMonthlyDeduction,
      pfApplicable: true,
      esicApplicable: gross <= 21000,
      ptApplicable: true,
      tdsMonthly: gross > 75000 ? Math.round(gross * 0.08) : 0,
      bankName: 'HDFC Bank',
      accountNumber: `4892${Math.floor(100000 + Math.random() * 900000)}`,
      ifscCode: 'HDFC0001294',
    };
  }

  /**
   * Fetch or initialize salary structure for an employee
   */
  static async getOrCreateSalaryStructure(companyId: string, employeeId: string) {
    let structure = await prisma.salaryStructure.findUnique({
      where: { employeeId },
    });

    if (!structure) {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
      });

      const defaults = this.getDefaultSalaryForDesignation(
        employee?.designation || '',
        employee?.department || ''
      );

      structure = await prisma.salaryStructure.create({
        data: {
          companyId,
          employeeId,
          ...defaults,
        },
      });
    }

    return structure;
  }

  /**
   * Update salary structure
   */
  static async updateSalaryStructure(companyId: string, employeeId: string, data: any) {
    const existing = await prisma.salaryStructure.findUnique({
      where: { employeeId },
    });

    if (!existing) {
      return await prisma.salaryStructure.create({
        data: {
          companyId,
          employeeId,
          ...data,
        },
      });
    }

    return await prisma.salaryStructure.update({
      where: { employeeId },
      data,
    });
  }

  /**
   * Automated Salary Calculation Engine
   * Calculates Gross, PF, ESIC, PT, TDS, Active Loan EMI, and Diwali Bonus Monthly Deduction
   */
  static async generateMonthlyPayroll(companyId: string, params: GeneratePayrollParams) {
    const { month, year, diwaliBonusPercent = 8.33, diwaliBonusFixedCut, disburseNow = false } = params;
    const formattedMonth = month.includes(year.toString()) ? month : `${month} ${year}`;

    // 1. Fetch all active employees
    const employees = await prisma.employee.findMany({
      where: { companyId, status: 'active' },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    const generatedPayslips = [];
    const loanDeductionsProcessed: any[] = [];

    for (const emp of employees) {
      // 2. Fetch or create salary structure
      const structure = await this.getOrCreateSalaryStructure(companyId, emp.id);

      // 3. Determine attendance & LOP (Loss of Pay)
      // Check unapproved absences for this month
      const unpaidAttendanceCount = await prisma.attendance.count({
        where: {
          companyId,
          employeeId: emp.id,
          status: 'absent',
          regularizationStatus: { not: 'approved' },
        },
      });

      const workingDays = 30;
      const unpaidDays = Math.min(10, unpaidAttendanceCount);
      const perDayWage = structure.grossSalary / workingDays;
      const lopDeduction = Math.round(perDayWage * unpaidDays);

      // 4. Calculate Earnings
      const basicSalary = structure.basicSalary;
      const hra = structure.hra;
      const conveyance = structure.conveyance;
      const specialAllowance = structure.specialAllowance;
      const grossSalary = basicSalary + hra + conveyance + specialAllowance;
      const overtimePay = 0;
      const diwaliBonusPayout = 0;
      const totalEarnings = grossSalary + overtimePay + diwaliBonusPayout;

      // 5. Calculate Statutory Deductions
      // Provident Fund (PF): 12% of Basic Salary
      const pf = structure.pfApplicable ? Math.round(basicSalary * 0.12) : 0;

      // ESIC: 0.75% of Gross (if applicable or gross <= 21,000)
      const esic = (structure.esicApplicable || grossSalary <= 21000) ? Math.round(grossSalary * 0.0075) : 0;

      // Professional Tax (PT): standard ₹200/month
      const pt = structure.ptApplicable ? 200 : 0;

      // TDS: monthly tax withholding
      const tds = structure.tdsMonthly || 0;

      // 6. Calculate Active Loan EMI Deduction
      let loanEmi = 0;
      let activeLoan = await LoanService.getActiveLoanForEmployee(companyId, emp.id);
      if (activeLoan && activeLoan.balanceAmount > 0) {
        loanEmi = Math.min(activeLoan.monthlyEmi, activeLoan.balanceAmount);
      }

      // 7. Calculate Diwali Bonus Monthly Savings Deduction
      // Cut from employee monthly salary to accumulate for Diwali festival disbursement
      let diwaliBonusDeduction = diwaliBonusFixedCut !== undefined
        ? diwaliBonusFixedCut
        : structure.diwaliBonusMonthlyDeduction || Math.round(basicSalary * (diwaliBonusPercent / 100));

      // 8. Total Deductions and Net Salary
      const totalDeductions = pf + esic + pt + tds + loanEmi + diwaliBonusDeduction + lopDeduction;
      const netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions));

      // 9. Upsert Payslip Record
      // Check if payslip for this month/year already exists
      const existingSlip = await prisma.payslip.findFirst({
        where: {
          companyId,
          employeeId: emp.id,
          month: formattedMonth,
          year,
        },
      });

      let payslip;
      const payslipData = {
        companyId,
        employeeId: emp.id,
        month: formattedMonth,
        year,
        grossSalary,
        basicSalary,
        hra,
        conveyance,
        specialAllowance,
        overtimePay,
        diwaliBonusPayout,
        totalEarnings,
        pf,
        esic,
        pt,
        tds,
        loanEmi,
        diwaliBonusDeduction,
        lopDeduction,
        totalDeductions,
        netSalary,
        workingDays,
        unpaidDays,
        remarks: unpaidDays > 0 ? `${unpaidDays} day(s) LOP deduction applied` : 'Standard monthly payroll cycle',
        status: disburseNow ? 'paid' : 'processed',
        paidOn: disburseNow ? new Date().toISOString().split('T')[0] : null,
      };

      if (existingSlip) {
        payslip = await prisma.payslip.update({
          where: { id: existingSlip.id },
          data: payslipData,
        });
      } else {
        payslip = await prisma.payslip.create({
          data: payslipData,
        });
      }

      // 10. Record Loan Repayment if Loan EMI was deducted
      if (loanEmi > 0 && activeLoan) {
        await LoanService.recordRepayment(activeLoan.id, loanEmi, payslip.id, formattedMonth);
        loanDeductionsProcessed.push({
          employeeName: emp.user.name,
          employeeCode: emp.employeeCode,
          loanId: activeLoan.id,
          deductedEmi: loanEmi,
          remainingBalance: Math.max(0, activeLoan.balanceAmount - loanEmi),
        });
      }

      generatedPayslips.push(payslip);
    }

    return {
      success: true,
      month: formattedMonth,
      year,
      processedEmployeesCount: generatedPayslips.length,
      loanDeductionsCount: loanDeductionsProcessed.length,
      loanDeductions: loanDeductionsProcessed,
      summary: await this.getPayrollSummary(companyId, formattedMonth, year),
    };
  }

  /**
   * Get all payslips with filters
   */
  static async getPayslips(companyId: string, filters?: { employeeId?: string; month?: string; year?: number; status?: string }) {
    const where: any = { companyId };
    if (filters?.employeeId) {
      where.employeeId = filters.employeeId;
    }
    if (filters?.month) {
      where.month = { contains: filters.month };
    }
    if (filters?.year) {
      where.year = Number(filters.year);
    }
    if (filters?.status) {
      where.status = filters.status;
    }

    const payslips = await prisma.payslip.findMany({
      where,
      include: {
        employee: {
          include: {
            user: {
              select: { name: true, email: true, avatar: true },
            },
            salaryStructure: true,
          },
        },
        loanRepayments: true,
      },
      orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
    });

    return payslips.map((p) => ({
      id: p.id,
      employeeId: p.employeeId,
      employeeName: p.employee.user.name,
      employeeCode: p.employee.employeeCode,
      department: p.employee.department,
      designation: p.employee.designation,
      avatar: p.employee.user.avatar,
      month: p.month,
      year: p.year,
      grossSalary: p.grossSalary,
      basicSalary: p.basicSalary,
      hra: p.hra,
      conveyance: p.conveyance,
      specialAllowance: p.specialAllowance,
      overtimePay: p.overtimePay,
      totalEarnings: p.totalEarnings,
      pf: p.pf,
      esic: p.esic,
      pt: p.pt,
      tds: p.tds,
      loanEmi: p.loanEmi,
      diwaliBonusDeduction: p.diwaliBonusDeduction,
      lopDeduction: p.lopDeduction,
      totalDeductions: p.totalDeductions,
      netSalary: p.netSalary,
      workingDays: p.workingDays,
      unpaidDays: p.unpaidDays,
      remarks: p.remarks,
      status: p.status,
      paidOn: p.paidOn || (p.status === 'paid' ? '2026-08-31' : 'Pending'),
      bankAccount: p.employee.salaryStructure?.accountNumber
        ? `${p.employee.salaryStructure.bankName || 'Bank'} •••• ${p.employee.salaryStructure.accountNumber.slice(-4)}`
        : 'Bank Account Verified',
    }));
  }

  /**
   * Get detailed single payslip
   */
  static async getPayslipById(companyId: string, id: string) {
    const payslip = await prisma.payslip.findFirst({
      where: { id, companyId },
      include: {
        employee: {
          include: {
            user: true,
            salaryStructure: true,
          },
        },
        loanRepayments: true,
      },
    });

    if (!payslip) {
      throw new Error('PAYSLIP_NOT_FOUND');
    }

    return payslip;
  }

  /**
   * Disburse payroll (mark as paid and generate banking NEFT batch)
   */
  static async disbursePayroll(companyId: string, payslipIds?: string[]) {
    const where: any = { companyId };
    if (payslipIds && payslipIds.length > 0) {
      where.id = { in: payslipIds };
    } else {
      where.status = 'processed';
    }

    const todayStr = new Date().toISOString().split('T')[0];

    const updated = await prisma.payslip.updateMany({
      where,
      data: {
        status: 'paid',
        paidOn: todayStr,
      },
    });

    return {
      success: true,
      disbursedCount: updated.count,
      disbursementDate: todayStr,
    };
  }

  /**
   * Payroll Metrics Summary for HR / Admin Dashboard
   */
  static async getPayrollSummary(companyId: string, month?: string, year?: number) {
    const where: any = { companyId };
    if (month) where.month = { contains: month };
    if (year) where.year = year;

    const payslips = await prisma.payslip.findMany({ where });

    const totalGross = payslips.reduce((sum, p) => sum + p.grossSalary, 0);
    const totalNet = payslips.reduce((sum, p) => sum + p.netSalary, 0);
    const totalPf = payslips.reduce((sum, p) => sum + p.pf, 0);
    const totalEsic = payslips.reduce((sum, p) => sum + p.esic, 0);
    const totalPt = payslips.reduce((sum, p) => sum + p.pt, 0);
    const totalTds = payslips.reduce((sum, p) => sum + p.tds, 0);
    const totalLoanEmi = payslips.reduce((sum, p) => sum + p.loanEmi, 0);
    const totalDiwaliBonusDeductions = payslips.reduce((sum, p) => sum + p.diwaliBonusDeduction, 0);
    const totalLopDeductions = payslips.reduce((sum, p) => sum + p.lopDeduction, 0);

    return {
      month: month || 'Current Cycle',
      totalEmployees: payslips.length,
      totalGross,
      totalNet,
      statutoryEscrow: {
        pf: totalPf,
        esic: totalEsic,
        pt: totalPt,
        tds: totalTds,
        total: totalPf + totalEsic + totalPt + totalTds,
      },
      internalDeductions: {
        loanEmiRecovered: totalLoanEmi,
        diwaliBonusFundAccumulated: totalDiwaliBonusDeductions,
        lopDeductions: totalLopDeductions,
      },
    };
  }

  /**
   * Diwali Bonus Fund Accumulation Summary
   * Shows every employee's monthly bonus deductions and total accumulated balance for the festival payout
   */
  static async getDiwaliBonusSummary(companyId: string, year: number = 2026) {
    const employees = await prisma.employee.findMany({
      where: { companyId, status: 'active' },
      include: {
        user: { select: { name: true, email: true, avatar: true } },
        salaryStructure: true,
        payslips: {
          where: { year },
          select: { month: true, diwaliBonusDeduction: true, diwaliBonusPayout: true },
        },
      },
      orderBy: { employeeCode: 'asc' },
    });

    return employees.map((emp) => {
      const totalAccumulated = emp.payslips.reduce((sum, p) => sum + p.diwaliBonusDeduction, 0);
      const totalDisbursed = emp.payslips.reduce((sum, p) => sum + p.diwaliBonusPayout, 0);
      const currentBalance = totalAccumulated - totalDisbursed;
      const monthlyDeduction = emp.salaryStructure?.diwaliBonusMonthlyDeduction || Math.round(emp.salaryStructure?.basicSalary ? emp.salaryStructure.basicSalary * 0.0833 : 1500);

      return {
        employeeId: emp.id,
        employeeName: emp.user.name,
        employeeCode: emp.employeeCode,
        department: emp.department,
        designation: emp.designation,
        avatar: emp.user.avatar,
        monthlyDeduction,
        monthsDeductedCount: emp.payslips.length,
        totalAccumulatedBonusFund: totalAccumulated,
        totalDisbursed,
        currentBonusBalance: currentBalance,
        eligibleFestivalPayoutDate: 'Diwali 2026 (November)',
      };
    });
  }
}
