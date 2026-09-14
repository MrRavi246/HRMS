import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  CheckSquare,
  Clock,
  CalendarCheck,
  CreditCard,
  ArrowUpRight,
  Plus,
  Check,
  X,
  AlertCircle,
  TrendingUp,
  MapPin,
  ChevronDown,
  Briefcase,
  Layers,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useTasksQuery, useLeaveRequestsQuery } from '../../hooks/useHRMSQueries';

export const DeptManagerDashboard: React.FC = () => {
  const {
    currentUser,
    tasks,
    leaveRequests,
    approveLeaveRequest,
    rejectLeaveRequest,
    toggleTaskCompletion,
    updateTaskReviewStatus,
    setModalState,
    showToast,
    setActiveTab,
  } = useHRMS();

  const { data: dbTasks = [] } = useTasksQuery();

  // Squad Team Members
  const squadMembers = [
    {
      id: 'sq-1',
      name: 'Ronak Rajeshbhai Chavda',
      role: 'SR EXECUTIVE (ACCOUNT)',
      status: 'In Office',
      location: 'Head Office, Desk 102',
      checkIn: '09:28 AM',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 'sq-2',
      name: 'Niraj Yadav',
      role: 'OFFICE EXECUTIVE (DISPATCH)',
      status: 'In Office',
      location: 'Indore Branch, Desk 204',
      checkIn: '09:15 AM',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 'sq-3',
      name: 'Jayeshkumar Premajibhai Chaudhari',
      role: 'MANAGER (QC_QA)',
      status: 'In Office',
      location: 'Head Office, QC Lab 1',
      checkIn: '09:30 AM',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 'sq-4',
      name: 'Riddhi Yogesh Puranik',
      role: 'EXECUTIVE (HR _ADMIN)',
      status: 'In Office',
      location: 'Head Office, HR Wing',
      checkIn: '09:25 AM',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 'sq-5',
      name: 'Aakash Sabhavath',
      role: 'Assistant Manager (SALES)',
      status: 'In Office',
      location: 'Bangaluru Branch',
      checkIn: '09:35 AM',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
  ];

  const pendingSquadLeaves = leaveRequests.filter((l) => l.status === 'pending_manager' || l.status === 'pending');

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10 select-none">
      {/* ======================================================== */}
      {/* 1. TOP ROW: DEPT SQUAD HERO + SQUAD ATTENDANCE SUMMARY   */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Lime Dept Squad Hero Banner */}
        <div
          className="lg:col-span-8 rounded-[32px] p-7 sm:p-8 relative overflow-hidden shadow-sm flex flex-col justify-between text-[#111214] min-h-[250px]"
          style={{
            background: 'linear-gradient(135deg, #B7F544 0%, #99E622 50%, #5EC228 100%)',
          }}
        >
          <div className="absolute right-0 bottom-0 pointer-events-none opacity-20">
            <svg width="250" height="200" viewBox="0 0 250 200" fill="none">
              <polygon points="50,180 150,20 250,180" stroke="#111214" strokeWidth="14" fill="none" />
            </svg>
          </div>

          <div className="z-10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-widest bg-[#111214] text-white px-3 py-1 rounded-full shadow-xs">
                Department Manager Cockpit
              </span>
              <span className="text-xs font-bold text-[#111214]/80 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-800 animate-pulse" />
                Squad Sprint Cycle Active
              </span>
            </div>

            <div className="mt-4">
              <h1 className="text-3xl sm:text-4xl font-black text-[#111214] tracking-tight">
                Engineering Squad & Deliverables
              </h1>
              <p className="text-xs font-semibold text-[#111214]/80 mt-1 max-w-xl leading-relaxed">
                18 Direct Reports • 16 Present in Office • 1 Remote • 85% Sprint Milestone Velocity • ₹1.45 Cr Budget.
              </p>
            </div>
          </div>

          {/* Action Pills inside Hero */}
          <div className="flex flex-wrap items-center gap-3 mt-6 z-10">
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              className="py-3 px-5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-black text-xs flex items-center gap-2 shadow-md transition-all active:scale-[0.98]"
            >
              <span>+ Assign Team Deliverable</span>
              <ArrowUpRight className="w-4 h-4 text-[#A3E635]" />
            </button>

            <button
              onClick={() => setActiveTab('tasks')}
              className="py-3 px-5 rounded-full bg-white hover:bg-slate-50 text-[#111214] font-black text-xs flex items-center gap-2 shadow-sm transition-all active:scale-[0.98]"
            >
              <span>View Sprint Task Board</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            <button
              onClick={() => setActiveTab('leaves')}
              className="py-3 px-5 rounded-full bg-white/40 hover:bg-white/60 text-[#111214] font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <span>Approve {pendingSquadLeaves.length} Squad Requests</span>
            </button>
          </div>
        </div>

        {/* Squad Attendance Live Status */}
        <div className="lg:col-span-4 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#A3E635]/20 text-[#2E5E0B] flex items-center justify-center font-bold">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#111318]">My Squad Roster</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">18 Engineers & Leads</p>
              </div>
            </div>
            <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2.5 py-1 rounded-full">
              94.4% Active
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 my-4 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">In Office</span>
              <p className="text-2xl font-black text-emerald-600 mt-0.5">16</p>
              <span className="text-[9px] text-slate-500">Floor 4 HQ</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">Remote WFH</span>
              <p className="text-2xl font-black text-[#111318] mt-0.5">1</p>
              <span className="text-[9px] text-slate-500">Approved</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">On Leave</span>
              <p className="text-2xl font-black text-amber-600 mt-0.5">1</p>
              <span className="text-[9px] text-slate-500">Monthly Leave</span>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('attendance')}
            className="w-full py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#111318] transition-colors"
          >
            Check Squad Attendance Logs ↗
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. SQUAD LIVE ROSTER + TEAM DELIVERABLES BOARD          */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Squad Member Status (Col span 5) */}
        <div className="lg:col-span-5 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-slate-100 text-[#111214] flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318]">Today's Squad Activity</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Punch-In Timestamps</p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-400">Direct Reports</span>
            </div>

            <div className="space-y-3">
              {squadMembers.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 hover:bg-slate-100/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-white shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111318] truncate">{member.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{member.role}</p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-3 h-3 text-[#65A30D]" />
                        {member.location}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                        member.status === 'In Office'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : member.status === 'Remote WFH'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {member.status}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-400 block mt-1">
                      {member.checkIn}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">18 Engineers Reporting</span>
            <button
              onClick={() => setActiveTab('employees')}
              className="text-[#111318] hover:underline"
            >
              Squad Directory ↗
            </button>
          </div>
        </div>

        {/* Squad Deliverables & Sprint Tasks (Col span 7) */}
        <div className="lg:col-span-7 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-[#A3E635]/20 text-[#2E5E0B] flex items-center justify-center font-bold">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318]">Active Sprint Deliverables</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Milestones & Task Progress</p>
                </div>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="text-[11px] font-black py-1.5 px-3 rounded-full bg-[#111214] text-white hover:bg-slate-800 transition-colors flex items-center gap-1"
              >
                <Plus className="w-3 h-3 text-[#A3E635]" /> Delegate Task
              </button>
            </div>

            <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
              {tasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100/60 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                          t.priority === 'urgent'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : t.priority === 'high'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {t.priority}
                      </span>
                      <h4 className="text-xs font-bold text-[#111318]">{t.title}</h4>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">Due {t.dueDate}</span>
                  </div>

                  <p className="text-[11px] text-slate-500 mb-2.5 leading-relaxed">{t.description}</p>

                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-medium">
                        Assignee: <strong className="text-slate-700">{t.assignedTo}</strong>
                      </span>
                      <span className="text-[10px] text-slate-400">•</span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {t.subtasks.filter((s) => s.done).length}/{t.subtasks.length} Subtasks
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleTaskCompletion(t.id)}
                        className={`text-[10px] font-black px-2.5 py-1 rounded-full transition-colors ${
                          t.completed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {t.completed ? '✓ Completed' : 'Mark Done'}
                      </button>

                      {t.taskType === 'review_request' && (
                        <button
                          onClick={() => {
                            updateTaskReviewStatus(t.id, 'approved');
                            showToast(`Deliverable "${t.title}" approved!`);
                          }}
                          className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#A3E635] text-[#111214] hover:bg-[#84CC16]"
                        >
                          Sign-Off ↗
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mt-3 overflow-hidden">
                    <div
                      className="h-full bg-[#111214] rounded-full transition-all"
                      style={{ width: `${t.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">85% Sprint Completion</span>
            <button
              onClick={() => setActiveTab('tasks')}
              className="text-[#111318] hover:underline"
            >
              Open Full Kanban Board ↗
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. BOTTOM ROW: SQUAD APPROVALS & BUDGET UTILIZATION      */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Pending Squad Leave & Regularization Approvals */}
        <div className="bg-white rounded-[32px] border border-[#E8EAEF] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#65A30D]" />
                <h3 className="text-sm font-black text-[#111318]">Squad Approval Queue</h3>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#111214] text-white">
                {pendingSquadLeaves.length} Requests
              </span>
            </div>

            <div className="space-y-2.5">
              {pendingSquadLeaves.length > 0 ? (
                pendingSquadLeaves.map((l) => (
                  <div key={l.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-[#111318] truncate">{l.employeeName}</p>
                      <p className="text-[10px] text-slate-500 truncate">{l.type} • {l.days} Day(s) • "{l.reason}"</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => approveLeaveRequest(l.id)}
                        className="w-7 h-7 rounded-lg bg-[#111214] hover:bg-slate-800 text-[#A3E635] flex items-center justify-center"
                        title="Approve"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>
                      <button
                        onClick={() => rejectLeaveRequest(l.id)}
                        className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                        title="Reject"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                  No pending squad leave requests.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Squad Budget Allocation */}
        <div className="bg-white rounded-[32px] border border-[#E8EAEF] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#111318]" />
                <h3 className="text-sm font-black text-[#111318]">Department Budget & Claims</h3>
              </div>
              <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                On Track
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 mb-3">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-600">Q3 Squad Operational Budget</span>
                <span className="text-[#111318]">₹1.45 Crores</span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#111214] rounded-full" style={{ width: '68%' }} />
              </div>
              <div className="flex justify-between text-[10px] font-bold text-slate-400 mt-1">
                <span>Spent: ₹98.6 Lakhs (68%)</span>
                <span>Remaining: ₹46.4 Lakhs</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-bold p-2 text-slate-600">
              <span>Pending Squad Reimbursements: <strong>₹24,500</strong></span>
              <button
                onClick={() => setActiveTab('expenses')}
                className="text-[#111318] hover:underline"
              >
                Review Claims ↗
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeptManagerDashboard;
