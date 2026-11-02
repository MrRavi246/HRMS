import { prisma } from '../config/prisma.js';
const DEFAULT_2026_HOLIDAYS = [
    {
        name: 'Republic Day',
        date: '2026-01-26',
        dayOfWeek: 'Monday',
        type: 'National Holiday',
        description: 'Celebration of the Constitution of India',
        branchName: 'All Branches',
    },
    {
        name: 'Holi (Dhulandi)',
        date: '2026-03-03',
        dayOfWeek: 'Tuesday',
        type: 'Gazetted Holiday',
        description: 'Festival of Colours',
        branchName: 'All Branches',
    },
    {
        name: 'Mahavir Jayanti',
        date: '2026-03-31',
        dayOfWeek: 'Tuesday',
        type: 'Gazetted Holiday',
        description: 'Birth anniversary of Lord Mahavira',
        branchName: 'All Branches',
    },
    {
        name: 'Good Friday',
        date: '2026-04-03',
        dayOfWeek: 'Friday',
        type: 'Gazetted Holiday',
        description: 'Christian commemoration of the crucifixion of Jesus',
        branchName: 'All Branches',
    },
    {
        name: 'Dr. B.R. Ambedkar Jayanti',
        date: '2026-04-14',
        dayOfWeek: 'Tuesday',
        type: 'National Holiday',
        description: 'Celebration of the architect of Indian Constitution',
        branchName: 'All Branches',
    },
    {
        name: 'Maharashtra Day / Labour Day',
        date: '2026-05-01',
        dayOfWeek: 'Friday',
        type: 'Regional Holiday',
        description: 'State foundation day & International Workers Day',
        branchName: 'Pune Operations Facility',
    },
    {
        name: 'Independence Day',
        date: '2026-08-15',
        dayOfWeek: 'Saturday',
        type: 'National Holiday',
        description: 'Indian Independence Day',
        branchName: 'All Branches',
    },
    {
        name: 'Raksha Bandhan',
        date: '2026-08-28',
        dayOfWeek: 'Friday',
        type: 'Optional Holiday',
        description: 'Festival celebrating sibling bonding',
        branchName: 'All Branches',
    },
    {
        name: 'Gandhi Jayanti',
        date: '2026-10-02',
        dayOfWeek: 'Friday',
        type: 'National Holiday',
        description: 'Birth anniversary of Mahatma Gandhi',
        branchName: 'All Branches',
    },
    {
        name: 'Navratri Maha Saptami / Gujarat Garba Festival',
        date: '2026-10-18',
        dayOfWeek: 'Sunday',
        type: 'Regional Holiday',
        description: 'Grand Navratri festivities in Saurashtra',
        branchName: 'Head Office (Rajkot)',
    },
    {
        name: 'Dussehra (Vijayadashami)',
        date: '2026-10-20',
        dayOfWeek: 'Tuesday',
        type: 'Gazetted Holiday',
        description: 'Victory of good over evil',
        branchName: 'All Branches',
    },
    {
        name: 'Kannada Rajyotsava',
        date: '2026-11-01',
        dayOfWeek: 'Sunday',
        type: 'Regional Holiday',
        description: 'Karnataka State Formation Day',
        branchName: 'Bangaluru Tech Center',
    },
    {
        name: 'Diwali (Deepavali)',
        date: '2026-11-08',
        dayOfWeek: 'Sunday',
        type: 'National Holiday',
        description: 'Festival of Lights',
        branchName: 'All Branches',
    },
    {
        name: 'Ahilyabai Holkar Smriti Diwas',
        date: '2026-12-05',
        dayOfWeek: 'Saturday',
        type: 'Regional Holiday',
        description: 'Commemoration of Rani Ahilyabai Holkar in Malwa region',
        branchName: 'Indore Regional Hub',
    },
    {
        name: 'Christmas Day',
        date: '2026-12-25',
        dayOfWeek: 'Friday',
        type: 'Gazetted Holiday',
        description: 'Celebration of the birth of Jesus Christ',
        branchName: 'All Branches',
    },
];
export class HolidayService {
    /**
     * Helper to ensure standard default holidays exist if database is fresh
     */
    static async ensureDefaultHolidays(companyId) {
        const count = await prisma.holiday.count({ where: { companyId } });
        if (count > 0)
            return;
        const branches = await prisma.branch.findMany({ where: { companyId } });
        const branchMap = new Map();
        branches.forEach((b) => {
            branchMap.set(b.name.toLowerCase().trim(), b.id);
            branchMap.set(b.city?.toLowerCase().trim() || '', b.id);
        });
        const holidayRows = DEFAULT_2026_HOLIDAYS.map((h) => {
            let bId = null;
            if (h.branchName !== 'All Branches') {
                const lowerName = h.branchName.toLowerCase().trim();
                for (const [key, id] of branchMap.entries()) {
                    if (key && (lowerName.includes(key) || key.includes(lowerName))) {
                        bId = id;
                        break;
                    }
                }
            }
            const holidayDate = new Date(`${h.date}T00:00:00.000Z`);
            const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const dayOfWeek = h.dayOfWeek || days[holidayDate.getUTCDay()];
            return {
                companyId,
                name: h.name,
                date: holidayDate,
                dayOfWeek,
                type: h.type,
                description: h.description,
                year: 2026,
                branchId: bId,
                branchName: h.branchName,
                status: 'active',
            };
        });
        await prisma.holiday.createMany({ data: holidayRows });
    }
    /**
     * Get holidays for an employee or an admin
     */
    static async getHolidays(companyId, options = {}) {
        // Read endpoints must never write to database. EnsureDefaultHolidays removed from read path.
        const year = options.year || 2026;
        const where = {
            companyId,
            status: 'active',
            year,
        };
        // Show holidays for user's branch + all-branch holidays unless explicitly requesting 'all'
        if (options.branchId && options.branchId !== 'all') {
            if (options.branchId === 'corporate') {
                where.branchId = null;
            }
            else {
                where.OR = [
                    { branchId: options.branchId },
                    { branchName: { contains: options.branchId } },
                    { branchId: null },
                    { branchName: 'All Branches' },
                ];
            }
        }
        else if (!options.branchId && (options.userBranchId || options.userBranchName)) {
            const orConditions = [{ branchId: null }, { branchName: 'All Branches' }, { branchName: 'All' }];
            if (options.userBranchId) {
                orConditions.push({ branchId: options.userBranchId });
            }
            if (options.userBranchName) {
                const bName = options.userBranchName.trim();
                orConditions.push({ branchName: { contains: bName } });
            }
            where.OR = orConditions;
        }
        const records = await prisma.holiday.findMany({
            where,
            include: {
                branch: {
                    select: { id: true, name: true, code: true, city: true },
                },
            },
            orderBy: { date: 'asc' },
        });
        return records.map((h) => ({
            id: h.id,
            name: h.name,
            date: h.date.toISOString().split('T')[0],
            dayOfWeek: h.dayOfWeek || 'Weekday',
            type: h.type,
            description: h.description,
            year: h.year,
            branchId: h.branchId,
            branchName: h.branch ? h.branch.name : h.branchName || 'All Branches',
            status: h.status,
            createdAt: h.createdAt.toISOString(),
        }));
    }
    /**
     * Create a single holiday
     */
    static async createHoliday(companyId, data) {
        let resolvedBranchName = data.branchName || 'All Branches';
        let resolvedBranchId = data.branchId && data.branchId !== 'all' ? data.branchId : null;
        if (resolvedBranchId) {
            const branch = await prisma.branch.findUnique({ where: { id: resolvedBranchId } });
            if (branch) {
                resolvedBranchName = branch.name;
            }
        }
        const parsedDate = new Date(`${data.date}T00:00:00.000Z`);
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dayOfWeek = days[parsedDate.getUTCDay()];
        const year = data.year || parsedDate.getUTCFullYear();
        return await prisma.holiday.create({
            data: {
                companyId,
                name: data.name.trim(),
                date: parsedDate,
                dayOfWeek,
                type: data.type || 'Gazetted Holiday',
                description: data.description,
                branchId: resolvedBranchId,
                branchName: resolvedBranchName,
                year,
                status: 'active',
            },
        });
    }
    /**
     * Delete a holiday
     */
    static async deleteHoliday(companyId, id) {
        const existing = await prisma.holiday.findFirst({
            where: { id, companyId },
        });
        if (!existing) {
            throw new Error('Holiday record not found');
        }
        await prisma.holiday.delete({
            where: { id },
        });
        return { success: true };
    }
    /**
     * Bulk import holidays from uploaded Excel / CSV rows
     */
    static async bulkImportHolidays(companyId, rows, defaultBranchId) {
        const branches = await prisma.branch.findMany({ where: { companyId } });
        const branchMap = new Map();
        branches.forEach((b) => {
            branchMap.set(b.name.toLowerCase().trim(), { id: b.id, name: b.name });
            branchMap.set(b.code.toLowerCase().trim(), { id: b.id, name: b.name });
            if (b.city) {
                branchMap.set(b.city.toLowerCase().trim(), { id: b.id, name: b.name });
            }
        });
        let defaultBranch = null;
        if (defaultBranchId && defaultBranchId !== 'all') {
            const b = branches.find((item) => item.id === defaultBranchId);
            if (b)
                defaultBranch = { id: b.id, name: b.name };
        }
        const holidaysToCreate = [];
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        for (const row of rows) {
            if (!row.name || !row.date)
                continue;
            let dateString = row.date.trim();
            // Handle DD/MM/YYYY or DD-MM-YYYY
            if (dateString.includes('/') || (dateString.includes('-') && dateString.split('-')[0].length <= 2)) {
                const parts = dateString.split(/[-/]/);
                if (parts.length === 3) {
                    const p0 = parts[0].padStart(2, '0');
                    const p1 = parts[1].padStart(2, '0');
                    const p2 = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
                    dateString = `${p2}-${p1}-${p0}`;
                }
            }
            const parsedDate = new Date(`${dateString}T00:00:00.000Z`);
            if (isNaN(parsedDate.getTime()))
                continue;
            const dayOfWeek = days[parsedDate.getUTCDay()];
            const year = parsedDate.getUTCFullYear();
            let targetBranchId = null;
            let targetBranchName = 'All Branches';
            if (row.branch && row.branch.trim() && row.branch.toLowerCase() !== 'all') {
                const queryBranch = row.branch.toLowerCase().trim();
                for (const [key, bData] of branchMap.entries()) {
                    if (queryBranch.includes(key) || key.includes(queryBranch)) {
                        targetBranchId = bData.id;
                        targetBranchName = bData.name;
                        break;
                    }
                }
                if (!targetBranchId) {
                    targetBranchName = row.branch.trim();
                }
            }
            else if (defaultBranch) {
                targetBranchId = defaultBranch.id;
                targetBranchName = defaultBranch.name;
            }
            holidaysToCreate.push({
                companyId,
                name: row.name.trim(),
                date: parsedDate,
                dayOfWeek,
                type: row.type || 'Gazetted Holiday',
                description: row.description || null,
                branchId: targetBranchId,
                branchName: targetBranchName,
                year,
                status: 'active',
            });
        }
        if (holidaysToCreate.length === 0) {
            throw new Error('No valid holiday records parsed from the upload file');
        }
        await prisma.holiday.createMany({
            data: holidaysToCreate,
        });
        return {
            success: true,
            createdCount: holidaysToCreate.length,
        };
    }
}
