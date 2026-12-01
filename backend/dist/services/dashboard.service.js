import { prisma } from '../config/prisma.js';
import { AttendanceService } from './attendance.service.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
import { computeAttendanceSnapshot, resolveDayStatus, isHolidayForEmployee, } from '../utils/attendanceResolver.js';
/**
 * DashboardService
 * -----------------
 * Server-side aggregation for the role-based dashboards (Super Admin, HR,
 * Department Manager, Employee). Everything the dashboards render as KPIs,
 * donut charts, trend lines and funnels is computed here from live data so the
 * frontend no longer has to rely on hardcoded placeholder numbers.
 *
 * All aggregates are scoped to the caller's company (multi-tenant) and, where
 * relevant, to a department (manager) or a single employee (self view).
 */
export class DashboardService {
    // ---------------------------------------------------------------------------
    // Formatting helpers
    // ---------------------------------------------------------------------------
    static formatINR(amount) {
        return `₹${Math.round(amount || 0).toLocaleString('en-IN')}`;
    }
    /** Short Indian notation: crore / lakh / thousand (e.g. ₹1.84 crore). */
    static formatINRShort(amount) {
        const value = Math.round(amount || 0);
        if (value >= 1e7)
            return `₹${(value / 1e7).toFixed(2)} crore`;
        if (value >= 1e5)
            return `₹${(value / 1e5).toFixed(2)} lakh`;
        if (value >= 1e3)
            return `₹${(value / 1e3).toFixed(1)}k`;
        return `₹${value.toLocaleString('en-IN')}`;
    }
    static monthStart(date = new Date()) {
        return new Date(date.getFullYear(), date.getMonth(), 1);
    }
    // ---------------------------------------------------------------------------
    // Attendance trend (last N days) — powers the on-time % donut and trend charts
    // ---------------------------------------------------------------------------
    static async getAttendanceTrend(companyId, days = 7, employeeIds) {
        const today = AttendanceService.getISTDate();
        const start = new Date(today);
        start.setDate(start.getDate() - (days - 1));
        const where = { companyId, date: { gte: start, lte: today } };
        if (employeeIds && employeeIds.length > 0) {
            where.employeeId = { in: employeeIds };
        }
        else {
            where.employee = {
                status: { notIn: ['terminated', 'resigned'] },
            };
        }
        const records = await prisma.attendance.findMany({
            where,
            select: { date: true, status: true, punchIn: true },
        });
        const buckets = new Map();
        for (let i = 0; i < days; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            const key = d.toISOString().slice(0, 10);
            buckets.set(key, { present: 0, late: 0, absent: 0, onLeave: 0, total: 0 });
        }
        for (const rec of records) {
            const key = new Date(rec.date).toISOString().slice(0, 10);
            const b = buckets.get(key);
            if (!b)
                continue;
            b.total++;
            let status = rec.status;
            const hasPunch = Boolean(rec.punchIn && rec.punchIn.trim() !== '' && rec.punchIn !== '—' && rec.punchIn !== '--:--');
            if (hasPunch && (status === 'absent' || status === 'not_punched' || !status)) {
                status = 'present';
            }
            if (status === 'present')
                b.present++;
            else if (status === 'late')
                b.late++;
            else if (status === 'half_day')
                b.present += 0.5;
            else if (status === 'on_leave')
                b.onLeave++;
            else if (status === 'weekly_off' || status === 'holiday') {
                /* scheduled off — do not count as attendance denominator noise */
            }
            else
                b.absent++;
        }
        return Array.from(buckets.entries()).map(([date, b]) => {
            const marked = b.present + b.late + b.absent;
            const onTimePct = marked > 0 ? Math.round((b.present / marked) * 100) : 0;
            return {
                date,
                label: new Date(date).toLocaleDateString('en-GB', { weekday: 'short' }),
                present: b.present,
                late: b.late,
                absent: b.absent,
                onLeave: b.onLeave,
                onTimePct,
            };
        });
    }
    // ---------------------------------------------------------------------------
    // Payroll run summary — latest disbursed run (powers "CTC disbursement")
    // ---------------------------------------------------------------------------
    static async getLatestPayrollRun(companyId) {
        const latest = await prisma.payslip.findFirst({
            where: { companyId },
            orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
            select: { month: true, year: true },
        });
        if (latest) {
            const slips = await prisma.payslip.findMany({
                where: { companyId, month: latest.month, year: latest.year },
                select: {
                    grossSalary: true,
                    netSalary: true,
                    pf: true,
                    employerPf: true,
                    diwaliBonusDeduction: true,
                    pt: true,
                    tds: true,
                    loanEmi: true,
                    lopDeduction: true,
                    totalDeductions: true,
                    status: true,
                },
            });
            const totalGross = slips.reduce((s, p) => s + (p.grossSalary || 0), 0);
            const totalEmployerPf = slips.reduce((s, p) => s + (p.employerPf || 0), 0);
            const totalEmployeePf = slips.reduce((s, p) => s + (p.pf || 0), 0);
            const totalDiwaliBonus = slips.reduce((s, p) => s + (p.diwaliBonusDeduction || 0), 0);
            const totalPt = slips.reduce((s, p) => s + (p.pt || 0), 0);
            const totalOtherDeductions = slips.reduce((s, p) => s + (p.tds || 0) + (p.loanEmi || 0) + (p.lopDeduction || 0), 0);
            const totalDeductions = slips.reduce((s, p) => s + (p.totalDeductions || (p.pf + p.pt + p.diwaliBonusDeduction + (p.tds || 0) + (p.loanEmi || 0) + (p.lopDeduction || 0))), 0);
            const totalNet = slips.reduce((s, p) => s + (p.netSalary || 0), 0);
            const totalCtc = totalGross;
            const allPaid = slips.length > 0 && slips.every((p) => p.status === 'paid');
            return {
                month: latest.month,
                year: latest.year,
                period: `${String(latest.month).split(' ')[0].slice(0, 3)} run · ${latest.month}`,
                headcount: slips.length,
                totalCtc,
                totalCtcFormatted: this.formatINR(totalCtc),
                totalGross,
                totalGrossFormatted: this.formatINR(totalGross),
                totalNet,
                totalNetFormatted: this.formatINR(totalNet),
                totalDeductions,
                totalDeductionsFormatted: this.formatINR(totalDeductions),
                deductions: {
                    employerPf: totalEmployerPf,
                    employerPfFormatted: this.formatINR(totalEmployerPf),
                    employeePf: totalEmployeePf,
                    employeePfFormatted: this.formatINR(totalEmployeePf),
                    diwaliBonus: totalDiwaliBonus,
                    diwaliBonusFormatted: this.formatINR(totalDiwaliBonus),
                    pt: totalPt,
                    ptFormatted: this.formatINR(totalPt),
                    otherDeductions: totalOtherDeductions,
                    otherDeductionsFormatted: this.formatINR(totalOtherDeductions),
                    total: totalDeductions,
                    totalFormatted: this.formatINR(totalDeductions),
                },
                status: allPaid ? 'Disbursed on schedule' : 'Pending disbursement',
                source: 'payslips',
            };
        }
        // Fallback: no payslips yet — project from salary structures (monthly gross)
        const structures = await prisma.salaryStructure.findMany({
            where: {
                companyId,
                employee: {
                    status: { in: ['active', 'probation', 'on_leave'] },
                },
            },
            select: { grossSalary: true, basicSalary: true, ctc: true, pfApplicable: true, pfValue: true },
        });
        const totalGross = structures.reduce((s, x) => s + (x.grossSalary || (x.ctc || 0) / 12), 0);
        const totalEmployerPf = structures.reduce((s, x) => {
            const basic = x.basicSalary || (x.grossSalary * 0.5) || 0;
            return s + (x.pfApplicable !== false ? Math.round(basic >= 25000 ? 3000 : basic * 0.12) : 0);
        }, 0);
        const totalEmployeePf = structures.reduce((s, x) => {
            const basic = x.basicSalary || (x.grossSalary * 0.5) || 0;
            return s + (x.pfApplicable !== false ? Math.round(basic >= 25000 ? 3000 : basic * 0.12) : 0);
        }, 0);
        const totalDiwaliBonus = structures.reduce((s, x) => {
            const basic = x.basicSalary || (x.grossSalary * 0.5) || 0;
            return s + Math.round(basic * 0.0833);
        }, 0);
        const totalPt = structures.length * 200;
        const totalOtherDeductions = Math.round(totalGross * 0.02);
        const totalDeductions = totalEmployeePf + totalDiwaliBonus + totalPt + totalOtherDeductions;
        const totalNet = Math.max(0, totalGross - totalDeductions);
        const totalCtc = totalGross;
        return {
            month: null,
            year: null,
            period: 'Projected monthly',
            headcount: structures.length,
            totalCtc,
            totalCtcFormatted: this.formatINR(totalCtc),
            totalGross,
            totalGrossFormatted: this.formatINR(totalGross),
            totalNet,
            totalNetFormatted: this.formatINR(totalNet),
            totalDeductions,
            totalDeductionsFormatted: this.formatINR(totalDeductions),
            deductions: {
                employerPf: totalEmployerPf,
                employerPfFormatted: this.formatINR(totalEmployerPf),
                employeePf: totalEmployeePf,
                employeePfFormatted: this.formatINR(totalEmployeePf),
                diwaliBonus: totalDiwaliBonus,
                diwaliBonusFormatted: this.formatINR(totalDiwaliBonus),
                pt: totalPt,
                ptFormatted: this.formatINR(totalPt),
                otherDeductions: totalOtherDeductions,
                otherDeductionsFormatted: this.formatINR(totalOtherDeductions),
                total: totalDeductions,
                totalFormatted: this.formatINR(totalDeductions),
            },
            status: 'Projected from salary structures',
            source: 'projected',
        };
    }
    // ---------------------------------------------------------------------------
    // Department breakdown with live member counts (powers donut + dept cards)
    // ---------------------------------------------------------------------------
    static async getDepartmentBreakdown(companyId) {
        const [departments, grouped] = await Promise.all([
            prisma.department.findMany({
                where: { companyId },
                orderBy: { name: 'asc' },
                select: { id: true, name: true, code: true, hodName: true, hodDesignation: true, status: true },
            }),
            prisma.employee.groupBy({
                by: ['department'],
                where: {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                },
                _count: { _all: true },
            }),
        ]);
        const liveCount = new Map();
        for (const g of grouped)
            liveCount.set((g.department || '').toUpperCase(), g._count._all);
        const total = grouped.reduce((s, g) => s + g._count._all, 0) || 1;
        const list = departments.map((d) => {
            const count = liveCount.get((d.name || '').toUpperCase()) ?? 0;
            return {
                id: d.id,
                name: d.name,
                code: d.code,
                hod: d.hodName || 'Executive Lead',
                hodDesignation: d.hodDesignation || 'Department Head',
                membersCount: count,
                pct: Math.round((count / total) * 100),
                status: d.status,
            };
        });
        // Include departments that exist on employees but not in the departments table
        for (const g of grouped) {
            const name = g.department || 'UNASSIGNED';
            if (!departments.some((d) => (d.name || '').toUpperCase() === name.toUpperCase())) {
                list.push({
                    id: `virtual-${name}`,
                    name,
                    code: name.slice(0, 5).toUpperCase(),
                    hod: 'Executive Lead',
                    hodDesignation: 'Department Head',
                    membersCount: g._count._all,
                    pct: Math.round((g._count._all / total) * 100),
                    status: 'active',
                });
            }
        }
        return { total, list: list.sort((a, b) => b.membersCount - a.membersCount) };
    }
    // ---------------------------------------------------------------------------
    // Modular Company Overview Endpoints (Progressive Loading Support)
    // ---------------------------------------------------------------------------
    /** Critical KPI Stats (Workforce, Headcount, Leaves, Tasks, DAR, Approvals, Payroll) — Fast <20ms */
    static async getOverviewStats(companyId) {
        const today = AttendanceService.getISTDate();
        const past7Days = new Date(today);
        past7Days.setDate(past7Days.getDate() - 6);
        const [workforce, leavesByStatus, payrollRun, jobOpenings, assetsByStatus, expensesPending, tasksByStatus, pendingDar, pendingRegularizations, headcountByStatus, todayDARs, todayLeavesCount, recentDARSubmissions, trendDARs,] = await Promise.all([
            AttendanceService.getStats(companyId),
            prisma.leaveRequest.groupBy({ by: ['status'], where: { companyId }, _count: { _all: true } }),
            this.getLatestPayrollRun(companyId),
            prisma.jobOpening.count({ where: { companyId, status: 'active' } }),
            prisma.asset.groupBy({ by: ['status'], where: { companyId }, _count: { _all: true } }),
            prisma.expenseClaim.aggregate({ where: { companyId, status: 'pending' }, _count: { _all: true }, _sum: { amount: true } }),
            prisma.task.groupBy({ by: ['status'], where: { companyId, isDeleted: false }, _count: { _all: true } }),
            prisma.dailyActivityReport.count({ where: { companyId, status: { in: ['submitted', 'pending', 'late'] } } }),
            prisma.attendance.count({ where: { companyId, regularizationStatus: 'pending' } }),
            prisma.employee.groupBy({
                by: ['status'],
                where: {
                    companyId,
                },
                _count: { _all: true },
            }),
            prisma.dailyActivityReport.findMany({
                where: { companyId, date: today },
                select: { id: true, status: true, totalHoursWorked: true, revisionCount: true },
            }),
            prisma.leaveRequest.count({
                where: {
                    companyId,
                    status: 'approved',
                    startDate: { lte: today },
                    endDate: { gte: today },
                },
            }),
            prisma.dailyActivityReport.findMany({
                where: { companyId, status: { not: 'draft' } },
                orderBy: [{ submittedAt: 'desc' }, { date: 'desc' }],
                take: 8,
                include: {
                    employee: {
                        include: { user: { select: { name: true, avatar: true } } },
                    },
                },
            }),
            prisma.dailyActivityReport.findMany({
                where: { companyId, date: { gte: past7Days, lte: today }, status: { not: 'draft' } },
                select: { date: true, status: true },
            }),
        ]);
        const assetCounts = {};
        for (const a of assetsByStatus)
            assetCounts[a.status] = a._count._all;
        const taskCounts = {};
        for (const t of tasksByStatus)
            taskCounts[t.status] = t._count._all;
        const statusCounts = {};
        for (const s of headcountByStatus)
            statusCounts[s.status] = s._count._all;
        const leaveStatusMap = {};
        for (const lg of leavesByStatus)
            leaveStatusMap[lg.status] = lg._count._all;
        const pendingLeaves = (leaveStatusMap['pending'] || 0) + (leaveStatusMap['pending_manager'] || 0) + (leaveStatusMap['pending_hr'] || 0);
        const approvedLeaves = leaveStatusMap['approved'] || 0;
        const rejectedLeaves = (leaveStatusMap['rejected'] || 0) + (leaveStatusMap['cancelled'] || 0);
        const totalLeaves = pendingLeaves + approvedLeaves + rejectedLeaves;
        const totalActiveCount = (statusCounts['active'] || 0) + (statusCounts['probation'] || 0);
        const expectedToday = Math.max(0, totalActiveCount - todayLeavesCount);
        const nonDraftToday = todayDARs.filter((d) => d.status !== 'draft');
        const submittedToday = nonDraftToday.length;
        const lateToday = nonDraftToday.filter((d) => d.status === 'late').length;
        const rejectedToday = nonDraftToday.filter((d) => d.status === 'rejected').length;
        const reviewedToday = nonDraftToday.filter((d) => d.status === 'reviewed' || d.status === 'approved').length;
        const notSubmittedToday = Math.max(0, expectedToday - submittedToday);
        const complianceRateToday = expectedToday > 0 ? Math.round((submittedToday / expectedToday) * 100) : 0;
        // Trend grouping by day for past 7 days
        const trendMap = new Map();
        for (let i = 0; i < 7; i++) {
            const d = new Date(past7Days);
            d.setDate(d.getDate() + i);
            trendMap.set(d.toISOString().split('T')[0], 0);
        }
        trendDARs.forEach((r) => {
            const k = r.date.toISOString().split('T')[0];
            if (trendMap.has(k)) {
                trendMap.set(k, (trendMap.get(k) || 0) + 1);
            }
        });
        const trend = Array.from(trendMap.entries()).map(([date, count]) => ({
            date,
            submitted: count,
            complianceRate: totalActiveCount > 0 ? Math.round((count / totalActiveCount) * 100) : 0,
        }));
        return {
            generatedAt: new Date().toISOString(),
            workforce,
            headcount: {
                total: (statusCounts['active'] || 0) + (statusCounts['probation'] || 0) + (statusCounts['on_leave'] || 0),
                active: (statusCounts['active'] || 0) + (statusCounts['probation'] || 0) + (statusCounts['on_leave'] || 0),
                onLeave: statusCounts['on_leave'] || 0,
                probation: statusCounts['probation'] || 0,
                byStatus: statusCounts,
            },
            leaves: {
                pending: pendingLeaves,
                approved: approvedLeaves,
                rejected: rejectedLeaves,
                total: totalLeaves,
            },
            payroll: payrollRun,
            recruitment: {
                openings: jobOpenings,
            },
            assets: {
                total: assetsByStatus.reduce((s, a) => s + a._count._all, 0),
                inUse: assetCounts['in_use'] || 0,
                available: assetCounts['available'] || 0,
                underRepair: assetCounts['under_repair'] || 0,
            },
            expenses: {
                pending: expensesPending._count._all,
                pendingAmount: expensesPending._sum.amount || 0,
                pendingAmountFormatted: this.formatINR(expensesPending._sum.amount || 0),
            },
            tasks: {
                total: tasksByStatus.reduce((s, t) => s + t._count._all, 0),
                todo: taskCounts['todo'] || 0,
                inProgress: taskCounts['in_progress'] || 0,
                underReview: taskCounts['under_review'] || 0,
                completed: (taskCounts['completed'] || 0) + (taskCounts['closed'] || 0),
            },
            dar: {
                pendingReview: pendingDar,
                submittedToday,
                expectedToday,
                notSubmitted: notSubmittedToday,
                late: lateToday,
                rejected: rejectedToday,
                reviewed: reviewedToday,
                complianceRate: complianceRateToday,
                latestSubmissions: recentDARSubmissions.map((r) => ({
                    id: r.id,
                    employeeId: r.employeeId,
                    employeeName: r.employee.user.name,
                    employeeCode: r.employee.employeeCode,
                    department: r.employee.department,
                    avatar: sanitizeAvatarUrl(r.employee.user.avatar, r.employeeId),
                    time: r.submittedAt ? r.submittedAt.toISOString() : null,
                    status: r.status,
                    totalHoursWorked: r.totalHoursWorked,
                })),
                trend,
            },
            attendanceOps: { pendingRegularizations },
        };
    }
    /** Overview Charts (Attendance Trend + Recruitment Funnel) */
    static async getOverviewCharts(companyId) {
        const [attendanceTrend, candidatesByStage] = await Promise.all([
            this.getAttendanceTrend(companyId, 7),
            prisma.candidate.groupBy({ by: ['status'], where: { companyId }, _count: { _all: true } }),
        ]);
        const funnelOrder = ['recommended', 'shortlisted', 'in_interview', 'offered', 'rejected'];
        const candidateCounts = {};
        for (const c of candidatesByStage)
            candidateCounts[c.status] = c._count._all;
        const recruitmentFunnel = funnelOrder.map((stage) => ({ stage, count: candidateCounts[stage] || 0 }));
        const totalCandidates = candidatesByStage.reduce((s, c) => s + c._count._all, 0);
        return {
            attendanceTrend,
            recruitment: {
                totalCandidates,
                funnel: recruitmentFunnel,
            },
        };
    }
    /** Department & Branch Breakdown */
    static async getOverviewDepartments(companyId) {
        const [departments, branches] = await Promise.all([
            this.getDepartmentBreakdown(companyId),
            prisma.branch.findMany({
                where: { companyId },
                orderBy: { name: 'asc' },
                select: {
                    id: true,
                    name: true,
                    code: true,
                    city: true,
                    status: true,
                    _count: {
                        select: {
                            employees: {
                                where: {
                                    status: { notIn: ['terminated', 'resigned'] },
                                },
                            },
                        },
                    },
                },
            }),
        ]);
        return {
            departments,
            branches: {
                count: branches.length,
                online: branches.filter((b) => b.status === 'active').length,
                list: branches.map((b) => ({ id: b.id, name: b.name, code: b.code, city: b.city, status: b.status, employeeCount: b._count.employees })),
            },
        };
    }
    /** Recent Activity, Events, and New Joiners (Non-blocking background feed) */
    static async getOverviewActivity(companyId) {
        const monthStart = this.monthStart();
        const [newJoinersThisMonth, upcomingEvents, recentAudit] = await Promise.all([
            prisma.employee.findMany({
                where: {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                    joiningDate: { gte: monthStart },
                },
                orderBy: { joiningDate: 'desc' },
                select: { id: true, employeeCode: true, department: true, designation: true, branch: true, joiningDate: true, user: { select: { name: true, avatar: true } } },
            }),
            prisma.companyEvent.findMany({
                where: { companyId, eventDate: { gte: AttendanceService.getISTDate() }, status: { in: ['upcoming', 'ongoing'] } },
                orderBy: { eventDate: 'asc' },
                take: 5,
                select: { id: true, title: true, eventType: true, eventDate: true, venue: true },
            }),
            prisma.auditLog.findMany({
                where: { companyId },
                orderBy: { createdAt: 'desc' },
                take: 6,
                select: { id: true, event: true, createdAt: true, user: { select: { name: true } } },
            }),
        ]);
        return {
            newJoiners: {
                thisMonth: newJoinersThisMonth.length,
                list: newJoinersThisMonth.map((e) => ({
                    id: e.id,
                    employeeCode: e.employeeCode,
                    name: e.user?.name || 'New Joiner',
                    avatar: sanitizeAvatarUrl(e.user?.avatar, e.id),
                    department: e.department,
                    designation: e.designation,
                    branch: e.branch,
                    joiningDate: e.joiningDate,
                })),
            },
            events: {
                upcoming: upcomingEvents.map((e) => ({ id: e.id, title: e.title, type: e.eventType, date: e.eventDate, venue: e.venue })),
            },
            audit: {
                recent: recentAudit.map((a) => ({ id: a.id, event: a.event, at: a.createdAt, by: a.user?.name || 'System' })),
            },
        };
    }
    // ---------------------------------------------------------------------------
    // Company-wide overview — Super Admin, HR Manager, Admin dashboards
    // ---------------------------------------------------------------------------
    static async getCompanyOverview(companyId) {
        const [stats, charts, depts, activity] = await Promise.all([
            this.getOverviewStats(companyId),
            this.getOverviewCharts(companyId),
            this.getOverviewDepartments(companyId),
            this.getOverviewActivity(companyId),
        ]);
        return {
            generatedAt: stats.generatedAt,
            scope: 'company',
            workforce: stats.workforce,
            headcount: stats.headcount,
            departments: depts.departments,
            branches: depts.branches,
            newJoiners: activity.newJoiners,
            leaves: stats.leaves,
            payroll: stats.payroll,
            attendanceTrend: charts.attendanceTrend,
            recruitment: {
                openings: stats.recruitment.openings,
                totalCandidates: charts.recruitment.totalCandidates,
                funnel: charts.recruitment.funnel,
            },
            assets: stats.assets,
            expenses: stats.expenses,
            tasks: stats.tasks,
            dar: stats.dar,
            attendanceOps: stats.attendanceOps,
            events: activity.events,
            audit: activity.audit,
        };
    }
    // ---------------------------------------------------------------------------
    // Department-manager overview — scoped to the manager's department / reports
    // ---------------------------------------------------------------------------
    // Manager Overview (scoped strictly to direct reporting team: reportingManagerId = managerEmployeeId)
    // ---------------------------------------------------------------------------
    static async getManagerOverview(companyId, managerEmployeeId, department) {
        const today = AttendanceService.getISTDate();
        let managerEmployee = null;
        if (managerEmployeeId) {
            managerEmployee = await prisma.employee.findFirst({
                where: {
                    companyId,
                    OR: [
                        { id: managerEmployeeId },
                        { employeeCode: managerEmployeeId },
                        { id: `emp-cmk-${managerEmployeeId.replace(/^emp-cmk-|^emp-/, '')}` },
                    ],
                },
                include: { user: { select: { name: true } } },
            });
        }
        const orConditions = [];
        if (managerEmployee) {
            const cleanEmpId = managerEmployee.id.replace(/^emp-cmk-|^emp-/, '');
            orConditions.push({ reportingManagerId: managerEmployee.id });
            orConditions.push({ reportingManagerId: cleanEmpId });
            orConditions.push({ reportingManagerId: `emp-cmk-${cleanEmpId}` });
            orConditions.push({ reportingManagerId: `emp-${cleanEmpId}` });
            if (managerEmployee.employeeCode) {
                orConditions.push({ reportingManagerId: managerEmployee.employeeCode });
            }
            if (managerEmployee.user?.name) {
                orConditions.push({ reportingManagerName: managerEmployee.user.name });
                orConditions.push({ reportingManagerName: { contains: managerEmployee.user.name } });
            }
        }
        else if (managerEmployeeId) {
            orConditions.push({ reportingManagerId: managerEmployeeId });
        }
        // Team = strictly direct reports (matching ID, code, or name)
        const team = orConditions.length > 0
            ? await prisma.employee.findMany({
                where: {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                    OR: orConditions,
                },
                include: {
                    user: { select: { name: true, avatar: true } },
                    attendances: { where: { date: today }, take: 1 },
                    salaryStructure: true,
                    lifecycleEvents: true,
                    shiftRel: true,
                    branchRel: true,
                },
            })
            : [];
        const teamIds = team.map((t) => t.id);
        const [teamLeaves, holidays, pendingLeaves, pendingPermissions, teamRecentPermissions, pendingDar, pendingTasks, attendanceTrend, pendingExpenses, teamDarToday, teamRecentDAR, teamApprovedPermissions,] = await Promise.all([
            teamIds.length
                ? prisma.leaveRequest.findMany({
                    where: {
                        companyId,
                        employeeId: { in: teamIds },
                        status: 'approved',
                        startDate: { lte: today },
                        endDate: { gte: today },
                    },
                    select: { id: true, employeeId: true, type: true, reason: true, status: true },
                })
                : [],
            prisma.holiday.findMany({
                where: { companyId, status: 'active', date: today },
            }),
            teamIds.length
                ? prisma.leaveRequest.count({ where: { companyId, employeeId: { in: teamIds }, status: { in: ['pending', 'pending_manager'] } } })
                : 0,
            teamIds.length
                ? prisma.attendancePermission.count({
                    where: { companyId, employeeId: { in: teamIds }, status: { in: ['pending', 'pending_manager'] } },
                })
                : 0,
            teamIds.length
                ? prisma.attendancePermission.findMany({
                    where: { companyId, employeeId: { in: teamIds }, status: { in: ['pending', 'pending_manager'] } },
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    include: { employee: { include: { user: { select: { name: true, avatar: true } } } } },
                })
                : [],
            teamIds.length
                ? prisma.dailyActivityReport.count({ where: { companyId, employeeId: { in: teamIds }, status: { in: ['submitted', 'pending', 'late'] } } })
                : 0,
            teamIds.length
                ? prisma.task.count({ where: { companyId, assignedToId: { in: teamIds }, isDeleted: false, status: { notIn: ['completed', 'closed'] } } })
                : 0,
            this.getAttendanceTrend(companyId, 7, teamIds),
            teamIds.length
                ? prisma.expenseClaim.aggregate({ where: { companyId, employeeId: { in: teamIds }, status: 'pending' }, _count: { _all: true }, _sum: { amount: true } })
                : { _count: { _all: 0 }, _sum: { amount: 0 } },
            teamIds.length
                ? prisma.dailyActivityReport.findMany({
                    where: { companyId, employeeId: { in: teamIds }, date: today },
                    select: { id: true, status: true, totalHoursWorked: true },
                })
                : [],
            teamIds.length
                ? prisma.dailyActivityReport.findMany({
                    where: { companyId, employeeId: { in: teamIds }, status: { not: 'draft' } },
                    orderBy: [{ submittedAt: 'desc' }, { date: 'desc' }],
                    take: 6,
                    include: { employee: { include: { user: { select: { name: true, avatar: true } } } } },
                })
                : [],
            teamIds.length
                ? prisma.attendancePermission.findMany({
                    where: { companyId, employeeId: { in: teamIds }, date: today, status: 'approved' },
                    select: { employeeId: true, type: true, durationMinutes: true, status: true },
                })
                : [],
        ]);
        const teamAttendanceRows = team.flatMap((m) => m.attendances);
        const snapshot = computeAttendanceSnapshot({
            companyId,
            employees: team,
            rowsForDate: teamAttendanceRows,
            leaves: teamLeaves,
            holidays,
            permissions: teamApprovedPermissions,
            nowIst: today,
        });
        const leaveMap = new Map(teamLeaves.map((l) => [l.employeeId, l]));
        const permMap = new Map();
        for (const p of teamApprovedPermissions) {
            const list = permMap.get(p.employeeId) || [];
            list.push(p);
            permMap.set(p.employeeId, list);
        }
        const members = team.map((m) => {
            const att = m.attendances[0] || null;
            const matchedHoliday = holidays.find((h) => isHolidayForEmployee(h, m)) || null;
            const isEmpOff = isWeeklyOffForEmployee(today, m);
            const res = resolveDayStatus({
                employee: m,
                date: today,
                realRow: att,
                approvedLeave: leaveMap.get(m.id) || null,
                holiday: matchedHoliday,
                isWeeklyOff: isEmpOff,
                approvedPermissions: permMap.get(m.id) || [],
                now: today,
            });
            return {
                id: m.id,
                employeeCode: m.employeeCode,
                name: m.user?.name || 'Member',
                avatar: sanitizeAvatarUrl(m.user?.avatar, m.id),
                designation: m.designation,
                department: m.department,
                status: res.status,
                punchIn: res.punchIn,
                punchOut: res.punchOut,
                workingHours: res.workingHours,
                workedOnOffDay: res.workedOnOffDay,
            };
        });
        return {
            generatedAt: new Date().toISOString(),
            scope: 'team',
            department: department || null,
            workforce: snapshot,
            team: {
                size: team.length,
                expected: snapshot.expected,
                present: snapshot.present,
                late: snapshot.late,
                halfDay: snapshot.halfDay,
                onLeave: snapshot.onLeave,
                outdoorDuty: snapshot.outdoorDuty,
                holiday: snapshot.holiday,
                weeklyOff: snapshot.weeklyOff,
                notPunched: snapshot.notPunched,
                absent: snapshot.absentCount,
                asOf: snapshot.asOf,
                snapshot,
                members,
            },
            approvals: {
                pendingLeaves,
                pendingPermissions,
                pendingDar,
                pendingExpenses: pendingExpenses._count._all,
                pendingExpensesAmount: pendingExpenses._sum.amount || 0,
            },
            permissions: {
                pendingCount: pendingPermissions,
                latestRequests: teamRecentPermissions.map((p) => ({
                    id: p.id,
                    employeeId: p.employeeId,
                    employeeName: p.employee?.user?.name || p.employee?.employeeCode,
                    employeeCode: p.employee?.employeeCode,
                    department: p.employee?.department,
                    avatar: sanitizeAvatarUrl(p.employee?.user?.avatar, p.employeeId),
                    type: p.type,
                    date: p.date ? new Date(p.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '',
                    durationMinutes: p.durationMinutes,
                    expectedTime: p.expectedTime,
                    reason: p.reason,
                    status: p.status,
                    createdAt: p.createdAt ? p.createdAt.toISOString() : null,
                })),
            },
            dar: {
                pendingReview: pendingDar,
                submittedToday: teamDarToday.filter((r) => r.status !== 'draft').length,
                expectedToday: Math.max(0, team.length - teamLeaves.length),
                notSubmitted: Math.max(0, team.length - teamLeaves.length - teamDarToday.filter((r) => r.status !== 'draft').length),
                latestSubmissions: teamRecentDAR.map((r) => ({
                    id: r.id,
                    employeeId: r.employeeId,
                    employeeName: r.employee.user.name,
                    employeeCode: r.employee.employeeCode,
                    department: r.employee.department,
                    avatar: sanitizeAvatarUrl(r.employee.user.avatar, r.employeeId),
                    time: r.submittedAt ? r.submittedAt.toISOString() : null,
                    status: r.status,
                    totalHoursWorked: r.totalHoursWorked,
                })),
            },
            tasks: { pending: pendingTasks },
            attendanceTrend,
        };
    }
    // ---------------------------------------------------------------------------
    // Employee self overview
    // ---------------------------------------------------------------------------
    static async getEmployeeOverview(companyId, employeeId) {
        const today = AttendanceService.getISTDate();
        const [myStats, leaveBalances, pendingLeaves, latestPayslip, myTasks, myAttendanceTrend, myExpenses, myAssets, todayDAR] = await Promise.all([
            AttendanceService.getMyStats(companyId, employeeId).catch(() => null),
            prisma.leaveBalance.findMany({
                where: { companyId, employeeId },
                select: { type: true, name: true, allocated: true, used: true, remaining: true, pending: true },
            }),
            prisma.leaveRequest.count({ where: { companyId, employeeId, status: { in: ['pending_manager', 'pending_hr'] } } }),
            prisma.payslip.findFirst({
                where: { companyId, employeeId },
                orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
                select: { month: true, year: true, netSalary: true, grossSalary: true, status: true },
            }),
            prisma.task.groupBy({ by: ['status'], where: { companyId, assignedToId: employeeId, isDeleted: false }, _count: { _all: true } }),
            this.getAttendanceTrend(companyId, 7, [employeeId]),
            prisma.expenseClaim.aggregate({ where: { companyId, employeeId }, _count: { _all: true }, _sum: { amount: true } }),
            prisma.asset.count({ where: { companyId, employeeId } }),
            prisma.dailyActivityReport.findFirst({
                where: { companyId, employeeId, date: today },
                select: {
                    id: true,
                    status: true,
                    submittedAt: true,
                    totalHoursWorked: true,
                    revisionCount: true,
                    rejectionReason: true,
                },
            }),
        ]);
        const taskCounts = {};
        for (const t of myTasks)
            taskCounts[t.status] = t._count._all;
        // Check if this employee is also a reporting manager with direct reports
        const cleanEmpId = employeeId.replace(/^emp-cmk-|^emp-/, '');
        const directReports = await prisma.employee.findMany({
            where: {
                companyId,
                status: { notIn: ['terminated', 'resigned'] },
                OR: [
                    { reportingManagerId: employeeId },
                    { reportingManagerId: cleanEmpId },
                    { reportingManagerId: `emp-cmk-${cleanEmpId}` },
                    { reportingManagerId: `emp-${cleanEmpId}` },
                ],
            },
            select: { id: true },
        });
        const directReportIds = directReports.map((d) => d.id);
        let teamApprovals = {
            isReportingManager: directReportIds.length > 0,
            directReportCount: directReportIds.length,
            pendingLeaves: 0,
            pendingPermissions: 0,
        };
        if (directReportIds.length > 0) {
            const [pendingLeavesTeam, pendingPermissionsTeam] = await Promise.all([
                prisma.leaveRequest.count({
                    where: {
                        companyId,
                        employeeId: { in: directReportIds },
                        status: { in: ['pending', 'pending_manager'] },
                    },
                }),
                prisma.attendancePermission.count({
                    where: {
                        companyId,
                        employeeId: { in: directReportIds },
                        status: { in: ['pending', 'pending_manager'] },
                    },
                }),
            ]);
            teamApprovals.pendingLeaves = pendingLeavesTeam;
            teamApprovals.pendingPermissions = pendingPermissionsTeam;
        }
        return {
            generatedAt: new Date().toISOString(),
            scope: 'self',
            attendance: myStats,
            leaveBalances,
            leaves: { pending: pendingLeaves },
            teamApprovals,
            payslip: latestPayslip
                ? {
                    month: latestPayslip.month,
                    year: latestPayslip.year,
                    netSalary: latestPayslip.netSalary,
                    netSalaryFormatted: this.formatINR(latestPayslip.netSalary),
                    grossSalary: latestPayslip.grossSalary,
                    status: latestPayslip.status,
                }
                : null,
            tasks: {
                total: myTasks.reduce((s, t) => s + t._count._all, 0),
                todo: taskCounts['todo'] || 0,
                inProgress: taskCounts['in_progress'] || 0,
                underReview: taskCounts['under_review'] || 0,
                completed: (taskCounts['completed'] || 0) + (taskCounts['closed'] || 0),
            },
            attendanceTrend: myAttendanceTrend,
            expenses: { total: myExpenses._count._all, totalAmount: myExpenses._sum.amount || 0 },
            assets: { assigned: myAssets },
            dar: {
                submittedToday: !!todayDAR && todayDAR.status !== 'draft',
                status: todayDAR?.status || 'pending',
                todayReport: todayDAR || null,
            },
        };
    }
}
