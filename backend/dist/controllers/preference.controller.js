import { prisma } from '../config/prisma.js';
import { sendSuccess, sendError, sendUnauthorized, sendValidation } from '../utils/response.js';
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const VALID_THEME_MODES = ['light', 'dark', 'system'];
export class PreferenceController {
    static async getPreferences(req, res) {
        try {
            if (!req.user?.id) {
                return sendUnauthorized(res, 'Authentication required');
            }
            const preference = await prisma.userPreference.findUnique({
                where: { userId: req.user.id },
            });
            if (!preference) {
                return sendSuccess(res, {
                    themeMode: 'light',
                    accentColor: '#A3E635',
                }, 'Default preferences retrieved');
            }
            return sendSuccess(res, {
                themeMode: preference.themeMode,
                accentColor: preference.accentColor,
            }, 'User preferences retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch user preferences', 500, error.message);
        }
    }
    static async updatePreferences(req, res) {
        try {
            if (!req.user?.id) {
                return sendUnauthorized(res, 'Authentication required');
            }
            const { themeMode, accentColor } = req.body;
            const validationErrors = {};
            if (themeMode !== undefined && !VALID_THEME_MODES.includes(themeMode)) {
                validationErrors.themeMode = ['themeMode must be one of: light, dark, system'];
            }
            if (accentColor !== undefined) {
                if (typeof accentColor !== 'string' || !HEX_COLOR_REGEX.test(accentColor)) {
                    validationErrors.accentColor = ['accentColor must be a valid 6-character hex color (e.g. #A3E635)'];
                }
            }
            if (Object.keys(validationErrors).length > 0) {
                return sendValidation(res, 'Invalid preference parameters', validationErrors);
            }
            const updated = await prisma.userPreference.upsert({
                where: { userId: req.user.id },
                create: {
                    userId: req.user.id,
                    themeMode: themeMode || 'light',
                    accentColor: accentColor || '#A3E635',
                },
                update: {
                    ...(themeMode !== undefined ? { themeMode } : {}),
                    ...(accentColor !== undefined ? { accentColor } : {}),
                },
            });
            return sendSuccess(res, {
                themeMode: updated.themeMode,
                accentColor: updated.accentColor,
            }, 'Preferences updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update user preferences', 500, error.message);
        }
    }
}
