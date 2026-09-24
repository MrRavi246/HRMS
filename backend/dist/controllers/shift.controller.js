import { ShiftService } from '../services/shift.service.js';
export class ShiftController {
    static async getShifts(req, res) {
        try {
            const companyId = req.user.companyId;
            const shifts = await ShiftService.getShifts(companyId);
            res.status(200).json({
                success: true,
                message: 'Shift timings retrieved successfully',
                data: shifts,
            });
        }
        catch (error) {
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to retrieve shifts',
                error: 'SHIFTS_FETCH_ERROR',
            });
        }
    }
    static async createShift(req, res) {
        try {
            const companyId = req.user.companyId;
            const { code, name, inTime, outTime, cutoffTime, workingHours } = req.body;
            if (!code || !inTime || !outTime) {
                res.status(400).json({
                    success: false,
                    message: 'Shift code, In Time, and Out Time are required',
                    error: 'VALIDATION_ERROR',
                });
                return;
            }
            const shift = await ShiftService.createShift(companyId, {
                code,
                name,
                inTime,
                outTime,
                cutoffTime,
                workingHours,
            });
            res.status(201).json({
                success: true,
                message: `Shift '${shift.code}' created successfully`,
                data: shift,
            });
        }
        catch (error) {
            res.status(400).json({
                success: false,
                message: error.message || 'Failed to create shift',
                error: 'SHIFT_CREATE_ERROR',
            });
        }
    }
    static async updateShift(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await ShiftService.updateShift(companyId, id, req.body);
            res.status(200).json({
                success: true,
                message: `Shift '${updated.code}' updated successfully`,
                data: updated,
            });
        }
        catch (error) {
            res.status(400).json({
                success: false,
                message: error.message || 'Failed to update shift',
                error: 'SHIFT_UPDATE_ERROR',
            });
        }
    }
    static async deleteShift(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            await ShiftService.deleteShift(companyId, id);
            res.status(200).json({
                success: true,
                message: 'Shift deleted successfully',
            });
        }
        catch (error) {
            res.status(400).json({
                success: false,
                message: error.message || 'Failed to delete shift',
                error: 'SHIFT_DELETE_ERROR',
            });
        }
    }
}
