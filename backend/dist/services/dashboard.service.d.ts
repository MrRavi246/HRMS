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
export declare class DashboardService {
    static formatINR(amount: number): string;
    /** Short Indian notation: crore / lakh / thousand (e.g. ₹1.84 crore). */
    static formatINRShort(amount: number): string;
    static monthStart(date?: Date): Date;
    static getAttendanceTrend(companyId: string, days?: number, employeeIds?: string[]): Promise<{
        date: string;
        label: string;
        present: number;
        late: number;
        absent: number;
        onLeave: number;
        onTimePct: number;
    }[]>;
    static getLatestPayrollRun(companyId: string): Promise<{
        month: string;
        year: number;
        period: string;
        headcount: number;
        totalCtc: number;
        totalCtcFormatted: string;
        totalGross: number;
        totalGrossFormatted: string;
        totalNet: number;
        totalNetFormatted: string;
        totalDeductions: number;
        totalDeductionsFormatted: string;
        deductions: {
            employerPf: number;
            employerPfFormatted: string;
            employeePf: number;
            employeePfFormatted: string;
            diwaliBonus: number;
            diwaliBonusFormatted: string;
            pt: number;
            ptFormatted: string;
            otherDeductions: number;
            otherDeductionsFormatted: string;
            total: number;
            totalFormatted: string;
        };
        status: string;
        source: "payslips";
    } | {
        month: null;
        year: null;
        period: string;
        headcount: number;
        totalCtc: number;
        totalCtcFormatted: string;
        totalGross: number;
        totalGrossFormatted: string;
        totalNet: number;
        totalNetFormatted: string;
        totalDeductions: number;
        totalDeductionsFormatted: string;
        deductions: {
            employerPf: number;
            employerPfFormatted: string;
            employeePf: number;
            employeePfFormatted: string;
            diwaliBonus: number;
            diwaliBonusFormatted: string;
            pt: number;
            ptFormatted: string;
            otherDeductions: number;
            otherDeductionsFormatted: string;
            total: number;
            totalFormatted: string;
        };
        status: string;
        source: "projected";
    }>;
    static getDepartmentBreakdown(companyId: string): Promise<{
        total: number;
        list: {
            id: string;
            name: string;
            code: string;
            hod: string;
            hodDesignation: string;
            membersCount: number;
            pct: number;
            status: string;
        }[];
    }>;
    /** Critical KPI Stats (Workforce, Headcount, Leaves, Tasks, DAR, Approvals, Payroll) — Fast <20ms */
    static getOverviewStats(companyId: string): Promise<{
        generatedAt: string;
        workforce: import("../utils/attendanceResolver.js").AttendanceSnapshot;
        headcount: {
            total: number;
            active: number;
            onLeave: number;
            probation: number;
            byStatus: Record<string, number>;
        };
        leaves: {
            pending: number;
            approved: number;
            rejected: number;
            total: number;
        };
        payroll: {
            month: string;
            year: number;
            period: string;
            headcount: number;
            totalCtc: number;
            totalCtcFormatted: string;
            totalGross: number;
            totalGrossFormatted: string;
            totalNet: number;
            totalNetFormatted: string;
            totalDeductions: number;
            totalDeductionsFormatted: string;
            deductions: {
                employerPf: number;
                employerPfFormatted: string;
                employeePf: number;
                employeePfFormatted: string;
                diwaliBonus: number;
                diwaliBonusFormatted: string;
                pt: number;
                ptFormatted: string;
                otherDeductions: number;
                otherDeductionsFormatted: string;
                total: number;
                totalFormatted: string;
            };
            status: string;
            source: "payslips";
        } | {
            month: null;
            year: null;
            period: string;
            headcount: number;
            totalCtc: number;
            totalCtcFormatted: string;
            totalGross: number;
            totalGrossFormatted: string;
            totalNet: number;
            totalNetFormatted: string;
            totalDeductions: number;
            totalDeductionsFormatted: string;
            deductions: {
                employerPf: number;
                employerPfFormatted: string;
                employeePf: number;
                employeePfFormatted: string;
                diwaliBonus: number;
                diwaliBonusFormatted: string;
                pt: number;
                ptFormatted: string;
                otherDeductions: number;
                otherDeductionsFormatted: string;
                total: number;
                totalFormatted: string;
            };
            status: string;
            source: "projected";
        };
        recruitment: {
            openings: number;
        };
        assets: {
            total: number;
            inUse: number;
            available: number;
            underRepair: number;
        };
        expenses: {
            pending: number;
            pendingAmount: number;
            pendingAmountFormatted: string;
        };
        tasks: {
            total: number;
            todo: number;
            inProgress: number;
            underReview: number;
            completed: number;
        };
        dar: {
            pendingReview: number;
            submittedToday: number;
            expectedToday: number;
            notSubmitted: number;
            late: number;
            rejected: number;
            reviewed: number;
            complianceRate: number;
            latestSubmissions: {
                id: string;
                employeeId: string;
                employeeName: string;
                employeeCode: string;
                department: string;
                avatar: string | null;
                time: string | null;
                status: string;
                totalHoursWorked: number;
            }[];
            trend: {
                date: string;
                submitted: number;
                complianceRate: number;
            }[];
        };
        attendanceOps: {
            pendingRegularizations: number;
        };
    }>;
    /** Overview Charts (Attendance Trend + Recruitment Funnel) */
    static getOverviewCharts(companyId: string): Promise<{
        attendanceTrend: {
            date: string;
            label: string;
            present: number;
            late: number;
            absent: number;
            onLeave: number;
            onTimePct: number;
        }[];
        recruitment: {
            totalCandidates: number;
            funnel: {
                stage: string;
                count: number;
            }[];
        };
    }>;
    /** Department & Branch Breakdown */
    static getOverviewDepartments(companyId: string): Promise<{
        departments: {
            total: number;
            list: {
                id: string;
                name: string;
                code: string;
                hod: string;
                hodDesignation: string;
                membersCount: number;
                pct: number;
                status: string;
            }[];
        };
        branches: {
            count: number;
            online: number;
            list: {
                id: string;
                name: string;
                code: string;
                city: string | null;
                status: string;
                employeeCount: number;
            }[];
        };
    }>;
    /** Recent Activity, Events, and New Joiners (Non-blocking background feed) */
    static getOverviewActivity(companyId: string): Promise<{
        newJoiners: {
            thisMonth: number;
            list: {
                id: string;
                employeeCode: string;
                name: string;
                avatar: string | null;
                department: string;
                designation: string;
                branch: string;
                joiningDate: Date;
            }[];
        };
        events: {
            upcoming: {
                id: string;
                title: string;
                type: string;
                date: Date;
                venue: string | null;
            }[];
        };
        audit: {
            recent: {
                id: string;
                event: string;
                at: Date;
                by: string;
            }[];
        };
    }>;
    static getCompanyOverview(companyId: string): Promise<{
        generatedAt: string;
        scope: string;
        workforce: import("../utils/attendanceResolver.js").AttendanceSnapshot;
        headcount: {
            total: number;
            active: number;
            onLeave: number;
            probation: number;
            byStatus: Record<string, number>;
        };
        departments: {
            total: number;
            list: {
                id: string;
                name: string;
                code: string;
                hod: string;
                hodDesignation: string;
                membersCount: number;
                pct: number;
                status: string;
            }[];
        };
        branches: {
            count: number;
            online: number;
            list: {
                id: string;
                name: string;
                code: string;
                city: string | null;
                status: string;
                employeeCount: number;
            }[];
        };
        newJoiners: {
            thisMonth: number;
            list: {
                id: string;
                employeeCode: string;
                name: string;
                avatar: string | null;
                department: string;
                designation: string;
                branch: string;
                joiningDate: Date;
            }[];
        };
        leaves: {
            pending: number;
            approved: number;
            rejected: number;
            total: number;
        };
        payroll: {
            month: string;
            year: number;
            period: string;
            headcount: number;
            totalCtc: number;
            totalCtcFormatted: string;
            totalGross: number;
            totalGrossFormatted: string;
            totalNet: number;
            totalNetFormatted: string;
            totalDeductions: number;
            totalDeductionsFormatted: string;
            deductions: {
                employerPf: number;
                employerPfFormatted: string;
                employeePf: number;
                employeePfFormatted: string;
                diwaliBonus: number;
                diwaliBonusFormatted: string;
                pt: number;
                ptFormatted: string;
                otherDeductions: number;
                otherDeductionsFormatted: string;
                total: number;
                totalFormatted: string;
            };
            status: string;
            source: "payslips";
        } | {
            month: null;
            year: null;
            period: string;
            headcount: number;
            totalCtc: number;
            totalCtcFormatted: string;
            totalGross: number;
            totalGrossFormatted: string;
            totalNet: number;
            totalNetFormatted: string;
            totalDeductions: number;
            totalDeductionsFormatted: string;
            deductions: {
                employerPf: number;
                employerPfFormatted: string;
                employeePf: number;
                employeePfFormatted: string;
                diwaliBonus: number;
                diwaliBonusFormatted: string;
                pt: number;
                ptFormatted: string;
                otherDeductions: number;
                otherDeductionsFormatted: string;
                total: number;
                totalFormatted: string;
            };
            status: string;
            source: "projected";
        };
        attendanceTrend: {
            date: string;
            label: string;
            present: number;
            late: number;
            absent: number;
            onLeave: number;
            onTimePct: number;
        }[];
        recruitment: {
            openings: number;
            totalCandidates: number;
            funnel: {
                stage: string;
                count: number;
            }[];
        };
        assets: {
            total: number;
            inUse: number;
            available: number;
            underRepair: number;
        };
        expenses: {
            pending: number;
            pendingAmount: number;
            pendingAmountFormatted: string;
        };
        tasks: {
            total: number;
            todo: number;
            inProgress: number;
            underReview: number;
            completed: number;
        };
        dar: {
            pendingReview: number;
            submittedToday: number;
            expectedToday: number;
            notSubmitted: number;
            late: number;
            rejected: number;
            reviewed: number;
            complianceRate: number;
            latestSubmissions: {
                id: string;
                employeeId: string;
                employeeName: string;
                employeeCode: string;
                department: string;
                avatar: string | null;
                time: string | null;
                status: string;
                totalHoursWorked: number;
            }[];
            trend: {
                date: string;
                submitted: number;
                complianceRate: number;
            }[];
        };
        attendanceOps: {
            pendingRegularizations: number;
        };
        events: {
            upcoming: {
                id: string;
                title: string;
                type: string;
                date: Date;
                venue: string | null;
            }[];
        };
        audit: {
            recent: {
                id: string;
                event: string;
                at: Date;
                by: string;
            }[];
        };
    }>;
    static getManagerOverview(companyId: string, managerEmployeeId?: string, department?: string): Promise<{
        generatedAt: string;
        scope: string;
        department: string | null;
        workforce: import("../utils/attendanceResolver.js").AttendanceSnapshot;
        team: {
            size: number;
            expected: number;
            present: number;
            late: number;
            halfDay: number;
            onLeave: number;
            outdoorDuty: number;
            holiday: number;
            weeklyOff: number;
            notPunched: {
                yetToStart: number;
                pastShiftStart: number;
            };
            absent: number;
            asOf: string;
            snapshot: import("../utils/attendanceResolver.js").AttendanceSnapshot;
            members: {
                id: string;
                employeeCode: string;
                name: string;
                avatar: string | null;
                designation: string;
                department: string;
                status: import("../utils/attendanceResolver.js").ResolvedAttendanceStatus;
                punchIn: string | null;
                punchOut: string | null;
                workingHours: string;
                workedOnOffDay: boolean;
            }[];
        };
        approvals: {
            pendingLeaves: number;
            pendingPermissions: number;
            pendingDar: number;
            pendingExpenses: number;
            pendingExpensesAmount: number;
        };
        permissions: {
            pendingCount: number;
            latestRequests: {
                id: string;
                employeeId: string;
                employeeName: string;
                employeeCode: string;
                department: string;
                avatar: string | null;
                type: string;
                date: string;
                durationMinutes: number;
                expectedTime: string | null;
                reason: string;
                status: string;
                createdAt: string | null;
            }[];
        };
        dar: {
            pendingReview: number;
            submittedToday: number;
            expectedToday: number;
            notSubmitted: number;
            latestSubmissions: {
                id: string;
                employeeId: string;
                employeeName: string;
                employeeCode: string;
                department: string;
                avatar: string | null;
                time: string | null;
                status: string;
                totalHoursWorked: number;
            }[];
        };
        tasks: {
            pending: number;
        };
        attendanceTrend: {
            date: string;
            label: string;
            present: number;
            late: number;
            absent: number;
            onLeave: number;
            onTimePct: number;
        }[];
    }>;
    static getEmployeeOverview(companyId: string, employeeId: string): Promise<{
        generatedAt: string;
        scope: string;
        attendance: {
            currentMonthName: string;
            payType: string;
            dailyWageRate: number | null;
            wageMissing: boolean;
            dailyWageBreakdown: import("../utils/workerPolicy.js").DailyWageBreakdown;
            totalMonthDays: number;
            daysInMonth: number;
            daysElapsed: number;
            daysPresent: number;
            lateDays: number;
            halfDays: number;
            totalWorkingDays: number;
            weeklyOffDays: number;
            leaveDays: number;
            offDays: number;
            absentDays: number;
            payableDays: number;
            paidDays: number;
            workingHoursThisMonth: number;
            pendingRegularizations: number;
            liveAccruedDays: number;
            liveAccruedGross: number;
            liveAccruedNet: number;
            shift: any;
            attendanceLogs: {
                id: string;
                date: string;
                punchIn: string;
                punchOut: string;
                workingHours: string;
                status: string;
                location: string;
                regularizationStatus: string;
                regularizationReason: string | null;
            }[];
            salary: {
                payType: string;
                dailyWageRate: number | null;
                wageMissing: boolean;
                grossSalary: number;
                basicSalary: number;
                hra: number;
                conveyance: number;
                specialAllowance: number;
                dailyWage: number;
                payableDays: number;
                paidDays: number;
                unpaidDays: number;
                lopDeduction: number;
                earnedGross: number;
                pfDeduction: number;
                employerPfDeduction: number;
                esicDeduction: number;
                employerEsicDeduction: number;
                ptDeduction: number;
                tdsMonthly: number;
                diwaliBonusDeduction: number;
                otherDeductions: number;
                totalDeductions: number;
                netSalary: number;
                liveAccruedDays: number;
                liveAccruedGross: number;
                liveAccruedNet: number;
                bankName: any;
                accountNumber: string | null;
                ifscCode: any;
                currency: string;
                currencySymbol: string;
            };
        } | {
            currentMonthName: string;
            totalMonthDays: number;
            daysInMonth: number;
            daysElapsed: number;
            daysPresent: number;
            lateDays: number;
            halfDays: number;
            totalWorkingDays: number;
            weeklyOffDays: number;
            leaveDays: number;
            offDays: number;
            absentDays: number;
            payableDays: number;
            workingHoursThisMonth: number;
            pendingRegularizations: number;
            liveAccruedDays: number;
            liveAccruedGross: number;
            liveAccruedNet: number;
            shift: any;
            attendanceLogs: {
                id: string;
                date: string;
                punchIn: string;
                punchOut: string;
                workingHours: string;
                status: string;
                location: string;
                regularizationStatus: string;
                regularizationReason: string | null;
            }[];
            salary: {
                grossSalary: any;
                basicSalary: any;
                hra: any;
                conveyance: any;
                specialAllowance: any;
                dailyWage: number;
                payableDays: number;
                unpaidDays: number;
                lopDeduction: number;
                earnedGross: number;
                pfDeduction: number;
                employerPfDeduction: number;
                esicDeduction: number;
                employerEsicDeduction: number;
                ptDeduction: number;
                tdsMonthly: any;
                diwaliBonusDeduction: number;
                otherDeductions: any;
                totalDeductions: any;
                netSalary: number;
                liveAccruedDays: number;
                liveAccruedGross: number;
                liveAccruedNet: number;
                bankName: any;
                accountNumber: string | null;
                ifscCode: any;
                currency: string;
                currencySymbol: string;
                payType?: undefined;
                dailyWageRate?: undefined;
                wageMissing?: undefined;
                paidDays?: undefined;
            };
            payType?: undefined;
            dailyWageRate?: undefined;
            wageMissing?: undefined;
            dailyWageBreakdown?: undefined;
            paidDays?: undefined;
        } | null;
        leaveBalances: {
            type: string;
            name: string;
            pending: number;
            allocated: number;
            used: number;
            remaining: number;
        }[];
        leaves: {
            pending: number;
        };
        teamApprovals: {
            isReportingManager: boolean;
            directReportCount: number;
            pendingLeaves: number;
            pendingPermissions: number;
        };
        payslip: {
            month: string;
            year: number;
            netSalary: number;
            netSalaryFormatted: string;
            grossSalary: number;
            status: string;
        } | null;
        tasks: {
            total: number;
            todo: number;
            inProgress: number;
            underReview: number;
            completed: number;
        };
        attendanceTrend: {
            date: string;
            label: string;
            present: number;
            late: number;
            absent: number;
            onLeave: number;
            onTimePct: number;
        }[];
        expenses: {
            total: number;
            totalAmount: number;
        };
        assets: {
            assigned: number;
        };
        dar: {
            submittedToday: boolean;
            status: string;
            todayReport: {
                status: string;
                id: string;
                rejectionReason: string | null;
                submittedAt: Date;
                totalHoursWorked: number;
                revisionCount: number;
            } | null;
        };
    }>;
}
