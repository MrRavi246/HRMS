import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CreditCard,
  Download,
  FileCheck,
  ShieldAlert,
  TrendingUp,
  Percent,
  CheckCircle,
  Search,
  Filter,
  ArrowUpRight,
  DollarSign,
  Building,
  Check,
  FileText,
  Lock,
  Eye,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const PayrollView: React.FC = () => {
  const { payslips, setModalState, activeRole, currentUser, showToast } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');

  const companyPayrollRegister = [
    {
      id: 'pay-101',
      employeeName: 'Aarav Sharma',
      employeeCode: 'EMP-2048',
      department: 'Product & Engineering',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      designation: 'Staff Product Architect',
      ctc: 3200000,
      gross: 266667,
      basic: 133333,
      hra: 66667,
      allowances: 66667,
      deductions: 48500,
      net: 218167,
      bankAccount: 'HDFC Bank •••• 4892',
      status: 'Paid',
    },
    {
      id: 'pay-102',
      employeeName: 'Sneha Patel',
      employeeCode: 'EMP-1024',
      department: 'Human Resources',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      designation: 'Senior HR Business Partner',
      ctc: 2400000,
      gross: 200000,
      basic: 100000,
      hra: 50000,
      allowances: 50000,
      deductions: 36400,
      net: 163600,
      bankAccount: 'ICICI Bank •••• 7712',
      status: 'Paid',
    },
    {
      id: 'pay-103',
      employeeName: 'Rohan Mehra',
      employeeCode: 'EMP-3012',
      department: 'Engineering & Architecture',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      designation: 'Director of Engineering',
      ctc: 2800000,
      gross: 233333,
      basic: 116667,
      hra: 58333,
      allowances: 58333,
      deductions: 42450,
      net: 190883,
      bankAccount: 'Axis Bank •••• 9901',
      status: 'Paid',
    },
    {
      id: 'pay-104',
      employeeName: 'Kamal David',
      employeeCode: 'EMP-4096',
      department: 'Design & Experience',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
      designation: 'Lead Product Designer',
      ctc: 1800000,
      gross: 150000,
      basic: 75000,
      hra: 37500,
      allowances: 37500,
      deductions: 27300,
      net: 122700,
      bankAccount: 'Kotak Bank •••• 3410',
      status: 'Paid',
    },
  ];

  const filteredRegister = companyPayrollRegister.filter((p) => {
    const matchesSearch =
      p.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || p.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header / KPI Section */}
      {isHRorAdmin ? (
        /* HR / Admin Organization Payroll Metrics */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Monthly Payroll"
            value="₹4.82 Cr"
            subtitle="August 2026 disbursement"
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="PF & Statutory Escrow"
            value="₹58.4 Lakhs"
            subtitle="Statutory compliance filed"
            icon={ShieldAlert}
            accentColor="purple"
          />
          <MetricCard
            title="Direct Tax Withheld (TDS)"
            value="₹42.1 Lakhs"
            subtitle="Form 24Q ready for filing"
            icon={Percent}
            accentColor="amber"
          />
          <MetricCard
            title="Payout Execution Date"
            value="31 Aug 2026"
            subtitle="Auto-NEFT via Banking Gateway"
            icon={CheckCircle}
            accentColor="blue"
          />
        </div>
      ) : (
        /* Employee Personal Salary Structure Metrics */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="My Monthly Net Take-Home"
            value="₹1,22,700"
            subtitle="Directly credited to bank"
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="Monthly Gross Salary"
            value="₹1,50,000"
            subtitle="Base + Allowances"
            icon={TrendingUp}
            accentColor="purple"
          />
          <MetricCard
            title="Total Deductions (PF+Tax)"
            value="₹27,300"
            subtitle="Statutory PF, PT & TDS"
            icon={ShieldAlert}
            accentColor="amber"
          />
          <MetricCard
            title="Next Salary Credit Date"
            value="31 Aug 2026"
            subtitle="HDFC / Salary Account"
            icon={CheckCircle}
            accentColor="blue"
          />
        </div>
      )}

      {/* 2. Main Content */}
      {isHRorAdmin ? (
        /* HR Organization Payroll Register */
        <Card>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-base font-extrabold text-primaryText">Enterprise Payroll Register</h3>
              <p className="text-xs text-secondaryText mt-0.5">
                Staff salary components, statutory PF, professional tax, and net disbursements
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
                <option value="Product & Engineering">Product & Engineering</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Engineering & Architecture">Engineering & Architecture</option>
                <option value="Design & Experience">Design & Experience</option>
              </select>

              <button
                onClick={() => showToast('Bank disbursement NEFT TXT file generated successfully.')}
                className="px-3.5 py-1.5 rounded-full bg-[#111214] text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#A3E635]" />
                <span>Export Bank Batch</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-3 pl-2">Employee</th>
                  <th className="pb-3">Department</th>
                  <th className="pb-3">Gross Salary</th>
                  <th className="pb-3">Basic (50%)</th>
                  <th className="pb-3">HRA</th>
                  <th className="pb-3">Deductions</th>
                  <th className="pb-3">Net Payout</th>
                  <th className="pb-3">Bank Account</th>
                  <th className="pb-3 text-right pr-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRegister.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={p.avatar} alt={p.employeeName} className="w-8 h-8 rounded-full object-cover ring-1 ring-white" />
                        <div>
                          <p className="font-bold text-primaryText leading-tight">{p.employeeName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{p.employeeCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 font-medium text-slate-600">{p.department}</td>
                    <td className="py-3.5 font-mono font-bold text-primaryText">₹{p.gross.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-mono text-secondaryText">₹{p.basic.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-mono text-secondaryText">₹{p.hra.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-mono text-rose-600 font-medium">-₹{p.deductions.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-mono font-black text-emerald-700">₹{p.net.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 text-slate-500 font-mono text-[11px]">{p.bankAccount}</td>
                    <td className="py-3.5 text-right pr-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Employee Personal Payslips & Earnings Breakdown */
        <div className="space-y-6">
          {/* Salary Components Breakdown Card */}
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
                <p className="text-lg font-mono font-black text-[#111318] mt-1">₹75,000</p>
                <span className="text-[10px] text-slate-500">Taxable Component</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">House Rent Allowance (HRA)</span>
                <p className="text-lg font-mono font-black text-[#111318] mt-1">₹37,500</p>
                <span className="text-[10px] text-slate-500">Tax Exemption Eligible</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Special Allowances</span>
                <p className="text-lg font-mono font-black text-[#111318] mt-1">₹37,500</p>
                <span className="text-[10px] text-slate-500">Fixed Monthly Payout</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/60">
                <span className="text-[10px] font-bold text-emerald-800 uppercase">Monthly Net Take-Home</span>
                <p className="text-lg font-mono font-black text-emerald-700 mt-1">₹1,22,700</p>
                <span className="text-[10px] text-emerald-600 font-medium">After ₹27.3K statutory deductions</span>
              </div>
            </div>
          </div>

          {/* Payslip Download List */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-primaryText">My Monthly Payslips</h3>
                <p className="text-xs text-secondaryText">Download certified salary slips with digital signature</p>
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
                    <th className="pb-3">HRA</th>
                    <th className="pb-3">Deductions (PF+Tax)</th>
                    <th className="pb-3">Net Disbursed</th>
                    <th className="pb-3">Disbursement Date</th>
                    <th className="pb-3 text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslips.map((slip) => (
                    <tr key={slip.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-2 font-bold text-[#111318]">
                        {slip.month} {slip.year}
                      </td>
                      <td className="py-3.5 font-mono text-primaryText">₹{slip.grossSalary.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-secondaryText">₹{slip.basicSalary.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-secondaryText">₹{slip.hra.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-mono text-rose-600 font-medium">
                        -₹{(slip.pf + slip.pt + slip.tds).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 font-mono font-black text-emerald-700">
                        ₹{slip.netSalary.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 text-slate-500 font-mono">{slip.paidOn}</td>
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
    </div>
  );
};
