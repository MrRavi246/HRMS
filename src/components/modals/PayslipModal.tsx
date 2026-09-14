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
            <div className="w-10 h-10 rounded-2xl bg-brand-500 text-white flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-primaryText">CMK HRMS Technologies India Pvt Ltd</h4>
              <p className="text-[11px] text-secondaryText">Global Tech Park, Outer Ring Road, Bengaluru 560103</p>
            </div>
          </div>
          <Badge variant="success" dot>PAID • {payslip.paidOn}</Badge>
        </div>

        {/* Employee Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border border-slate-100 text-[11px]">
          <div>
            <span className="text-secondaryText block">Employee Name</span>
            <strong className="text-primaryText font-semibold">{currentUser.name}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Employee Code</span>
            <strong className="text-primaryText font-semibold">{currentUser.employeeCode}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Designation</span>
            <strong className="text-primaryText font-semibold">{currentUser.designation}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Department</span>
            <strong className="text-primaryText font-semibold">{currentUser.department}</strong>
          </div>
          <div>
            <span className="text-secondaryText block">PAN Number</span>
            <strong className="text-primaryText font-mono">ABCPS1294K</strong>
          </div>
          <div>
            <span className="text-secondaryText block">PF UAN</span>
            <strong className="text-primaryText font-mono">101294829102</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Bank Account</span>
            <strong className="text-primaryText font-mono">HDFC •••• 8492</strong>
          </div>
          <div>
            <span className="text-secondaryText block">Payable Days</span>
            <strong className="text-primaryText">31 Days (0 LOP)</strong>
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
              onClick={() => window.print()}
              icon={<Printer className="w-3.5 h-3.5" />}
            >
              Print
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                alert('Payslip PDF downloaded to your device!');
                setModalState((prev) => ({ ...prev, viewPayslip: null }));
              }}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
