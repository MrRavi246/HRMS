import React from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Download, Building2, CheckCircle2, Printer } from 'lucide-react';
import { Badge } from '../common/Badge';

export const PayslipModal: React.FC = () => {
  const { modalState, setModalState, currentUser } = useHRMS();
  const payslip = modalState.viewPayslip;

  if (!payslip) return null;

  const empName = payslip.employeeName || currentUser.name;
  const empCode = payslip.employeeCode || currentUser.employeeCode;
  const empDesignation = payslip.designation || currentUser.designation;
  const empDepartment = payslip.department || currentUser.department;
  const workingDays = payslip.workingDays || 30;
  const unpaidDays = payslip.unpaidDays || 0;
  const payableDays = payslip.payableDays !== undefined ? payslip.payableDays : (workingDays - unpaidDays);
  const attendancePct = payslip.attendanceRate !== undefined ? payslip.attendanceRate : Math.round((payableDays / workingDays) * 100);
  const annualCtcVal = payslip.annualCtc || (payslip.grossSalary * 12);
  const annualCtcStr = `₹${(annualCtcVal / 100000).toFixed(2)} LPA`;

  const generatePayslipHtml = () => {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Payslip - ${empName} (${payslip.month} ${payslip.year})</title>
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; line-height: 1.5; }
    .header { border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
    .company { font-size: 20px; font-weight: bold; color: #0f172a; }
    .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; padding: 16px; background: #f8fafc; border-radius: 8px; font-size: 12px; }
    .label { color: #64748b; font-size: 11px; display: block; }
    .val { font-weight: 600; color: #0f172a; }
    .tables-container { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #f1f5f9; text-align: left; padding: 8px 12px; font-weight: 700; border-bottom: 1px solid #cbd5e1; }
    td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
    .amount { text-align: right; font-weight: 600; }
    .net-box { background: #e0f2fe; border: 1px solid #7dd3fc; border-radius: 8px; padding: 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
    .net-val { font-size: 22px; font-weight: bold; color: #0369a1; }
    .footer { font-size: 11px; color: #64748b; text-align: center; margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company">CMK Electro Power Pvt. Ltd.</div>
      <div style="font-size: 12px; color: #64748b;">Global Tech Park, Outer Ring Road, Bengaluru 560103</div>
    </div>
    <div style="text-align: right;">
      <div style="font-weight: bold; color: #0284c7; font-size: 14px;">SALARY STATEMENT</div>
      <div style="font-size: 12px; color: #64748b;">${payslip.month} ${payslip.year}</div>
      <div style="font-size: 11px; color: #16a34a; font-weight: 600;">PAID • ${payslip.paidOn || 'Disbursed'}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div><span class="label">Employee Name</span><span class="val">${empName}</span></div>
    <div><span class="label">Employee Code</span><span class="val">${empCode}</span></div>
    <div><span class="label">Designation</span><span class="val">${empDesignation}</span></div>
    <div><span class="label">Department</span><span class="val">${empDepartment}</span></div>
    <div><span class="label">Annual CTC</span><span class="val">${annualCtcStr}</span></div>
    <div><span class="label">Attendance</span><span class="val">${payableDays}/${workingDays} Days (${attendancePct}%)</span></div>
    <div><span class="label">Payment Mode</span><span class="val">${payslip.bankAccount || 'Bank Transfer (NEFT)'}</span></div>
    <div><span class="label">Status</span><span class="val">${unpaidDays > 0 ? `${unpaidDays}d LOP Applied` : 'Full Attendance'}</span></div>
  </div>

  <div class="tables-container">
    <div>
      <table>
        <thead><tr><th>Earnings</th><th style="text-align: right;">Amount (₹)</th></tr></thead>
        <tbody>
          <tr><td>Basic Salary</td><td class="amount">₹${payslip.basicSalary.toLocaleString()}</td></tr>
          <tr><td>House Rent Allowance</td><td class="amount">₹${payslip.hra.toLocaleString()}</td></tr>
          <tr><td>Conveyance Allowance</td><td class="amount">₹${payslip.conveyance.toLocaleString()}</td></tr>
          <tr><td>Special Allowance</td><td class="amount">₹${payslip.specialAllowance.toLocaleString()}</td></tr>
          <tr style="font-weight: bold; background: #f8fafc;"><td>Gross Earnings</td><td class="amount" style="color: #0369a1;">₹${payslip.grossSalary.toLocaleString()}</td></tr>
        </tbody>
      </table>
    </div>

    <div>
      <table>
        <thead><tr><th>Deductions</th><th style="text-align: right;">Amount (₹)</th></tr></thead>
        <tbody>
          <tr><td>Provident Fund (PF)</td><td class="amount" style="color: #e11d48;">₹${payslip.pf.toLocaleString()}</td></tr>
          ${payslip.esic ? `<tr><td>ESIC Contribution</td><td class="amount" style="color: #e11d48;">₹${payslip.esic.toLocaleString()}</td></tr>` : ''}
          <tr><td>Professional Tax (PT)</td><td class="amount" style="color: #e11d48;">₹${payslip.pt.toLocaleString()}</td></tr>
          <tr><td>TDS (Income Tax)</td><td class="amount" style="color: #e11d48;">₹${payslip.tds.toLocaleString()}</td></tr>
          <tr><td>Loan Recovery / EMI</td><td class="amount" style="color: #e11d48;">₹${payslip.loanEmi.toLocaleString()}</td></tr>
          <tr><td>Diwali Bonus Savings</td><td class="amount" style="color: #d97706;">₹${(payslip.diwaliBonusDeduction || 2499).toLocaleString()}</td></tr>
          ${payslip.lopDeduction ? `<tr><td>Loss of Pay (LOP)</td><td class="amount" style="color: #e11d48;">₹${payslip.lopDeduction.toLocaleString()}</td></tr>` : ''}
          <tr style="font-weight: bold; background: #f8fafc;"><td>Total Deductions</td><td class="amount" style="color: #e11d48;">₹${(payslip.totalDeductions || (payslip.pf + (payslip.esic || 0) + payslip.pt + payslip.tds + payslip.loanEmi + (payslip.diwaliBonusDeduction || 2499) + (payslip.lopDeduction || 0))).toLocaleString()}</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  ${(payslip.employerPf || payslip.gratuity) ? `
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-size: 11px;">
    <div style="font-weight: 700; color: #475569; margin-bottom: 6px; text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em;">Employer Statutory Contributions (Cost to Company)</div>
    <div style="display: flex; gap: 24px;">
      ${payslip.employerPf ? `<div><span style="color: #64748b;">Employer PF (12%): </span><strong style="color: #0f172a;">₹${payslip.employerPf.toLocaleString()}</strong> <span style="color: #94a3b8; font-size: 10px;">(EPF 3.67% + EPS 8.33%)</span></div>` : ''}
      ${payslip.gratuity ? `<div><span style="color: #64748b;">Gratuity Provision: </span><strong style="color: #0f172a;">₹${payslip.gratuity.toLocaleString()}</strong></div>` : ''}
    </div>
  </div>` : ''}

  <div class="net-box">
    <div>
      <div style="font-size: 12px; font-weight: 600; color: #075985;">NET PAYABLE SALARY</div>
      <div style="font-size: 11px; color: #0284c7;">Directly credited to verified bank account</div>
    </div>
    <div class="net-val">₹${payslip.netSalary.toLocaleString()}</div>
  </div>

  <div class="footer">
    <p>This is a computer-generated salary statement from CMK HRMS and does not require physical signature.</p>
  </div>
</body>
</html>`;
  };

  const [isExportingSlip, setIsExportingSlip] = React.useState(false);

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
    const el = document.getElementById('printable-payslip');
    if (!el) {
      handlePrint();
      return;
    }
    try {
      setIsExportingSlip(true);
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      } as any);
      const imgUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = imgUrl;
      a.download = `Payslip_${payslip.month}_${payslip.year}_${empCode}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      console.error('Failed to export statement image:', e);
      handlePrint();
    } finally {
      setIsExportingSlip(false);
    }
  };

  return (
    <Modal
      isOpen={!!payslip}
      onClose={() => setModalState((prev) => ({ ...prev, viewPayslip: null }))}
      title="Salary Statement & Payslip"
      subtitle={`Certified statement for ${payslip.month} ${payslip.year}`}
      maxWidth="2xl"
    >
      <div className="space-y-6 text-xs" id="printable-payslip">
        {/* Header Branding */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center p-1 shrink-0">
              <img src="/cmk-logo.png" alt="CMK Electro Power" className="w-full h-full object-contain" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-primaryText">CMK Electro Power Pvt. Ltd.</h4>
              <p className="text-[11px] text-secondaryText">Industrial Area, Electronic Zone, Bengaluru 560100</p>
            </div>
          </div>
          <Badge variant="success" dot>PAID • {payslip.paidOn}</Badge>
        </div>

        {/* Employee Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border border-slate-100 text-[11px]">
          <div>
            <span className="text-secondaryText block">Employee Name</span>
            <strong className="text-primaryText font-semibold">{empName}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Employee Code</span>
            <strong className="text-primaryText font-semibold">{empCode}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Designation</span>
            <strong className="text-primaryText font-semibold">{empDesignation}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Department</span>
            <strong className="text-primaryText font-semibold">{empDepartment}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Annual CTC</span>
            <strong className="text-primaryText font-bold text-brand-700">{annualCtcStr}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Bank Account</span>
            <strong className="text-primaryText font-mono">{payslip.bankAccount || 'HDFC •••• 8492'}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Attendance / Payable</span>
            <strong className="text-primaryText font-semibold">{payableDays} / {workingDays} Days ({attendancePct}%)</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Attendance Status</span>
            <strong className={unpaidDays > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
              {unpaidDays > 0 ? `${unpaidDays} Days LOP (-₹${(payslip.lopDeduction || 0).toLocaleString()})` : '100% Present'}
            </strong>
          </div>
        </div>

        {/* Earnings & Deductions Table */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Earnings */}
          <div className="border border-slate-100 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 px-3.5 py-2 font-bold text-primaryText text-xs border-b border-slate-100">
              Earnings Components
            </div>
            <div className="p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-secondaryText">Basic Salary:</span>
                <span className="font-semibold text-primaryText">₹{payslip.basicSalary.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">House Rent Allowance (HRA):</span>
                <span className="font-semibold text-primaryText">₹{payslip.hra.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">Conveyance Allowance:</span>
                <span className="font-semibold text-primaryText">₹{payslip.conveyance.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">Special Allowance:</span>
                <span className="font-semibold text-primaryText">₹{payslip.specialAllowance.toLocaleString()}</span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-primaryText">
                <span>Total Gross Earnings:</span>
                <span className="text-brand-700">₹{payslip.grossSalary.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Deductions */}
          <div className="border border-slate-100 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 px-3.5 py-2 font-bold text-primaryText text-xs border-b border-slate-100">
              Statutory & Other Deductions
            </div>
            <div className="p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-secondaryText">Provident Fund (PF):</span>
                <span className="font-semibold text-rose-600">₹{payslip.pf.toLocaleString()}</span>
              </div>
              {Boolean(payslip.esic) && (
                <div className="flex justify-between">
                  <span className="text-secondaryText">ESIC Contribution:</span>
                  <span className="font-semibold text-rose-600">₹{(payslip.esic || 0).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-secondaryText">Professional Tax (PT):</span>
                <span className="font-semibold text-rose-600">₹{payslip.pt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">Tax Deducted at Source (TDS):</span>
                <span className="font-semibold text-rose-600">₹{payslip.tds.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">Loan / Advance Recovery:</span>
                <span className="font-semibold text-rose-600">₹{payslip.loanEmi.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondaryText">Diwali Bonus Monthly Savings:</span>
                <span className="font-semibold text-amber-600">₹{(payslip.diwaliBonusDeduction || 2499).toLocaleString()}</span>
              </div>
              {Boolean(payslip.lopDeduction) && (
                <div className="flex justify-between">
                  <span className="text-secondaryText">Loss of Pay (Unpaid Leave):</span>
                  <span className="font-semibold text-rose-600">₹{(payslip.lopDeduction || 0).toLocaleString()}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 flex justify-between font-bold text-primaryText">
                <span>Total Deductions:</span>
                <span className="text-rose-600">
                  ₹{(
                    payslip.totalDeductions ||
                    payslip.pf +
                      (payslip.esic || 0) +
                      payslip.pt +
                      payslip.tds +
                      payslip.loanEmi +
                      (payslip.diwaliBonusDeduction || 2499) +
                      (payslip.lopDeduction || 0)
                  ).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Employer Statutory Benefits Info (CTC Component) */}
        {(Boolean(payslip.employerPf) || Boolean(payslip.gratuity)) && (
          <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-slate-800 block text-xs">
                Employer Statutory Contributions & Accruals
              </span>
              <span className="text-[11px] text-slate-500">
                Company-funded benefits (part of Annual CTC, does not reduce monthly take-home)
              </span>
            </div>
            <div className="flex items-center gap-3">
              {Boolean(payslip.employerPf) && (
                <div className="px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-xl">
                  <span className="text-[10px] text-blue-700 font-bold block">Employer PF (12%)</span>
                  <span className="font-bold font-mono text-blue-900">₹{(payslip.employerPf || 0).toLocaleString()}</span>
                </div>
              )}
              {Boolean(payslip.gratuity) && (
                <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-[10px] text-emerald-700 font-bold block">Gratuity Provision</span>
                  <span className="font-bold font-mono text-emerald-900">₹{(payslip.gratuity || 0).toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Net Take-Home Highlight */}
        <div className="p-4 rounded-2xl bg-brand-50/70 border border-brand-200/60 flex items-center justify-between">
          <div>
            <span className="text-xs text-brand-800 font-semibold block">Net Payable Salary (In Words: One Lakh Twenty Three Thousand Six Hundred Only)</span>
            <p className="text-[11px] text-brand-600">Directly transferred to registered bank account.</p>
          </div>
          <span className="text-2xl font-bold text-brand-700">₹{payslip.netSalary.toLocaleString()}</span>
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex items-center justify-between border-t border-slate-100">
          <p className="text-[10px] text-secondaryText">This is a system generated document and does not require physical signature.</p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              icon={<Printer className="w-3.5 h-3.5" />}
            >
              Print / Save PDF
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleDownload}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              Download Statement
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
