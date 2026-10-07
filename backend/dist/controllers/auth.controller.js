import { AuthService } from '../services/auth.service.js';
import { sendSuccess, sendUnauthorized, sendError } from '../utils/response.js';
export class AuthController {
    static async login(req, res) {
        try {
            const { email, password, remember_me } = req.body;
            const meta = {
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const result = await AuthService.login({ email, password, remember_me }, meta);
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_AUTH === 'true') {
                console.log('[AUTH] login status: 200');
                console.log('[AUTH] token received: true');
                console.log(`[AUTH] company context: ${result.user?.company?.id || 'resolved'}`);
            }
            return sendSuccess(res, result, 'Authentication successful', 200);
        }
        catch (error) {
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_AUTH === 'true') {
                console.log(`[AUTH] login status: ${error.message === 'INVALID_CREDENTIALS' ? 401 : 500}`);
                console.log('[AUTH] token received: false');
            }
            if (error.message === 'INVALID_CREDENTIALS') {
                return sendUnauthorized(res, 'Invalid work email or password');
            }
            if (error.message === 'ACCOUNT_SUSPENDED') {
                return sendUnauthorized(res, 'Your enterprise access has been suspended. Please contact HR.');
            }
            return sendError(res, 'An unexpected authentication error occurred', 500, error.message);
        }
    }
    static async me(req, res) {
        try {
            if (!req.user) {
                return sendUnauthorized(res);
            }
            const profile = await AuthService.getProfile(req.user.id);
            return sendSuccess(res, profile, 'Current profile retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve user profile', 500, error.message);
        }
    }
    static async updateProfile(req, res) {
        try {
            if (!req.user) {
                return sendUnauthorized(res);
            }
            const { name, phone, avatar } = req.body;
            const updated = await AuthService.updateProfile(req.user.id, { name, phone, avatar });
            return sendSuccess(res, updated, 'Profile updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update profile', 500, error.message);
        }
    }
    static async logout(req, res) {
        try {
            if (req.user) {
                await AuthService.logout(req.user.id, {
                    ipAddress: req.ip,
                    userAgent: req.headers['user-agent'],
                });
            }
            return sendSuccess(res, null, 'Session successfully terminated');
        }
        catch (error) {
            return sendError(res, 'Logout encountered an issue', 500, error.message);
        }
    }
}
