import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CreditCard,
  Download,
  ShieldAlert,
  TrendingUp,
  Percent,
  CheckCircle,
  Search,
  FileText,
  Eye,
  Sparkles,
  Gift,
  Coins,
  Plus,
  Calendar,
  Check,
  RotateCw,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { payrollService, loanService, exportService } from '../../services/api';

export const PayrollView: React.FC = () => {
  const { payslips: contextPayslips, setModalState, activeRole, currentUser, showToast } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';

  const [activeSubTab, setActiveSubTab] = useState<'register' | 'diwali' | 'loans'>('register');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDisbursing, setIsDisbursing] = useState(false);

  // Live data from backend
  const [payslipsList, setPayslipsList] = useState<any[]>([]);
  const [diwaliBonusList, setDiwaliBonusList] = useState<any[]>([]);
  const [loansList, setLoansList] = useState<any[]>([]);
  const [loansSummary, setLoansSummary] = useState<any>(null);

  // New Loan Modal State
  const [showApplyLoanModal, setShowApplyLoanModal] = useState(false);
  const [loanForm, setLoanForm] = useState({
    employeeId: '',
    loanType: 'festival_advance',
    amount: 25000,
    tenureMonths: 5,
    reason: 'Festive / Personal Requirement',
  });

  const loadPayrollData = async () => {
    try {
      const [psRes, dbRes, lnRes, lnSumRes] = await Promise.all([
        payrollService.getPayslips(),
        payrollService.getDiwaliBonus(2026),
        loanService.getLoans(),
        loanService.getSummary(),
      ]);

      if (psRes.success && psRes.data) {
        setPayslipsList(psRes.data);
      }
      if (dbRes.success && dbRes.data) {
        setDiwaliBonusList(dbRes.data);
      }
      if (lnRes.success && lnRes.data) {
        setLoansList(lnRes.data);
      }
      if (lnSumRes.success && lnSumRes.data) {
        setLoansSummary(lnSumRes.data);
      }
    } catch (err) {
      console.error('Failed to load payroll data:', err);
    }
  };

  useEffect(() => {
    loadPayrollData();
  }, []);

  const handleGeneratePayroll = async () => {
    setIsGenerating(true);
    try {
      const res = await payrollService.generate({
        month: 'September',
        year: 2026,
        diwaliBonusPercent: 8.33,
        disburseNow: true,
      });

      if (res.success) {
        showToast(`✅ Generated payroll for ${res.data?.processedEmployeesCount || 107} staff with Loan & Diwali Bonus deductions!`);
        await loadPayrollData();
      } else {
        showToast('Payroll generation encountered an error: ' + res.message);
      }
    } catch (err: any) {
      showToast('Error generating payroll: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDisburseAll = async () => {
    setIsDisbursing(true);
    try {
      const res = await payrollService.disburse();
      if (res.success) {
        showToast(`✅ Disbursed ${res.data?.disbursedCount || 107} payslips via Automated NEFT Gateway.`);
        await loadPayrollData();
      }
    } catch (err: any) {
      showToast('Error disbursing payroll: ' + err.message);
    } finally {
      setIsDisbursing(false);
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportNeft = async () => {
    try {
      setIsExporting(true);
      await exportService.downloadNeftBatch('February', 2026);
      showToast('Bank disbursement NEFT batch downloaded.');
    } catch (err: any) {
      showToast('Failed to export NEFT batch: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportRegister = async () => {
    try {
      setIsExporting(true);
      await exportService.downloadPayrollRegisterCsv('February', 2026);
      showToast('Salary register CSV downloaded.');
    } catch (err: any) {
      showToast('Failed to export salary register: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsExporting(false);
    }
  };

  const handleApplyLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetEmpId = loanForm.employeeId || payslipsList[0]?.employeeId;
      if (!targetEmpId) {
        showToast('Please select an employee');
        return;
      }

      const res = await loanService.apply({
        employeeId: targetEmpId,
        loanType: loanForm.loanType,
        amount: Number(loanForm.amount),
        tenureMonths: Number(loanForm.tenureMonths),
        reason: loanForm.reason,
      });

      if (res.success) {
        // Auto-approve for demo
        await loanService.updateStatus(res.data.id, 'active');
        showToast(`Loan of ₹${loanForm.amount.toLocaleString()} approved & activated for monthly EMI deduction.`);
        setShowApplyLoanModal(false);
        await loadPayrollData();
      }
    } catch (err: any) {
      showToast('Failed to issue loan: ' + (err.response?.data?.message || err.message));
    }
  };

  // Filtered lists
  const filteredPayslips = payslipsList.filter((p) => {
    const matchesSearch =
      (p.employeeName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || p.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const filteredDiwali = diwaliBonusList.filter((b) => {
    const matchesSearch =
      (b.employeeName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (b.employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || b.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const totalMonthlyPayroll = payslipsList.reduce((sum, p) => sum + (p.grossSalary || 0), 0);
  const totalNetDisbursement = payslipsList.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const totalDiwaliFundPool = diwaliBonusList.reduce((sum, b) => sum + (b.totalAccumulatedBonusFund || 0), 0);
  const totalActiveLoansBalance = loansSummary?.activeBalance || 0;

  // Personal employee info
  const myPayslips = payslipsList.filter((p) => p.employeeCode === currentUser.employeeCode || p.employeeName === currentUser.name);
  const myLatestPayslip = myPayslips[0] || contextPayslips[0];
  const myDiwaliRecord = diwaliBonusList.find((b) => b.employeeCode === currentUser.employeeCode || b.employeeName === currentUser.name);
  const myActiveLoans = loansList.filter((l) => (l.employeeCode === currentUser.employeeCode || l.employeeName === currentUser.name) && l.status === 'active');

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header / KPI Section */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Monthly Gross Payroll"
            value={totalMonthlyPayroll > 0 ? `₹${(totalMonthlyPayroll / 100000).toFixed(2)} Lakhs` : '₹52.4 Lakhs'}
            subtitle="September 2026 workforce run"
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="Diwali Bonus Fund Pool"
            value={totalDiwaliFundPool > 0 ? `₹${(totalDiwaliFundPool / 100000).toFixed(2)} Lakhs` : '₹2.67 Lakhs'}
            subtitle="Accumulated monthly savings"
            icon={Gift}
            accentColor="amber"
          />
          <MetricCard
            title="Active Loans Outstanding"
            value={totalActiveLoansBalance > 0 ? `₹${(totalActiveLoansBalance / 1000).toFixed(0)}K` : '₹25,000'}
            subtitle="Auto EMI salary deductions"
            icon={Coins}
            accentColor="purple"
          />
          <MetricCard
            title="Net Bank Disbursement"
            value={totalNetDisbursement > 0 ? `₹${(totalNetDisbursement / 100000).toFixed(2)} Lakhs` : '₹44.8 Lakhs'}
            subtitle="Auto-NEFT via HDFC Bank"
            icon={CheckCircle}
            accentColor="blue"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="My Monthly Net Take-Home"
            value={myLatestPayslip ? `₹${myLatestPayslip.netSalary?.toLocaleString('en-IN')}` : '₹48,701'}
            subtitle="Directly credited to bank"
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="Diwali Bonus Savings Pool"
            value={myDiwaliRecord ? `₹${myDiwaliRecord.currentBonusBalance?.toLocaleString('en-IN')}` : '₹2,499'}
            subtitle="Disbursement: Diwali 2026"
            icon={Gift}
            accentColor="amber"
          />
          <MetricCard
            title="Active Loan EMI Cut"
            value={myLatestPayslip?.loanEmi ? `₹${myLatestPayslip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
            subtitle={myActiveLoans.length > 0 ? `Balance: ₹${myActiveLoans[0].balanceAmount.toLocaleString('en-IN')}` : 'No active loans'}
            icon={Coins}
            accentColor="purple"
          />
          <MetricCard
            title="Statutory PF & Tax Cut"
            value={myLatestPayslip ? `₹${((myLatestPayslip.pf || 0) + (myLatestPayslip.pt || 0)).toLocaleString('en-IN')}` : '₹3,800'}
            subtitle="PF Escrow & Professional Tax"
            icon={ShieldAlert}
            accentColor="blue"
          />
        </div>
      )}

      {/* 2. Admin Sub-tabs and Actions */}
      {isHRorAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-3xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveSubTab('register')}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
                activeSubTab === 'register'
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Enterprise Payroll ({payslipsList.length})
            </button>
            <button
              onClick={() => setActiveSubTab('diwali')}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeSubTab === 'diwali'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Diwali Bonus Fund ({diwaliBonusList.length})</span>
            </button>
            <button
              onClick={() => setActiveSubTab('loans')}
              className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeSubTab === 'loans'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Loans & Advances ({loansList.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowApplyLoanModal(true)}
              className="px-3.5 py-2 rounded-2xl bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-xs flex items-center gap-1.5 transition-all border border-purple-200/70"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Loan / Advance</span>
            </button>

            <button
              onClick={handleGeneratePayroll}
              disabled={isGenerating}
              className="px-4 py-2 rounded-2xl bg-[#A3E635] text-[#111214] hover:bg-[#bef264] font-black text-xs flex items-center gap-2 shadow-xs transition-all disabled:opacity-50"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Computing Payroll...' : 'Run September Payroll'}</span>
            </button>

            <button
              onClick={handleDisburseAll}
              disabled={isDisbursing}
              className="px-4 py-2 rounded-2xl bg-[#111214] text-white hover:bg-black font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>{isDisbursing ? 'Disbursing...' : 'Disburse All NEFT'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Main Content Views */}
      {isHRorAdmin ? (
        activeSubTab === 'register' ? (
          /* Enterprise Payroll Register */
          <Card>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-base font-extrabold text-primaryText">Enterprise Payroll Register</h3>
                <p className="text-xs text-secondaryText mt-0.5">
                  Calculated with automatic Loan EMI deductions and Diwali Bonus monthly savings fund
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
                  />
                </div>

                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
                >
                  <option value="all">All Departments</option>
                  <option value="PRODUCTION">PRODUCTION</option>
                  <option value="SALES_MARKETING">SALES_MARKETING</option>
                  <option value="MANAGEMENT">MANAGEMENT</option>
                  <option value="ACCOUNT">ACCOUNT</option>
                  <option value="PURCHASE">PURCHASE</option>
                  <option value="HR _ADMIN">HR _ADMIN</option>
                  <option value="QC_QA">QC_QA</option>
                  <option value="DISPATCH">DISPATCH</option>
                </select>

                <button
                  onClick={handleExportRegister}
                  disabled={isExporting}
                  className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  title="Export full monthly salary register as CSV"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>Salary Register</span>
                </button>

                <button
                  onClick={handleExportNeft}
                  disabled={isExporting}
                  className="px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold text-xs flex items-center gap-1.5 transition-colors border border-brand-200 disabled:opacity-50"
                  title="Export bank-ready NEFT / RTGS payment file"
                >
                  <Download className="w-3.5 h-3.5 text-brand-600" />
                  <span>NEFT Batch</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Employee</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Gross</th>
                    <th className="pb-3">Basic (50%)</th>
                    <th className="pb-3">PF (12%)</th>
                    <th className="pb-3">Loan EMI</th>
                    <th className="pb-3">Diwali Cut</th>
                    <th className="pb-3">Total Deduct</th>
                    <th className="pb-3">Net Take-Home</th>
                    <th className="pb-3 text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPayslips.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={p.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                            alt={p.employeeName}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-white"
                          />
                          <div>
                            <p className="font-bold text-primaryText leading-tight">{p.employeeName}</p>
                            <p className="text-[10px] text-slate-400 font-mono">Code: {p.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 font-medium text-slate-600">{p.department}</td>
                      <td className="py-3.5 font-mono font-bold text-primaryText">₹{p.grossSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-secondaryText">₹{p.basicSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-secondaryText">₹{p.pf?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono">
                        {p.loanEmi > 0 ? (
                          <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                            -₹{p.loanEmi.toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="text-slate-300">₹0</span>
                        )}
                      </td>
                      <td className="py-3.5 font-mono">
                        <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          -₹{(p.diwaliBonusDeduction || 2499).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-3.5 font-mono text-rose-600 font-medium">
                        -₹{(p.totalDeductions || (p.pf + p.pt + p.loanEmi + (p.diwaliBonusDeduction || 2499))).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 font-mono font-black text-emerald-700 text-sm">
                        ₹{p.netSalary?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 text-right pr-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                          icon={<Eye className="w-3.5 h-3.5" />}
                          className="text-[11px] py-1 px-2.5"
                        >
                          View Slip
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : activeSubTab === 'diwali' ? (
          /* Diwali Bonus Fund Pool View */
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
                  <Gift className="w-4 h-4 text-amber-500" />
                  <span>Diwali Bonus Fund Accumulation Register</span>
                </h3>
                <p className="text-xs text-secondaryText mt-0.5">
                  Monthly employee deductions accumulated towards the annual Diwali festival disbursement pool
                </p>
              </div>
              <Badge variant="warning">Diwali 2026 Disbursement Ready</Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Employee</th>
                    <th className="pb-3">Department</th>
                    <th className="pb-3">Monthly Deduction Cut</th>
                    <th className="pb-3">Months Accumulated</th>
                    <th className="pb-3">Total Festive Bonus Balance</th>
                    <th className="pb-3">Payout Schedule</th>
                    <th className="pb-3 text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDiwali.map((b) => (
                    <tr key={b.employeeId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pl-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={b.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                            alt={b.employeeName}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-white"
                          />
                          <div>
                            <p className="font-bold text-primaryText leading-tight">{b.employeeName}</p>
                            <p className="text-[10px] text-slate-400 font-mono">Code: {b.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 font-medium text-slate-600">{b.department}</td>
                      <td className="py-3 font-mono font-bold text-amber-700">₹{b.monthlyDeduction?.toLocaleString('en-IN')} / mo</td>
                      <td className="py-3 font-bold text-slate-700">{b.monthsDeductedCount || 1} Month(s)</td>
                      <td className="py-3 font-mono font-black text-emerald-700 text-sm">
                        ₹{(b.currentBonusBalance || b.monthlyDeduction || 2499).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 text-slate-500 font-medium">{b.eligibleFestivalPayoutDate}</td>
                      <td className="py-3 text-right pr-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Accruing Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          /* Loans & Advances View */
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
                  <Coins className="w-4 h-4 text-purple-600" />
                  <span>Employee Loans & Salary Advances</span>
                </h3>
                <p className="text-xs text-secondaryText mt-0.5">
                  Active company loans, monthly EMI deductions, and balance amortization schedules
                </p>
              </div>
              <button
                onClick={() => setShowApplyLoanModal(true)}
                className="px-3.5 py-1.5 rounded-full bg-purple-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Issue New Loan</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Employee</th>
                    <th className="pb-3">Loan Type</th>
                    <th className="pb-3">Original Principal</th>
                    <th className="pb-3">Monthly EMI</th>
                    <th className="pb-3">Tenure / Progress</th>
                    <th className="pb-3">Total Recovered</th>
                    <th className="pb-3">Remaining Balance</th>
                    <th className="pb-3 text-right pr-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loansList.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pl-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={l.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                            alt={l.employeeName}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-white"
                          />
                          <div>
                            <p className="font-bold text-primaryText leading-tight">{l.employeeName}</p>
                            <p className="text-[10px] text-slate-400 font-mono">Code: {l.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 capitalize font-bold text-slate-700">{l.loanType?.replace('_', ' ')}</td>
                      <td className="py-3 font-mono font-bold text-primaryText">₹{l.amount?.toLocaleString('en-IN')}</td>
                      <td className="py-3 font-mono font-bold text-purple-700">₹{l.monthlyEmi?.toLocaleString('en-IN')} / mo</td>
                      <td className="py-3 font-medium text-slate-600">
                        {l.paidMonths} of {l.tenureMonths} mos ({Math.round(((l.paidMonths || 0) / l.tenureMonths) * 100)}%)
                      </td>
                      <td className="py-3 font-mono text-emerald-700 font-bold">₹{l.totalPaid?.toLocaleString('en-IN')}</td>
                      <td className="py-3 font-mono font-black text-rose-700">₹{l.balanceAmount?.toLocaleString('en-IN')}</td>
                      <td className="py-3 text-right pr-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            l.status === 'active'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : l.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {loansList.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No active loans found. Click "Issue Loan / Advance" to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        /* Employee Personal Payslips & Earnings Breakdown */
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
            <h3 className="text-base font-black text-primaryText mb-1">
              Salary Structure for {currentUser.name} ({currentUser.employeeCode})
            </h3>
            <p className="text-xs text-secondaryText mb-5">
              Designation: {currentUser.designation} • Department: {currentUser.department}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Basic Pay (50%)</span>
                <p className="text-lg font-mono font-black text-[#111318] mt-1">₹30,000</p>
                <span className="text-[10px] text-slate-500">PF Eligible Base</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Diwali Bonus Cut</span>
                <p className="text-lg font-mono font-black text-amber-600 mt-1">
                  -₹{myDiwaliRecord ? myDiwaliRecord.monthlyDeduction?.toLocaleString('en-IN') : '2,499'}
                </p>
                <span className="text-[10px] text-amber-700 font-medium">Accumulating in Festive Fund</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Active Loan EMI Cut</span>
                <p className="text-lg font-mono font-black text-purple-600 mt-1">
                  -₹{myLatestPayslip?.loanEmi ? myLatestPayslip.loanEmi.toLocaleString('en-IN') : '5,000'}
                </p>
                <span className="text-[10px] text-purple-700 font-medium">Auto Loan Recovery</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/60">
                <span className="text-[10px] font-bold text-emerald-800 uppercase">Net Monthly Take-Home</span>
                <p className="text-lg font-mono font-black text-emerald-700 mt-1">
                  ₹{myLatestPayslip ? myLatestPayslip.netSalary?.toLocaleString('en-IN') : '48,701'}
                </p>
                <span className="text-[10px] text-emerald-600 font-medium">Direct Bank Transfer</span>
              </div>
            </div>
          </div>

          {/* Payslip Download List */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-primaryText">My Monthly Payslips</h3>
                <p className="text-xs text-secondaryText">Certified salary slips with digitally signed breakdowns</p>
              </div>
              <Badge variant="success">Certified Slips</Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Pay Period</th>
                    <th className="pb-3">Gross Salary</th>
                    <th className="pb-3">Basic Pay</th>
                    <th className="pb-3">Loan EMI</th>
                    <th className="pb-3">Diwali Cut</th>
                    <th className="pb-3">Total Deductions</th>
                    <th className="pb-3">Net Disbursed</th>
                    <th className="pb-3 text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslipsList.map((slip) => (
                    <tr key={slip.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-2 font-bold text-[#111318]">
                        {slip.month}
                      </td>
                      <td className="py-3.5 font-mono text-primaryText">₹{slip.grossSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-secondaryText">₹{slip.basicSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-purple-700 font-bold">
                        {slip.loanEmi > 0 ? `-₹${slip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
                      </td>
                      <td className="py-3.5 font-mono text-amber-700 font-bold">
                        -₹{(slip.diwaliBonusDeduction || 2499).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 font-mono text-rose-600 font-medium">
                        -₹{(slip.totalDeductions || slip.pf + slip.pt + slip.loanEmi + (slip.diwaliBonusDeduction || 2499)).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 font-mono font-black text-emerald-700">
                        ₹{slip.netSalary?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 text-right pr-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                          icon={<Eye className="w-3.5 h-3.5" />}
                          className="text-[11px] py-1 px-2.5"
                        >
                          View Slip
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Apply / Issue Loan */}
      {showApplyLoanModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-primaryText flex items-center gap-2">
                <Coins className="w-5 h-5 text-purple-600" />
                <span>Issue Employee Loan / Advance</span>
              </h3>
              <button
                onClick={() => setShowApplyLoanModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApplyLoan} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Employee</label>
                <select
                  value={loanForm.employeeId}
                  onChange={(e) => setLoanForm({ ...loanForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none"
                  required
                >
                  <option value="">-- Choose Employee --</option>
                  {payslipsList.map((p) => (
                    <option key={p.employeeId} value={p.employeeId}>
                      {p.employeeName} ({p.employeeCode} - {p.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Loan / Advance Type</label>
                <select
                  value={loanForm.loanType}
                  onChange={(e) => setLoanForm({ ...loanForm, loanType: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none"
                >
                  <option value="festival_advance">Festival / Diwali Advance</option>
                  <option value="personal">Personal Loan</option>
                  <option value="emergency">Emergency Advance</option>
                  <option value="medical">Medical Assistance</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Principal Amount (₹)</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={loanForm.amount}
                    onChange={(e) => setLoanForm({ ...loanForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tenure (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={loanForm.tenureMonths}
                    onChange={(e) => setLoanForm({ ...loanForm, tenureMonths: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none font-bold"
                    required
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-purple-50 text-purple-900 border border-purple-200 flex justify-between items-center">
                <span>Calculated Monthly EMI:</span>
                <strong className="font-mono text-sm font-black">
                  ₹{Math.round(loanForm.amount / (loanForm.tenureMonths || 1)).toLocaleString('en-IN')} / mo
                </strong>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Notes</label>
                <textarea
                  value={loanForm.reason}
                  onChange={(e) => setLoanForm({ ...loanForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none h-16"
                  placeholder="Reason for advance..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyLoanModal(false)}
                  className="px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold"
                >
                  Approve & Issue Loan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
