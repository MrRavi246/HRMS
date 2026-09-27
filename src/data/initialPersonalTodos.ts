import { PersonalTodoItem, Role } from '../types/hrms';

export const HR_TODO_SUGGESTIONS = [
  { title: 'Review pending leave requests in approval queue', category: 'hr', priority: 'urgent' },
  { title: 'Conduct candidate screening interview for Senior Dev', category: 'meeting', priority: 'high' },
  { title: 'Verify Aadhaar & Bank KYC documents for new joinees', category: 'hr', priority: 'high' },
  { title: 'Reconcile daily biometric attendance logs with shifts', category: 'work', priority: 'medium' },
  { title: 'Run monthly payroll draft & cross-check deductions', category: 'hr', priority: 'high' },
  { title: 'Schedule new employee orientation & onboarding walkthrough', category: 'meeting', priority: 'medium' },
  { title: 'Follow up on asset return checklist for exiting staff', category: 'follow_up', priority: 'medium' },
];

export const EMPLOYEE_TODO_SUGGESTIONS = [
  { title: "Submit today's Daily Activity Report (DAR) before cutoff", category: 'work', priority: 'high' },
  { title: 'Sync with Squad Lead regarding Q3 Sprint deliverables', category: 'meeting', priority: 'medium' },
  { title: 'Review monthly payslip breakdown & tax deductions in ESS', category: 'personal', priority: 'low' },
  { title: 'Submit travel / client meal reimbursement expense claim', category: 'work', priority: 'medium' },
  { title: 'Regularize missing punch with manager justification', category: 'urgent', priority: 'high' },
  { title: 'Complete annual IT security awareness refresher', category: 'review', priority: 'low' },
  { title: 'Update emergency contact & residential address in profile', category: 'personal', priority: 'low' },
];

export const getInitialPersonalTodos = (role: Role): PersonalTodoItem[] => {
  const isHr = role === 'hr_manager' || role === 'super_admin';
  const todayStr = new Date().toISOString().split('T')[0];

  if (isHr) {
    return [
      {
        id: 'todo-hr-1',
        title: 'Review 3 pending employee leave requests in approval queue',
        description: 'Verify remaining leave balance and squad manager recommendations',
        category: 'hr',
        priority: 'urgent',
        dueDate: todayStr,
        dueTime: '11:30 AM',
        completed: false,
        order: 1,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'todo-hr-2',
        title: 'Verify pending Aadhaar and Bank KYC for new engineering joinees',
        description: 'Verify uploaded documents for payroll statutory compliance',
        category: 'hr',
        priority: 'high',
        dueDate: todayStr,
        dueTime: '03:00 PM',
        completed: false,
        order: 2,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'todo-hr-3',
        title: 'Reconcile daily biometric punches with shift cutoff rules',
        description: 'Check automated attendance engine logs for PRO1100B biometric records',
        category: 'work',
        priority: 'medium',
        dueDate: todayStr,
        completed: false,
        order: 3,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'todo-hr-4',
        title: 'Schedule technical interview with Senior Full Stack candidate',
        description: 'Coordinate Google Meet link and interview panel feedback sheet',
        category: 'meeting',
        priority: 'high',
        completed: true,
        completedAt: new Date().toISOString(),
        order: 4,
        createdAt: new Date().toISOString(),
      },
    ];
  }

  return [
    {
      id: 'todo-emp-1',
      title: 'Submit Daily Activity Report (DAR) before 7:00 PM cutoff',
      description: 'Detail key achievements, bug resolutions, and sprint checklist progress',
      category: 'work',
      priority: 'high',
      dueDate: todayStr,
      dueTime: '06:30 PM',
      completed: false,
      order: 1,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'todo-emp-2',
      title: 'Review August payslip breakdown & tax deductions in ESS portal',
      description: 'Cross-check PF, ESIC, professional tax, and net credit amount',
      category: 'personal',
      priority: 'medium',
      completed: false,
      order: 2,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'todo-emp-3',
      title: 'Sync with Team Lead regarding Q3 milestone and code reviews',
      description: 'Walk through PR #42 and discuss upcoming release deployment',
      category: 'meeting',
      priority: 'medium',
      dueDate: todayStr,
      dueTime: '04:00 PM',
      completed: false,
      order: 3,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'todo-emp-4',
      title: 'Check company holiday calendar for upcoming long weekend',
      description: 'Plan leave application ahead of scheduled holiday',
      category: 'personal',
      priority: 'low',
      completed: true,
      completedAt: new Date().toISOString(),
      order: 4,
      createdAt: new Date().toISOString(),
    },
  ];
};
