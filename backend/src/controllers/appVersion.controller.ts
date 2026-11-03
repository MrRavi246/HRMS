import { Request, Response } from 'express';
import { AppVersionService } from '../services/appVersion.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class AppVersionController {
  /**
   * GET /api/v1/app/version
   * Public endpoint to check minimum and latest app version requirements.
   * Query params:
   *   - platform: 'ANDROID' | 'IOS' (default 'ANDROID')
   *   - clientVersion: current installed semver string (optional)
   */
  static async getPublicVersion(req: Request, res: Response) {
    try {
      const platform = (req.query.platform as string) || 'ANDROID';
      const clientVersion = (req.query.clientVersion as string) || (req.query.version as string);

      const versionConfig = await AppVersionService.getPublicVersion(platform, clientVersion);

      return sendSuccess(res, versionConfig, 'App version configuration retrieved');
    } catch (error: any) {
      console.error('[AppVersionController.getPublicVersion]', error);
      return sendError(res, error.message || 'Failed to retrieve app version configuration', 500);
    }
  }

  /**
   * GET /api/v1/admin/app-version
   * Admin-only endpoint to view active version configuration for all platforms.
   */
  static async getAdminVersions(req: Request, res: Response) {
    try {
      const versions = await AppVersionService.getAllVersions();
      return sendSuccess(res, versions, 'App version configurations retrieved');
    } catch (error: any) {
      console.error('[AppVersionController.getAdminVersions]', error);
      return sendError(res, error.message || 'Failed to retrieve version configurations', 500);
    }
  }

  /**
   * PUT /api/v1/admin/app-version
   * Admin-only endpoint to configure app versions, minimum supported version, and force update flag.
   */
  static async updateAdminVersion(req: Request, res: Response) {
    try {
      const actorUser = req.user as any;
      if (!actorUser) {
        return sendError(res, 'Authentication required', 401);
      }

      const reqMeta = {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      };

      const updated = await AppVersionService.updateVersion(actorUser, req.body, reqMeta);

      return sendSuccess(res, updated, 'App version configuration updated successfully');
    } catch (error: any) {
      console.error('[AppVersionController.updateAdminVersion]', error);
      const isClientError =
        error.message?.includes('INVALID_') || error.message?.includes('SEMVER_RANGE_ERROR');
      return sendError(res, error.message || 'Failed to update app version configuration', isClientError ? 400 : 500);
    }
  }
}

