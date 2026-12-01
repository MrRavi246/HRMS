import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Button } from '../common/Button';
import { Download, Printer, Check, FileText } from 'lucide-react';
import { CMK_LOGO_BASE64 } from '../../utils/cmkLogo';
import { numberToIndianWords } from '../../utils/numberToWords';

export const PayslipModal: React.FC = () => {
  const { modalState, setModalState, currentUser, employees } = useHRMS();
  const payslip = modalState.viewPayslip;
  const [isExportingSlip, setIsExportingSlip] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  if (!payslip) return null;

  // Resolve employee record if available for rich metadata
  const empRecord = employees?.find(
    (e: any) =>
      (payslip.employeeId && e.id === payslip.employeeId) ||
      (payslip.employeeCode && (e.employeeCode === payslip.employeeCode || e.code === payslip.employeeCode)) ||
      (payslip.employeeName && e.name === payslip.employeeName)
  );

  const empName = payslip.employeeName || empRecord?.name || currentUser.name || 'Riddhi Yogesh Puranik';
  const empCode = payslip.employeeCode || (empRecord as any)?.employeeCode || (empRecord as any)?.employee_code || (empRecord as any)?.code || currentUser.employeeCode || '1045';
  const empDesignation = payslip.designation || empRecord?.designation || (empRecord as any)?.role || currentUser.designation || 'EXECUTIVE';
  const empDepartment = payslip.department || empRecord?.department || currentUser.department || 'HR _ADMIN';
  const empGrade = payslip.grade || (empRecord as any)?.master?.grade || (empRecord as any)?.grade || 'STAFF';
  const empBranch = payslip.branch || (empRecord as any)?.branch || currentUser.branch || 'Head Office';
  const empDivision = payslip.division || (empRecord as any)?.master?.division || (empRecord as any)?.division || 'Staff Bank Salary';
  const empUan = payslip.uanNumber || (empRecord as any)?.uanNumber || currentUser.uanNumber || '102089703960';
  const empPfNo = payslip.pfNumber || (empRecord as any)?.pfNumber || '';
  
  // Format or mask PAN (e.g., GUNPP8070G -> XXXXXX070G)
  const rawPan = payslip.panNumber || (empRecord as any)?.panNumber || (empRecord as any)?.pan || currentUser.panNumber || 'XXXXXX070G';
  const empPan = rawPan.length >= 10 && !rawPan.startsWith('X')
    ? `XXXXXX${rawPan.slice(-4)}`
    : rawPan;

  // Format month and year: e.g. "Aug - 2026"
  const formatMonthYear = (m?: string, y?: number) => {
    const yr = y || 2026;
    if (!m) return `Aug - ${yr}`;
    if (m.includes('-')) return m;
    const shortM = m.split(' ')[0].slice(0, 3);
    const capitalized = shortM.charAt(0).toUpperCase() + shortM.slice(1).toLowerCase();
    return `${capitalized} - ${yr}`;
  };
  const displayMonthYear = formatMonthYear(payslip.month, payslip.year);

  const isDailyWage = payslip.payType === 'daily_wage' || (payslip.dailyWageRate !== undefined && payslip.dailyWageRate !== null);
  const dwBreakdown = payslip.payBreakdown || {};
  const dwRate = payslip.dailyWageRate ?? 0;

  // Attendance metrics matching the template (with true worker breakdown when daily_wage)
  const totalDaysInMonth = payslip.workingDays || 31;
  const unpaidDays = payslip.unpaidDays || 0;
  const paidDaysVal = payslip.paidDays !== undefined
    ? payslip.paidDays
    : (payslip.payableDays !== undefined ? payslip.payableDays : (totalDaysInMonth - unpaidDays));
  const paidDayStr = Number(paidDaysVal).toFixed(2);
  const presentStr = isDailyWage
    ? Number((dwBreakdown.present ?? 0) + (dwBreakdown.late ?? 0)).toFixed(2)
    : (payslip.presentDays !== undefined
        ? payslip.presentDays
        : Math.max(0, paidDaysVal - 6)).toFixed(2);
  const wOffStr = isDailyWage
    ? Number(dwBreakdown.weeklyOffs ?? 0).toFixed(2)
    : (payslip.weeklyOffDays !== undefined ? payslip.weeklyOffDays : 5.0).toFixed(2);
  const pdOffStr = isDailyWage
    ? Number(dwBreakdown.holidays ?? 0).toFixed(2)
    : (payslip.paidOffDays !== undefined ? payslip.paidOffDays : 1.0).toFixed(2);
  const lwpAbsStr = isDailyWage
    ? `${Number(dwBreakdown.leave ?? 0).toFixed(2)} / ${Number(dwBreakdown.absent ?? 0).toFixed(2)}`
    : payslip.lwpDays !== undefined
      ? `${payslip.lwpDays.toFixed(2)} / ${(payslip.unpaidDays || 0).toFixed(2)}`
      : (unpaidDays > 0 ? `${Number(unpaidDays).toFixed(2)} / ${Number(unpaidDays).toFixed(2)}` : '0.00 / 0.00');
  const plStr = (payslip.plDays !== undefined ? payslip.plDays : 0.0).toFixed(2);
  const balPlStr = (payslip.balPlDays !== undefined ? payslip.balPlDays : 5.0).toFixed(2);

  // Earnings items
  const earningsList: { name: string; amount: number }[] = [];
  if (isDailyWage) {
    earningsList.push({
      name: `Daily Wage Earnings (₹${Number(dwRate).toLocaleString('en-IN')}/day × ${Number(paidDaysVal)} days)`,
      amount: payslip.grossSalary || 0,
    });
    if (payslip.overtimePay && payslip.overtimePay > 0) {
      earningsList.push({ name: 'Overtime', amount: payslip.overtimePay });
    }
  } else {
    earningsList.push({ name: 'Basic', amount: payslip.basicSalary || 0 });
    earningsList.push({ name: 'H.R.A', amount: payslip.hra || 0 });
    if (payslip.advanceBonus && payslip.advanceBonus > 0) {
      earningsList.push({ name: 'Advance Bonus', amount: payslip.advanceBonus });
    }
    if (payslip.conveyance && payslip.conveyance > 0) {
      earningsList.push({ name: 'Conveyance', amount: payslip.conveyance });
    }
    if (payslip.specialAllowance && payslip.specialAllowance > 0) {
      earningsList.push({ name: 'Special Allowance', amount: payslip.specialAllowance });
    }
    if (payslip.overtimePay && payslip.overtimePay > 0) {
      earningsList.push({ name: 'Overtime', amount: payslip.overtimePay });
    }
  }

  // Employer contributions (only for monthly CTC staff, never shown for daily-wage workers)
  const erPf = isDailyWage ? 0 : (payslip.employerPf || 0);
  const erBonusProvision = isDailyWage ? 0 : (payslip.bonusProvision || 0);
  const erEsic = isDailyWage ? 0 : (payslip.employerEsic || 0);
  const totalErContribution = isDailyWage ? 0 : (payslip.employerContribution || (erPf + erBonusProvision + erEsic));
  const monthlyCtcVal = isDailyWage ? 0 : (payslip.monthlyCtc || payslip.grossSalary);
  const yearlyCtcVal = isDailyWage ? 0 : (payslip.yearlyCtc || (monthlyCtcVal * 12));

  // Check if legacy payslip where employerPf was counted as an employee deduction
  const isLegacyDeductedErPf = !isDailyWage && Boolean(
    payslip.employerPf &&
    payslip.employerPf > 0 &&
    payslip.totalDeductions !== undefined &&
    payslip.totalDeductions >= (payslip.pf || 0) + (payslip.pt || 0) + payslip.employerPf &&
    !payslip.bonusProvision &&
    !payslip.employerContribution
  );

  // Deductions items (for daily-wage workers, show ONLY deductions actually applied)
  const deductionsList: { name: string; amount: number }[] = [];
  if (isDailyWage) {
    if (payslip.pf && payslip.pf > 0) deductionsList.push({ name: 'PROV.FUND (EE)', amount: payslip.pf });
    if (payslip.esic && payslip.esic > 0) deductionsList.push({ name: 'ESIC (0.75%)', amount: payslip.esic });
    if (payslip.pt && payslip.pt > 0) deductionsList.push({ name: 'P.Tax', amount: payslip.pt });
    if (payslip.tds && payslip.tds > 0) deductionsList.push({ name: 'TDS', amount: payslip.tds });
    if (payslip.loanEmi && payslip.loanEmi > 0) deductionsList.push({ name: 'Loan Recovery', amount: payslip.loanEmi });
    if (payslip.diwaliBonusDeduction && payslip.diwaliBonusDeduction > 0) {
      deductionsList.push({ name: 'Diwali Bonus', amount: payslip.diwaliBonusDeduction });
    }
    if (deductionsList.length === 0) {
      deductionsList.push({ name: 'No Deductions Applied', amount: 0 });
    }
  } else {
    deductionsList.push({ name: 'PROV.FUND (EE)', amount: payslip.pf || 0 });
    if (isLegacyDeductedErPf) {
      deductionsList.push({ name: 'EMPLOYER PF (ER)', amount: payslip.employerPf! });
    }
    deductionsList.push({ name: 'P.Tax', amount: payslip.pt || 0 });
    if (payslip.esic && payslip.esic > 0) {
      deductionsList.push({ name: 'ESIC', amount: payslip.esic });
    }
    if (payslip.employerEsic && payslip.employerEsic > 0) {
      deductionsList.push({ name: 'EMPLOYER ESIC', amount: payslip.employerEsic });
    }
    if (payslip.tds && payslip.tds > 0) {
      deductionsList.push({ name: 'TDS', amount: payslip.tds });
    }
    if (payslip.loanEmi && payslip.loanEmi > 0) {
      deductionsList.push({ name: 'Loan Recovery', amount: payslip.loanEmi });
    }
    if (payslip.diwaliBonusDeduction && payslip.diwaliBonusDeduction > 0) {
      deductionsList.push({ name: 'Diwali Bonus', amount: payslip.diwaliBonusDeduction });
    }
    if (payslip.lopDeduction && payslip.lopDeduction > 0) {
      deductionsList.push({ name: 'LWP / LOP', amount: payslip.lopDeduction });
    }
  }

  const earningsTotal = payslip.grossSalary || earningsList.reduce((s, e) => s + e.amount, 0);
  const calculatedDedsTotal = deductionsList.reduce((s, d) => s + d.amount, 0);
  const deductionsTotal = payslip.totalDeductions !== undefined ? payslip.totalDeductions : calculatedDedsTotal;
  const netPay = payslip.netSalary !== undefined ? payslip.netSalary : Math.max(0, earningsTotal - deductionsTotal);
  const netPayWords = numberToIndianWords(netPay);

  // Maximum rows between earnings and deductions for balanced presentation
  const rowCount = Math.max(earningsList.length, deductionsList.length, 2);
  const rows: { earnName?: string; earnVal?: number; dedName?: string; dedVal?: number }[] = [];
  for (let i = 0; i < rowCount; i++) {
    rows.push({
      earnName: earningsList[i]?.name,
      earnVal: earningsList[i]?.amount,
      dedName: deductionsList[i]?.name,
      dedVal: deductionsList[i]?.amount,
    });
  }

  // Complete HTML generator matching the PDF template exactly
  const generatePayslipHtml = () => {
    const tableRowsHtml = rows
      .map(
        (r) => `
        <tr>
          <td style="padding: 4px 8px; font-size: 11px; color: #333333;">${r.earnName || ''}</td>
          <td style="padding: 4px 8px; font-size: 11px; text-align: right; border-right: 1px solid #dddddd; color: #333333;">
            ${r.earnVal !== undefined ? r.earnVal.toFixed(2) : ''}
          </td>
          <td style="padding: 4px 8px; font-size: 11px; color: #333333;">${r.dedName || ''}</td>
          <td style="padding: 4px 8px; font-size: 11px; text-align: right; color: #333333;">
            ${r.dedVal !== undefined ? r.dedVal.toFixed(2) : ''}
          </td>
        </tr>`
      )
      .join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Payslip ${empCode} ${displayMonthYear}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 15mm 15mm 15mm 15mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #333333;
      background: #ffffff;
      padding: 24px;
      font-size: 11px;
      line-height: 1.4;
      max-width: 800px;
      margin: 0 auto;
    }
    .header-tbl {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    .header-logo-cell {
      width: 86px;
      vertical-align: top;
      padding-right: 16px;
    }
    .header-logo-cell img {
      width: 80px;
      height: auto;
      display: block;
    }
    .company-title {
      color: #3c763d;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.2px;
      margin-bottom: 5px;
    }
    .company-address {
      font-size: 12px;
      color: #333333;
      line-height: 1.35;
    }
    .divider {
      border-top: 1px solid #dddddd;
      margin: 10px 0 6px 0;
    }
    .info-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .info-tbl td {
      padding: 4px 2px;
      border-bottom: 1px solid #eeeeee;
      vertical-align: middle;
    }
    .bold-lbl {
      font-weight: 700;
      color: #333333;
    }
    .att-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
      border-top: 1px solid #dddddd;
      border-bottom: 1px solid #dddddd;
      margin: 10px 0 14px 0;
    }
    .att-tbl td {
      padding: 5px 2px;
    }
    .paid-day-highlight {
      color: #3c763d;
    }
    .stmt-tbl {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #dddddd;
      font-size: 11px;
    }
    .stmt-tbl th {
      border-bottom: 1px solid #dddddd;
      padding: 5px 8px;
      font-weight: 700;
      text-align: left;
      color: #333333;
    }
    .border-r {
      border-right: 1px solid #dddddd;
    }
    .text-right {
      text-align: right;
    }
    .total-row td {
      border-top: 1px solid #dddddd;
      border-bottom: 1px solid #dddddd;
      padding: 5px 8px;
      font-size: 11px;
    }
    .net-row td {
      border-bottom: 1px solid #dddddd;
      padding: 5px 8px;
      font-size: 11px;
    }
    .words-row td {
      border-bottom: 1px solid #dddddd;
      padding: 6px 8px;
      font-size: 11px;
      color: #333333;
    }
    .footer-box {
      margin-top: 48px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      color: #333333;
    }
    .emp-sign {
      font-size: 13px;
      color: #333333;
    }
    @media print {
      body {
        padding: 0;
        margin: 0;
        max-width: 100%;
      }
    }
  </style>
</head>
<body>
  <!-- Header with Logo and Company Address -->
  <table class="header-tbl">
    <tr>
      <td class="header-logo-cell">
        <img src="${CMK_LOGO_BASE64}" alt="CMK Electro Power" />
      </td>
      <td style="vertical-align: top;">
        <div class="company-title">CMK ELECTRO POWER PRIVATE LIMITED</div>
        <div class="company-address">
          Veer Industrial Kotda sangani Main Road Village Piplana Rajkot, Gujarat<br />
          360024
        </div>
      </td>
    </tr>
  </table>

  <div class="divider"></div>

  <!-- Employee & Job Details Grid (5 Rows) -->
  <table class="info-tbl">
    <tr>
      <td style="width: 25%;"><span class="bold-lbl">Payslip for the month :</span></td>
      <td style="width: 25%;">${displayMonthYear}</td>
      <td style="width: 25%;"><span class="bold-lbl">Grade :</span></td>
      <td style="width: 25%;">${empGrade}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">EmpCode :</span></td>
      <td>${empCode}</td>
      <td><span class="bold-lbl">Branch :</span></td>
      <td>${empBranch}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">Name :</span></td>
      <td>${empName}</td>
      <td><span class="bold-lbl">Department :</span></td>
      <td>${empDepartment}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">Desig. :</span></td>
      <td>${empDesignation}</td>
      <td><span class="bold-lbl">Division :</span></td>
      <td>${empDivision}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">UAN No. :</span></td>
      <td>${empUan}</td>
      <td><span class="bold-lbl">PF No. :</span> ${empPfNo}</td>
      <td><span class="bold-lbl">Emp PAN :</span> ${empPan}</td>
    </tr>
  </table>

  <!-- Attendance Grid (2 Rows) -->
  <table class="att-tbl">
    ${isDailyWage ? `
    <tr>
      <td><span class="bold-lbl">Pay System :</span> Daily Wage (₹${Number(dwRate).toLocaleString('en-IN')}/day)</td>
      <td><span class="bold-lbl">Paid Days :</span> <span class="paid-day-highlight">${paidDayStr}</span></td>
      <td><span class="bold-lbl">Present :</span> ${Number(dwBreakdown.present ?? 0)}</td>
      <td><span class="bold-lbl">Half-Day :</span> ${Number(dwBreakdown.halfDays ?? 0)}</td>
      <td><span class="bold-lbl">Absent :</span> ${Number(dwBreakdown.absent ?? 0)}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">Holidays (Unpaid) :</span> ${Number(dwBreakdown.holidays ?? 0)}</td>
      <td><span class="bold-lbl">Worked Holiday :</span> ${Number(dwBreakdown.workedOnHoliday ?? 0)}</td>
      <td><span class="bold-lbl">Weekly Offs :</span> ${Number(dwBreakdown.weeklyOffs ?? 0)}</td>
      <td><span class="bold-lbl">Leave :</span> ${Number(dwBreakdown.leave ?? 0)}</td>
      <td><span class="bold-lbl">Late Penalty :</span> ${(dwBreakdown.lateMarks ?? 0)} late(s) = -${(dwBreakdown.latePenaltyDays ?? 0)}d</td>
    </tr>` : `
    <tr>
      <td><span class="bold-lbl">Paid Day :</span> <span class="paid-day-highlight">${paidDayStr}</span></td>
      <td><span class="bold-lbl">Present :</span> ${presentStr}</td>
      <td><span class="bold-lbl">W.Off :</span> ${wOffStr}</td>
      <td><span class="bold-lbl">Pd.Off :</span> ${pdOffStr}</td>
      <td><span class="bold-lbl">LWP/Abs :</span> ${lwpAbsStr}</td>
    </tr>
    <tr>
      <td><span class="bold-lbl">PL :</span> ${plStr}</td>
      <td colspan="4"><span class="bold-lbl">Bal. PL :</span> ${balPlStr}</td>
    </tr>`}
  </table>

  <!-- Earnings & Deductions Table -->
  <table class="stmt-tbl">
    <thead>
      <tr>
        <th style="width: 35%;">Earnings</th>
        <th style="width: 15%;" class="text-right border-r">Amount</th>
        <th style="width: 35%;">Deductions & Recoveries</th>
        <th style="width: 15%;" class="text-right">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
      <tr class="total-row">
        <td class="text-right" style="padding-right: 12px;">Amount Total :</td>
        <td class="text-right border-r">${earningsTotal.toFixed(2)}</td>
        <td class="text-right" style="padding-right: 12px;">Amount Total :</td>
        <td class="text-right">${deductionsTotal.toFixed(2)}</td>
      </tr>
      <tr class="net-row">
        <td></td>
        <td class="border-r"></td>
        <td class="text-right" style="padding-right: 12px;">Net Pay :</td>
        <td class="text-right">${netPay.toFixed(2)}</td>
      </tr>
      <tr class="words-row">
        <td colspan="4">Net Pay : ${netPayWords}</td>
      </tr>
      ${payslip.remarks ? `
      <tr style="border-top: 1px solid #dddddd; background-color: #fbfbfb;">
        <td colspan="4" style="padding: 5px 8px; font-size: 10px; color: #555555; font-style: italic;">
          <strong>Proration / Remarks:</strong> ${payslip.remarks}
        </td>
      </tr>` : ''}
    </tbody>
  </table>

  <!-- Employer Contribution & CTC Summary (Non-deducted) -->
  ${totalErContribution > 0 || monthlyCtcVal > 0 ? `
  <table class="stmt-tbl" style="margin-top: 10px; background-color: #fafbfc; border-collapse: collapse; border: 1px solid #dddddd; width: 100%;">
    <thead>
      <tr style="background-color: #f0f4f8;">
        <th colspan="4" style="padding: 5px 8px; font-size: 10px; font-weight: bold; color: #1e3a8a; border-bottom: 1px solid #dddddd;">
          EMPLOYER CONTRIBUTIONS &amp; CTC STRUCTURE (NOT DEDUCTED FROM TAKE-HOME PAY)
        </th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding: 4px 8px; width: 30%; font-size: 10px; color: #555555;">Employer PF (ER) :</td>
        <td style="padding: 4px 8px; width: 20%; font-size: 10px; font-weight: bold; color: #333333; text-align: right; border-right: 1px solid #dddddd;">₹${erPf.toFixed(2)}</td>
        <td style="padding: 4px 8px; width: 30%; font-size: 10px; color: #555555;">Monthly CTC :</td>
        <td style="padding: 4px 8px; width: 20%; font-size: 10px; font-weight: bold; color: #1e3a8a; text-align: right;">₹${monthlyCtcVal.toLocaleString('en-IN')}</td>
      </tr>
      <tr>
        <td style="padding: 4px 8px; font-size: 10px; color: #555555;">Diwali Bonus Provision :</td>
        <td style="padding: 4px 8px; font-size: 10px; font-weight: bold; color: #333333; text-align: right; border-right: 1px solid #dddddd;">₹${erBonusProvision.toFixed(2)}</td>
        <td style="padding: 4px 8px; font-size: 10px; color: #555555;">Annual CTC :</td>
        <td style="padding: 4px 8px; font-size: 10px; font-weight: bold; color: #1e3a8a; text-align: right;">₹${yearlyCtcVal.toLocaleString('en-IN')}</td>
      </tr>
      ${erEsic > 0 ? `
      <tr>
        <td style="padding: 4px 8px; font-size: 10px; color: #555555;">Employer ESIC (3.25%) :</td>
        <td style="padding: 4px 8px; font-size: 10px; font-weight: bold; color: #333333; text-align: right; border-right: 1px solid #dddddd;">₹${erEsic.toFixed(2)}</td>
        <td colspan="2"></td>
      </tr>` : ''}
    </tbody>
  </table>` : ''}

  <!-- Footer Disclaimer & Signatures -->
  <div class="footer-box">
    <div>This is system generated slip. Signature does not required.</div>
    <div class="emp-sign">Employee Sign</div>
  </div>
</body>
</html>`;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.write(generatePayslipHtml());
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleDownload = async () => {
    const el = document.getElementById('official-printable-payslip');
    if (!el) {
      handlePrint();
      return;
    }
    try {
      setIsExportingSlip(true);
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(el, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      } as any);
      const imgUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = imgUrl;
      const cleanMonth = displayMonthYear.replace(/\s+/g, '_');
      a.download = `Payslip_${empCode}_${cleanMonth}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (e) {
      console.error('Failed to export statement image:', e);
      handlePrint();
    } finally {
      setIsExportingSlip(false);
    }
  };

  return (
    <MasterModal
      isOpen={!!payslip}
      onClose={() => setModalState((prev) => ({ ...prev, viewPayslip: null }))}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <FileText className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Salary Statement & Certified Payslip"
      description={`Official record for ${displayMonthYear} • Employee Code: ${empCode}`}
      footerLeft={
        <div className="flex items-center gap-2 text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          <span className="font-semibold text-[#18191E] dark:text-white">{empName}</span>
          <span>•</span>
          <span className="font-mono bg-white dark:bg-[#1A1C22] px-2 py-0.5 rounded border border-[#E5E3DC] dark:border-[#282A33] font-bold text-[#18191E] dark:text-white">
            {empCode}
          </span>
          <span>•</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Net: ₹{netPay.toLocaleString('en-IN')}</span>
        </div>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handlePrint}
            className="h-10 px-3.5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isExportingSlip}
            className="h-10 px-4 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            {downloadSuccess ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            <span>{downloadSuccess ? 'Downloaded!' : isExportingSlip ? 'Generating...' : 'Download Statement'}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Paper Document Preview Container */}
        <div className="bg-slate-200/60 dark:bg-slate-950 p-2 sm:p-6 rounded-2xl overflow-x-auto flex justify-center">
          <div
            id="official-printable-payslip"
            className="bg-white text-[#333333] shadow-md border border-slate-300 w-full max-w-[760px] p-6 sm:p-8 shrink-0"
            style={{
              fontFamily: 'Arial, Helvetica, sans-serif',
              fontSize: '11px',
              lineHeight: 1.4,
              color: '#333333',
            }}
          >
            {/* Header: Logo & Company Name/Address */}
            <div className="flex items-start gap-4 mb-2">
              <div className="w-[84px] shrink-0 pt-0.5">
                <img
                  src={CMK_LOGO_BASE64}
                  alt="CMK Electro Power"
                  className="w-full h-auto object-contain"
                />
              </div>
              <div className="flex-1">
                <h1
                  className="font-bold text-[16px] leading-tight tracking-wide mb-1"
                  style={{ color: '#3c763d' }}
                >
                  CMK ELECTRO POWER PRIVATE LIMITED
                </h1>
                <p className="text-[12px] text-[#333333] leading-relaxed">
                  Veer Industrial Kotda sangani Main Road Village Piplana Rajkot, Gujarat
                  <br />
                  360024
                </p>
              </div>
            </div>

            {/* Horizontal Line */}
            <div className="border-t border-[#dddddd] my-2.5" />

            {/* Employee Information (5 Rows) */}
            <table className="w-full border-collapse text-[11px] mb-1">
              <tbody>
                <tr className="border-b border-[#eeeeee]">
                  <td className="py-1 px-1 font-bold text-[#333333] w-1/4">Payslip for the month :</td>
                  <td className="py-1 px-1 text-[#333333] w-1/4">{displayMonthYear}</td>
                  <td className="py-1 px-1 font-bold text-[#333333] w-1/4">Grade :</td>
                  <td className="py-1 px-1 text-[#333333] w-1/4">{empGrade}</td>
                </tr>
                <tr className="border-b border-[#eeeeee]">
                  <td className="py-1 px-1 font-bold text-[#333333]">EmpCode :</td>
                  <td className="py-1 px-1 text-[#333333]">{empCode}</td>
                  <td className="py-1 px-1 font-bold text-[#333333]">Branch :</td>
                  <td className="py-1 px-1 text-[#333333]">{empBranch}</td>
                </tr>
                <tr className="border-b border-[#eeeeee]">
                  <td className="py-1 px-1 font-bold text-[#333333]">Name :</td>
                  <td className="py-1 px-1 text-[#333333]">{empName}</td>
                  <td className="py-1 px-1 font-bold text-[#333333]">Department :</td>
                  <td className="py-1 px-1 text-[#333333]">{empDepartment}</td>
                </tr>
                <tr className="border-b border-[#eeeeee]">
                  <td className="py-1 px-1 font-bold text-[#333333]">Desig. :</td>
                  <td className="py-1 px-1 text-[#333333]">{empDesignation}</td>
                  <td className="py-1 px-1 font-bold text-[#333333]">Division :</td>
                  <td className="py-1 px-1 text-[#333333]">{empDivision}</td>
                </tr>
                <tr className="border-b border-[#eeeeee]">
                  <td className="py-1 px-1 font-bold text-[#333333]">UAN No. :</td>
                  <td className="py-1 px-1 text-[#333333]">{empUan}</td>
                  <td className="py-1 px-1 text-[#333333]">
                    <span className="font-bold">PF No. :</span> {empPfNo}
                  </td>
                  <td className="py-1 px-1 text-[#333333]">
                    <span className="font-bold">Emp PAN :</span> {empPan}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Attendance Grid (2 Rows) */}
            {isDailyWage ? (
              <div className="border-y border-[#dddddd] my-2.5 py-1.5 text-[11px] space-y-1">
                <div className="grid grid-cols-5 gap-1">
                  <div>
                    <span className="font-bold text-[#333333]">Daily Rate : </span>
                    <span className="font-semibold text-[#18191E]">₹{Number(dwRate).toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Paid Days : </span>
                    <span style={{ color: '#3c763d' }} className="font-bold">{paidDayStr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Present : </span>
                    <span>{Number(dwBreakdown.present ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Half-Day : </span>
                    <span>{Number(dwBreakdown.halfDays ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Absent : </span>
                    <span>{Number(dwBreakdown.absent ?? 0)}</span>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  <div>
                    <span className="font-bold text-[#333333]">Hol (Unpaid) : </span>
                    <span>{Number(dwBreakdown.holidays ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Worked Hol : </span>
                    <span>{Number(dwBreakdown.workedOnHoliday ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Weekly Off : </span>
                    <span>{Number(dwBreakdown.weeklyOffs ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Leave : </span>
                    <span>{Number(dwBreakdown.leave ?? 0)}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Late Cut : </span>
                    <span className={Number(dwBreakdown.latePenaltyDays ?? 0) > 0 ? 'text-rose-700 font-semibold' : ''}>
                      {Number(dwBreakdown.lateMarks ?? 0)} late = -{Number(dwBreakdown.latePenaltyDays ?? 0)}d
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border-y border-[#dddddd] my-2.5 py-1 text-[11px]">
                <div className="grid grid-cols-5 gap-1 py-0.5">
                  <div>
                    <span className="font-bold text-[#333333]">Paid Day : </span>
                    <span style={{ color: '#3c763d' }} className="font-normal">{paidDayStr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Present : </span>
                    <span className="font-normal">{presentStr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">W.Off : </span>
                    <span className="font-normal">{wOffStr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">Pd.Off : </span>
                    <span className="font-normal">{pdOffStr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#333333]">LWP/Abs : </span>
                    <span className="font-normal">{lwpAbsStr}</span>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1 py-0.5">
                  <div>
                    <span className="font-bold text-[#333333]">PL : </span>
                    <span className="font-normal">{plStr}</span>
                  </div>
                  <div className="col-span-4">
                    <span className="font-bold text-[#333333]">Bal. PL : </span>
                    <span className="font-normal">{balPlStr}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Earnings & Deductions Table */}
            <table className="w-full border-collapse border border-[#dddddd] text-[11px] mt-3">
              <thead>
                <tr className="border-b border-[#dddddd]">
                  <th className="py-1.5 px-2 text-left font-bold text-[#333333] w-[35%]">Earnings</th>
                  <th className="py-1.5 px-2 text-right font-bold text-[#333333] border-r border-[#dddddd] w-[15%]">
                    Amount
                  </th>
                  <th className="py-1.5 px-2 text-left font-bold text-[#333333] w-[35%]">
                    Deductions &amp; Recoveries
                  </th>
                  <th className="py-1.5 px-2 text-right font-bold text-[#333333] w-[15%]">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="py-1 px-2 text-[#333333]">{r.earnName || ''}</td>
                    <td className="py-1 px-2 text-right border-r border-[#dddddd] text-[#333333]">
                      {r.earnVal !== undefined ? r.earnVal.toFixed(2) : ''}
                    </td>
                    <td className="py-1 px-2 text-[#333333]">{r.dedName || ''}</td>
                    <td className="py-1 px-2 text-right text-[#333333]">
                      {r.dedVal !== undefined ? r.dedVal.toFixed(2) : ''}
                    </td>
                  </tr>
                ))}

                {/* Amount Total Row */}
                <tr className="border-y border-[#dddddd]">
                  <td className="py-1.5 px-2 text-right text-[#333333]">Amount Total :</td>
                  <td className="py-1.5 px-2 text-right border-r border-[#dddddd] text-[#333333]">
                    {earningsTotal.toFixed(2)}
                  </td>
                  <td className="py-1.5 px-2 text-right text-[#333333]">Amount Total :</td>
                  <td className="py-1.5 px-2 text-right text-[#333333]">{deductionsTotal.toFixed(2)}</td>
                </tr>

                {/* Net Pay Row */}
                <tr className="border-b border-[#dddddd]">
                  <td className="py-1.5 px-2"></td>
                  <td className="py-1.5 px-2 border-r border-[#dddddd]"></td>
                  <td className="py-1.5 px-2 text-right text-[#333333]">Net Pay :</td>
                  <td className="py-1.5 px-2 text-right text-[#333333] font-medium">{netPay.toFixed(2)}</td>
                </tr>

                {/* Net Pay In Words Row */}
                <tr className="border-b border-[#dddddd]">
                  <td colSpan={4} className="py-1.5 px-2 text-[#333333]">
                    Net Pay : {netPayWords}
                  </td>
                </tr>

                {/* Remarks / Proration Row */}
                {payslip.remarks && (
                  <tr className="border-b border-[#dddddd] bg-slate-50/70">
                    <td colSpan={4} className="py-2 px-2.5 text-[#444444] text-[10.5px]">
                      <span className="font-semibold text-slate-700">Remarks / Proration: </span>
                      <span className="font-mono text-slate-600">{payslip.remarks}</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Employer Contributions & CTC Structure Preview */}
            {(totalErContribution > 0 || monthlyCtcVal > 0) && (
              <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                <h4 className="font-bold text-slate-800 text-[11px] mb-2 uppercase tracking-wider flex items-center gap-1.5">
                  <span>Employer Contributions &amp; CTC (Not Deducted From You)</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2 rounded-lg bg-white border border-slate-200/60">
                    <span className="text-[10px] text-slate-500 block">Employer PF (ER):</span>
                    <strong className="text-slate-900 font-bold">₹{erPf.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-slate-200/60">
                    <span className="text-[10px] text-slate-500 block">Bonus Provision:</span>
                    <strong className="text-slate-900 font-bold">₹{erBonusProvision.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-200/60">
                    <span className="text-[10px] text-blue-700 block font-medium">Monthly CTC:</span>
                    <strong className="text-blue-900 font-bold">₹{monthlyCtcVal.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-200/60">
                    <span className="text-[10px] text-blue-700 block font-medium">Annual CTC:</span>
                    <strong className="text-blue-900 font-bold">₹{yearlyCtcVal.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Signatures */}
            <div className="flex items-end justify-between mt-10 pt-4 text-[11px] text-[#333333]">
              <div>This is system generated slip. Signature does not required.</div>
              <div className="text-right text-[13px] font-normal">Employee Sign</div>
            </div>
          </div>
        </div>
      </div>
    </MasterModal>
  );
};
