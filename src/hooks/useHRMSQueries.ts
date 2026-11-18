import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getISTDateString } from '../utils/istDate';
import {
  employeeService,
  adminService,
  attendanceService,
  leaveService,
  payrollService,
  expenseService,
  taskService,
  eventService,
  faceService,
  dashboardService,
  attendancePermissionService,
  reportsService,
  recruitmentService,
  letterService,
} from '../services/api';

// ==================== EMPLOYEES ====================
export const useEmployeesQuery = (
  filters?: {
    department?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['employees', filters],
    queryFn: async () => {
      const res = await employeeService.getEmployees(filters);
      return res.data;
    },
    enabled,
    staleTime: 60 * 1000,
  });
};

export const useEmployeeDetailQuery = (id: string) => {
  return useQuery({
    queryKey: ['employee', id],
    queryFn: async () => {
      const res = await employeeService.getEmployeeById(id);
      return res.data;
    },
    enabled: !!id,
  });
};

// ==================== ADMIN & ORG ====================
export const useAdminUsersQuery = () => {
  return useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await adminService.getUsers();
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useDepartmentsQuery = () => {
  return useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await adminService.getDepartments();
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
};

export const useOrgHierarchyQuery = () => {
  return useQuery({
    queryKey: ['org-hierarchy'],
    queryFn: async () => {
      const res = await adminService.getOrgHierarchy();
      return res.data;
    },
    staleTime: 10 * 60 * 1000,
  });
};

export const useAuditLogsQuery = () => {
  return useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const res = await adminService.getAuditLogs();
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useCreateUserMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminService.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
};

export const useToggleUserStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminService.toggleUserStatus(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
};

// ==================== ATTENDANCE ====================
export const useAttendanceQuery = (filters?: {
  month?: string | number;
  year?: number;
  startDate?: string;
  endDate?: string;
  employeeId?: string;
  department?: string;
  status?: string;
  search?: string;
  take?: number;
  regularizationStatus?: string;
}) => {
  return useQuery({
    queryKey: ['attendance', filters],
    queryFn: async () => {
      const res = await attendanceService.getAttendance(filters);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useMonthlyAttendanceSummaryQuery = (filters?: {
  month?: string | number;
  year?: number;
  department?: string;
  employeeId?: string;
  search?: string;
}) => {
  return useQuery({
    queryKey: ['monthly-attendance-summary', filters],
    queryFn: async () => {
      const res = await attendanceService.getMonthlySummary(filters);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useAttendanceStatsQuery = (istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['attendance-stats', dateKey],
    queryFn: async () => {
      const res = await attendanceService.getStats();
      return res.data;
    },
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: () => (typeof document !== 'undefined' && !document.hidden ? 60 * 1000 : false),
  });
};

export const useTodayAttendanceQuery = (employeeId?: string, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['today-attendance', employeeId ?? 'all', dateKey],
    queryFn: async () => {
      const res = await attendanceService.getToday(employeeId);
      return res.data;
    },
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: () => (typeof document !== 'undefined' && !document.hidden ? 60 * 1000 : false),
  });
};

export const useMissedPunchOutsQuery = (filters?: {
  startDate?: string;
  endDate?: string;
  department?: string;
  employeeId?: string;
}) => {
  return useQuery({
    queryKey: ['missed-punch-outs', filters],
    queryFn: async () => {
      const res = await attendanceService.getMissedPunchOuts(filters);
      return res.data || [];
    },
    staleTime: 30 * 1000,
  });
};

export const usePunchMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, location, employeeId }: { type: 'in' | 'out'; location?: string; employeeId?: string }) =>
      attendanceService.punch(type, location, employeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['today-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
    },
  });
};

export const useRegularizeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: attendanceService.regularize,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['today-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
    },
  });
};

export const useUpdateRegularizationMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'rejected' }) =>
      attendanceService.updateRegularization(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['today-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};

// ==================== LEAVES ====================
export const useLeaveBalancesQuery = () => {
  return useQuery({
    queryKey: ['leave-balances'],
    queryFn: async () => {
      const res = await leaveService.getBalances();
      return res.data;
    },
    staleTime: 2 * 60 * 1000,
  });
};

export const useLeaveRequestsQuery = (
  filters?: {
    employeeId?: string;
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['leave-requests', filters],
    queryFn: async () => {
      const res = await leaveService.getRequests(filters);
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
  });
};

export const useApplyLeaveMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveService.apply,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
    },
  });
};

export const usePendingApprovalsQuery = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['pending-approvals'],
    queryFn: async () => {
      const res = await leaveService.getPendingApprovals();
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
  });
};

export const useLeaveTimelineQuery = (leaveId?: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: ['leave-timeline', leaveId],
    queryFn: async () => {
      if (!leaveId) return null;
      const res = await leaveService.getTimeline(leaveId);
      return res.data;
    },
    enabled: Boolean(leaveId) && enabled,
    staleTime: 15 * 1000,
  });
};

export const useSubstituteCandidatesQuery = (
  params?: { startDate?: string; endDate?: string; session?: string },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['substitute-candidates', params],
    queryFn: async () => {
      if (!params?.startDate || !params?.endDate) return [];
      const res = await leaveService.getCandidates({
        startDate: params.startDate,
        endDate: params.endDate,
        session: params.session,
      });
      return res.data;
    },
    enabled: Boolean(params?.startDate && params?.endDate) && enabled,
    staleTime: 60 * 1000,
  });
};

// ==================== PAYROLL ====================
export const usePayslipsQuery = (
  filters?: {
    employeeId?: string;
    month?: string;
    year?: number;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['payslips', filters],
    queryFn: async () => {
      const res = await payrollService.getPayslips(filters);
      return res.data;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
};

// ==================== EXPENSES ====================
export const useExpenseClaimsQuery = (
  filters?: {
    status?: string;
    category?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['expenses', filters],
    queryFn: async () => {
      const res = await expenseService.getClaims(filters);
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
  });
};

export const useSubmitExpenseMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: expenseService.submit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
    },
  });
};

export const useUpdateExpenseStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' | 'paid' }) => {
      return await expenseService.updateStatus(id, status);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};

// ==================== TASKS ====================
export const useTasksQuery = (
  filters?: {
    status?: string;
    priority?: string;
    department?: string;
    assignedToMe?: boolean;
    search?: string;
    employeeId?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['tasks', filters],
    queryFn: async () => {
      const res = await taskService.getTasks(filters);
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
  });
};

export const useCreateTaskMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: taskService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

export const useToggleTaskMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => taskService.toggle(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

export const useDeleteTaskMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => taskService.delete(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

export const useBulkDeleteTasksMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskIds: string[]) => taskService.bulkDelete(taskIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
};

// ==================== EVENTS & CELEBRATIONS ====================
export const useEventsQuery = (params?: { eventType?: string; status?: string; search?: string }) => {
  return useQuery({
    queryKey: ['events', params],
    queryFn: async () => {
      const res = await eventService.getEvents(params);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useCelebrationsSummaryQuery = (params?: { days?: number; department?: string; branch?: string }) => {
  return useQuery({
    queryKey: ['celebrations-summary', params],
    queryFn: async () => {
      const res = await eventService.getCelebrationsSummary(params);
      return res.data;
    },
    staleTime: 60 * 1000,
  });
};

export const useAchievementsQuery = (params?: { category?: string }) => {
  return useQuery({
    queryKey: ['achievements', params],
    queryFn: async () => {
      const res = await eventService.getAchievements(params);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

// ==================== FACE KIOSK BIOMETRICS ====================
export const useFaceSummaryQuery = () => {
  return useQuery({
    queryKey: ['face-kiosk-summary'],
    queryFn: async () => {
      const res = await faceService.getSummary();
      return res.data;
    },
    staleTime: 15 * 1000,
  });
};

export const useFaceEmployeesQuery = (params?: { search?: string; take?: number }) => {
  return useQuery({
    queryKey: ['face-kiosk-employees', params],
    queryFn: async () => {
      const res = await faceService.getEmployees(params);
      return res.data;
    },
    staleTime: 15 * 1000,
  });
};

export const useFaceEnrolledQuery = () => {
  return useQuery({
    queryKey: ['face-kiosk-enrolled'],
    queryFn: async () => {
      const res = await faceService.getEnrolled();
      return res.data;
    },
    staleTime: 15 * 1000,
  });
};

// ==================== DASHBOARD AGGREGATION ====================
// Company-wide overview for Super Admin / HR Manager / Admin dashboards.
export const useDashboardOverviewQuery = (enabled: boolean = true, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['dashboard-overview', dateKey],
    queryFn: async () => {
      const res = await dashboardService.getOverview();
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: () => (typeof document !== 'undefined' && !document.hidden ? 60 * 1000 : false),
  });
};

/** High-speed KPI stats query (<20ms) for instant first paint */
export const useDashboardOverviewStatsQuery = (enabled: boolean = true, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['dashboard-overview-stats', dateKey],
    queryFn: async () => {
      const res = await dashboardService.getOverviewStats();
      return res.data;
    },
    enabled,
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });
};

/** Overview charts (attendance trend + recruitment funnel) */
export const useDashboardOverviewChartsQuery = (enabled: boolean = true, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['dashboard-overview-charts', dateKey],
    queryFn: async () => {
      const res = await dashboardService.getOverviewCharts();
      return res.data;
    },
    enabled,
    staleTime: 60 * 1000,
  });
};

/** Department & branch breakdown */
export const useDashboardOverviewDepartmentsQuery = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['dashboard-overview-departments'],
    queryFn: async () => {
      const res = await dashboardService.getOverviewDepartments();
      return res.data;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
};

/** Recent activity, new joiners, upcoming events (background stream) */
export const useDashboardOverviewActivityQuery = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['dashboard-overview-activity'],
    queryFn: async () => {
      const res = await dashboardService.getOverviewActivity();
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
  });
};

// Department / team scoped overview for the Department Manager dashboard.
export const useManagerDashboardQuery = (department?: string, enabled: boolean = true, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['dashboard-manager', department ?? null, dateKey],
    queryFn: async () => {
      const res = await dashboardService.getManagerOverview(department);
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: () => (typeof document !== 'undefined' && !document.hidden ? 60 * 1000 : false),
  });
};

// Self-scoped overview for the Employee dashboard.
export const useEmployeeDashboardQuery = (enabled: boolean = true, istDate?: string) => {
  const dateKey = istDate || getISTDateString();
  return useQuery({
    queryKey: ['dashboard-me', dateKey],
    queryFn: async () => {
      const res = await dashboardService.getMyOverview();
      return res.data;
    },
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    refetchInterval: () => (typeof document !== 'undefined' && !document.hidden ? 60 * 1000 : false),
  });
};

// ==================== ATTENDANCE PERMISSIONS (EARLY GOING & LATE COMING 1HR) ====================
export const usePermissionBalanceQuery = (month?: number, year?: number) => {
  return useQuery({
    queryKey: ['attendance-permission-balance', month, year],
    queryFn: async () => {
      return await attendancePermissionService.getMyBalance(month, year);
    },
    staleTime: 30 * 1000,
  });
};

export const useAttendancePermissionsQuery = (filters?: {
  employeeId?: string;
  month?: number;
  year?: number;
  status?: string;
  type?: string;
  scope?: string;
  subordinates?: boolean;
}) => {
  return useQuery({
    queryKey: ['attendance-permissions', filters],
    queryFn: async () => {
      return await attendancePermissionService.list(filters);
    },
    staleTime: 30 * 1000,
  });
};

export const useApplyPermissionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      type: 'late_coming' | 'early_going';
      date: string;
      durationMinutes?: number;
      expectedTime?: string;
      reason: string;
    }) => {
      return await attendancePermissionService.apply(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-permission-balance'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
};

export const useUpdatePermissionStatusMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
      rejectionReason,
      action,
      remarks,
    }: {
      id: string;
      status: 'approved' | 'rejected' | 'pending_hr' | string;
      rejectionReason?: string;
      action?: string;
      remarks?: string;
    }) => {
      return await attendancePermissionService.updateStatus(id, status, rejectionReason, action, remarks);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-permission-balance'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};

// ==================== REPORTS ====================
export const useReportCatalogQuery = () => {
  return useQuery({
    queryKey: ['reports', 'catalog'],
    queryFn: async () => {
      const res = await reportsService.getCatalog();
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
};

export const useReportDataQuery = (reportKey: string | null, filters: Record<string, any>) => {
  return useQuery({
    queryKey: ['reports', 'data', reportKey, filters],
    queryFn: async () => {
      if (!reportKey) return null;
      const res = await reportsService.getReportData(reportKey, filters);
      return res.data;
    },
    enabled: !!reportKey,
    staleTime: 30 * 1000,
  });
};

// ==================== RECRUITMENT & TALENT POOL ====================
export const useCandidatesQuery = (filters?: Record<string, any>) => {
  return useQuery({
    queryKey: ['recruitment-candidates', filters],
    queryFn: async () => {
      const res = await recruitmentService.getCandidates(filters);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useJobOpeningsQuery = () => {
  return useQuery({
    queryKey: ['job-openings'],
    queryFn: async () => {
      const res = await recruitmentService.getJobs();
      return res.data;
    },
    staleTime: 60 * 1000,
  });
};

export const useUpdateCandidateMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      return await recruitmentService.updateCandidate(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-candidates'] });
    },
  });
};

export const useArchiveCandidateMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isArchived }: { id: string; isArchived?: boolean }) => {
      return await recruitmentService.archiveCandidate(id, isArchived);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-candidates'] });
    },
  });
};

export const useCreateJobMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      return await recruitmentService.createJob(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-openings'] });
    },
  });
};

export const useUpdateJobMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      return await recruitmentService.updateJob(id, payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['job-openings'] });
      queryClient.invalidateQueries({ queryKey: ['job-matches', variables.id] });
    },
  });
};

export const useJobMatchesQuery = (jobId?: string | null, params?: Record<string, any>) => {
  return useQuery({
    queryKey: ['job-matches', jobId, params],
    queryFn: async () => {
      if (!jobId) return null;
      const res = await recruitmentService.getJobMatches(jobId, params);
      return res.data;
    },
    enabled: !!jobId,
    staleTime: 30 * 1000,
  });
};

export const useJobApplicationsQuery = (
  jobId?: string | null,
  params?: { stage?: string; callStatus?: string }
) => {
  return useQuery({
    queryKey: ['job-applications', jobId, params],
    queryFn: async () => {
      if (!jobId) return [];
      const res = await recruitmentService.getJobApplications(jobId, params);
      return res.data || [];
    },
    enabled: !!jobId,
    staleTime: 15 * 1000,
  });
};

export const useCandidateActivitiesQuery = (candidateId?: string | null) => {
  return useQuery({
    queryKey: ['candidate-activities', candidateId],
    queryFn: async () => {
      if (!candidateId) return null;
      const res = await recruitmentService.getCandidateActivities(candidateId);
      return res.data;
    },
    enabled: !!candidateId,
    staleTime: 20 * 1000,
  });
};

export const useShortlistCandidatesMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ jobId, candidateIds }: { jobId: string; candidateIds: string[] }) => {
      return await recruitmentService.shortlistCandidates(jobId, candidateIds);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['job-applications', variables.jobId] });
      queryClient.invalidateQueries({ queryKey: ['job-matches', variables.jobId] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-candidates'] });
    },
  });
};

export const useUpdateApplicationCallMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      jobId,
      data,
    }: {
      applicationId: string;
      jobId?: string;
      data: { callStatus: string; calledAt?: string; notes?: string };
    }) => {
      return await recruitmentService.updateApplicationCall(applicationId, data);
    },
    onSuccess: (_, variables) => {
      if (variables.jobId) {
        queryClient.invalidateQueries({ queryKey: ['job-applications', variables.jobId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      }
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useUpdateApplicationStageMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      jobId,
      data,
    }: {
      applicationId: string;
      jobId?: string;
      data: { stage: string; rejectionReason?: string; notes?: string };
    }) => {
      return await recruitmentService.updateApplicationStage(applicationId, data);
    },
    onSuccess: (_, variables) => {
      if (variables.jobId) {
        queryClient.invalidateQueries({ queryKey: ['job-applications', variables.jobId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      }
      queryClient.invalidateQueries({ queryKey: ['recruitment-candidates'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

// ==================== Phase 3: Interviews & Decisions ====================

export const useMyInterviewsQuery = () => {
  return useQuery({
    queryKey: ['my-interviews'],
    queryFn: async () => {
      const res = await recruitmentService.getMyInterviews();
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useInterviewsQuery = (filters?: {
  startDate?: string;
  endDate?: string;
  status?: string;
  jobId?: string;
  interviewerId?: string;
}) => {
  return useQuery({
    queryKey: ['interviews', filters],
    queryFn: async () => {
      const res = await recruitmentService.getInterviews(filters);
      return res.data || [];
    },
    staleTime: 20 * 1000,
  });
};

export const useInterviewDetailQuery = (interviewId?: string | null) => {
  return useQuery({
    queryKey: ['interview-detail', interviewId],
    queryFn: async () => {
      if (!interviewId) return null;
      const res = await recruitmentService.getInterviewById(interviewId);
      return res.data;
    },
    enabled: !!interviewId,
    staleTime: 15 * 1000,
  });
};

export const useScheduleInterviewMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ applicationId, data }: { applicationId: string; data: any }) => {
      return await recruitmentService.scheduleInterview(applicationId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useRescheduleInterviewMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ interviewId, data }: { interviewId: string; data: any }) => {
      return await recruitmentService.rescheduleInterview(interviewId, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['interview-detail', variables.interviewId] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useCancelInterviewMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ interviewId, reason }: { interviewId: string; reason?: string }) => {
      return await recruitmentService.cancelInterview(interviewId, reason);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['interview-detail', variables.interviewId] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useSubmitInterviewFeedbackMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ interviewId, data }: { interviewId: string; data: any }) => {
      return await recruitmentService.submitInterviewFeedback(interviewId, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['interview-detail', variables.interviewId] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useSubmitApplicationDecisionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      data,
    }: {
      applicationId: string;
      data: { decision: 'selected' | 'rejected'; remarks?: string };
    }) => {
      return await recruitmentService.submitApplicationDecision(applicationId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['interviews'] });
      queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useRecordOfferDecisionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      data,
    }: {
      applicationId: string;
      data: { decision: 'offer_accepted' | 'offer_declined'; reason?: string };
    }) => {
      return await recruitmentService.recordOfferDecision(applicationId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['candidates'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
    },
  });
};

export const useCompleteHiringMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      data,
    }: {
      applicationId: string;
      data: any;
    }) => {
      return await recruitmentService.completeHiring(applicationId, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] });
      queryClient.invalidateQueries({ queryKey: ['candidates'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['probation-employees'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
    },
  });
};

// ==================== LETTERS & DOCUMENTS ====================
export const useLetterPrefillQuery = (
  params: {
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
    applicationId?: string;
    employeeId?: string;
  },
  enabled = true
) => {
  return useQuery({
    queryKey: ['letter-prefill', params],
    queryFn: async () => {
      const res = await letterService.getPrefill(params);
      return res.data;
    },
    enabled: enabled && !!params.type && (!!params.applicationId || !!params.employeeId),
    staleTime: 0, // Always get freshest prefill
  });
};

export const useGenerateLetterMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      type: 'offer' | 'appointment' | 'confirmation' | 'termination';
      applicationId?: string;
      employeeId?: string;
      fields: Record<string, any>;
    }) => {
      return await letterService.generateLetter(payload);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['letters'] });
      if (variables.applicationId) {
        queryClient.invalidateQueries({ queryKey: ['job-applications'] });
        queryClient.invalidateQueries({ queryKey: ['candidate-activities'] });
      }
      if (variables.employeeId) {
        queryClient.invalidateQueries({ queryKey: ['employee', variables.employeeId] });
      }
    },
  });
};

export const useLettersQuery = (params?: {
  applicationId?: string;
  employeeId?: string;
  type?: string;
}) => {
  return useQuery({
    queryKey: ['letters', params],
    queryFn: async () => {
      const res = await letterService.getLetters(params);
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

// ==================== PROBATION TRACKING ====================
export const useProbationEmployeesQuery = () => {
  return useQuery({
    queryKey: ['probation-employees'],
    queryFn: async () => {
      const res = await employeeService.getProbationEmployees();
      return res.data;
    },
    staleTime: 60 * 1000,
  });
};

export const useConfirmEmployeeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: { effectiveDate?: string; remarks?: string; changes?: any };
    }) => {
      return await employeeService.confirmEmployee(id, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['probation-employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
    },
  });
};

export const useExtendProbationMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: { months: number; reason: string };
    }) => {
      return await employeeService.extendProbation(id, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['probation-employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee', variables.id] });
    },
  });
};

