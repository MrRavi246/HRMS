/**
 * Skills Dictionary for CMK HRMS Resume Parsing
 * Grouped into domain-specific industrial, manufacturing, corporate, and technical categories.
 * Easy to extend with new categories, skills, and aliases.
 */
export const SKILL_CATEGORIES = [
    {
        id: 'mechanical_design',
        name: 'Mechanical & Design Engineering',
        skills: [
            { name: 'AutoCAD', aliases: ['autocad', 'cad drafting', '2d cad'] },
            { name: 'SolidWorks', aliases: ['solidworks', 'solid works', 'sw'] },
            { name: 'CATIA', aliases: ['catia', 'catia v5', 'catia v6'] },
            { name: 'PTC Creo', aliases: ['creo', 'pro-e', 'pro/engineer', 'ptc creo'] },
            { name: 'CNC Programming', aliases: ['cnc', 'cnc programming', 'cnc machine', 'g-code', 'm-code'] },
            { name: 'VMC Operating', aliases: ['vmc', 'vmc machine', 'vmc programming', 'machining center'] },
            { name: 'Lathe Operation', aliases: ['lathe', 'lathe operator', 'turning', 'conventional lathe'] },
            { name: 'Milling', aliases: ['milling machine', 'milling operator'] },
            { name: 'GD&T', aliases: ['gd&t', 'g d and t', 'geometric dimensioning and tolerancing'] },
            { name: 'Sheet Metal', aliases: ['sheet metal', 'sheet metal design', 'press tool'] },
            { name: 'Injection Molding', aliases: ['injection molding', 'molding die', 'plastic molding'] },
            { name: 'Tool & Die Design', aliases: ['tool and die', 'tool design', 'die making', 'jigs and fixtures'] },
            { name: 'ANSYS / FEA', aliases: ['ansys', 'fea', 'finite element analysis', 'cfd'] },
        ],
    },
    {
        id: 'manufacturing_quality',
        name: 'Manufacturing & Quality Standards',
        skills: [
            { name: 'Quality Control', aliases: ['quality control', 'qc', 'qc inspection', 'line inspection'] },
            { name: 'Quality Assurance', aliases: ['quality assurance', 'qa', 'qa engineer'] },
            { name: 'Six Sigma', aliases: ['six sigma', 'green belt', 'black belt', 'dmaic'] },
            { name: '5S Methodology', aliases: ['5s', '5s methodology', '5-s', 'workplace organization'] },
            { name: 'Kaizen', aliases: ['kaizen', 'continuous improvement'] },
            { name: 'Lean Manufacturing', aliases: ['lean manufacturing', 'lean production', 'waste reduction'] },
            { name: 'ISO 9001', aliases: ['iso 9001', 'iso-9001', 'qms', 'quality management system'] },
            { name: 'ISO 14001', aliases: ['iso 14001', 'ems', 'environmental management'] },
            { name: 'IATF 16949', aliases: ['iatf', 'iatf 16949', 'automotive qms', 'ts 16949'] },
            { name: 'PPAP & APQP', aliases: ['ppap', 'apqp', 'production part approval process'] },
            { name: 'FMEA', aliases: ['fmea', 'failure mode and effects analysis', 'dfmea', 'pfmea'] },
            { name: 'Root Cause Analysis', aliases: ['rca', 'root cause analysis', 'fishbone', '5 why', '8d'] },
            { name: 'Kanban', aliases: ['kanban', 'kanban system', 'visual management'] },
            { name: 'TPM', aliases: ['tpm', 'total productive maintenance', 'oee'] },
            { name: 'CMM Inspection', aliases: ['cmm', 'coordinate measuring machine', 'metrology'] },
        ],
    },
    {
        id: 'electrical_automation',
        name: 'Electrical, Electronics & Automation',
        skills: [
            { name: 'PLC Programming', aliases: ['plc', 'plc programming', 'programmable logic controller'] },
            { name: 'SCADA Systems', aliases: ['scada', 'supervisory control'] },
            { name: 'HMI Design', aliases: ['hmi', 'human machine interface'] },
            { name: 'VFD / Drives', aliases: ['vfd', 'variable frequency drive', 'ac drive', 'servo drive'] },
            { name: 'Siemens PLC', aliases: ['siemens plc', 's7-1200', 's7-300', 's7-1500', 'tia portal'] },
            { name: 'Allen Bradley', aliases: ['allen bradley', 'rockwell automation', 'micrologix', 'controllogix'] },
            { name: 'Delta PLC', aliases: ['delta plc', 'wplsoft', 'ispsoft'] },
            { name: 'Industrial Wiring', aliases: ['industrial wiring', 'panel wiring', 'control panel', 'mcc panel'] },
            { name: 'Circuit Design', aliases: ['circuit design', 'schematic design', 'pcb design'] },
            { name: 'Embedded Systems', aliases: ['embedded systems', 'microcontroller', 'microprocessor', 'arduino'] },
            { name: 'Instrumentation', aliases: ['instrumentation', 'transmitters', 'calibration', 'sensors'] },
        ],
    },
    {
        id: 'software_it',
        name: 'Software & Information Technology',
        skills: [
            { name: 'JavaScript', aliases: ['javascript', 'js', 'es6'] },
            { name: 'TypeScript', aliases: ['typescript', 'ts'] },
            { name: 'React', aliases: ['react', 'react.js', 'reactjs'] },
            { name: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
            { name: 'Python', aliases: ['python', 'python3', 'django', 'fastapi', 'flask'] },
            { name: 'Java', aliases: ['java', 'spring', 'springboot', 'spring boot'] },
            { name: 'C / C++', aliases: ['c++', 'cpp', 'c language'] },
            { name: 'SQL & Relational DBs', aliases: ['sql', 'mysql', 'postgresql', 'postgres', 'oracle db'] },
            { name: 'MongoDB', aliases: ['mongodb', 'nosql', 'mongoose'] },
            { name: 'Git & Version Control', aliases: ['git', 'github', 'gitlab', 'bitbucket'] },
            { name: 'Docker & Containers', aliases: ['docker', 'kubernetes', 'containerization'] },
            { name: 'Cloud (AWS / Azure / GCP)', aliases: ['aws', 'amazon web services', 'azure', 'google cloud', 'gcp'] },
            { name: 'REST APIs', aliases: ['rest api', 'restful', 'api integration', 'postman'] },
            { name: 'HTML5 & CSS3', aliases: ['html', 'html5', 'css', 'css3', 'tailwind', 'bootstrap'] },
        ],
    },
    {
        id: 'accounts_finance',
        name: 'Accounts & Finance',
        skills: [
            { name: 'Tally ERP / Prime', aliases: ['tally', 'tally erp', 'tally prime', 'tally 9'] },
            { name: 'GST Filing & Compliance', aliases: ['gst', 'gst filing', 'gstr-1', 'gstr-3b', 'gstr-9', 'goods and services tax'] },
            { name: 'TDS & TCS Compliance', aliases: ['tds', 'tcs', 'tds return', 'form 26q', 'form 24q'] },
            { name: 'Bookkeeping', aliases: ['bookkeeping', 'journal entries', 'ledger', 'day book'] },
            { name: 'Financial Reporting', aliases: ['financial reporting', 'balance sheet', 'profit and loss', 'p&l', 'trial balance'] },
            { name: 'Auditing', aliases: ['internal audit', 'statutory audit', 'tax audit', 'auditing'] },
            { name: 'Accounts Payable & Receivable', aliases: ['accounts payable', 'accounts receivable', 'ap', 'ar', 'debtors', 'creditors'] },
            { name: 'Bank Reconciliation', aliases: ['bank reconciliation', 'brs', 'reconciliation'] },
            { name: 'Advanced Excel', aliases: ['advanced excel', 'vlookup', 'xlookup', 'pivot table', 'hlookup', 'ms excel'] },
        ],
    },
    {
        id: 'hr_talent',
        name: 'Human Resources & Statutory Compliance',
        skills: [
            { name: 'Talent Acquisition', aliases: ['talent acquisition', 'recruitment', 'sourcing', 'hiring', 'headhunting'] },
            { name: 'Payroll Processing', aliases: ['payroll', 'payroll processing', 'salary computation', 'payslip generation'] },
            { name: 'Statutory Compliance', aliases: ['statutory compliance', 'labor laws', 'factory act', 'industrial disputes'] },
            { name: 'EPF Compliance', aliases: ['epf', 'pf', 'provident fund', 'uan', 'epfo portal'] },
            { name: 'ESIC Compliance', aliases: ['esic', 'esi', 'employee state insurance'] },
            { name: 'HRMS Administration', aliases: ['hrms', 'hris', 'attendance management', 'leave management'] },
            { name: 'Employee Relations', aliases: ['employee relations', 'grievance handling', 'employee engagement'] },
            { name: 'Performance Management', aliases: ['performance management', 'kpi', 'kra', 'appraisal', 'pms'] },
            { name: 'Onboarding & Offboarding', aliases: ['onboarding', 'induction', 'offboarding', 'exit interview', 'full and final settlement', 'f&f'] },
        ],
    },
    {
        id: 'sales_marketing',
        name: 'Sales, Marketing & Business Development',
        skills: [
            { name: 'B2B Sales', aliases: ['b2b sales', 'industrial sales', 'corporate sales', 'institutional sales'] },
            { name: 'Lead Generation', aliases: ['lead generation', 'cold calling', 'prospecting'] },
            { name: 'Business Development', aliases: ['business development', 'bde', 'bdm', 'client acquisition'] },
            { name: 'CRM Software', aliases: ['crm', 'salesforce', 'zoho crm', 'hubspot'] },
            { name: 'Client Account Management', aliases: ['key account management', 'client relationship', 'kam'] },
            { name: 'Digital Marketing', aliases: ['digital marketing', 'seo', 'sem', 'social media marketing', 'google ads'] },
            { name: 'Market Research', aliases: ['market research', 'competitor analysis'] },
            { name: 'Tendering & Bidding', aliases: ['gem portal', 'tenders', 'tender bidding', 'rfp', 'rfq'] },
        ],
    },
    {
        id: 'admin_purchase_stores',
        name: 'Admin, Purchase, Logistics & Stores',
        skills: [
            { name: 'Procurement / Purchasing', aliases: ['procurement', 'purchasing', 'buyer', 'purchase order', 'po'] },
            { name: 'Vendor Management', aliases: ['vendor management', 'vendor negotiation', 'supplier evaluation'] },
            { name: 'Inventory Management', aliases: ['inventory management', 'stock control', 'stock audit', 'safety stock'] },
            { name: 'Store Keeping', aliases: ['store keeper', 'stores incharge', 'grn', 'goods receipt note'] },
            { name: 'Supply Chain Management', aliases: ['supply chain', 'scm', 'logistics', 'dispatch', 'freight'] },
            { name: 'Facility Management', aliases: ['facility management', 'admin operations', 'office administration'] },
            { name: 'E-Way Bill & Dispatch', aliases: ['e-way bill', 'eway bill', 'dispatch planning', 'invoicing'] },
        ],
    },
    {
        id: 'soft_skills',
        name: 'Soft Skills & Leadership',
        skills: [
            { name: 'Team Leadership', aliases: ['team leadership', 'team management', 'people management'] },
            { name: 'Communication', aliases: ['communication skills', 'verbal communication', 'written communication'] },
            { name: 'Problem Solving', aliases: ['problem solving', 'troubleshooting', 'analytical thinking'] },
            { name: 'Negotiation', aliases: ['negotiation', 'negotiation skills'] },
            { name: 'Time Management', aliases: ['time management', 'multitasking', 'prioritization'] },
        ],
    },
];
// Flat lookup map: alias -> canonical skill name
const ALIAS_LOOKUP = new Map();
const ALL_PATTERNS = [];
for (const cat of SKILL_CATEGORIES) {
    for (const s of cat.skills) {
        ALIAS_LOOKUP.set(s.name.toLowerCase(), s.name);
        // Escape special regex chars
        const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Add canonical
        ALL_PATTERNS.push({
            regex: new RegExp(`\\b${escapeRegex(s.name)}\\b`, 'i'),
            canonical: s.name,
        });
        for (const a of s.aliases) {
            ALIAS_LOOKUP.set(a.toLowerCase(), s.name);
            ALL_PATTERNS.push({
                regex: new RegExp(`\\b${escapeRegex(a)}\\b`, 'i'),
                canonical: s.name,
            });
        }
    }
}
/**
 * Finds all matching skills from raw text using dictionary patterns and section token extraction.
 */
export function matchSkillsFromText(text) {
    if (!text)
        return [];
    const found = new Set();
    // 1. Scan text with all alias regexes
    for (const { regex, canonical } of ALL_PATTERNS) {
        if (regex.test(text)) {
            found.add(canonical);
        }
    }
    // 2. Extract tokens from a dedicated "Skills" or "Key Competencies" section
    const skillsSectionRegex = /(?:technical skills|core competencies|area of expertise|key skills|skills)\s*[:\n]([\s\S]*?)(?=\n\s*(?:work experience|employment history|experience|education|projects|certifications|awards|personal details|declaration|\Z))/i;
    const match = text.match(skillsSectionRegex);
    if (match && match[1]) {
        const rawSection = match[1];
        // Split by commas, bullets, pipes, or newlines
        const rawTokens = rawSection.split(/[,•\n|\t;/]+/).map((t) => t.trim());
        for (const t of rawTokens) {
            if (t.length >= 2 && t.length <= 35) {
                // Skip if token has date words or numbers
                if (/\b(present|january|february|march|april|may|june|july|august|september|october|november|december|\d{4})\b/i.test(t)) {
                    continue;
                }
                // Skip multi-sentence or overly long word sequences
                const wordCount = t.split(/\s+/).length;
                if (wordCount > 4)
                    continue;
                const canonical = ALIAS_LOOKUP.get(t.toLowerCase());
                if (canonical) {
                    found.add(canonical);
                }
                else if (/^[A-Z][a-zA-Z0-9\s.+#/-]{1,30}$/.test(t) && !/^(and|or|the|with|for|in|to|of|etc|engineer|ltd|pvt|co)$/i.test(t)) {
                    found.add(t);
                }
            }
        }
    }
    return Array.from(found);
}
/**
 * Returns canonical skill name for an alias or name, or the trimmed original if not in dictionary.
 */
export function getCanonicalSkill(skillOrAlias) {
    if (!skillOrAlias)
        return '';
    const trimmed = skillOrAlias.trim();
    return ALIAS_LOOKUP.get(trimmed.toLowerCase()) || trimmed;
}
/**
 * Returns true if skillA and skillB are the same canonical skill or alias.
 */
export function areSkillsEquivalent(skillA, skillB) {
    if (!skillA || !skillB)
        return false;
    const canonicalA = getCanonicalSkill(skillA).toLowerCase();
    const canonicalB = getCanonicalSkill(skillB).toLowerCase();
    return canonicalA === canonicalB;
}
/**
 * Suggests skills from raw text (e.g. Job Description).
 */
export function suggestSkillsFromText(text) {
    return matchSkillsFromText(text);
}
/**
 * All canonical skill names across categories, alphabetically sorted.
 */
export const ALL_CANONICAL_SKILLS = Array.from(new Set(SKILL_CATEGORIES.flatMap((c) => c.skills.map((s) => s.name)))).sort((a, b) => a.localeCompare(b));
