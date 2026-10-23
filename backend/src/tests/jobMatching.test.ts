import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  evaluateCandidateMatch,
  computeCosineSimilarity,
  JobMatchingInput,
  CandidateMatchingInput,
} from '../services/jobMatching.service.js';

describe('Job Matching Engine Unit Tests', () => {
  it('1. Perfect Match gives 100 overall score', () => {
    const job: JobMatchingInput = {
      id: 'job-1',
      title: 'Senior Mechanical Design Engineer',
      department: 'Mechanical Design',
      location: 'Pune Plant',
      description: 'Looking for a senior CAD design engineer experienced in SolidWorks and AutoCAD.',
      requiredSkills: ['SolidWorks', 'AutoCAD'],
      preferredSkills: ['GD&T', 'Sheet Metal'],
      minExperienceYears: 3,
      maxExperienceYears: 6,
      educationRequired: 'B.E',
    };

    const candidate: CandidateMatchingInput = {
      id: 'cand-1',
      name: 'Rohan Sharma',
      role: 'Mechanical Design Engineer',
      currentDesignation: 'Senior Design Engineer',
      currentLocation: 'Pune',
      totalExperienceYears: 4.5,
      skills: ['SolidWorks', 'AutoCAD', 'GD&T', 'Sheet Metal'],
      education: [{ degree: 'B.E Mechanical Engineering', year: '2019' }],
      resumeText: 'Senior Mechanical Design Engineer in Pune specializing in SolidWorks, AutoCAD 3D modelling, GD&T, and Sheet Metal design.',
    };

    const result = evaluateCandidateMatch(job, candidate);
    assert.strictEqual(result.overallScore, 100);
    assert.strictEqual(result.breakdown.requiredSkillsScore, 50);
    assert.strictEqual(result.breakdown.preferredSkillsScore, 10);
    assert.strictEqual(result.breakdown.experienceScore, 20);
    assert.strictEqual(result.breakdown.experience.fit, 'perfect');
    assert.strictEqual(result.breakdown.educationMatch, true);
    assert.strictEqual(result.breakdown.locationMatch, true);
    assert.deepStrictEqual(result.breakdown.missingRequired, []);
  });

  it('2. Partial Skills computes proportional score with missing skills reported', () => {
    const job: JobMatchingInput = {
      id: 'job-2',
      title: 'PLC Automation Engineer',
      department: 'Automation',
      location: 'Bangalore, hybrid',
      requiredSkills: ['PLC Programming', 'SCADA Systems'], // 2 skills: 25 pts each
      preferredSkills: ['HMI Design', 'VFD / Drives'],
      minExperienceYears: 2,
      maxExperienceYears: 5,
    };

    const candidate: CandidateMatchingInput = {
      id: 'cand-2',
      name: 'Vikram Singh',
      role: 'Junior Engineer',
      skills: ['PLC Programming'], // has 1 of 2 required -> 25 pts; 0 preferred -> 0 pts
      totalExperienceYears: 3,
    };

    const result = evaluateCandidateMatch(job, candidate);
    assert.strictEqual(result.breakdown.requiredSkillsScore, 25);
    assert.strictEqual(result.breakdown.preferredSkillsScore, 0);
    assert.deepStrictEqual(result.breakdown.matchedRequired, ['PLC Programming']);
    assert.deepStrictEqual(result.breakdown.missingRequired, ['SCADA Systems']);
  });

  it('3. Under and Over Experience calculates appropriate decay', () => {
    const job: JobMatchingInput = {
      id: 'job-3',
      title: 'Quality Manager',
      minExperienceYears: 5,
      maxExperienceYears: 10,
      requiredSkills: [],
    };

    // Candidate A: Under-experienced (2 years instead of 5)
    const candUnder: CandidateMatchingInput = {
      id: 'cand-under',
      name: 'Amit Patel',
      totalExperienceYears: 2,
    };
    const resUnder = evaluateCandidateMatch(job, candUnder);
    assert.strictEqual(resUnder.breakdown.experience.fit, 'under');
    assert.ok(resUnder.breakdown.experienceScore < 20);
    assert.ok(resUnder.breakdown.experienceScore > 0);

    // Candidate B: Over-experienced (15 years instead of max 10)
    const candOver: CandidateMatchingInput = {
      id: 'cand-over',
      name: 'Rajesh Verma',
      totalExperienceYears: 15,
    };
    const resOver = evaluateCandidateMatch(job, candOver);
    assert.strictEqual(resOver.breakdown.experience.fit, 'over');
    assert.ok(resOver.breakdown.experienceScore < 20);
    assert.ok(resOver.breakdown.experienceScore >= 10); // Mild decay for over-qualification
  });

  it('4. No-skills job derives required skills from JD text and sets derivedFromJd flag', () => {
    const job: JobMatchingInput = {
      id: 'job-4',
      title: 'Tally Accountant',
      description: 'We need an experienced accountant proficient in Tally Prime, GST Filing, and TDS returns.',
      requiredSkills: [], // No explicit structured skills
      preferredSkills: [],
    };

    const candidate: CandidateMatchingInput = {
      id: 'cand-4',
      name: 'Sunita Rao',
      skills: ['Tally ERP / Prime', 'GST Filing & Compliance'],
      totalExperienceYears: 3,
    };

    const result = evaluateCandidateMatch(job, candidate);
    assert.strictEqual(result.derivedFromJd, true);
    assert.ok(result.breakdown.matchedRequired.length > 0);
  });

  it('5. Alias matching recognizes synonyms (e.g. 2d cad -> AutoCAD, g-code -> CNC)', () => {
    const job: JobMatchingInput = {
      id: 'job-5',
      title: 'CNC Machine Operator',
      requiredSkills: ['CNC Programming', 'AutoCAD'],
    };

    const candidate: CandidateMatchingInput = {
      id: 'cand-5',
      name: 'Karan Mehra',
      skills: ['g-code', '2d cad'], // aliases for CNC Programming & AutoCAD
      totalExperienceYears: 2,
    };

    const result = evaluateCandidateMatch(job, candidate);
    assert.strictEqual(result.breakdown.requiredSkillsScore, 50);
    assert.strictEqual(result.breakdown.missingRequired.length, 0);
  });

  it('6. Empty resume text and unknown fields do not crash and handle neutral gracefully', () => {
    const job: JobMatchingInput = {
      id: 'job-6',
      title: 'Software Developer',
      description: '',
      requiredSkills: ['React', 'Node.js'],
    };

    const candidate: CandidateMatchingInput = {
      id: 'cand-6',
      name: 'Anonymous Candidate',
      resumeText: null,
      skills: [],
      totalExperienceYears: null, // Unknown experience
      currentLocation: null,
      education: null,
    };

    const result = evaluateCandidateMatch(job, candidate);
    assert.strictEqual(result.breakdown.experience.fit, 'unknown');
    assert.strictEqual(result.breakdown.experienceScore, 10);
    assert.strictEqual(result.breakdown.similarityScore, 0);
    assert.strictEqual(result.breakdown.requiredSkillsScore, 0);
    assert.ok(result.overallScore >= 0 && result.overallScore <= 100);
  });
});
