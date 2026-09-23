import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { prisma } from '../config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function main() {
    console.log('🚀 Starting Salary Structure & CTC Ingestion for all 290 Employees...');
    // 1. Parse Excel CTC Data
    const rootDir = path.resolve(__dirname, '../../../');
    let ctcRows = [];
    try {
        const output = execSync('python3 scratch/parse_excel.py', { cwd: rootDir }).toString();
        ctcRows = JSON.parse(output);
        console.log(`📋 Parsed ${ctcRows.length} CTC records from Employee CTC (1).xlsx`);
    }
    catch (err) {
        console.warn('⚠️ Could not run scratch/parse_excel.py:', err.message);
    }
    const ctcCodeMap = new Map();
    const ctcNameMap = new Map();
    for (const r of ctcRows) {
        const d = r.data;
        if (d.B)
            ctcCodeMap.set(String(d.B).trim().toLowerCase(), d);
        if (d.C)
            ctcNameMap.set(String(d.C).trim().toLowerCase(), d);
    }
    // 2. Load missing employees JSON for bank details
    const missingDataPath = path.resolve(__dirname, '../data/missing_182_employees.json');
    const missingData = fs.existsSync(missingDataPath)
        ? JSON.parse(fs.readFileSync(missingDataPath, 'utf8'))
        : [];
    const bankMap = new Map();
    for (const m of missingData) {
        if (m.code && m.bankName) {
            bankMap.set(String(m.code).trim().toLowerCase(), m.bankName);
        }
    }
    // 3. Load all DB employees
    const employees = await prisma.employee.findMany({
        include: { user: true, salaryStructure: true },
        orderBy: { createdAt: 'asc' },
    });
    console.log(`🏢 Found ${employees.length} total employees in database.`);
    let excelCount = 0;
    let benchmarkCount = 0;
    for (const emp of employees) {
        const code = String(emp.employeeCode).trim().toLowerCase();
        const name = String(emp.user.name).trim().toLowerCase();
        const d = ctcCodeMap.get(code) || ctcNameMap.get(name);
        let structureData;
        if (d) {
            // Use exact figures from Employee CTC (1).xlsx
            const basicSalary = parseFloat(d.R || '0');
            const hra = parseFloat(d.S || '0');
            const specialAllowance = parseFloat(d.T || '0');
            const grossSalary = parseFloat(d.V || '0');
            let ctc = parseFloat(d.AQ || '0');
            const ctcPm = parseFloat(d.AR || '0');
            if (ctc === 0 && ctcPm > 0) {
                ctc = ctcPm * 12;
            }
            else if (ctc === 0 && grossSalary > 0) {
                ctc = grossSalary * 12;
            }
            const pfValue = parseFloat(d.W || '0');
            const pfApplicable = pfValue > 0;
            const esicValue = parseFloat(d.X || '0');
            const esicApplicable = esicValue > 0;
            const ptValue = parseFloat(d.Y || '0');
            const ptApplicable = ptValue > 0;
            const tdsMonthly = parseFloat(d.Z || '0');
            const diwaliBonusMonthlyDeduction = Math.round(basicSalary * 0.0833);
            structureData = {
                companyId: emp.companyId,
                employeeId: emp.id,
                ctc,
                grossSalary,
                basicSalary,
                hra,
                conveyance: 0,
                specialAllowance,
                pfApplicable,
                pfType: 'amount',
                pfValue,
                esicApplicable,
                ptApplicable,
                tdsMonthly,
                diwaliBonusApplicable: true,
                diwaliBonusType: 'percentage',
                diwaliBonusValue: 8.33,
                diwaliBonusMonthlyDeduction,
                bankName: bankMap.get(code) || 'Indusind Bank',
            };
            excelCount++;
        }
        else {
            // Compute standard benchmark CTC based on designation & department
            const des = (emp.designation || '').toUpperCase();
            const dept = (emp.department || '').toUpperCase();
            let gross = 40000;
            if (des.includes('DIRECTOR') || dept === 'MANAGEMENT') {
                gross = 250000;
            }
            else if (des.includes('CEO')) {
                gross = 200000;
            }
            else if (des.includes('MANAGER') || des.includes('HEAD')) {
                gross = 85000;
            }
            else if (des.includes('SR EXECUTIVE') || des.includes('LEAD') || des.includes('SPECIALIST') || des.includes('BDM')) {
                gross = 55000;
            }
            else if (des.includes('EXECUTIVE') || des.includes('OFFICER') || des.includes('ENGINEER') || des.includes('BDE')) {
                gross = 38000;
            }
            else if (des.includes('SUPERVISOR')) {
                gross = 32000;
            }
            else if (des.includes('WELDER') || des.includes('TECHNICIAN')) {
                gross = 26000;
            }
            else if (des.includes('OPERATOR') || des.includes('WORKER') || des.includes('HELPER')) {
                gross = 21000;
            }
            const ctc = gross * 12;
            const basicSalary = Math.round(gross * 0.50);
            const hra = Math.round(gross * 0.25);
            const specialAllowance = Math.round(gross * 0.25);
            const diwaliBonusMonthlyDeduction = Math.round(basicSalary * 0.0833);
            structureData = {
                companyId: emp.companyId,
                employeeId: emp.id,
                ctc,
                grossSalary: gross,
                basicSalary,
                hra,
                conveyance: 0,
                specialAllowance,
                pfApplicable: true,
                pfType: 'percentage',
                pfValue: 12.0,
                esicApplicable: gross <= 21000,
                ptApplicable: true,
                tdsMonthly: gross > 75000 ? Math.round(gross * 0.08) : 0,
                diwaliBonusApplicable: true,
                diwaliBonusType: 'percentage',
                diwaliBonusValue: 8.33,
                diwaliBonusMonthlyDeduction,
                bankName: bankMap.get(code) || 'State Bank of India',
            };
            benchmarkCount++;
        }
        if (emp.salaryStructure) {
            await prisma.salaryStructure.update({
                where: { employeeId: emp.id },
                data: structureData,
            });
        }
        else {
            await prisma.salaryStructure.create({
                data: structureData,
            });
        }
    }
    console.log(`✅ Upserted ${employees.length} Salary Structures:`);
    console.log(`   - ${excelCount} from Employee CTC (1).xlsx (Exact Payroll Figures)`);
    console.log(`   - ${benchmarkCount} from Enterprise Designation Benchmarks`);
    const totalStructures = await prisma.salaryStructure.count();
    console.log(`📊 Total Salary Structures in Database: ${totalStructures}/${employees.length}`);
}
main()
    .catch((e) => {
    console.error('❌ Error during CTC structure ingestion:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
