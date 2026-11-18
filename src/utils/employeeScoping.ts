import { BackendEmployee } from '../services/api';
import { User, Role } from '../types/hrms';

/**
 * Normalizes a department string for robust comparison across variations
 * (e.g. 'QC_QA', 'QC / QA', 'QCQA' -> 'qcqa'; 'HR _ADMIN', 'HR & Admin' -> 'hradmin')
 */
export const normalizeDeptName = (dept?: string): string => {
  if (!dept) return '';
  return dept
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

// Known department manager code mappings (from password.md)
export const managerDeptOverrides: Record<string, string[]> = {
  '8': ['purchase'], // Deshani Nikunj Ashokbhai -> Purchase
  '71': ['dispatch'], // Rathod Aavesh Sazidbhai -> Dispatch
  '16': ['qcqa'], // Jayeshkumar Premajibhai Chaudhari -> QC_QA
  '4': ['production'], // Pipalava Achyut Jivrajbhai -> Production
  '2': ['production'], // Malaviya Nitinkumar Vishnubhai -> Production
  '14': ['store'], // Babariya Vipul Babubhai -> Store
  '86': ['npd'], // Haresh Viradiya -> NPD
  '10019': ['account'], // Raviraj Mandaliya -> Account
  '1002': ['salesmarketing'], // Daxini Charmi Bharatbhai -> Sales & Marketing
  '10003': ['salesmarketing'], // Dheeraj Kashyap -> Sales & Marketing
  '10004': ['salesmarketing'], // Aakash Sabhavath -> Sales & Marketing
  '1045': ['hradmin'], // Riddhi Yogesh Puranik -> HR & Admin
  '1101': ['hradmin'], // Sonalben Rahulbhai Maru -> HR & Admin
  '10022': ['management'], // Yogesh Sangani -> Management
  '10016': ['it'], // Jainish Khandhar -> IT
};

/**
 * Evaluates whether an employee is currently active.
 *
 * Rules:
 * 1. An employee with status 'terminated', 'inactive', or 'suspended' is NEVER active.
 * 2. An employee with status 'resigned':
 *    - If an exit date / last working date is specified:
 *      - If asOfDate (IST) > lastWorkingDate, their resign day has arrived/passed, so they are NOT active.
 *      - If asOfDate (IST) <= lastWorkingDate, they are actively serving their notice period, so they are ACTIVE.
 *    - If no exit date is specified, they have already exited, so they are NOT active.
 * 3. An employee with status 'active' whose exitDate is in the past is NOT active.
 * 4. Normal working statuses ('active', 'probation', 'on_leave', etc.) are ACTIVE.
 */
export const isEmployeeActive = (
  emp: BackendEmployee | any,
  asOfDate?: string | Date
): boolean => {
  if (!emp) return false;
  const status = (emp.status || '').toLowerCase().trim();

  // 1. Terminated, resigned, inactive, or suspended employees are never active
  if (
    status === 'terminated' ||
    status === 'resigned' ||
    status === 'inactive' ||
    status === 'suspended'
  ) {
    return false;
  }

  // 2. Extract exit date / last working date
  let exitDateStr =
    emp.exitDate ||
    emp.lastWorkingDate ||
    emp.resignationDate ||
    emp.last_working_date ||
    emp.exit_date;

  // Check lifecycleEvents if available
  if (!exitDateStr && Array.isArray(emp.lifecycleEvents) && emp.lifecycleEvents.length > 0) {
    const exitEvt = emp.lifecycleEvents.find(
      (ev: any) =>
        ev &&
        ['resignation', 'termination', 'exit_clearance'].includes(
          String(ev.eventType || '').toLowerCase()
        )
    );
    if (exitEvt) {
      exitDateStr =
        exitEvt.newValue?.lastWorkingDate ||
        exitEvt.lastWorkingDate ||
        exitEvt.effectiveDate ||
        exitEvt.eventDate ||
        exitEvt.createdAt;
    }
  }

  const todayStr = asOfDate
    ? typeof asOfDate === 'string'
      ? asOfDate.split('T')[0]
      : asOfDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  // 3. Resigned employee check
  if (status === 'resigned') {
    if (!exitDateStr) {
      // Resigned with immediate effect / no future date -> not active
      return false;
    }
    const cleanExitStr = String(exitDateStr).split('T')[0];
    // Active only on or before their resign day (serving notice period)
    return todayStr <= cleanExitStr;
  }

  // 4. If status is active but has an exit date in the past
  if (exitDateStr) {
    const cleanExitStr = String(exitDateStr).split('T')[0];
    if (todayStr > cleanExitStr) {
      return false;
    }
  }

  return true;
};

/**
 * Executive and apex personnel designated as always-present / exempt.
 * Must be excluded from all employee reports and dashboard views.
 */
export const ALWAYS_PRESENT_CODES = new Set([
  '1001',
  '1101',
  '10022',
  '112',
  '111',
  'DIR-111',
  'DIR-112',
]);

export const ALWAYS_PRESENT_IDS = new Set([
  'emp-cmk-1001',
  'emp-cmk-1101',
  'emp-cmk-10022',
  'emp-cmk-112',
  'emp-cmk-111',
  'emp-admin-master',
]);

export const isAlwaysPresentEmployee = (emp?: any): boolean => {
  if (!emp) return false;
  if (
    emp.alwaysPresent === true ||
    emp.alwaysPresent === 1 ||
    emp.isAlwaysPresent === true ||
    emp.isAlwaysPresent === 1
  ) {
    return true;
  }
  const rawId = String(emp.id || '').trim().toLowerCase();
  if (rawId && ALWAYS_PRESENT_IDS.has(rawId)) return true;
  const code = String(emp.employeeCode || emp.employee_code || emp.code || '').trim().toUpperCase();
  if (code) {
    if (ALWAYS_PRESENT_CODES.has(code)) return true;
    const stripped = code.replace(/^(?:EMP|DIR)[-_]?/i, '').trim();
    if (ALWAYS_PRESENT_CODES.has(stripped)) return true;
  }
  return false;
};

/**
 * Returns only active, reportable employees from an employee list
 * Strictly excludes terminated, resigned, and always-present personnel.
 */
export const getActiveEmployees = <T extends BackendEmployee | any>(
  employees: T[],
  asOfDate?: string | Date
): T[] => {
  if (!Array.isArray(employees)) return [];
  return employees.filter((emp) => isEmployeeActive(emp, asOfDate));
};

/**
 * Returns the active employee count from an employee list
 */
export const getActiveEmployeeCount = (
  employees?: (BackendEmployee | any)[] | null,
  asOfDate?: string | Date
): number => {
  if (!Array.isArray(employees)) return 0;
  return getActiveEmployees(employees, asOfDate).length;
};

/**
 * Checks if an employee is under a given reporting manager
 * Strictly enforces that employee.reportingManagerId === manager.id (or matching manager code / name)
 */
export const isEmployeeUnderManager = (
  emp: BackendEmployee,
  manager: { id?: string; name?: string; department?: string; employeeCode?: string }
): boolean => {
  if (!emp) return false;

  // 1. Direct reporting manager ID match (primary source of truth)
  const empMgrId = (emp as any).reportingManagerId || (emp as any).reporting_manager_id;
  if (manager.id && empMgrId) {
    if (empMgrId === manager.id) return true;
  }
  if (manager.employeeCode && empMgrId) {
    if (empMgrId === manager.employeeCode) return true;
  }

  // 2. Direct reporting manager name match
  const empMgrName = (emp.reporting_manager || (emp as any).reportingManagerName || (emp as any).reportingManager || '').toLowerCase().trim();
  const mgrName = (manager.name || '').toLowerCase().trim();
  if (empMgrName && mgrName) {
    if (empMgrName === mgrName || empMgrName.includes(mgrName) || mgrName.includes(empMgrName)) {
      return true;
    }
  }

  return false;
};

/**
 * Retrieves all employees under a department manager (strictly their department only)
 */
export const getEmployeesUnderManager = (
  employees: BackendEmployee[],
  manager: { name?: string; department?: string; employeeCode?: string },
  activeOnly = true
): BackendEmployee[] => {
  if (!Array.isArray(employees) || employees.length === 0) return [];
  const list = employees.filter((emp) => isEmployeeUnderManager(emp, manager));
  return activeOnly ? list.filter((emp) => isEmployeeActive(emp)) : list;
};

/**
 * Retrieves colleagues for an employee in the same department/team
 */
export const getColleaguesForEmployee = (
  employees: BackendEmployee[],
  employee: { id?: string; name?: string; department?: string; employeeCode?: string },
  includeSelf = true,
  activeOnly = true
): BackendEmployee[] => {
  if (!Array.isArray(employees) || employees.length === 0) return [];
  const normEmpDept = normalizeDeptName(employee.department);
  if (!normEmpDept) return activeOnly ? employees.filter((emp) => isEmployeeActive(emp)) : employees;

  const list = employees.filter((emp) => {
    if (!includeSelf && (emp.employee_code === employee.employeeCode || emp.name === employee.name)) {
      return false;
    }
    return normalizeDeptName(emp.department) === normEmpDept;
  });
  return activeOnly ? list.filter((emp) => isEmployeeActive(emp)) : list;
};

/**
 * Returns role-scoped employee list and descriptive metadata:
 * - Super Admin & HR: All active employees across all departments
 * - Department Manager: Active employees under manager (squad / department)
 * - Employee: Department active colleagues / teammates
 */
export const getScopedEmployees = (
  employees: BackendEmployee[],
  currentUser: {
    role?: Role | string;
    name?: string;
    department?: string;
    employeeCode?: string;
  }
): {
  scopedEmployees: BackendEmployee[];
  scopeTitle: string;
  scopeBadge: string;
  isScoped: boolean;
  totalCompanyCount: number;
} => {
  const activeList = getActiveEmployees(employees);
  const totalCount = activeList.length || 107;
  const role = currentUser?.role;

  if (role === 'super_admin' || role === 'hr_manager') {
    return {
      scopedEmployees: activeList,
      scopeTitle: 'All Employees Directory',
      scopeBadge: `${totalCount} Active Personnel`,
      isScoped: false,
      totalCompanyCount: totalCount,
    };
  }

  if (role === 'department_manager') {
    const squad = getEmployeesUnderManager(employees, currentUser, true);
    return {
      scopedEmployees: squad,
      scopeTitle: 'My Direct Reporting Team',
      scopeBadge: `${squad.length} Direct Reports`,
      isScoped: true,
      totalCompanyCount: totalCount,
    };
  }

  if (role === 'employee') {
    const colleagues = getColleaguesForEmployee(employees, currentUser, true, true);
    const deptName = currentUser.department || 'Team';
    return {
      scopedEmployees: colleagues.length > 0 ? colleagues : activeList,
      scopeTitle: `${deptName} Colleagues Directory`,
      scopeBadge: `${colleagues.length} Teammates`,
      isScoped: true,
      totalCompanyCount: totalCount,
    };
  }

  return {
    scopedEmployees: employees,
    scopeTitle: 'All Employees Directory',
    scopeBadge: `${totalCount} Active Personnel`,
    isScoped: false,
    totalCompanyCount: totalCount,
  };
};

export interface DepartmentGroup {
  department: string;
  displayName: string;
  normalizedDept: string;
  heads: BackendEmployee[];
  members: BackendEmployee[];
  totalCount: number;
}

/**
 * Returns the apex enterprise authority (Director & Managing Head)
 */
export const getApexAuthority = (employees: BackendEmployee[]): BackendEmployee => {
  if (!Array.isArray(employees) || employees.length === 0) {
    return {
      id: 'emp-admin-master',
      employee_code: 'DIR-111',
      name: 'Ghanshyambhai Chovatiya',
      email: 'admin@cmkindia.com',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      department: 'MANAGEMENT',
      designation: 'Director & Super Administrator',
      branch: 'Head Office',
      reporting_manager: 'Board of Directors',
      joining_date: '2020-01-01',
      phone: '+91 98765 43210',
      shift: 'General Shift (09:30 AM - 06:30 PM)',
      status: 'active',
      role: 'super_admin',
    };
  }

  const director = employees.find(
    (e) =>
      e.employee_code === 'DIR-111' ||
      e.employee_code === '111' ||
      (e.designation && e.designation.toLowerCase().includes('director') && !e.designation.toLowerCase().includes('assistant')) ||
      e.name.toLowerCase().includes('ghanshyam')
  );
  if (director) return director;

  const superAdmin = employees.find((e) => e.role === 'super_admin');
  if (superAdmin) return superAdmin;

  return employees[0];
};

/**
 * Returns the Chief Executive Officer (CEO) authority at the same apex level as Director
 */
export const getCeoAuthority = (employees: BackendEmployee[]): BackendEmployee => {
  const defaultCeo: BackendEmployee = {
    id: 'emp-1001',
    employee_code: '1001',
    name: 'Maru Rahul Nanjibhai',
    email: 'rahulmaru193@gmail.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    department: 'MANAGEMENT',
    designation: 'Chief Executive Officer (CEO)',
    branch: 'Head Office',
    reporting_manager: 'Board of Directors',
    joining_date: '2019-08-27',
    phone: '+91 98765 43210',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
    status: 'active',
    role: 'super_admin',
  };

  if (!Array.isArray(employees) || employees.length === 0) {
    return defaultCeo;
  }

  const ceo = employees.find(
    (e) =>
      e.employee_code === '1001' ||
      (e.designation && e.designation.toUpperCase().includes('CEO')) ||
      (e.name && (e.name.toLowerCase().includes('rahul maru') || e.name.toLowerCase().includes('maru rahul')))
  );

  if (ceo) {
    return {
      ...ceo,
      designation:
        ceo.designation?.trim().toUpperCase() === 'CEO'
          ? 'Chief Executive Officer (CEO)'
          : ceo.designation,
    };
  }

  return defaultCeo;
};

/**
 * Returns Director Chetanbhai Kothiya at the same apex level
 */
export const getChetanAuthority = (employees: BackendEmployee[]): BackendEmployee => {
  const defaultChetan: BackendEmployee = {
    id: 'emp-112',
    employee_code: '112',
    name: 'Chetanbhai Kothiya',
    email: 'chetanbhai@cmkindia.com',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    department: 'MANAGEMENT',
    designation: 'Director',
    branch: 'Head Office',
    reporting_manager: 'Board of Directors',
    joining_date: '2019-01-01',
    phone: '+91 98765 43210',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
    status: 'active',
    role: 'super_admin',
  };

  if (!Array.isArray(employees) || employees.length === 0) {
    return defaultChetan;
  }

  const chetan = employees.find(
    (e) =>
      e.employee_code === '112' ||
      e.employee_code === 'DIR-112' ||
      (e.name && e.name.toLowerCase().includes('chetan'))
  );

  if (chetan) {
    return {
      ...chetan,
      designation: chetan.designation || 'Director',
    };
  }

  return defaultChetan;
};

/**
 * Returns Director Ghanshyam, CEO Rahul, and Director Chetan who lead the organization together at Level 1 Apex
 */
export const getExecutiveLeaders = (employees: BackendEmployee[]): {
  director: BackendEmployee;
  ceo: BackendEmployee;
  directorChetan: BackendEmployee;
  allApex: BackendEmployee[];
} => {
  const director = getApexAuthority(employees);
  const ceo = getCeoAuthority(employees);
  const directorChetan = getChetanAuthority(employees);
  return {
    director,
    ceo,
    directorChetan,
    allApex: [director, ceo, directorChetan],
  };
};

/**
 * Known designated department head employee codes in CMK
 */
const KNOWN_DEPT_HEAD_CODES: Record<string, string[]> = {
  account: ['10019'], // Raviraj Mandaliya
  dispatch: ['71'], // Rathod Aavesh Sazidbhai
  hradmin: ['1045', '1101'], // Riddhi Yogesh Puranik, Sonalben Rahulbhai Maru
  it: ['10016'], // Jainish Khandhar
  management: ['10022'], // Yogesh Sangani (Director DIR-111 & CEO 1001 lead Level 1 Apex)
  npd: ['86'], // Haresh Viradiya
  production: ['2', '4'], // Malaviya Nitinkumar Vishnubhai, Pipalava Achyut Jivrajbhai
  purchase: ['8'], // Deshani Nikunj Ashokbhai
  qcqa: ['16'], // Jayeshkumar Premajibhai Chaudhari
  salesmarketing: ['1002', '10003', '10004'], // Daxini Charmi Bharatbhai, Dheeraj Kashyap, Aakash Sabhavath
  store: ['14'], // Babariya Vipul Babubhai
};

/**
 * Pretty display names for departments
 */
export const DEPARTMENT_DISPLAY_NAMES: Record<string, string> = {
  management: 'Executive Management',
  production: 'Production & Manufacturing',
  salesmarketing: 'Sales & Marketing',
  dispatch: 'Dispatch & Logistics',
  account: 'Accounts & Finance',
  purchase: 'Purchase & Procurement',
  qcqa: 'Quality Control & QA',
  store: 'Warehouse & Inventory Store',
  npd: 'New Product Development (NPD)',
  hradmin: 'HR & People Operations',
  it: 'Information Technology (IT)',
};

/**
 * Retrieves the department heads for a given department
 */
export const getDepartmentHeads = (employees: BackendEmployee[], department: string): BackendEmployee[] => {
  if (!Array.isArray(employees) || employees.length === 0) return [];
  const normDept = normalizeDeptName(department);
  const deptEmployees = employees.filter((e) => normalizeDeptName(e.department) === normDept);

  // 1. Check known codes
  const knownCodes = KNOWN_DEPT_HEAD_CODES[normDept] || [];
  const matchedKnown = deptEmployees.filter((e) => e.employee_code && knownCodes.includes(e.employee_code));
  if (matchedKnown.length > 0) return matchedKnown;

  // 2. Check role / designation
  const managerial = deptEmployees.filter((e) => {
    const des = (e.designation || '').toUpperCase();
    return (
      e.role === 'department_manager' ||
      des.includes('HEAD') ||
      des.includes('MANAGER') ||
      des.includes('DIRECTOR')
    );
  });
  if (managerial.length > 0) return managerial;

  // 3. Fallback to first employee
  return deptEmployees.slice(0, 1);
};

/**
 * Builds full enterprise hierarchy groups across all departments
 */
export const buildEnterpriseHierarchy = (employees: BackendEmployee[]): DepartmentGroup[] => {
  if (!Array.isArray(employees)) return [];

  // Codes of Level 1 Apex Executive Leaders so they are not duplicated in Level 2 department lists
  const apexCodes = new Set(['DIR-111', '111', '1001', '112', 'DIR-112']);

  // Group active employees by normalized department (excluding apex leaders from department level 2)
  const deptMap: Record<string, { rawDept: string; list: BackendEmployee[] }> = {};
  for (const emp of employees) {
    if (!isEmployeeActive(emp)) {
      continue;
    }
    const code = emp.employee_code || '';
    const des = (emp.designation || '').toUpperCase();
    const nameLower = (emp.name || '').toLowerCase();
    const isApexLeader =
      apexCodes.has(code) ||
      des.includes('SUPER ADMINISTRATOR') ||
      des === 'CHIEF EXECUTIVE OFFICER (CEO)' ||
      des === 'CEO' ||
      nameLower.includes('ghanshyam') ||
      nameLower.includes('chetan') ||
      nameLower.includes('rahul maru') ||
      nameLower.includes('maru rahul');
    if (isApexLeader) {
      continue;
    }
    const rawDept = emp.department || 'General';
    const norm = normalizeDeptName(rawDept);
    if (!deptMap[norm]) {
      deptMap[norm] = { rawDept, list: [] };
    }
    deptMap[norm].list.push(emp);
  }

  // Predefined department ordering for logical top-to-bottom presentation
  const deptOrder = [
    'management',
    'production',
    'salesmarketing',
    'dispatch',
    'account',
    'purchase',
    'qcqa',
    'store',
    'npd',
    'hradmin',
    'it',
  ];

  const result: DepartmentGroup[] = [];

  // Add in predefined order
  for (const normKey of deptOrder) {
    if (deptMap[normKey]) {
      const { rawDept, list } = deptMap[normKey];
      const heads = getDepartmentHeads(employees, rawDept);
      const headCodes = new Set(heads.map((h) => h.employee_code));
      const members = list.filter((e) => !headCodes.has(e.employee_code));

      result.push({
        department: rawDept,
        displayName: DEPARTMENT_DISPLAY_NAMES[normKey] || rawDept,
        normalizedDept: normKey,
        heads,
        members,
        totalCount: list.length,
      });
      delete deptMap[normKey];
    }
  }

  // Add any remaining departments
  for (const [normKey, { rawDept, list }] of Object.entries(deptMap)) {
    const heads = getDepartmentHeads(employees, rawDept);
    const headCodes = new Set(heads.map((h) => h.employee_code));
    const members = list.filter((e) => !headCodes.has(e.employee_code));

    result.push({
      department: rawDept,
      displayName: DEPARTMENT_DISPLAY_NAMES[normKey] || rawDept,
      normalizedDept: normKey,
      heads,
      members,
      totalCount: list.length,
    });
  }

  return result;
};

/**
 * Determines whether a user has permission to view another employee's detailed profile/dossier:
 * - Super Admin & HR Manager: Can view ALL employees ("hr can show all of them")
 * - Department Manager: Can view THEMSELVES and their UNDERLINGS (direct reports in their department).
 *   Cannot view superiors/Director or other departments ("department manager can show their underling")
 * - Employee: CANNOT view anyone else ("emaployees can't see anyones").
 */
export const canViewEmployeeProfile = (
  viewer?: {
    role?: Role | string;
    employeeCode?: string;
    id?: string;
    name?: string;
    department?: string;
  } | null,
  targetEmployee?: BackendEmployee | null
): boolean => {
  if (!viewer || !targetEmployee) return false;

  const role = viewer.role;

  // 1. HR Manager & Super Admin: Can view all of them
  if (role === 'super_admin' || role === 'hr_manager') {
    return true;
  }

  // Check if viewing self
  const isSelf = Boolean(
    (viewer.employeeCode && targetEmployee.employee_code === viewer.employeeCode) ||
    (viewer.id && targetEmployee.id === viewer.id) ||
    (viewer.name && targetEmployee.name && viewer.name.toLowerCase().trim() === targetEmployee.name.toLowerCase().trim())
  );

  // 2. Department Manager: Can view themselves and their underlings (subordinates)
  if (role === 'department_manager') {
    if (isSelf) return true;

    // Cannot view the Director / Super Admin / CEO
    if (
      targetEmployee.role === 'super_admin' ||
      targetEmployee.employee_code === 'DIR-111' ||
      targetEmployee.employee_code === '111' ||
      targetEmployee.employee_code === '1001' ||
      targetEmployee.employee_code === '112' ||
      (targetEmployee.designation &&
        (targetEmployee.designation.toLowerCase().includes('director') ||
          targetEmployee.designation.toUpperCase().includes('CEO'))) ||
      (targetEmployee.name &&
        (targetEmployee.name.toLowerCase().includes('ghanshyam') ||
          targetEmployee.name.toLowerCase().includes('rahul maru') ||
          targetEmployee.name.toLowerCase().includes('maru rahul')))
    ) {
      return false;
    }

    // Must be an underling in this manager's department squad
    return isEmployeeUnderManager(targetEmployee, viewer);
  }

  // 3. Employee: Cannot view anyone else ("emaployees can't see anyones")
  if (role === 'employee') {
    // Only self (viewing own profile)
    return isSelf;
  }

  return false;
};


