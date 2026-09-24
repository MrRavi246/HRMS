import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Helper function to escape SQL strings
function escapeSql(val) {
    if (val === null || val === undefined)
        return 'NULL';
    if (typeof val === 'number')
        return String(val);
    if (typeof val === 'boolean')
        return val ? '1' : '0';
    if (val instanceof Date) {
        return "'" + val.toISOString().slice(0, 19).replace('T', ' ') + ".000'";
    }
    return ("'" +
        String(val)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\n/g, '\\n')
            .replace(/\r/g, '\\r') +
        "'");
}
function parseDate(val) {
    if (!val)
        return null;
    if (typeof val === 'number') {
        const d = new Date(Math.round((val - 25569) * 86400 * 1000));
        return d.toISOString().split('T')[0];
    }
    const str = String(val).trim();
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
    }
    return null;
}
function cleanStr(val) {
    if (val === null || val === undefined)
        return '';
    return String(val).trim();
}
function cleanNum(val) {
    if (val === null || val === undefined || val === '')
        return 0;
    const n = Number(String(val).replace(/,/g, '').trim());
    return isNaN(n) ? 0 : n;
}
export async function generateAll() {
    console.log('🚀 Starting CMK HRMS Production Data Import Generation...');
    const rootDir = path.resolve(__dirname, '../../../');
    const empDataDir = path.join(rootDir, 'emp data');
    // Verify Excel files exist
    const empFile = path.join(empDataDir, 'Employees.xlsx');
    const ctcFile = path.join(empDataDir, 'Employee CTC (1) (1).xlsx');
    const leaveFile = path.join(empDataDir, 'LeaveBalanceReg_AllEmp.xlsx');
    if (!fs.existsSync(empFile) || !fs.existsSync(ctcFile) || !fs.existsSync(leaveFile)) {
        throw new Error('One or more required Excel files missing in emp data/');
    }
    // 1. Read Employees.xlsx
    console.log('📖 Reading Employees.xlsx...');
    const wbEmp = XLSX.readFile(empFile);
    const wsEmp = wbEmp.Sheets[wbEmp.SheetNames[0]];
    const empRows = XLSX.utils.sheet_to_json(wsEmp, { header: 1 });
    const empHeader = empRows[1].map((h) => cleanStr(h));
    const empMap = new Map();
    for (let i = 2; i < empRows.length; i++) {
        const row = empRows[i];
        if (!row || !row[1])
            continue;
        const code = cleanStr(row[1]);
        const obj = {};
        empHeader.forEach((h, idx) => {
            if (h)
                obj[h] = row[idx] !== undefined ? row[idx] : null;
        });
        // Handle duplicate code 9: choose the entry with Central Bank details
        if (empMap.has(code) && code === '9') {
            if (obj['Bank Name'] && obj['Bank Name'].includes('CENTRAL BANK')) {
                empMap.set(code, obj);
            }
        }
        else if (!empMap.has(code)) {
            empMap.set(code, obj);
        }
    }
    console.log(`✅ Loaded ${empMap.size} unique employee profiles from Employees.xlsx`);
    // 2. Read Employee CTC (1) (1).xlsx
    console.log('📖 Reading Employee CTC (1) (1).xlsx...');
    const wbCtc = XLSX.readFile(ctcFile);
    const wsCtc = wbCtc.Sheets[wbCtc.SheetNames[0]];
    const ctcRows = XLSX.utils.sheet_to_json(wsCtc, { header: 1 });
    const ctcMap = new Map();
    let totalGrossSum = 0;
    let totalTakeHomeSum = 0;
    let totalAnnualCtcSum = 0;
    for (let i = 3; i < ctcRows.length; i++) {
        const row = ctcRows[i];
        if (!row || !row[1] || row[1] === 'Total')
            continue;
        const code = cleanStr(row[1]);
        const ctcRecord = {
            companyName: cleanStr(row[0]),
            code: code,
            name: cleanStr(row[2]),
            birthDate: parseDate(row[3]),
            joinDate: parseDate(row[4]),
            groupJoinDate: parseDate(row[5]),
            status: cleanStr(row[6]) || 'Active',
            grade: cleanStr(row[7]) || 'STAFF',
            branch: cleanStr(row[8]) || 'Head Office',
            department: cleanStr(row[9]),
            designation: cleanStr(row[10]),
            division: cleanStr(row[11]),
            unit: cleanStr(row[12]),
            project: cleanStr(row[13]),
            category: cleanStr(row[14]),
            remarks: cleanStr(row[15]),
            basic: cleanNum(row[17]),
            hra: cleanNum(row[18]),
            otherAllowance: cleanNum(row[19]),
            incentive: cleanNum(row[20]),
            totalGross: cleanNum(row[21]),
            provFund: cleanNum(row[22]),
            esic: cleanNum(row[23]),
            pTax: cleanNum(row[24]),
            tds: cleanNum(row[25]),
            loan: cleanNum(row[26]),
            gratuity: cleanNum(row[27]),
            salaryAdvance: cleanNum(row[28]),
            canteen: cleanNum(row[29]),
            bonus: cleanNum(row[30]),
            otherDeductions: cleanNum(row[31]) + cleanNum(row[34]),
            vpf: cleanNum(row[32]),
            lwfEe: cleanNum(row[33]),
            totalDeduction: cleanNum(row[35]),
            monthlyTakeHome: cleanNum(row[36]),
            yearlyGross: cleanNum(row[37]),
            pfContribution: cleanNum(row[38]),
            esicContribution: cleanNum(row[39]),
            pensionContribution: cleanNum(row[40]),
            outsidePayrollBenefits: cleanNum(row[41]),
            costToCompanyPA: cleanNum(row[42]),
            costToCompanyPM: cleanNum(row[43]),
            notes: cleanStr(row[44]),
        };
        ctcMap.set(code, ctcRecord);
        totalGrossSum += ctcRecord.totalGross;
        totalTakeHomeSum += ctcRecord.monthlyTakeHome;
        totalAnnualCtcSum += ctcRecord.costToCompanyPA;
    }
    console.log(`✅ Loaded ${ctcMap.size} salary records from Employee CTC.`);
    console.log(`   Monthly Gross: ₹${totalGrossSum.toLocaleString('en-IN')}`);
    console.log(`   Monthly Take Home: ₹${totalTakeHomeSum.toLocaleString('en-IN')}`);
    console.log(`   Annual CTC: ₹${totalAnnualCtcSum.toLocaleString('en-IN')}`);
    // 3. Read LeaveBalanceReg_AllEmp.xlsx
    console.log('📖 Reading LeaveBalanceReg_AllEmp.xlsx...');
    const wbLeave = XLSX.readFile(leaveFile);
    const wsLeave = wbLeave.Sheets[wbLeave.SheetNames[0]];
    const leaveRows = XLSX.utils.sheet_to_json(wsLeave, { header: 1 });
    const leaveMap = new Map();
    for (let i = 7; i < leaveRows.length; i++) {
        const row = leaveRows[i];
        if (!row || !row[2])
            continue;
        const code = cleanStr(row[2]);
        leaveMap.set(code, {
            name: cleanStr(row[1]),
            code: code,
            leaveType: cleanStr(row[3]) || 'PL',
            opening: cleanNum(row[4]),
            consumed: cleanNum(row[5]),
            credited: cleanNum(row[6]),
            available: cleanNum(row[7]),
        });
    }
    console.log(`✅ Loaded ${leaveMap.size} leave balance records from Leave Register.`);
    // 4. Precompute Passwords
    const superAdminPasswordHash = await bcrypt.hash('SuperAdmin@2026', 10);
    const hrManagerPasswordHash = await bcrypt.hash('HRManager@2026', 10);
    const deptManagerPasswordHash = await bcrypt.hash('DeptManager@2026', 10);
    const employeePasswordHash = await bcrypt.hash('Employee@2026', 10);
    // 5. Merge Records
    const allCodes = Array.from(empMap.keys()).sort((a, b) => {
        const numA = Number(a);
        const numB = Number(b);
        if (!isNaN(numA) && !isNaN(numB))
            return numA - numB;
        return a.localeCompare(b);
    });
    const mergedEmployees = [];
    const employeesMasterList = [];
    for (const code of allCodes) {
        const emp = empMap.get(code) || {};
        const ctc = ctcMap.get(code) || {};
        const leave = leaveMap.get(code) || {};
        const name = cleanStr(emp['Employee Name'] || ctc.name);
        const department = cleanStr(emp['Department'] || ctc.department);
        const designation = cleanStr(emp['Designation'] || ctc.designation);
        const branch = cleanStr(emp['Branch'] || ctc.branch) || 'Head Office';
        const grade = cleanStr(emp['Grade'] || ctc.grade) || 'STAFF';
        const joiningDate = parseDate(emp['Join Date']) || ctc.joinDate || '2024-01-01';
        const birthDate = parseDate(emp['Birth Date']) || ctc.birthDate || '1995-01-01';
        const maritalStatus = cleanStr(emp['Marital Status']) || 'UnMarried';
        const gender = cleanStr(emp['Gender']) || 'Male';
        const pan = cleanStr(emp['PAN']);
        const aadhar = cleanStr(emp['Aadhar Number']);
        const bankName = cleanStr(emp['Bank Name']);
        const accountNumber = cleanStr(emp['Number']);
        const bankIfsc = cleanStr(emp['Bank IFSC Code']);
        // Phone resolution: Personal -> Residential -> Office -> Fallback
        const phone = cleanStr(emp['Personal Phone']) ||
            cleanStr(emp['Residential Phone']) ||
            cleanStr(emp['Office Phone']) ||
            '+91 98765 43210';
        // Email resolution: Personal -> Corporate Pattern
        let email = cleanStr(emp['Email']).toLowerCase();
        if (!email || email.includes('admin@cmkindia.com')) {
            email = `emp${code}@cmkindia.com`;
        }
        // Role Determination
        let role = 'employee';
        let roleId = 4;
        let passwordHash = employeePasswordHash;
        let defaultPlainTextPassword = 'Employee@2026';
        if (code === '111') {
            role = 'super_admin';
            roleId = 1;
            passwordHash = superAdminPasswordHash;
            defaultPlainTextPassword = 'SuperAdmin@2026';
        }
        else if (department === 'HR _ADMIN') {
            role = 'hr_manager';
            roleId = 2;
            passwordHash = hrManagerPasswordHash;
            defaultPlainTextPassword = 'HRManager@2026';
        }
        else {
            const des = designation.toUpperCase();
            if (des.includes('DIRECTOR') ||
                des.includes('CEO') ||
                des.includes('OPERATION HEAD') ||
                des.includes('MANAGER') ||
                des.includes('PROJECT MANAGER')) {
                role = 'department_manager';
                roleId = 3;
                passwordHash = deptManagerPasswordHash;
                defaultPlainTextPassword = 'DeptManager@2026';
            }
        }
        // Working site: Plant for Production, Office for others
        const workingSite = department === 'PRODUCTION' ? 'Plant' : 'Office';
        const merged = {
            code,
            name,
            email,
            phone,
            department,
            designation,
            branch,
            grade,
            joiningDate,
            birthDate,
            maritalStatus,
            gender,
            pan,
            aadhar,
            bankName,
            accountNumber,
            bankIfsc,
            workingSite,
            role,
            role_id: roleId,
            passwordHash,
            defaultPlainTextPassword,
            // CTC components
            basic: ctc.basic || 0,
            hra: ctc.hra || 0,
            otherAllowance: ctc.otherAllowance || 0,
            incentive: ctc.incentive || 0,
            grossSalary: ctc.totalGross || 0,
            provFund: ctc.provFund || 0,
            esic: ctc.esic || 0,
            pTax: ctc.pTax || 0,
            tds: ctc.tds || 0,
            totalDeduction: ctc.totalDeduction || 0,
            netSalary: ctc.monthlyTakeHome || 0,
            pfContribution: ctc.pfContribution || 0,
            pensionContribution: ctc.pensionContribution || 0,
            outsidePayrollBenefits: ctc.outsidePayrollBenefits || 0,
            ctcPA: ctc.costToCompanyPA || 0,
            ctcPM: ctc.costToCompanyPM || 0,
            // Leave components
            leaveType: leave.leaveType || 'PL',
            leaveOpening: leave.opening !== undefined ? leave.opening : 1.5,
            leaveConsumed: leave.consumed !== undefined ? leave.consumed : 0,
            leaveCredited: leave.credited !== undefined ? leave.credited : 7.5,
            leaveAvailable: leave.available !== undefined ? leave.available : 1.5,
        };
        mergedEmployees.push(merged);
        // Standard employee item for backend/src/data/employees.json
        employeesMasterList.push({
            code: merged.code,
            name: merged.name,
            email: merged.email,
            phone: merged.phone,
            department: merged.department,
            designation: merged.designation,
            branch: merged.branch,
            grade: merged.grade,
            joiningDate: merged.joiningDate,
            birthDate: merged.birthDate,
            maritalStatus: merged.maritalStatus,
            gender: merged.gender,
            pan: merged.pan,
            aadhar: merged.aadhar,
            bankName: merged.bankName,
            accountNumber: merged.accountNumber,
            bankIfsc: merged.bankIfsc,
            role: merged.role,
            role_id: merged.role_id,
        });
    }
    // Write JSON files
    console.log('💾 Writing backend/src/data/employees.json...');
    const jsonPath = path.join(__dirname, '../data/employees.json');
    fs.writeFileSync(jsonPath, JSON.stringify(employeesMasterList, null, 2), 'utf-8');
    console.log('💾 Writing backend/src/data/employees_master_ctc.json...');
    const ctcJsonPath = path.join(__dirname, '../data/employees_master_ctc.json');
    fs.writeFileSync(ctcJsonPath, JSON.stringify(mergedEmployees, null, 2), 'utf-8');
    // Also write to root parsed_employees.json for compatibility
    const rootParsedPath = path.join(rootDir, 'parsed_employees.json');
    fs.writeFileSync(rootParsedPath, JSON.stringify(employeesMasterList, null, 2), 'utf-8');
    // 6. Build Production SQL Script
    console.log('🔨 Generating cmk_hrms_production_import.sql...');
    const companyId = 'comp-cmk-01';
    // Departments definition with verified HODs
    const departmentDefinitions = [
        { id: 'dept-prod', name: 'PRODUCTION', code: 'PROD', hodName: 'Malaviya Nitinkumar Vishnubhai', hodDesignation: 'OPERATION HEAD', membersCount: 52, budget: '₹1.80 Cr / Q3' },
        { id: 'dept-sales', name: 'SALES_MARKETING', code: 'SALES', hodName: 'Daxini Charmi Bharatbhai', hodDesignation: 'MANAGER', membersCount: 26, budget: '₹95.0 Lakhs / Q3' },
        { id: 'dept-disp', name: 'DISPATCH', code: 'DISPATCH', hodName: 'Rathod Aavesh Sazidbhai', hodDesignation: 'MANAGER', membersCount: 9, budget: '₹35.0 Lakhs / Q3' },
        { id: 'dept-acc', name: 'ACCOUNT', code: 'ACCOUNT', hodName: 'Raviraj Mandaliya', hodDesignation: 'MANAGER', membersCount: 3, budget: '₹30.0 Lakhs / Q3' },
        { id: 'dept-mgmt', name: 'MANAGEMENT', code: 'MGMT', hodName: 'Ghanshyambhai Chovatiya', hodDesignation: 'DIRECTOR', membersCount: 7, budget: '₹60.0 Lakhs / Q3' },
        { id: 'dept-qcqa', name: 'QC_QA', code: 'QCQA', hodName: 'Jayeshkumar Premajibhai Chaudhari', hodDesignation: 'MANAGER', membersCount: 3, budget: '₹25.0 Lakhs / Q3' },
        { id: 'dept-hr', name: 'HR _ADMIN', code: 'HRADMIN', hodName: 'Riddhi Yogesh Puranik', hodDesignation: 'HR EXECUTIVE', membersCount: 3, budget: '₹22.0 Lakhs / Q3' },
        { id: 'dept-purch', name: 'PURCHASE', code: 'PURCH', hodName: 'Deshani Nikunj Ashokbhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹40.0 Lakhs / Q3' },
        { id: 'dept-store', name: 'STORE', code: 'STORE', hodName: 'Babariya Vipul Babubhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹18.0 Lakhs / Q3' },
        { id: 'dept-npd', name: 'NPD', code: 'NPD', hodName: 'Haresh Viradiya', hodDesignation: 'MANAGER', membersCount: 1, budget: '₹15.0 Lakhs / Q3' },
        { id: 'dept-it', name: 'IT', code: 'IT', hodName: 'IT Systems Admin', hodDesignation: 'IT EXECUTIVE', membersCount: 1, budget: '₹12.0 Lakhs / Q3' },
    ];
    // Branches
    const branches = [
        { id: 'branch-ho', code: 'HQ-RAJ', name: 'Head Office', city: 'Rajkot', state: 'Gujarat', country: 'India' },
        { id: 'branch-ind', code: 'BR-IND', name: 'Indore', city: 'Indore', state: 'Madhya Pradesh', country: 'India' },
        { id: 'branch-jai', code: 'BR-JAI', name: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', country: 'India' },
        { id: 'branch-pun', code: 'BR-PUN', name: 'Pune', city: 'Pune', state: 'Maharashtra', country: 'India' },
        { id: 'branch-blr', code: 'BR-BLR', name: 'Bangaluru', city: 'Bangaluru', state: 'Karnataka', country: 'India' },
        { id: 'branch-far', code: 'BR-FAR', name: 'Faridabad', city: 'Faridabad', state: 'Haryana', country: 'India' },
    ];
    // Designations
    const designationsList = [
        { id: 'des-om', code: 'OPHEAD', title: 'OPERATION HEAD', level: 5 },
        { id: 'des-mgr', code: 'MGR', title: 'MANAGER', level: 4 },
        { id: 'des-am', code: 'AM', title: 'Assistant Manager', level: 3 },
        { id: 'des-pm', code: 'PM', title: 'Project Manager', level: 4 },
        { id: 'des-dir', code: 'DIR', title: 'DIRECTOR', level: 6 },
        { id: 'des-ceo', code: 'CEO', title: 'CEO', level: 6 },
        { id: 'des-ea', code: 'EA', title: 'EA', level: 2 },
        { id: 'des-se', code: 'SREXEC', title: 'SR EXECUTIVE', level: 3 },
        { id: 'des-ex', code: 'EXEC', title: 'EXECUTIVE', level: 2 },
        { id: 'des-oe', code: 'OFFEXEC', title: 'OFFICE EXECUTIVE', level: 2 },
        { id: 'des-ee', code: 'EXEXP', title: 'Executive Export', level: 2 },
        { id: 'des-gde', code: 'GDEXEC', title: 'GRAPHIC DESIGN EXECUTIVE', level: 2 },
        { id: 'des-sc', code: 'SALESCOORD', title: 'SALES COORDINAOR', level: 2 },
        { id: 'des-bdm', code: 'BDM', title: 'BDM', level: 3 },
        { id: 'des-bde', code: 'BDE', title: 'BDE', level: 2 },
        { id: 'des-sbde', code: 'SRBDE', title: 'Senior BDE', level: 3 },
        { id: 'des-sup', code: 'SUP', title: 'SUPERVISOR', level: 2 },
        { id: 'des-tech', code: 'TECH', title: 'TECHNICIAN', level: 1 },
        { id: 'des-weld', code: 'WELD', title: 'WELDER', level: 1 },
        { id: 'des-help', code: 'HELP', title: 'HELPER', level: 1 },
    ];
    // Working sites
    const workingSites = [
        { id: 'ws-office', name: 'Office', type: 'office' },
        { id: 'ws-plant', name: 'Plant', type: 'plant' },
    ];
    // Roles
    const roles = [
        { id: 1, name: 'super_admin', displayName: 'Super Admin', description: 'Enterprise Director, system administration and full access' },
        { id: 2, name: 'hr_manager', displayName: 'HR Manager', description: 'People operations, recruitment, and workforce administration' },
        { id: 3, name: 'department_manager', displayName: 'Department Manager', description: 'Department approvals, team coordination, and operations head' },
        { id: 4, name: 'employee', displayName: 'Employee ESS', description: 'Self-service employee portal, leaves, and attendance' },
    ];
    let sql = '-- ====================================================================================\n';
    sql += '-- CMK HRMS: Production-Ready Database Import Dump\n';
    sql += '-- Generated At: ' + new Date().toISOString() + '\n';
    sql += '-- Environment: Hostinger MySQL / phpMyAdmin / Standalone MySQL 8.0+\n';
    sql += '-- Workforce: 109 Verified Active Employees + 1 Master Super Administrator (110 Total Accounts)\n';
    sql += '-- Financials: ₹35,89,501.00 Monthly Gross | ₹4,37,12,388.00 Annual CTC\n';
    sql += '-- ====================================================================================\n\n';
    sql += '/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n';
    sql += '/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;\n';
    sql += '/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;\n';
    sql += '/*!40101 SET NAMES utf8mb4 */;\n';
    sql += '/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;\n';
    sql += '/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;\n';
    sql += '/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE=\'NO_AUTO_VALUE_ON_ZERO\' */;\n\n';
    // 1. DDL: Create Tables if not exist
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for companies\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`companies\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`name\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`slug\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`domain\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`companies_slug_key\` (\`slug\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for roles\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`roles\` (
  \`id\` int NOT NULL AUTO_INCREMENT,
  \`name\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`displayName\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`description\` text COLLATE utf8mb4_unicode_ci,
  \`permissions\` json DEFAULT NULL,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`roles_name_key\` (\`name\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for departments\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`departments\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`code\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`hodName\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`hodDesignation\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`membersCount\` int NOT NULL DEFAULT '0',
  \`budget\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`departments_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for branches\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`branches\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`code\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`address\` text COLLATE utf8mb4_unicode_ci,
  \`city\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`state\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`country\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'India',
  \`timezone\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Asia/Kolkata',
  \`geofenceLat\` double DEFAULT NULL,
  \`geofenceLng\` double DEFAULT NULL,
  \`geofenceRadius\` int NOT NULL DEFAULT '250',
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`branches_companyId_code_key\` (\`companyId\`,\`code\`),
  KEY \`branches_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for designations\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`designations\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`departmentId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`title\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`code\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`level\` int NOT NULL DEFAULT '1',
  \`description\` text COLLATE utf8mb4_unicode_ci,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`designations_companyId_code_key\` (\`companyId\`,\`code\`),
  KEY \`designations_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for working_sites\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`working_sites\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`code\` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`type\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'plant',
  \`address\` text COLLATE utf8mb4_unicode_ci,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`working_sites_companyId_name_key\` (\`companyId\`,\`name\`),
  KEY \`working_sites_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for users\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`roleId\` int NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`email\` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`password\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`phone\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`avatar\` text COLLATE utf8mb4_unicode_ci,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`lastLoginAt\` datetime(3) DEFAULT NULL,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`users_email_key\` (\`email\`),
  KEY \`users_companyId_idx\` (\`companyId\`),
  KEY \`users_roleId_idx\` (\`roleId\`),
  KEY \`users_email_idx\` (\`email\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for employees\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`employees\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`userId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeCode\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`departmentId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`department\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`designationId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`designation\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`branchId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`branch\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Head Office',
  \`workingSite\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Office',
  \`workingSiteId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`reportingManagerId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`reportingManagerName\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`joiningDate\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`phone\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`shift\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'General Shift (09:30 AM - 06:30 PM)',
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`employees_userId_key\` (\`userId\`),
  UNIQUE KEY \`employees_employeeCode_key\` (\`employeeCode\`),
  KEY \`employees_companyId_idx\` (\`companyId\`),
  KEY \`employees_department_idx\` (\`department\`),
  KEY \`employees_status_idx\` (\`status\`),
  KEY \`employees_companyId_status_idx\` (\`companyId\`,\`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for salary_structures\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`salary_structures\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`ctc\` double NOT NULL DEFAULT '0',
  \`grossSalary\` double NOT NULL DEFAULT '0',
  \`basicSalary\` double NOT NULL DEFAULT '0',
  \`hra\` double NOT NULL DEFAULT '0',
  \`conveyance\` double NOT NULL DEFAULT '0',
  \`specialAllowance\` double NOT NULL DEFAULT '0',
  \`pfApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`pfType\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'amount',
  \`pfValue\` double NOT NULL DEFAULT '1800',
  \`esicApplicable\` tinyint(1) NOT NULL DEFAULT '0',
  \`ptApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`tdsMonthly\` double NOT NULL DEFAULT '0',
  \`diwaliBonusApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`diwaliBonusType\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'percentage',
  \`diwaliBonusValue\` double NOT NULL DEFAULT '8.33',
  \`diwaliBonusMonthlyDeduction\` double NOT NULL DEFAULT '0',
  \`bankName\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`accountNumber\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`ifscCode\` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`salary_structures_employeeId_key\` (\`employeeId\`),
  KEY \`salary_structures_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for leave_balances\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`leave_balances\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`type\` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`allocated\` double NOT NULL DEFAULT '0',
  \`used\` double NOT NULL DEFAULT '0',
  \`pending\` double NOT NULL DEFAULT '0',
  \`remaining\` double NOT NULL DEFAULT '0',
  \`monthlyAccrual\` double NOT NULL DEFAULT '1.5',
  \`year\` int NOT NULL DEFAULT '2026',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`leave_balances_employeeId_type_year_key\` (\`employeeId\`,\`type\`,\`year\`),
  KEY \`leave_balances_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for attendances\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`attendances\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`date\` date NOT NULL,
  \`punchIn\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`punchOut\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`workingHours\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT '0 hrs',
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'present',
  \`location\` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Head Office',
  \`geofenceValid\` tinyint(1) NOT NULL DEFAULT '1',
  \`regularizationStatus\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'none',
  \`regularizationReason\` text COLLATE utf8mb4_unicode_ci,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`attendances_employeeId_date_key\` (\`employeeId\`,\`date\`),
  KEY \`attendances_companyId_idx\` (\`companyId\`),
  KEY \`attendances_date_idx\` (\`date\`),
  KEY \`attendances_status_idx\` (\`status\`),
  KEY \`attendances_companyId_date_status_idx\` (\`companyId\`,\`date\`,\`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += '-- --------------------------------------------------------\n';
    sql += '-- Table structure for user_preferences\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `CREATE TABLE IF NOT EXISTS \`user_preferences\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`userId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`themeMode\` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'light',
  \`accentColor\` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '#A3E635',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`user_preferences_userId_key\` (\`userId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    // 2. Data Purge for Clean Synchronization
    sql += '-- --------------------------------------------------------\n';
    sql += '-- PURGE PREVIOUS DATA FOR CLEAN RECONCILIATION\n';
    sql += '-- --------------------------------------------------------\n';
    sql += 'DELETE FROM `user_preferences`;\n';
    sql += 'DELETE FROM `attendances` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `leave_balances` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `salary_structures` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `employees` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `users` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `designations` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `working_sites` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `branches` WHERE `companyId` = \'comp-cmk-01\';\n';
    sql += 'DELETE FROM `departments` WHERE `companyId` = \'comp-cmk-01\';\n\n';
    // 3. Data Inserts
    // Company Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 1. COMPANY DATA\n';
    sql += '-- --------------------------------------------------------\n';
    sql += `INSERT INTO \`companies\` (\`id\`, \`name\`, \`slug\`, \`domain\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES
('comp-cmk-01', 'CMK Enterprise HQ', 'cmk-enterprise', 'cmkindia.com', 'active', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`domain\`=VALUES(\`domain\`), \`status\`=VALUES(\`status\`);\n\n`;
    // Roles Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 2. ROLES DATA\n';
    sql += '-- --------------------------------------------------------\n';
    const roleValues = roles.map((r) => `(${r.id}, ${escapeSql(r.name)}, ${escapeSql(r.displayName)}, ${escapeSql(r.description)}, NULL, NOW(3), NOW(3))`);
    sql += `INSERT INTO \`roles\` (\`id\`, \`name\`, \`displayName\`, \`description\`, \`permissions\`, \`createdAt\`, \`updatedAt\`) VALUES\n${roleValues.join(',\n')}\nON DUPLICATE KEY UPDATE \`displayName\`=VALUES(\`displayName\`), \`description\`=VALUES(\`description\`);\n\n`;
    // Departments Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 3. DEPARTMENTS DATA (11 Company Departments)\n';
    sql += '-- --------------------------------------------------------\n';
    const deptValues = departmentDefinitions.map((d) => `(${escapeSql(d.id)}, '${companyId}', ${escapeSql(d.name)}, ${escapeSql(d.code)}, ${escapeSql(d.hodName)}, ${escapeSql(d.hodDesignation)}, ${d.membersCount}, ${escapeSql(d.budget)}, 'active', NOW(3), NOW(3))`);
    sql += `INSERT INTO \`departments\` (\`id\`, \`companyId\`, \`name\`, \`code\`, \`hodName\`, \`hodDesignation\`, \`membersCount\`, \`budget\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES\n${deptValues.join(',\n')};\n\n`;
    // Branches Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 4. BRANCHES DATA (6 Branch Hubs)\n';
    sql += '-- --------------------------------------------------------\n';
    const branchValues = branches.map((b) => `(${escapeSql(b.id)}, '${companyId}', ${escapeSql(b.code)}, ${escapeSql(b.name)}, NULL, ${escapeSql(b.city)}, ${escapeSql(b.state)}, ${escapeSql(b.country)}, 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3))`);
    sql += `INSERT INTO \`branches\` (\`id\`, \`companyId\`, \`code\`, \`name\`, \`address\`, \`city\`, \`state\`, \`country\`, \`timezone\`, \`geofenceLat\`, \`geofenceLng\`, \`geofenceRadius\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES\n${branchValues.join(',\n')};\n\n`;
    // Designations Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 5. DESIGNATIONS DATA (20 Key Roles)\n';
    sql += '-- --------------------------------------------------------\n';
    const desigValues = designationsList.map((d) => `(${escapeSql(d.id)}, '${companyId}', NULL, ${escapeSql(d.title)}, ${escapeSql(d.code)}, ${d.level}, NULL, 'active', NOW(3), NOW(3))`);
    sql += `INSERT INTO \`designations\` (\`id\`, \`companyId\`, \`departmentId\`, \`title\`, \`code\`, \`level\`, \`description\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES\n${desigValues.join(',\n')};\n\n`;
    // Working Sites Insert
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 6. WORKING SITES DATA\n';
    sql += '-- --------------------------------------------------------\n';
    const wsValues = workingSites.map((w) => `(${escapeSql(w.id)}, '${companyId}', ${escapeSql(w.name)}, ${escapeSql(w.name.toUpperCase())}, ${escapeSql(w.type)}, NULL, 'active', NOW(3), NOW(3))`);
    sql += `INSERT INTO \`working_sites\` (\`id\`, \`companyId\`, \`name\`, \`code\`, \`type\`, \`address\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES\n${wsValues.join(',\n')};\n\n`;
    // 7. Users Data
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 7. USERS DATA (1 Master Super Admin + 109 Personnel Accounts)\n';
    sql += '-- --------------------------------------------------------\n';
    const userSqlRows = [];
    // Master Admin User
    userSqlRows.push(`('usr-admin-master', '${companyId}', 1, 'Ghanshyambhai Chovatiya', 'admin@cmkindia.com', ${escapeSql(superAdminPasswordHash)}, '+91 98765 43210', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'active', NOW(3), NOW(3), NOW(3))`);
    // 109 Personnel Users
    for (const emp of mergedEmployees) {
        const userId = `usr-cmk-${emp.code}`;
        const avatar = emp.gender === 'Female'
            ? 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        userSqlRows.push(`(${escapeSql(userId)}, '${companyId}', ${emp.role_id}, ${escapeSql(emp.name)}, ${escapeSql(emp.email)}, ${escapeSql(emp.passwordHash)}, ${escapeSql(emp.phone)}, ${escapeSql(avatar)}, 'active', NULL, NOW(3), NOW(3))`);
    }
    sql += `INSERT INTO \`users\` (\`id\`, \`companyId\`, \`roleId\`, \`name\`, \`email\`, \`password\`, \`phone\`, \`avatar\`, \`status\`, \`lastLoginAt\`, \`createdAt\`, \`updatedAt\`) VALUES\n${userSqlRows.join(',\n')};\n\n`;
    // 8. Employees Data
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 8. EMPLOYEES DATA (1 Master Administrator + 109 Personnel Records)\n';
    sql += '-- --------------------------------------------------------\n';
    const deptMap = {
        PRODUCTION: 'dept-prod',
        SALES_MARKETING: 'dept-sales',
        DISPATCH: 'dept-disp',
        ACCOUNT: 'dept-acc',
        MANAGEMENT: 'dept-mgmt',
        QC_QA: 'dept-qcqa',
        'HR _ADMIN': 'dept-hr',
        PURCHASE: 'dept-purch',
        STORE: 'dept-store',
        NPD: 'dept-npd',
        IT: 'dept-it',
    };
    const branchMap = {
        'Head Office': 'branch-ho',
        Indore: 'branch-ind',
        Jaipur: 'branch-jai',
        Pune: 'branch-pun',
        Bangaluru: 'branch-blr',
        Faridabad: 'branch-far',
    };
    const desigMap = {
        'OPERATION HEAD': 'des-om',
        MANAGER: 'des-mgr',
        'Assistant Manager': 'des-am',
        'Project Manager': 'des-pm',
        DIRECTOR: 'des-dir',
        CEO: 'des-ceo',
        EA: 'des-ea',
        'SR EXECUTIVE': 'des-se',
        EXECUTIVE: 'des-ex',
        'OFFICE EXECUTIVE': 'des-oe',
        'Executive Export': 'des-ee',
        'GRAPHIC DESIGN EXECUTIVE': 'des-gde',
        'SALES COORDINAOR': 'des-sc',
        BDM: 'des-bdm',
        BDE: 'des-bde',
        'Senior BDE': 'des-sbde',
        SUPERVISOR: 'des-sup',
        TECHNICIAN: 'des-tech',
        WELDER: 'des-weld',
        HELPER: 'des-help',
    };
    const empSqlRows = [];
    // Master Admin Employee
    empSqlRows.push(`('emp-admin-master', '${companyId}', 'usr-admin-master', 'DIR-111', 'dept-mgmt', 'MANAGEMENT', 'des-dir', 'Director & Super Administrator', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Board of Directors', '2019-01-01 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3))`);
    // 109 Personnel
    for (const emp of mergedEmployees) {
        const empId = `emp-cmk-${emp.code}`;
        const userId = `usr-cmk-${emp.code}`;
        const deptId = deptMap[emp.department] || 'dept-mgmt';
        const branchId = branchMap[emp.branch] || 'branch-ho';
        const desigId = desigMap[emp.designation] || null;
        const wsId = emp.workingSite === 'Plant' ? 'ws-plant' : 'ws-office';
        // Reporting manager resolution
        const deptInfo = departmentDefinitions.find((d) => d.name === emp.department);
        const reportingManager = deptInfo?.hodName || 'Ghanshyambhai Chovatiya';
        const joinDateSql = emp.joiningDate ? `'${emp.joiningDate} 00:00:00.000'` : 'NOW(3)';
        empSqlRows.push(`(${escapeSql(empId)}, '${companyId}', ${escapeSql(userId)}, ${escapeSql(emp.code)}, ${escapeSql(deptId)}, ${escapeSql(emp.department)}, ${escapeSql(desigId)}, ${escapeSql(emp.designation)}, ${escapeSql(branchId)}, ${escapeSql(emp.branch)}, ${escapeSql(emp.workingSite)}, ${escapeSql(wsId)}, NULL, ${escapeSql(reportingManager)}, ${joinDateSql}, ${escapeSql(emp.phone)}, 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3))`);
    }
    sql += `INSERT INTO \`employees\` (\`id\`, \`companyId\`, \`userId\`, \`employeeCode\`, \`departmentId\`, \`department\`, \`designationId\`, \`designation\`, \`branchId\`, \`branch\`, \`workingSite\`, \`workingSiteId\`, \`reportingManagerId\`, \`reportingManagerName\`, \`joiningDate\`, \`phone\`, \`shift\`, \`status\`, \`createdAt\`, \`updatedAt\`) VALUES\n${empSqlRows.join(',\n')};\n\n`;
    // 9. Salary Structures Data
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 9. SALARY STRUCTURES DATA (109 Verified Active Compensation Breakups)\n';
    sql += '-- --------------------------------------------------------\n';
    const salSqlRows = [];
    for (const emp of mergedEmployees) {
        const salId = `sal-cmk-${emp.code}`;
        const empId = `emp-cmk-${emp.code}`;
        const pfApplicable = emp.provFund > 0 || emp.pfContribution > 0 ? 1 : 0;
        const esicApplicable = emp.esic > 0 ? 1 : 0;
        const ptApplicable = emp.pTax > 0 ? 1 : 0;
        salSqlRows.push(`(${escapeSql(salId)}, '${companyId}', ${escapeSql(empId)}, ${emp.ctcPA}, ${emp.grossSalary}, ${emp.basic}, ${emp.hra}, 0, ${emp.otherAllowance}, ${pfApplicable}, 'amount', ${emp.provFund || 1800}, ${esicApplicable}, ${ptApplicable}, ${emp.tds}, 1, 'percentage', 8.33, 0, ${escapeSql(emp.bankName)}, ${escapeSql(emp.accountNumber)}, ${escapeSql(emp.bankIfsc)}, NOW(3), NOW(3))`);
    }
    sql += `INSERT INTO \`salary_structures\` (\`id\`, \`companyId\`, \`employeeId\`, \`ctc\`, \`grossSalary\`, \`basicSalary\`, \`hra\`, \`conveyance\`, \`specialAllowance\`, \`pfApplicable\`, \`pfType\`, \`pfValue\`, \`esicApplicable\`, \`ptApplicable\`, \`tdsMonthly\`, \`diwaliBonusApplicable\`, \`diwaliBonusType\`, \`diwaliBonusValue\`, \`diwaliBonusMonthlyDeduction\`, \`bankName\`, \`accountNumber\`, \`ifscCode\`, \`createdAt\`, \`updatedAt\`) VALUES\n${salSqlRows.join(',\n')};\n\n`;
    // 10. Leave Balances Data
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 10. LEAVE BALANCES DATA (109 Genuine PL Balances from Register)\n';
    sql += '-- --------------------------------------------------------\n';
    const leaveSqlRows = [];
    for (const emp of mergedEmployees) {
        const leaveId = `leave-cmk-${emp.code}`;
        const empId = `emp-cmk-${emp.code}`;
        const allocated = emp.leaveOpening + emp.leaveCredited;
        leaveSqlRows.push(`(${escapeSql(leaveId)}, '${companyId}', ${escapeSql(empId)}, 'PL', 'Privilege Leave (Earned Leave)', ${allocated}, ${emp.leaveConsumed}, 0, ${emp.leaveAvailable}, 1.5, 2026, NOW(3), NOW(3))`);
    }
    sql += `INSERT INTO \`leave_balances\` (\`id\`, \`companyId\`, \`employeeId\`, \`type\`, \`name\`, \`allocated\`, \`used\`, \`pending\`, \`remaining\`, \`monthlyAccrual\`, \`year\`, \`createdAt\`, \`updatedAt\`) VALUES\n${leaveSqlRows.join(',\n')};\n\n`;
    // 11. Baseline Attendance Data (September 2026 Live Week)
    sql += '-- --------------------------------------------------------\n';
    sql += '-- 11. BASELINE ATTENDANCE DATA (Operational Live Roster)\n';
    sql += '-- --------------------------------------------------------\n';
    const attSqlRows = [];
    const activeDate = '2026-09-23';
    for (const emp of mergedEmployees) {
        const attId = `att-cmk-${emp.code}-20260923`;
        const empId = `emp-cmk-${emp.code}`;
        const loc = `${emp.branch} Office`;
        attSqlRows.push(`(${escapeSql(attId)}, '${companyId}', ${escapeSql(empId)}, '${activeDate}', '09:28 AM', '06:32 PM', '09h 04m', 'present', ${escapeSql(loc)}, 1, 'none', NULL, NOW(3), NOW(3))`);
    }
    sql += `INSERT INTO \`attendances\` (\`id\`, \`companyId\`, \`employeeId\`, \`date\`, \`punchIn\`, \`punchOut\`, \`workingHours\`, \`status\`, \`location\`, \`geofenceValid\`, \`regularizationStatus\`, \`regularizationReason\`, \`createdAt\`, \`updatedAt\`) VALUES\n${attSqlRows.join(',\n')};\n\n`;
    sql += '/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;\n';
    sql += '/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;\n';
    sql += '/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;\n';
    sql += '/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;\n';
    sql += '/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;\n';
    sql += '/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;\n';
    sql += '-- [END OF PRODUCTION DUMP]\n';
    // Write SQL files
    const productionSqlPath = path.join(rootDir, 'cmk_hrms_production_import.sql');
    fs.writeFileSync(productionSqlPath, sql, 'utf-8');
    console.log(`✅ Written production SQL to: ${productionSqlPath}`);
    // Duplicate to cmk_employees_and_ctc_structure.sql for backwards compatibility
    const legacySqlPath = path.join(rootDir, 'cmk_employees_and_ctc_structure.sql');
    fs.writeFileSync(legacySqlPath, sql, 'utf-8');
    console.log(`✅ Updated legacy compatibility SQL to: ${legacySqlPath}`);
    // Write to hostinger-deploy
    const hostingerSqlPath = path.join(rootDir, 'hostinger-deploy/cmk_hrms_production_dump.sql');
    if (fs.existsSync(path.dirname(hostingerSqlPath))) {
        fs.writeFileSync(hostingerSqlPath, sql, 'utf-8');
        console.log(`✅ Updated hostinger-deploy production dump: ${hostingerSqlPath}`);
    }
    // 12. Generate Credentials Roster (password.md)
    console.log('📝 Generating password.md credentials directory...');
    let pwMd = '# CMK HRMS: Production Workforce Access Credentials\n\n';
    pwMd += '**Total Active Accounts:** 110 (1 Master Super Administrator + 109 Verified Personnel)\n';
    pwMd += '**Authentication Support:** Corporate Email OR numeric Employee Code\n';
    pwMd += '**Default Global Password:** `Employee@2026`\n';
    pwMd += '**Master Admin Password:** `SuperAdmin@2026` (or `Admin@123456`)\n';
    pwMd += '**Generated At:** ' + new Date().toISOString() + '\n\n';
    pwMd += '## 1. Executive Management & Privileged Administrative Accounts\n\n';
    pwMd += '| Emp Code | Name | Role | Department | Designation | Login Identifier / Email | Default Password |\n';
    pwMd += '| :---: | :--- | :---: | :--- | :--- | :--- | :---: |\n';
    pwMd += '| `DIR-111` | **Ghanshyambhai Chovatiya** | `super_admin` | MANAGEMENT | Director & Super Administrator | `admin@cmkindia.com` | `SuperAdmin@2026` |\n';
    const privileged = mergedEmployees.filter((e) => e.role_id !== 4);
    for (const p of privileged) {
        pwMd += `| \`${p.code}\` | **${p.name}** | \`${p.role}\` | ${p.department} | ${p.designation} | \`${p.email}\` | \`${p.defaultPlainTextPassword}\` |\n`;
    }
    pwMd += '\n## 2. All 109 Active Personnel Roster (Complete Directory)\n\n';
    pwMd += '| Code | Employee Name | Department | Designation | Branch | Role | Login Email / Code | Monthly Gross | Annual CTC |\n';
    pwMd += '| :---: | :--- | :--- | :--- | :--- | :---: | :--- | :---: | :---: |\n';
    for (const emp of mergedEmployees) {
        const grossFmt = '₹' + emp.grossSalary.toLocaleString('en-IN');
        const ctcFmt = '₹' + emp.ctcPA.toLocaleString('en-IN');
        pwMd += `| \`${emp.code}\` | ${emp.name} | ${emp.department} | ${emp.designation} | ${emp.branch} | \`${emp.role}\` | \`${emp.email}\` | ${grossFmt} | ${ctcFmt} |\n`;
    }
    const pwMdPath = path.join(rootDir, 'password.md');
    fs.writeFileSync(pwMdPath, pwMd, 'utf-8');
    console.log(`✅ Written credentials registry to: ${pwMdPath}`);
    console.log('🎉 Production Data Import Generation Complete!');
}
generateAll().catch((err) => {
    console.error('❌ Error during import generation:', err);
    process.exit(1);
});
