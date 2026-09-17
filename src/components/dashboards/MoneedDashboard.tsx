import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Target,
  BarChart2,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  X,
  FileText,
  Info,
  Eye,
  EyeOff,
  Sparkles,
  Check,
  Building2,
  Laptop,
  Clock,
} from 'lucide-react';
import { Button } from '../common/Button';

export const MoneedDashboard: React.FC = () => {
  const {
    currentUser,
    activeRole,
    isCheckedIn,
    handleToggleCheckIn,
    workingSeconds,
    leaveBalances,
    setModalState,
    payslips,
    showToast,
  } = useHRMS();

  const [showBalance, setShowBalance] = useState(true);
  const [activeChartMonth, setActiveChartMonth] = useState('MAR');
  const [goalsOpen, setGoalsOpen] = useState(true);

  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m`;
  };

  const chartData = [
    { month: 'JAN', height1: 40, height2: 30 },
    { month: 'FEB', height1: 55, height2: 35 },
    { month: 'MAR', height1: 85, height2: 45, active: true },
    { month: 'APR', height1: 60, height2: 40 },
    { month: 'MAY', height1: 70, height2: 50 },
    { month: 'JUN', height1: 65, height2: 45 },
  ];

  const transactions = [
    {
      id: 'tx-1',
      name: 'Figma Design Enterprise',
      icon: '🎨',
      amount: '$90.00',
      method: 'Bank Transfer',
      date: '20 Oct 2025',
      status: 'Complete',
      statusType: 'complete',
    },
    {
      id: 'tx-2',
      name: 'Adobe Photoshop Cloud',
      icon: '📐',
      amount: '$32.00',
      method: 'Credit Card',
      date: '19 Oct 2025',
      status: 'Canceled',
      statusType: 'canceled',
    },
    {
      id: 'tx-3',
      name: 'Monthly Salary Disbursement',
      icon: '💼',
      amount: '$4,850.00',
      method: 'Direct Deposit',
      date: '18 Oct 2025',
      status: 'Complete',
      statusType: 'complete',
    },
    {
      id: 'tx-4',
      name: 'Client Travel Reimbursement',
      icon: '✈️',
      amount: '$145.00',
      method: 'Expense Wallet',
      date: '16 Oct 2025',
      status: 'Complete',
      statusType: 'complete',
    },
  ];

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-12">
      {/* ======================================================== */}
      {/* 1. TOP ROW: HERO BALANCE + INCOME + EXPENSE CARDS        */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* HERO CARD (Col span 6) */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-border/80 p-6 lg:p-7 shadow-soft flex flex-col justify-between relative overflow-hidden">
          <div>
            {/* Top row: Icon + Title & Currency / Time Dropdowns */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-brandBlue-600 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-primaryText">My balance</h3>
              </div>

              <div className="flex items-center gap-2">
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100 transition-colors">
                  <span>🇺🇸 USD</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100 transition-colors">
                  <span>ALL TIME</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Big Amount + Pixel Matrix Visual */}
            <div className="flex items-center justify-between mt-2 mb-3">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-primaryText tracking-tight font-sans">
                    {showBalance ? '$50,764.00' : '••••••••••'}
                  </h2>
                  <button
                    onClick={() => setShowBalance(!showBalance)}
                    className="w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-500 transition-colors"
                  >
                    {showBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>

                {/* Subtext growth pill */}
                <div className="flex items-center gap-2 mt-3">
                  <span className="flex items-center gap-1 text-xs font-bold text-brandGreen-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span className="w-4 h-4 rounded-full bg-brandGreen-500 text-white flex items-center justify-center text-[10px]">
                      ↑
                    </span>
                    +12%
                  </span>
                  <span className="text-xs text-secondaryText font-medium">
                    Balance increase, Good progress.
                  </span>
                </div>
              </div>

              {/* 4x4 Modern Color Matrix Blocks (from screenshot) */}
              <div className="hidden sm:grid grid-cols-4 gap-1.5 p-2 shrink-0">
                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandLime-400"></div>

                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-500"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandLime-400"></div>

                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-300"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-600"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-500"></div>

                <div className="w-3.5 h-3.5 rounded-sm bg-brandLime-100"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandLime-400"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-600"></div>
                <div className="w-3.5 h-3.5 rounded-sm bg-brandBlue-700"></div>
              </div>
            </div>
          </div>

          {/* Triple Action Buttons Row */}
          <div className="grid grid-cols-3 gap-2.5 pt-6 mt-4 border-t border-slate-100">
            {/* Primary Action Button (Blue) */}
            <button
              onClick={handleToggleCheckIn}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-brandBlue-600 hover:bg-brandBlue-700 text-white font-bold text-xs transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{isCheckedIn ? 'Clock Out' : '+ Add Money'}</span>
            </button>

            {/* Dark Button */}
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-darkPill hover:bg-slate-800 text-white font-bold text-xs transition-all shadow-sm"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Send Money</span>
            </button>

            {/* Light Gray Button */}
            <button
              onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
              className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-primaryText font-bold text-xs transition-all"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Request Money</span>
            </button>
          </div>
        </div>

        {/* INCOME / PRESENT CARD (Col span 3) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-border/80 p-6 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-brandGreen-500 text-white flex items-center justify-center">
                  <ArrowDown className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-primaryText">Income</h3>
              </div>

              <button className="flex items-center gap-1 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100">
                <span>JUNE 2025</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
            </div>

            <div className="mt-2">
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-extrabold text-primaryText font-sans">$5,000<span className="text-xl">.00</span></h3>
                <span className="text-xs font-bold text-brandGreen-600 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                  ↗ $456
                </span>
              </div>
              <p className="text-xs text-secondaryText mt-2 font-medium">
                Income increased by <strong className="text-brandGreen-600">9.1%</strong> from last month.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-5 mt-4 border-t border-slate-100">
            <div>
              <p className="text-xs text-secondaryText font-medium">Salary</p>
              <p className="text-base font-extrabold text-primaryText mt-0.5">$3,000</p>
            </div>
            <div>
              <p className="text-xs text-secondaryText font-medium">Freelance</p>
              <p className="text-base font-extrabold text-primaryText mt-0.5">$2,000</p>
            </div>
          </div>
        </div>

        {/* EXPENSE / ABSENCE CARD (Col span 3) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-border/80 p-6 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-brandRed-500 text-white flex items-center justify-center">
                  <ArrowUp className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-primaryText">Expense</h3>
              </div>

              <button className="flex items-center gap-1 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100">
                <span>JUNE 2025</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
            </div>

            <div className="mt-2">
              <h3 className="text-3xl font-extrabold text-primaryText font-sans">$4,000<span className="text-xl">.00</span></h3>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="text-xs font-bold text-brandRed-500 bg-rose-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                  ↗ $456
                </span>
                <span className="text-xs text-secondaryText font-medium">vs last month</span>
              </div>
            </div>

            {/* Segmented Progress Bar with Floating Tooltip */}
            <div className="mt-6 space-y-2">
              <div className="relative pt-6">
                {/* Floating $1,300 Badge over Goal segment */}
                <div className="absolute top-0 left-[48%] -translate-x-1/2 bg-brandBlue-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-md shadow-xs">
                  $1,300
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5">
                  <div className="bg-darkPill h-full w-[50%]" />
                  <div className="bg-brandBlue-600 h-full w-[32%]" />
                  <div className="bg-brandLime-400 h-full w-[18%]" />
                </div>
              </div>
              <div className="flex justify-between text-[11px] font-bold text-secondaryText">
                <span>50%</span>
                <span>18%</span>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between text-[11px] text-secondaryText pt-4 border-t border-slate-100">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-darkPill"></span> Education
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-brandBlue-600"></span> Goal
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-brandLime-400"></span> Entertainment
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. MIDDLE ROW: GOALS GAUGE + CASHFLOW CHART + PROMO/KPIS */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT CARD: MY GOALS & RADIAL SPEEDOMETER (Col span 4) */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-border/80 p-6 shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-blue-50 text-brandBlue-600 flex items-center justify-center">
                <Target className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-primaryText">My goals</h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-center text-primaryText"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-center text-primaryText">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Inner Dark Card with Speedometer / Radial Gauge */}
          <div className="bg-cardDark rounded-3xl p-5 text-white shadow-md relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-base font-bold">Swiss Holiday</h4>
              <button
                onClick={() => setGoalsOpen(!goalsOpen)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                {goalsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            {/* Semicircular Radial Gauge Meter */}
            <div className="relative flex flex-col items-center justify-center py-4">
              <svg className="w-48 h-28" viewBox="0 0 190 100">
                {/* Background Arc */}
                <path
                  d="M 20 90 A 75 75 0 0 1 170 90"
                  fill="none"
                  stroke="#26282C"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                {/* Active Electric Blue Progress Arc (~65%) */}
                <path
                  d="M 20 90 A 75 75 0 0 1 140 32"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                {/* White Pinpoint Marker Circle */}
                <circle cx="140" cy="32" r="6" fill="#FFFFFF" />
              </svg>

              {/* Centered Gauge Value */}
              <div className="text-center -mt-6">
                <p className="text-[11px] text-slate-400 font-medium">Target</p>
                <h3 className="text-2xl font-black text-white tracking-tight">$1,224</h3>
                <p className="text-xs text-slate-400 flex items-center justify-center gap-1 mt-0.5 font-medium">
                  / $2000 <Check className="w-3.5 h-3.5 text-brandGreen-500 stroke-[3]" />
                </p>
              </div>
            </div>
          </div>

          {/* Goal Accordion Items below */}
          <div className="space-y-2.5 pt-1">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
              <span className="font-bold text-primaryText">Tesla X Model</span>
              <div className="flex items-center gap-3">
                <span className="font-bold text-secondaryText">12%</span>
                <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="w-[12%] h-full bg-brandRed-500 rounded-full" />
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 cursor-pointer" />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
              <span className="font-bold text-primaryText">iPhone 17 Pro</span>
              <div className="flex items-center gap-3">
                <span className="font-bold text-secondaryText">56%</span>
                <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="w-[56%] h-full bg-brandGreen-500 rounded-full" />
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 cursor-pointer" />
              </div>
            </div>
          </div>
        </div>

        {/* CENTER CARD: CASHFLOW CHART (Col span 5) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-border/80 p-6 shadow-soft flex flex-col justify-between relative">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-blue-50 text-brandBlue-600 flex items-center justify-center">
                  <BarChart2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-primaryText">Cashflow chart</h3>
              </div>

              <div className="flex items-center gap-2">
                <button className="flex items-center gap-1 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100">
                  <span>2025</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                <button className="flex items-center gap-1 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-semibold text-primaryText hover:bg-slate-100">
                  <span>6 MONTH</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-secondaryText font-medium mb-4">Amount (USD)</p>

            {/* Interactive Rounded Bar Chart with Dark Tooltip */}
            <div className="relative pt-12">
              {/* Floating Dark Tooltip on March */}
              <div className="absolute top-0 left-[48%] -translate-x-1/2 bg-cardDark text-white p-3 rounded-2xl shadow-dropdown z-10 text-xs space-y-1 w-36">
                <div className="bg-slate-800 text-[10px] font-bold px-2 py-0.5 rounded-md inline-block text-slate-200 mb-1">
                  Maret 2025
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-brandBlue-500"></span> Income
                  </span>
                  <strong className="font-bold">$3,000</strong>
                </div>
                <div className="flex justify-between items-center text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-brandLime-400"></span> Expense
                  </span>
                  <strong className="font-bold">$1,000</strong>
                </div>
              </div>

              {/* Bars Columns */}
              <div className="grid grid-cols-6 gap-3 items-end h-44 border-b border-dashed border-slate-200 pb-2">
                {chartData.map((d) => (
                  <div
                    key={d.month}
                    onClick={() => setActiveChartMonth(d.month)}
                    className="flex flex-col items-center gap-2 cursor-pointer group"
                  >
                    <div className="w-full max-w-[42px] h-36 bg-slate-100 rounded-2xl flex flex-col justify-end p-1 overflow-hidden transition-all group-hover:bg-slate-200/80">
                      {d.active ? (
                        <>
                          <div
                            className="w-full bg-brandBlue-600 rounded-t-xl"
                            style={{ height: `${d.height1}%` }}
                          />
                          <div
                            className="w-full bg-brandLime-400 rounded-b-xl mt-0.5"
                            style={{ height: `${d.height2}%` }}
                          />
                        </>
                      ) : (
                        <div
                          className="w-full bg-slate-200/80 rounded-xl"
                          style={{ height: `${d.height1}%` }}
                        />
                      )}
                    </div>
                    <span className={`text-[11px] font-bold ${d.active ? 'text-primaryText' : 'text-slate-400'}`}>
                      {d.month}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: PROMO BANNER + MINI KPI CARDS (Col span 3) */}
        <div className="lg:col-span-3 space-y-4 flex flex-col justify-between">
          {/* Promo Feature Card */}
          <div className="bg-gradient-to-br from-slate-50 via-slate-100/60 to-blue-50/40 rounded-3xl border border-border/80 p-5 shadow-soft relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-extrabold bg-brandBlue-600 text-white px-2.5 py-0.5 rounded-full">
                14 day free-trial
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => showToast('CMK Enterprise Pro Plan upgrade request received. Your enterprise manager will contact you.')}
                  className="bg-darkPill text-white text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1 hover:bg-slate-800 transition-colors tap-spring cursor-pointer"
                >
                  Join Pro Plan <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <h4 className="text-base font-extrabold text-primaryText mt-2">Get Premium Feature</h4>
            <p className="text-xs text-secondaryText mt-1">Unlock AI ATS auto-screening and instant payroll runs.</p>
          </div>

          {/* Two Mini KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Mini Card 1 */}
            <div className="bg-white rounded-3xl border border-border/80 p-4 shadow-soft flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-bold text-secondaryText uppercase">Today Received</p>
                <p className="text-lg font-black text-primaryText mt-1 font-sans">$100,89</p>
                <span className="text-[10px] font-bold text-brandRed-500 bg-rose-50 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 mt-1">
                  ↘ 12%
                </span>
              </div>
              <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-100">
                <button className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-primaryText">
                  <X className="w-3 h-3" />
                </button>
                <button className="w-6 h-6 rounded-full bg-darkPill text-white flex items-center justify-center hover:bg-slate-800">
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Mini Card 2: Report */}
            <div
              onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: payslips[0] }))}
              className="bg-white rounded-3xl border border-border/80 p-4 shadow-soft flex flex-col justify-between cursor-pointer hover:border-brandBlue-300 transition-all"
            >
              <div>
                <div className="w-8 h-8 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-700 mb-2">
                  <FileText className="w-4 h-4" />
                </div>
                <p className="text-[10px] font-bold text-secondaryText uppercase">Track & Print Report</p>
                <p className="text-xs font-bold text-primaryText mt-0.5">Financial Report</p>
              </div>
              <div className="flex justify-end pt-2">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
                  <ArrowUpRight className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. BOTTOM ROW: TRANSACTION HISTORY TABLE                 */}
      {/* ======================================================== */}
      <div className="bg-white rounded-3xl border border-border/80 p-6 lg:p-7 shadow-soft space-y-4">
        {/* Table Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50 text-brandBlue-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-primaryText">Transaction histroy</h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search"
                className="w-full bg-slate-50 text-xs pl-9 pr-8 py-2 rounded-full border border-slate-200 outline-none focus:bg-white focus:border-brandBlue-500 transition-all"
              />
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <span className="w-1.5 h-1.5 bg-brandRed-500 rounded-full absolute right-2.5 top-2.5"></span>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                <th className="pb-3 pl-2">NAME</th>
                <th className="pb-3">AMOUNT</th>
                <th className="pb-3">METHOD</th>
                <th className="pb-3">DATE</th>
                <th className="pb-3">STATUS</th>
                <th className="pb-3 text-right pr-2">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-4 pl-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-sm">
                        {tx.icon}
                      </div>
                      <span className="font-bold text-primaryText">{tx.name}</span>
                    </div>
                  </td>
                  <td className="py-4 font-extrabold text-primaryText">{tx.amount}</td>
                  <td className="py-4 font-medium text-slate-600 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-darkPill text-white flex items-center justify-center text-[10px]">
                      🏦
                    </span>
                    {tx.method}
                  </td>
                  <td className="py-4 font-medium text-slate-500">{tx.date}</td>
                  <td className="py-4">
                    <span
                      className={`inline-block px-4 py-1 rounded-full text-xs font-bold text-white ${
                        tx.statusType === 'complete'
                          ? 'bg-brandGreen-500'
                          : 'bg-brandRed-500'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-4 text-right pr-2">
                    <button className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 inline-flex items-center justify-center">
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
