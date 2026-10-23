import assert from 'assert';
import { ResumeParserService } from '../services/resumeParser.service.js';

async function runTests() {
  console.log('--- Running Resume Parser Service Unit Tests ---');

  // Test 1: Synthetic Detailed Resume (Mechanical & Quality Engineer)
  const syntheticResume1 = `
    RAJESH KUMAR SHARMA
    Email: rajesh.sharma@example.com | Phone: +91 98765 43210
    Location: Ahmedabad, Gujarat
    Current Designation: Senior Quality Assurance Engineer
    Current CTC: 6.5 LPA | Expected CTC: 8.5 LPA | Notice Period: 30 days

    PROFESSIONAL SUMMARY:
    Experienced Quality Engineer with 5.5 years of experience in precision automotive component manufacturing.
    Proficient in QMS, Lean principles, and manufacturing engineering.

    CORE COMPETENCIES:
    • Quality Control, Quality Assurance, Six Sigma, 5S Methodology, Kaizen
    • AutoCAD, SolidWorks, GD&T, CMM Inspection, Root Cause Analysis, FMEA
    • ISO 9001, PPAP & APQP, Industrial Wiring

    WORK EXPERIENCE:
    Senior QA Engineer | Precision Auto Components Ltd, Ahmedabad
    July 2021 to Present
    - Handled PPAP documentation and APQP quality planning for OEM clients.
    - Reduced scrap rate by 18% using Six Sigma DMAIC methodology and 5S workplace organization.

    Quality Engineer | Gujarat Tech Forge, Vadodara
    January 2019 to June 2021
    - Performed CMM inspection, GD&T verification, and vendor part approval.

    EDUCATION:
    - B.E in Mechanical Engineering (2018), Gujarat Technological University
    - Diploma in Mechanical Engineering (2015), Government Polytechnic
  `;

  const parsed1 = ResumeParserService.parseResumeText(syntheticResume1, 'Rajesh_Sharma_Resume.pdf');
  console.log('\n--- Synthetic Resume 1 (Mechanical QA Engineer) ---');
  console.log('Extracted Name:', parsed1.name);
  console.log('Extracted Email:', parsed1.email);
  console.log('Extracted Phone:', parsed1.phone);
  console.log('Phone Normalized:', parsed1.phoneNormalized);
  console.log('Total Experience Years:', parsed1.totalExperienceYears);
  console.log('Current Designation:', parsed1.currentDesignation);
  console.log('Location:', parsed1.currentLocation);
  console.log('Skills Count:', parsed1.skills.length, 'Skills:', parsed1.skills);
  console.log('Current CTC:', parsed1.currentCtc, 'Expected CTC:', parsed1.expectedCtc, 'Notice Days:', parsed1.noticePeriodDays);
  console.log('Parse Confidence:', parsed1.parseConfidence, 'Parse Status:', parsed1.parseStatus, 'Needs Review:', parsed1.needsReview);

  assert.strictEqual(parsed1.name, 'Rajesh Kumar Sharma');
  assert.strictEqual(parsed1.email, 'rajesh.sharma@example.com');
  assert.strictEqual(parsed1.phoneNormalized, '9876543210');
  assert.strictEqual(parsed1.totalExperienceYears, 5.5);
  assert.strictEqual(parsed1.currentLocation, 'Ahmedabad');
  assert.strictEqual(parsed1.currentDesignation, 'Senior Quality Assurance Engineer');
  assert.ok(parsed1.skills.includes('AutoCAD'));
  assert.ok(parsed1.skills.includes('Quality Assurance'));
  assert.ok(parsed1.skills.includes('Six Sigma'));
  assert.ok(parsed1.skills.includes('5S Methodology'));
  assert.strictEqual(parsed1.currentCtc, 650000);
  assert.strictEqual(parsed1.expectedCtc, 850000);
  assert.strictEqual(parsed1.noticePeriodDays, 30);
  assert.strictEqual(parsed1.needsReview, false);
  assert.strictEqual(parsed1.parseStatus, 'parsed');
  console.log('✓ Synthetic Resume 1 passed all assertions!');

  // Test 2: Synthetic Software Developer Resume (DOCX text with implicit experience)
  const syntheticResume2 = `
    ANANYA VERMA
    Bangalore, Karnataka
    ananya.verma.dev@gmail.com
    9123456789

    Full Stack Web Developer
    Total Experience: 3 Years

    Technical Skills:
    React, TypeScript, Node.js, JavaScript, Python, REST APIs, Docker, Git, MySQL, HTML5

    Employment History:
    Full Stack Developer - CloudWave Solutions, Bengaluru
    2021 to 2024
    - Built responsive web interfaces with React and TypeScript.
    - Designed RESTful microservices with Node.js and MySQL databases.

    Education:
    Bachelor of Technology (B.Tech) in Computer Science, 2021
  `;

  const parsed2 = ResumeParserService.parseResumeText(syntheticResume2, 'Ananya_Verma.docx');
  console.log('\n--- Synthetic Resume 2 (Full Stack Developer) ---');
  console.log('Extracted Name:', parsed2.name);
  console.log('Extracted Email:', parsed2.email);
  console.log('Phone Normalized:', parsed2.phoneNormalized);
  console.log('Total Experience Years:', parsed2.totalExperienceYears);
  console.log('Skills:', parsed2.skills);
  console.log('Parse Confidence:', parsed2.parseConfidence, 'Parse Status:', parsed2.parseStatus);

  assert.strictEqual(parsed2.name, 'Ananya Verma');
  assert.strictEqual(parsed2.email, 'ananya.verma.dev@gmail.com');
  assert.strictEqual(parsed2.phoneNormalized, '9123456789');
  assert.strictEqual(parsed2.totalExperienceYears, 3);
  assert.ok(parsed2.skills.includes('React'));
  assert.ok(parsed2.skills.includes('TypeScript'));
  assert.ok(parsed2.skills.includes('Node.js'));
  assert.strictEqual(parsed2.needsReview, false);
  assert.strictEqual(parsed2.parseStatus, 'parsed');
  console.log('✓ Synthetic Resume 2 passed all assertions!');

  // Test 3: Synthetic Scanned / Empty Resume (Fallback test)
  const syntheticEmpty = '      ';
  const parsed3 = ResumeParserService.parseResumeText(syntheticEmpty, 'Scanned_Doc_Candidate_Mohit.pdf');
  console.log('\n--- Synthetic Resume 3 (Scanned / Empty Fallback) ---');
  console.log('Extracted Name:', parsed3.name);
  console.log('Parse Confidence:', parsed3.parseConfidence);
  console.log('Parse Status:', parsed3.parseStatus);
  console.log('Needs Review:', parsed3.needsReview);
  console.log('Parse Notes:', parsed3.parseNotes);

  assert.strictEqual(parsed3.name, 'Scanned Candidate Mohit');
  assert.strictEqual(parsed3.parseConfidence, 0);
  assert.strictEqual(parsed3.parseStatus, 'failed');
  assert.strictEqual(parsed3.needsReview, true);
  assert.ok(parsed3.parseNotes?.includes('Scanned or unsupported file'));
  console.log('✓ Synthetic Resume 3 (Empty/Scanned) passed all assertions!');

  console.log('\n--- ALL RESUME PARSER UNIT TESTS PASSED SUCCESSFULLY! ---');
}

runTests().catch((e) => {
  console.error('Test failure:', e);
  process.exit(1);
});
