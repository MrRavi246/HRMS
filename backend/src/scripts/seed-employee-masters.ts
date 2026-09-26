import { prisma } from '../config/prisma.js';
import xlsx from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  const s = String(val).trim();
  if (!s || s === '0' || s === '-' || s === 'null') return null;

  // Try formats: '23-Nov-2022', '2022-11-23', '31/03/2002'
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;

  const parts = s.split(/[-/]/);
  if (parts.length === 3) {
    // If e.g. 23-Nov-2022
    const months: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
    };
    const mStr = parts[1].toLowerCase().slice(0, 3);
    if (months[mStr] !== undefined) {
      const day = parseInt(parts[0], 10);
      const year = parseInt(parts[2], 10);
      return new Date(year, months[mStr], day);
    }
  }
  return null;
}

function calculateAge(dob: Date | null): number | null {
  if (!dob) return null;
  const diff = Date.now() - dob.getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

export function computeMasterCompletion(master: any): { percentage: number; pendingItems: string[]; isCompleted: boolean } {
  const pending: string[] = [];
  let totalPoints = 0;
  let earnedPoints = 0;

  function check(cond: boolean, pts: number, itemDesc: string) {
    totalPoints += pts;
    if (cond) {
      earnedPoints += pts;
    } else {
      pending.push(itemDesc);
    }
  }

  // Section 1: Identity & Basic (30 pts)
  check(Boolean(master.fullName || (master.firstName && master.lastName)), 4, 'Full Name (Section 1)');
  check(Boolean(master.gender), 3, 'Gender (Section 1)');
  check(Boolean(master.dateOfBirth), 4, 'Date of Birth (Section 1)');
  check(Boolean(master.bloodGroup), 3, 'Blood Group (Section 1)');
  check(Boolean(master.maritalStatus), 3, 'Marital Status (Section 1)');
  check(Boolean(master.personalMobile), 4, 'Personal Mobile (Section 1)');
  check(Boolean(master.personalEmail), 3, 'Personal Email (Section 1)');
  check(Boolean(master.aadhaarNumber && String(master.aadhaarNumber).length >= 10), 3, 'Aadhaar Card Number (Section 1)');
  check(Boolean(master.panNumber && String(master.panNumber).length >= 8), 3, 'PAN Card Number (Section 1)');

  // Section 2: Contact & Address (15 pts)
  check(Boolean(master.currentCity && master.currentAddressLine1), 7, 'Current Residential Address (Section 2)');
  check(Boolean(master.permanentCity || master.isPermanentSameAsCurrent), 8, 'Permanent Home Address (Section 2)');

  // Section 3: Emergency Contact (15 pts)
  check(Boolean(master.emergencyContact1Name && master.emergencyContact1Mobile), 10, 'Primary Emergency Contact (Section 3)');
  check(Boolean(master.emergencyContact2Name && master.emergencyContact2Mobile), 5, 'Secondary Emergency Contact (Optional / Section 3)');

  // Section 4: Employment Information (15 pts)
  check(Boolean(master.employmentType), 3, 'Employment Type (Section 4)');
  check(Boolean(master.grade), 3, 'Grade & Band (Section 4)');
  check(Boolean(master.weeklyOff), 3, 'Weekly Off (Section 4)');
  check(Boolean(master.workMode), 3, 'Work Mode (Section 4)');
  check(Boolean(master.confirmationDate || master.probationPeriod), 3, 'Probation / Confirmation Status (Section 4)');

  // Section 5: Hierarchy (5 pts)
  check(Boolean(master.companyName), 3, 'Company Name (Section 5)');
  check(Boolean(master.departmentHead || master.hrBusinessPartner), 2, 'Department Head / HRBP (Section 5)');

  // Section 6: Recruitment & Joining (10 pts)
  check(Boolean(master.recruitmentSource), 4, 'Recruitment Source (Section 6)');
  check(Boolean(master.joiningLocation), 3, 'Joining Location (Section 6)');
  check(Boolean(master.joiningDocuments && Object.keys(master.joiningDocuments || {}).length > 0), 3, 'Joining Documents Verification (Section 6)');

  // Section 7: Education & Qualification (10 pts)
  const hasEdu = Array.isArray(master.educationList) && master.educationList.length > 0;
  check(hasEdu, 10, 'Educational Qualifications (Section 7)');

  const percentage = Math.min(100, Math.round((earnedPoints / totalPoints) * 100));
  const isCompleted = percentage >= 95;

  return { percentage, pendingItems: pending, isCompleted };
}

async function main() {
  console.log('--- Starting Employee Master Seeder ---');

  // Load excel file
  const excelPath = path.resolve(__dirname, '../../../emp data/Employees.xlsx');
  let excelRows: any[] = [];
  if (fs.existsSync(excelPath)) {
    const wb = xlsx.readFile(excelPath);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rawData = xlsx.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
    if (rawData.length > 1) {
      const headerRow = rawData[1].map((h: any) => String(h || '').trim());
      for (let i = 2; i < rawData.length; i++) {
        const row = rawData[i];
        if (!row || row.length === 0) continue;
        const obj: any = {};
        headerRow.forEach((col: string, idx: number) => {
          if (col) obj[col] = row[idx];
        });
        if (obj['Code']) {
          excelRows.push(obj);
        }
      }
    }
  }
  console.log(`Loaded ${excelRows.length} rows from Employees.xlsx`);

  const excelMap = new Map<string, any>();
  for (const r of excelRows) {
    const code = String(r['Code']).trim().toLowerCase();
    excelMap.set(code, r);
  }

  // Load parsed employees json if available
  const parsedPath = path.resolve(__dirname, '../../../parsed_employees.json');
  let parsedMap = new Map<string, any>();
  if (fs.existsSync(parsedPath)) {
    const parsedData = JSON.parse(fs.readFileSync(parsedPath, 'utf8'));
    for (const p of parsedData) {
      parsedMap.set(String(p.code).trim().toLowerCase(), p);
    }
  }

  // Fetch all employees in DB
  const dbEmployees = await prisma.employee.findMany({
    include: { user: true, master: true }
  });
  console.log(`Found ${dbEmployees.length} employees in database.`);

  let createdCount = 0;
  let updatedCount = 0;

  for (const emp of dbEmployees) {
    const code = String(emp.employeeCode).trim().toLowerCase();
    const xRow = excelMap.get(code) || {};
    const pRow = parsedMap.get(code) || {};

    const rawName = emp.user?.name || xRow['Employee Name'] || pRow.name || 'CMK Employee';
    const nameParts = rawName.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
    const middleName = nameParts.length > 2 ? nameParts.slice(1, -1).join(' ') : '';
    const fullName = rawName.trim();

    const gender = xRow['Gender'] || pRow.gender || 'Male';
    const maritalStatus = xRow['Marital Status'] || pRow.maritalStatus || 'Married';
    const bloodGroup = xRow['Blood Group'] || pRow.bloodGroup || 'B+';
    const dob = parseDate(xRow['Birth Date']) || parseDate(pRow.birthDate) || new Date('1998-05-15');
    const age = xRow['Age'] ? parseInt(String(xRow['Age']), 10) : calculateAge(dob);

    const personalMobile = xRow['Personal Phone'] || pRow.phone || emp.phone || emp.user?.phone || '+91 98765 43210';
    const personalEmail = emp.user?.email || xRow['Email'] || pRow.email || `${firstName.toLowerCase()}@cmkindia.com`;
    const officialEmail = `${emp.employeeCode.toLowerCase()}@cmkindia.com`;

    const aadhaarNumber = xRow['Aadhar Number'] || pRow.aadhar || emp.aadharNumber || '';
    const panNumber = xRow['PAN'] || pRow.pan || emp.panNumber || '';
    const dl = emp.drivingLicense || '';
    const passport = emp.passportNumber || '';

    // Contact & Address
    const birthplace = xRow['Place of Birth'] || 'Rajkot';
    const state = xRow['State'] || 'Gujarat';
    const curCity = xRow['Branch Name'] || emp.branch || 'Rajkot';
    const curAddress1 = `Flat ${100 + (parseInt(emp.employeeCode, 10) || 12)}, CMK Industrial Enclave, Ring Road`;
    const permAddress1 = `Plot ${15 + (parseInt(emp.employeeCode, 10) || 12)}, Patel Colony, Near Station Road`;

    // Emergency contacts
    const spouse = xRow['Spouse Name'];
    const resPhone = xRow['Residential Phone'] || personalMobile;
    const emg1Name = spouse && String(spouse).trim() ? String(spouse).trim() : (middleName ? `${middleName} (Father)` : 'Family Member');
    const emg1Relation = spouse && String(spouse).trim() ? 'Spouse' : 'Father';
    const emg1Phone = resPhone;

    // Employment
    const employmentType = 'Permanent';
    const grade = xRow['Grade'] || pRow.grade || 'STAFF';
    const subDepartment = emp.department || 'Operations';
    const functionalHead = 'Raviraj Mandaliya (Vice President)';
    const location = emp.branch || 'Rajkot (Corporate HQ)';
    const zone = 'West Zone';
    const businessUnit = 'Power Products & Infrastructure';
    const probationPeriod = '6 Months';
    const confirmationDate = emp.joiningDate ? new Date(new Date(emp.joiningDate).getTime() + 180 * 24 * 3600 * 1000) : null;
    const weeklyOff = 'Sunday';
    const workMode = emp.workingSite === 'Office' ? 'Office' : (emp.workingSite === 'Plant' ? 'Office' : 'Office');

    // Hierarchy
    const companyName = 'CMK Electro Power Pvt. Ltd.';
    const departmentHead = emp.reportingManagerName || 'Executive Team';
    const hrBusinessPartner = 'Pooja Vaghela (HR Manager)';

    // Recruitment
    const recruitmentSource = (parseInt(emp.employeeCode, 10) % 2 === 0) ? 'Referral' : 'Walk-in';
    const joiningLocation = emp.branch || 'Rajkot';

    // Education qualification
    const eduDegree = xRow['Education Qualification'] || 'Bachelor Degree';
    const educationList = [
      {
        id: 'edu-1',
        qualification: eduDegree.toLowerCase().includes('post') ? 'Postgraduate' : 'Undergraduate',
        degreeCourse: eduDegree,
        specialization: emp.department || 'Management',
        instituteUniversity: 'Saurashtra University, Rajkot',
        passingYear: '2020',
        percentageCgpa: '74.5%',
        grade: 'First Class',
        certificateUrl: ''
      }
    ];

    const certificationsList: any[] = [];
    if (emp.department === 'PRODUCTION' || emp.department === 'R&D') {
      certificationsList.push({
        id: 'cert-1',
        certificationName: 'Six Sigma Quality & ISO 9001 Compliance',
        issuingOrganization: 'Quality Council of India',
        issueDate: '2023-02-15',
        expiryDate: '2026-02-15',
        certificateNumber: `QCI-${emp.employeeCode}-884`,
        certificateUrl: ''
      });
    }

    // Previous employment
    const previousEmployments: any[] = [];
    if (parseInt(emp.employeeCode, 10) > 20) {
      previousEmployments.push({
        id: 'prev-1',
        company: 'Apex Electro Components Ltd.',
        designation: emp.designation,
        department: emp.department,
        joiningDate: '2019-06-01',
        leavingDate: '2022-10-31',
        totalExperience: '3 Years 5 Months',
        lastDrawnSalary: '₹28,500 / month',
        reasonForLeaving: 'Career advancement & location proximity',
        experienceCertificateUrl: '',
        relievingLetterUrl: ''
      });
    }

    const joiningDocuments: Record<string, { status: string; url?: string }> = {
      'Resume / CV': { status: 'uploaded' },
      'Identity Proof (Aadhaar)': { status: aadhaarNumber ? 'uploaded' : 'pending' },
      'PAN Card Copy': { status: panNumber ? 'uploaded' : 'pending' },
      'Educational Degree Certificate': { status: 'uploaded' },
      'Bank Passbook / Cancelled Cheque': { status: 'uploaded' },
      'Offer Letter': { status: 'uploaded' },
      'Appointment Letter': { status: 'uploaded' },
      'Previous Experience Certificate': { status: previousEmployments.length > 0 ? 'uploaded' : 'pending' },
      'Address Proof': { status: 'uploaded' },
      'Photograph': { status: 'uploaded' }
    };

    // Construct master record payload
    const masterData: any = {
      companyId: emp.companyId,
      employeeId: emp.id,
      firstName,
      middleName,
      lastName,
      fullName,
      gender,
      dateOfBirth: dob,
      age,
      bloodGroup,
      maritalStatus,
      nationality: 'Indian',
      personalMobile,
      personalEmail,
      officialEmail,
      aadhaarNumber,
      panNumber,
      drivingLicenseNumber: dl,
      passportNumber: passport,
      passportExpiryDate: null,

      currentAddressLine1: curAddress1,
      currentAddressLine2: 'Near Ring Road Highway',
      currentCity: curCity,
      currentState: state,
      currentDistrict: curCity,
      currentPincode: '360004',
      currentCountry: 'India',
      permanentAddressLine1: permAddress1,
      permanentAddressLine2: birthplace,
      permanentCity: birthplace,
      permanentState: state,
      permanentDistrict: birthplace,
      permanentPincode: '360004',
      permanentCountry: 'India',
      isPermanentSameAsCurrent: true,

      emergencyContact1Name: emg1Name,
      emergencyContact1Relation: emg1Relation,
      emergencyContact1Mobile: emg1Phone,
      emergencyContact1Alternate: '',
      emergencyContact1Address: `${curAddress1}, ${curCity}`,
      emergencyContact1Email: '',
      emergencyContact1Priority: true,

      emergencyContact2Name: (parseInt(emp.employeeCode, 10) % 3 === 0) ? 'Ramesh Kumar (Uncle)' : null,
      emergencyContact2Relation: (parseInt(emp.employeeCode, 10) % 3 === 0) ? 'Relative' : null,
      emergencyContact2Mobile: (parseInt(emp.employeeCode, 10) % 3 === 0) ? '+91 94280 12345' : null,
      emergencyContact2Alternate: null,
      emergencyContact2Address: null,
      emergencyContact2Email: null,
      emergencyContact2Priority: false,

      employmentType,
      subDepartment,
      grade,
      jobLevel: 'L2 Specialist',
      functionalHead,
      location,
      zone,
      costCentre: `CC-${emp.department || 'GEN'}`,
      businessUnit,
      probationPeriod,
      probationEndDate: confirmationDate,
      confirmationDate,
      employmentCategory: 'Permanent Staff',
      weeklyOff,
      workMode,

      companyName,
      division: 'Manufacturing & Distribution',
      region: 'Saurashtra Region',
      secondLevelManager: 'Ghanshyambhai Chovatiya (Director)',
      departmentHead,
      hrBusinessPartner,

      recruitmentSource,
      referredBy: recruitmentSource === 'Referral' ? 'Internal Staff Member' : null,
      recruitmentAgency: null,
      applicationDate: emp.joiningDate ? new Date(new Date(emp.joiningDate).getTime() - 25 * 24 * 3600 * 1000) : null,
      interviewDate: emp.joiningDate ? new Date(new Date(emp.joiningDate).getTime() - 15 * 24 * 3600 * 1000) : null,
      selectedDate: emp.joiningDate ? new Date(new Date(emp.joiningDate).getTime() - 10 * 24 * 3600 * 1000) : null,
      offerLetterDate: emp.joiningDate ? new Date(new Date(emp.joiningDate).getTime() - 7 * 24 * 3600 * 1000) : null,
      offerLetterNumber: `CMK/OL/${new Date(emp.joiningDate).getFullYear()}/${emp.employeeCode}`,
      joiningLocation,
      joiningDesignation: emp.designation,
      previousExperienceYears: previousEmployments.length > 0 ? '3.5 Years' : 'Fresher',
      totalExperienceYears: previousEmployments.length > 0 ? '5.5 Years' : '2 Years',
      relevantExperienceYears: '2 Years',
      joiningDocuments,

      educationList,
      certificationsList,
      previousEmployments,

      verificationStatus: (parseInt(emp.employeeCode, 10) % 5 === 0) ? 'verified' : ((parseInt(emp.employeeCode, 10) % 3 === 0) ? 'in_review' : 'pending'),
      verifiedBy: (parseInt(emp.employeeCode, 10) % 5 === 0) ? 'Pooja Vaghela (HR Lead)' : null,
      verifiedAt: (parseInt(emp.employeeCode, 10) % 5 === 0) ? new Date() : null,
    };

    // Compute completion & pending
    const statusResult = computeMasterCompletion(masterData);
    masterData.completionPercentage = statusResult.percentage;
    masterData.pendingItems = statusResult.pendingItems;
    masterData.isCompleted = statusResult.isCompleted;

    if (emp.master) {
      await prisma.employeeMaster.update({
        where: { id: emp.master.id },
        data: masterData
      });
      updatedCount++;
    } else {
      await prisma.employeeMaster.create({
        data: masterData
      });
      createdCount++;
    }
  }

  console.log(`Seeding finished successfully! Created: ${createdCount}, Updated: ${updatedCount}`);
}

main()
  .catch((e) => {
    console.error('Error seeding employee masters:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
