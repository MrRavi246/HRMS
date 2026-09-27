import { Router } from 'express';
import { EventController } from '../controllers/event.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Guard all event routes with authentication
router.use(authenticate);

// Aggregated celebrations summary (Company events, birthdays, work & wedding anniversaries, achievements)
router.get('/celebrations/summary', EventController.getCelebrationsSummary);

// Get all company events
router.get('/', EventController.getEvents);

// Create upcoming event (HR & Super Admin)
router.post('/', authorize(['super_admin', 'hr_manager']), EventController.createEvent);

// Update event (HR & Super Admin)
router.put('/:id', authorize(['super_admin', 'hr_manager']), EventController.updateEvent);

// Delete event (HR & Super Admin)
router.delete('/:id', authorize(['super_admin', 'hr_manager']), EventController.deleteEvent);

// RSVP to an event (Any employee)
router.post('/:id/rsvp', EventController.rsvpEvent);

// Employee achievements
router.get('/achievements', EventController.getAchievements);

// Record achievement (HR & Super Admin)
router.post('/achievements', authorize(['super_admin', 'hr_manager']), EventController.createAchievement);

export default router;
