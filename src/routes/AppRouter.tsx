import React, { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import { useHRMS } from "../context/HRMSContext";

// Dynamic code-split imports to drastically reduce initial bundle size
const AdminDashboard = lazy(() =>
  import("../components/dashboards/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);
const EmployeeDashboard = lazy(() =>
  import("../components/dashboards/EmployeeDashboard").then((m) => ({
    default: m.EmployeeDashboard,
  })),
);
const SuperAdminDashboard = lazy(() =>
  import("../components/dashboards/SuperAdminDashboard").then((m) => ({
    default: m.SuperAdminDashboard,
  })),
);
const HRDashboard = lazy(() =>
  import("../components/dashboards/HRDashboard").then((m) => ({
    default: m.HRDashboard,
  })),
);
const DeptManagerDashboard = lazy(() =>
  import("../components/dashboards/DeptManagerDashboard").then((m) => ({
    default: m.DeptManagerDashboard,
  })),
);
const AttendanceView = lazy(() =>
  import("../components/dashboards/AttendanceView").then((m) => ({
    default: m.AttendanceView,
  })),
);
const LeaveView = lazy(() =>
  import("../components/dashboards/LeaveView").then((m) => ({
    default: m.LeaveView,
  })),
);
const PayrollView = lazy(() =>
  import("../components/dashboards/PayrollView").then((m) => ({
    default: m.PayrollView,
  })),
);
const LoansAdvancesView = lazy(() =>
  import("../components/dashboards/LoansAdvancesView").then((m) => ({
    default: m.LoansAdvancesView,
  })),
);
const MyMasterProfileView = lazy(() =>
  import("../components/dashboards/MyMasterProfileView").then((m) => ({
    default: m.MyMasterProfileView,
  })),
);
const RecruitmentView = lazy(() =>
  import("../components/dashboards/RecruitmentView").then((m) => ({
    default: m.RecruitmentView,
  })),
);
const ExpensesView = lazy(() =>
  import("../components/dashboards/ExpensesView").then((m) => ({
    default: m.ExpensesView,
  })),
);
const AssetsView = lazy(() =>
  import("../components/dashboards/AssetsView").then((m) => ({
    default: m.AssetsView,
  })),
);
const TasksView = lazy(() =>
  import("../components/dashboards/TasksView").then((m) => ({
    default: m.TasksView,
  })),
);
const AdminSuiteView = lazy(() =>
  import("../components/dashboards/AdminSuiteView").then((m) => ({
    default: m.AdminSuiteView,
  })),
);
const SuperAdminSettingsView = lazy(() =>
  import("../components/dashboards/SuperAdminSettingsView").then((m) => ({
    default: m.SuperAdminSettingsView,
  })),
);
const MoneedDashboard = lazy(() =>
  import("../components/dashboards/MoneedDashboard").then((m) => ({
    default: m.MoneedDashboard,
  })),
);
const AIPanel = lazy(() =>
  import("../components/ai/AIPanel").then((m) => ({ default: m.AIPanel })),
);
const EmployeeDetailView = lazy(() =>
  import("../components/dashboards/EmployeeDetailView").then((m) => ({
    default: m.EmployeeDetailView,
  })),
);
const HierarchyView = lazy(() =>
  import("../components/dashboards/HierarchyView").then((m) => ({
    default: m.HierarchyView,
  })),
);
const ShiftManagementView = lazy(() =>
  import("../components/dashboards/ShiftManagementView").then((m) => ({
    default: m.ShiftManagementView,
  })),
);
const EmployerPFView = lazy(() =>
  import("../components/dashboards/EmployerPFView").then((m) => ({
    default: m.EmployerPFView,
  })),
);
const EmployeeMasterTrackerView = lazy(() =>
  import("../components/dashboards/EmployeeMasterTrackerView").then((m) => ({
    default: m.EmployeeMasterTrackerView,
  })),
);
const BranchManagementView = lazy(() =>
  import("../components/dashboards/BranchManagementView").then((m) => ({
    default: m.BranchManagementView,
  })),
);
const DARView = lazy(() =>
  import("../components/dashboards/DARView").then((m) => ({
    default: m.DARView,
  })),
);
const UpcomingEventsView = lazy(() =>
  import("../components/dashboards/UpcomingEventsView").then((m) => ({
    default: m.UpcomingEventsView,
  })),
);
const AttendanceSyncView = lazy(() =>
  import("../components/dashboards/AttendanceSyncView").then((m) => ({
    default: m.AttendanceSyncView,
  })),
);
const FaceAuthView = lazy(() =>
  import("../components/dashboards/FaceAuthView").then((m) => ({
    default: m.FaceAuthView,
  })),
);
const ReportsView = lazy(() =>
  import("../components/dashboards/ReportsView").then((m) => ({
    default: m.ReportsView,
  })),
);
const AuditLogsView = lazy(() =>
  import("../components/dashboards/AuditLogsView").then((m) => ({
    default: m.AuditLogsView,
  })),
);
const DocumentsView = lazy(() =>
  import("../components/dashboards/DocumentsView").then((m) => ({
    default: m.DocumentsView,
  })),
);

import { PageLoader } from "../components/common/Loader";

const ViewLoader: React.FC = () => (
  <PageLoader
    text="Loading workspace..."
    subtext="Synchronizing secure enterprise modules"
  />
);

// Tab to Path mapping
export const TAB_ROUTES: Record<string, string> = {
  overview: "/",
  employees: "/employees",
  attendance: "/attendance",
  leaves: "/leaves",
  payroll: "/payroll",
  loans: "/loans",
  employer_pf: "/employer-pf",
  recruitment: "/recruitment",
  expenses: "/expenses",
  assets: "/assets",
  tasks: "/tasks",
  admin_suite: "/admin",
  branches: "/branches",
  settings: "/settings",
  ai_insights: "/ai-insights",
  moneed_view: "/moneed",
  employee_detail: "/employee-detail",
  admin_detail: "/admin-detail",
  hierarchy: "/hierarchy",
  shifts: "/shifts",
  documents: "/documents",
  employee_master: "/employee-master",
  my_master_profile: "/my-master-profile",
  dar: "/dar",
  upcoming_events: "/upcoming-events",
  integrations: "/integrations",
  face_auth: "/face-auth",
  reports: "/reports",
  audit_logs: "/logs",
};

// Path to Tab mapping
export const PATH_TO_TAB: Record<string, string> = {
  "/": "overview",
  "/overview": "overview",
  "/employees": "employees",
  "/attendance": "attendance",
  "/leaves": "leaves",
  "/payroll": "payroll",
  "/loans": "loans",
  "/employer-pf": "employer_pf",
  "/recruitment": "recruitment",
  "/expenses": "expenses",
  "/assets": "assets",
  "/tasks": "tasks",
  "/admin": "admin_suite",
  "/branches": "branches",
  "/settings": "settings",
  "/ai-insights": "ai_insights",
  "/moneed": "moneed_view",
  "/employee-detail": "employee_detail",
  "/admin-detail": "admin_detail",
  "/hierarchy": "hierarchy",
  "/shifts": "shifts",
  "/documents": "documents",
  "/employee-master": "employee_master",
  "/my-master-profile": "my_master_profile",
  "/dar": "dar",
  "/upcoming-events": "upcoming_events",
  "/integrations": "integrations",
  "/face-auth": "face_auth",
  "/face-kiosk": "face_auth",
  "/reports": "reports",
  "/logs": "audit_logs",
  "/audit-logs": "audit_logs",
};

export const AppRouter: React.FC = () => {
  const { activeRole, dashboardViewMode } = useHRMS();

  const renderDashboard = () => {
    // If user is an elevated role (super_admin, hr_manager, department_manager) viewing ESS mode, render EmployeeDashboard
    if (dashboardViewMode === 'ess') {
      return <EmployeeDashboard />;
    }

    switch (activeRole) {
      case "super_admin":
        return <SuperAdminDashboard />;
      case "hr_manager":
        return <HRDashboard />;
      case "department_manager":
        return <DeptManagerDashboard />;
      case "employee":
        return <EmployeeDashboard />;
      default:
        return <SuperAdminDashboard />;
    }
  };

  return (
    <Suspense fallback={<ViewLoader />}>
      <Routes>
        <Route path="/" element={renderDashboard()} />
        <Route path="/overview" element={renderDashboard()} />
        <Route path="/employees" element={<AdminDashboard />} />
        <Route
          path="/employee-master"
          element={<EmployeeMasterTrackerView />}
        />
        <Route
          path="/my-master-profile"
          element={<MyMasterProfileView />}
        />
        <Route path="/attendance" element={<AttendanceView />} />
        <Route path="/leaves" element={<LeaveView />} />
        <Route path="/payroll" element={<PayrollView />} />
        <Route path="/loans" element={<LoansAdvancesView />} />
        <Route path="/employer-pf" element={<EmployerPFView />} />
        <Route path="/recruitment" element={<RecruitmentView />} />
        <Route path="/expenses" element={<ExpensesView />} />
        <Route path="/assets" element={<AssetsView />} />
        <Route path="/tasks" element={<TasksView />} />
        <Route path="/admin" element={<AdminSuiteView />} />
        <Route path="/integrations" element={<AttendanceSyncView />} />
        <Route path="/branches" element={<BranchManagementView />} />
        <Route path="/settings" element={<SuperAdminSettingsView />} />
        <Route path="/ai-insights" element={<AIPanel />} />
        <Route path="/moneed" element={<MoneedDashboard />} />
        <Route path="/employee-detail" element={<EmployeeDetailView />} />
        <Route path="/admin-detail" element={<AdminDashboard />} />
        <Route path="/hierarchy" element={<HierarchyView />} />
        <Route path="/documents" element={<DocumentsView />} />
        <Route path="/shifts" element={<ShiftManagementView />} />
        <Route path="/dar" element={<DARView />} />
        <Route path="/upcoming-events" element={<UpcomingEventsView />} />
        <Route path="/face-auth" element={<FaceAuthView />} />
        <Route path="/face-kiosk" element={<FaceAuthView />} />
        <Route path="/reports" element={<ReportsView />} />
        <Route path="/logs" element={<AuditLogsView />} />
        <Route path="/audit-logs" element={<AuditLogsView />} />
        {/* Catch-all fallback */}
        <Route path="*" element={renderDashboard()} />
      </Routes>
    </Suspense>
  );
};
