import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
} from '../services/api';

// ==================== EMPLOYEES ====================
export const useEmployeesQuery = (filters?: { department?: string; status?: string; search?: string }) => {
  return useQuery({
    queryKey: ['employees', filters],
    queryFn: async () => {
      const res = await employeeService.getEmployees(filters);
      return res.data;
    },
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

export const useAttendanceStatsQuery = () => {
  return useQuery({
    queryKey: ['attendance-stats'],
    queryFn: async () => {
      const res = await attendanceService.getStats();
      return res.data;
    },
    staleTime: 30 * 1000,
  });
};

export const useTodayAttendanceQuery = (employeeId?: string) => {
  return useQuery({
    queryKey: ['today-attendance', employeeId],
    queryFn: async () => {
      const res = await attendanceService.getToday(employeeId);
      return res.data;
    },
    staleTime: 15 * 1000,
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

export const useLeaveRequestsQuery = () => {
  return useQuery({
    queryKey: ['leave-requests'],
    queryFn: async () => {
      const res = await leaveService.getRequests();
      return res.data;
    },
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
    },
  });
};

// ==================== PAYROLL ====================
export const usePayslipsQuery = (filters?: { employeeId?: string; month?: string; year?: number; status?: string }) => {
  return useQuery({
    queryKey: ['payslips', filters],
    queryFn: async () => {
      const res = await payrollService.getPayslips(filters);
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
};

// ==================== EXPENSES ====================
export const useExpenseClaimsQuery = () => {
  return useQuery({
    queryKey: ['expenses'],
    queryFn: async () => {
      const res = await expenseService.getClaims();
      return res.data;
    },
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

// ==================== TASKS ====================
export const useTasksQuery = () => {
  return useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await taskService.getTasks();
      return res.data;
    },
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
export const useDashboardOverviewQuery = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: async () => {
      const res = await dashboardService.getOverview();
      return res.data;
    },
    enabled,
    staleTime: 60 * 1000,
  });
};

// Department / team scoped overview for the Department Manager dashboard.
export const useManagerDashboardQuery = (department?: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: ['dashboard-manager', department ?? null],
    queryFn: async () => {
      const res = await dashboardService.getManagerOverview(department);
      return res.data;
    },
    enabled,
    staleTime: 60 * 1000,
  });
};

// Self-scoped overview for the Employee dashboard.
export const useEmployeeDashboardQuery = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['dashboard-me'],
    queryFn: async () => {
      const res = await dashboardService.getMyOverview();
      return res.data;
    },
    enabled,
    staleTime: 60 * 1000,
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
    }: {
      id: string;
      status: 'approved' | 'rejected';
      rejectionReason?: string;
    }) => {
      return await attendancePermissionService.updateStatus(id, status, rejectionReason);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-permission-balance'] });
      queryClient.invalidateQueries({ queryKey: ['attendance-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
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
