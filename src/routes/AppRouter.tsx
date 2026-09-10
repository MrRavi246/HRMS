import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { useHRMS } from '../context/HRMSContext';
import { FynixDashboard } from '../components/dashboards/FynixDashboard';
import { MoneedDashboard } from '../components/dashboards/MoneedDashboard';
import { AdminDashboard } from '../components/dashboards/AdminDashboard';
import { EmployeeDashboard } from '../components/dashboards/EmployeeDashboard';
import { SuperAdminDashboard } from '../components/dashboards/SuperAdminDashboard';
import { HRDashboard } from '../components/dashboards/HRDashboard';
import { DeptManagerDashboard } from '../components/dashboards/DeptManagerDashboard';
import { AttendanceView } from '../components/dashboards/AttendanceView';
import { LeaveView } from '../components/dashboards/LeaveView';
import { PayrollView } from '../components/dashboards/PayrollView';
import { RecruitmentView } from '../components/dashboards/RecruitmentView';
import { ExpensesView } from '../components/dashboards/ExpensesView';
import { AssetsView } from '../components/dashboards/AssetsView';
import { TasksView } from '../components/dashboards/TasksView';
import { AdminSuiteView } from '../components/dashboards/AdminSuiteView';
import { SuperAdminSettingsView } from '../components/dashboards/SuperAdminSettingsView';
import { AIPanel } from '../components/ai/AIPanel';

// Tab to Path mapping
export const TAB_ROUTES: Record<string, string> = {
  overview: '/',
  employees: '/employees',
  attendance: '/attendance',
  leaves: '/leaves',
  payroll: '/payroll',
  recruitment: '/recruitment',
  expenses: '/expenses',
  assets: '/assets',
  tasks: '/tasks',
  admin_suite: '/admin',
  settings: '/settings',
  ai_insights: '/ai-insights',
  moneed_view: '/moneed',
  employee_detail: '/employee-detail',
  admin_detail: '/admin-detail',
};

// Path to Tab mapping
export const PATH_TO_TAB: Record<string, string> = {
  '/': 'overview',
  '/overview': 'overview',
  '/employees': 'employees',
  '/attendance': 'attendance',
  '/leaves': 'leaves',
  '/payroll': 'payroll',
  '/recruitment': 'recruitment',
  '/expenses': 'expenses',
  '/assets': 'assets',
  '/tasks': 'tasks',
  '/admin': 'admin_suite',
  '/settings': 'settings',
  '/ai-insights': 'ai_insights',
  '/moneed': 'moneed_view',
  '/employee-detail': 'employee_detail',
  '/admin-detail': 'admin_detail',
};

export const AppRouter: React.FC = () => {
  const { activeRole } = useHRMS();

  const renderDashboard = () => {
    switch (activeRole) {
      case 'super_admin':
        return <SuperAdminDashboard />;
      case 'hr_manager':
        return <HRDashboard />;
      case 'department_manager':
        return <DeptManagerDashboard />;
      case 'employee':
        return <EmployeeDashboard />;
      default:
        return <SuperAdminDashboard />;
    }
  };

  return (
    <Routes>
      <Route path="/" element={renderDashboard()} />
      <Route path="/overview" element={renderDashboard()} />
      <Route path="/employees" element={<AdminDashboard />} />
      <Route path="/attendance" element={<AttendanceView />} />
      <Route path="/leaves" element={<LeaveView />} />
      <Route path="/payroll" element={<PayrollView />} />
      <Route path="/recruitment" element={<RecruitmentView />} />
      <Route path="/expenses" element={<ExpensesView />} />
      <Route path="/assets" element={<AssetsView />} />
      <Route path="/tasks" element={<TasksView />} />
      <Route path="/admin" element={<AdminSuiteView />} />
      <Route path="/settings" element={<SuperAdminSettingsView />} />
      <Route path="/ai-insights" element={<AIPanel />} />
      <Route path="/moneed" element={<MoneedDashboard />} />
      <Route path="/employee-detail" element={<EmployeeDashboard />} />
      <Route path="/admin-detail" element={<AdminDashboard />} />
      {/* Catch-all fallback */}
      <Route path="*" element={renderDashboard()} />
    </Routes>
  );
};
