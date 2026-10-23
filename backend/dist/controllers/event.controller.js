import { EventService } from '../services/event.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class EventController {
    static async getEvents(req, res) {
        try {
            const companyId = req.user?.companyId || 'comp-cmk-01';
            const { eventType, status, search } = req.query;
            const events = await EventService.getEvents(companyId, {
                eventType: eventType,
                status: status,
                search: search,
            });
            res.json({
                success: true,
                data: events,
            });
        }
        catch (error) {
            console.error('Error fetching events:', error);
            res.status(500).json({ success: false, message: error.message || 'Failed to fetch events' });
        }
    }
    static async createEvent(req, res) {
        try {
            const companyId = req.user?.companyId || 'comp-cmk-01';
            const createdById = req.user?.id;
            const createdByName = req.user?.name || 'HR Administrator';
            const event = await EventService.createEvent(companyId, {
                ...req.body,
                createdById,
                createdByName,
            });
            res.status(201).json({
                success: true,
                message: 'Upcoming event scheduled successfully',
                data: event,
            });
        }
        catch (error) {
            console.error('Error creating event:', error);
            res.status(400).json({ success: false, message: error.message || 'Failed to create event' });
        }
    }
    static async updateEvent(req, res) {
        try {
            const id = String(req.params.id);
            const event = await EventService.updateEvent(id, req.body);
            res.json({
                success: true,
                message: 'Event updated successfully',
                data: event,
            });
        }
        catch (error) {
            console.error('Error updating event:', error);
            res.status(400).json({ success: false, message: error.message || 'Failed to update event' });
        }
    }
    static async deleteEvent(req, res) {
        try {
            const id = String(req.params.id);
            await EventService.deleteEvent(id);
            res.json({
                success: true,
                message: 'Event deleted successfully',
            });
        }
        catch (error) {
            console.error('Error deleting event:', error);
            res.status(400).json({ success: false, message: error.message || 'Failed to delete event' });
        }
    }
    static async rsvpEvent(req, res) {
        try {
            const id = String(req.params.id);
            const event = await EventService.rsvpEvent(id);
            res.json({
                success: true,
                message: 'RSVP recorded! Looking forward to seeing you there.',
                data: event,
            });
        }
        catch (error) {
            console.error('Error recording RSVP:', error);
            res.status(400).json({ success: false, message: error.message || 'Failed to record RSVP' });
        }
    }
    static async getAchievements(req, res) {
        try {
            const companyId = req.user?.companyId || 'comp-cmk-01';
            const { employeeId, category } = req.query;
            const achievements = await EventService.getAchievements(companyId, {
                employeeId: employeeId,
                category: category,
            });
            res.json({
                success: true,
                data: achievements,
            });
        }
        catch (error) {
            console.error('Error fetching achievements:', error);
            res.status(500).json({ success: false, message: error.message || 'Failed to fetch achievements' });
        }
    }
    static async createAchievement(req, res) {
        try {
            const companyId = req.user?.companyId || 'comp-cmk-01';
            const awardedBy = req.user?.name || 'Executive Committee';
            const achievement = await EventService.createAchievement(companyId, {
                ...req.body,
                awardedBy: req.body.awardedBy || awardedBy,
            });
            res.status(201).json({
                success: true,
                message: 'Employee achievement recognized and published',
                data: achievement,
            });
        }
        catch (error) {
            console.error('Error recognizing achievement:', error);
            res.status(400).json({ success: false, message: error.message || 'Failed to recognize achievement' });
        }
    }
    static async getCelebrationsSummary(req, res) {
        try {
            const companyId = req.user?.companyId || 'comp-cmk-01';
            const { days, department, branch } = req.query;
            const summary = await EventService.getCelebrationsSummary(companyId, {
                days: days ? parseInt(days, 10) : undefined,
                department: department,
                branch: branch,
            });
            return sendSuccess(res, summary, 'Upcoming celebrations summary retrieved successfully');
        }
        catch (error) {
            console.error('Error fetching celebrations summary:', error);
            return sendError(res, error.message || 'Failed to fetch celebrations summary', 500);
        }
    }
}
