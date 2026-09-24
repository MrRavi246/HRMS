import { prisma } from '../config/prisma.js';
export const DEFAULT_OFFICIAL_SHIFTS = [
    {
        code: 'A',
        name: 'Shift A (08:30 AM - 07:00 PM)',
        inTime: '8:30 AM',
        outTime: '7:00 PM',
        cutoffTime: '7:30 AM',
        workingHours: '10h 30m',
    },
    {
        code: 'B',
        name: 'Shift B (10:00 AM - 07:30 PM)',
        inTime: '10:00 AM',
        outTime: '7:30 PM',
        cutoffTime: '9:00 AM',
        workingHours: '09h 30m',
    },
    {
        code: 'C',
        name: 'Shift C (10:00 AM - 07:00 PM)',
        inTime: '10:00 AM',
        outTime: '7:00 PM',
        cutoffTime: '9:00 AM',
        workingHours: '09h 00m',
    },
    {
        code: 'D',
        name: 'Shift D (08:30 AM - 06:00 PM)',
        inTime: '8:30 AM',
        outTime: '6:00 PM',
        cutoffTime: '7:30 AM',
        workingHours: '09h 30m',
    },
    {
        code: 'F',
        name: 'Shift F (09:00 AM - 06:00 PM)',
        inTime: '9:00 AM',
        outTime: '6:00 PM',
        cutoffTime: '6:00 AM',
        workingHours: '09h 00m',
    },
    {
        code: 'O',
        name: 'Shift O (09:00 AM - 06:30 PM)',
        inTime: '9:00 AM',
        outTime: '6:30 PM',
        cutoffTime: '7:00 AM',
        workingHours: '09h 30m',
    },
    {
        code: 'SP',
        name: 'Shift SP (08:30 AM - 05:30 PM)',
        inTime: '8:30 AM',
        outTime: '5:30 PM',
        cutoffTime: '7:30 AM',
        workingHours: '09h 00m',
    },
];
export class ShiftService {
    /**
     * Helper to compute duration string from 12-hour AM/PM times
     */
    static computeWorkingHours(inTime, outTime) {
        try {
            const parseTime = (t) => {
                const parts = t.trim().match(/(\d+):(\d+)\s*(AM|PM)/i);
                if (!parts)
                    return null;
                let hours = parseInt(parts[1], 10);
                const minutes = parseInt(parts[2], 10);
                const meridiem = parts[3].toUpperCase();
                if (meridiem === 'PM' && hours < 12)
                    hours += 12;
                if (meridiem === 'AM' && hours === 12)
                    hours = 0;
                return hours * 60 + minutes;
            };
            const inMinutes = parseTime(inTime);
            const outMinutes = parseTime(outTime);
            if (inMinutes === null || outMinutes === null)
                return '09h 00m';
            let diff = outMinutes - inMinutes;
            if (diff < 0)
                diff += 24 * 60; // Overrides midnight
            const h = Math.floor(diff / 60);
            const m = diff % 60;
            return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m`;
        }
        catch {
            return '09h 00m';
        }
    }
    /**
     * Retrieve all shifts for a company. Auto-seeds default 7 shifts if table is empty.
     */
    static async getShifts(companyId) {
        let count = await prisma.shift.count({
            where: { companyId },
        });
        if (count === 0) {
            await this.seedDefaultShifts(companyId);
        }
        const shifts = await prisma.shift.findMany({
            where: { companyId },
            orderBy: { code: 'asc' },
            include: {
                _count: {
                    select: { employees: true },
                },
            },
        });
        return shifts.map((s) => ({
            ...s,
            assignedCount: s._count.employees,
        }));
    }
    /**
     * Create a new shift timing
     */
    static async createShift(companyId, input) {
        const code = input.code.trim().toUpperCase();
        const existing = await prisma.shift.findUnique({
            where: {
                companyId_code: {
                    companyId,
                    code,
                },
            },
        });
        if (existing) {
            throw new Error(`Shift with code '${code}' already exists`);
        }
        const workingHours = input.workingHours || this.computeWorkingHours(input.inTime, input.outTime);
        const name = input.name || `Shift ${code} (${input.inTime} - ${input.outTime})`;
        return await prisma.shift.create({
            data: {
                companyId,
                code,
                name,
                inTime: input.inTime.trim(),
                outTime: input.outTime.trim(),
                cutoffTime: input.cutoffTime ? input.cutoffTime.trim() : null,
                workingHours,
                status: 'active',
            },
        });
    }
    /**
     * Update an existing shift timing
     */
    static async updateShift(companyId, id, input) {
        const shift = await prisma.shift.findFirst({
            where: { id, companyId },
        });
        if (!shift)
            throw new Error('Shift not found');
        const inTime = input.inTime ? input.inTime.trim() : shift.inTime;
        const outTime = input.outTime ? input.outTime.trim() : shift.outTime;
        const workingHours = input.workingHours || this.computeWorkingHours(inTime, outTime);
        return await prisma.shift.update({
            where: { id },
            data: {
                code: input.code ? input.code.trim().toUpperCase() : undefined,
                name: input.name ? input.name.trim() : undefined,
                inTime,
                outTime,
                cutoffTime: input.cutoffTime !== undefined ? (input.cutoffTime ? input.cutoffTime.trim() : null) : undefined,
                workingHours,
                status: input.status || undefined,
            },
        });
    }
    /**
     * Delete or deactivate shift
     */
    static async deleteShift(companyId, id) {
        const shift = await prisma.shift.findFirst({
            where: { id, companyId },
        });
        if (!shift)
            throw new Error('Shift not found');
        // Unlink any employees assigned to this shift
        await prisma.employee.updateMany({
            where: { shiftId: id },
            data: { shiftId: null },
        });
        return await prisma.shift.delete({
            where: { id },
        });
    }
    /**
     * Seed the 7 official shifts from the user's uploaded reference
     */
    static async seedDefaultShifts(companyId) {
        for (const shift of DEFAULT_OFFICIAL_SHIFTS) {
            await prisma.shift.upsert({
                where: {
                    companyId_code: {
                        companyId,
                        code: shift.code,
                    },
                },
                update: {
                    name: shift.name,
                    inTime: shift.inTime,
                    outTime: shift.outTime,
                    cutoffTime: shift.cutoffTime,
                    workingHours: shift.workingHours,
                },
                create: {
                    companyId,
                    code: shift.code,
                    name: shift.name || `Shift ${shift.code}`,
                    inTime: shift.inTime,
                    outTime: shift.outTime,
                    cutoffTime: shift.cutoffTime,
                    workingHours: shift.workingHours,
                    status: 'active',
                },
            });
        }
    }
}
