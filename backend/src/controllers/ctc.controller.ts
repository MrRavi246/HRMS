import { Request, Response } from 'express';
import { BulkCtcUploadService, CtcUploadMode } from '../services/bulkCtcUpload.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';

export class CtcController {
  /**
   * Endpoint 1: POST /ctc/bulk-upload/scan
   * Uploads multipart excel/csv, parses, reconciles, returns scan payload with temporary token.
   */
  static async scanBulkCtc(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return sendError(res, 'Authentication required', 401);
      }

      if (!req.file) {
        return sendError(res, 'No file uploaded. Please upload a valid .xlsx, .xls, or .csv spreadsheet.', 400);
      }

      const rawMode = (req.body.mode || 'next_month') as string;
      const validModes: CtcUploadMode[] = ['next_month', 'current_month', 'all_time'];
      const mode = validModes.includes(rawMode as CtcUploadMode) ? (rawMode as CtcUploadMode) : 'next_month';

      const scanResult = await BulkCtcUploadService.scanFile(
        companyId,
        req.file.buffer,
        req.file.originalname,
        mode,
        req.user?.id
      );

      return sendSuccess(res, scanResult, 'Spreadsheet parsed and scanned successfully');
    } catch (error: any) {
      // Safe error messages - never leak raw compensation data or SQL errors
      return sendError(res, error.message || 'Failed to scan uploaded spreadsheet', 400);
    }
  }

  /**
   * Endpoint 2: POST /ctc/bulk-upload/apply
   * Applies the scanned token batch in ONE atomic database transaction.
   */
  static async applyBulkCtc(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return sendError(res, 'Authentication required', 401);
      }

      const { token, mode } = req.body;
      if (!token) {
        return sendError(res, 'Session token is required to apply changes.', 400);
      }

      const result = await BulkCtcUploadService.applyBulkUpload(companyId, token, mode, req.user?.id);
      return sendSuccess(res, result, result.message, 200);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to apply bulk CTC changes', 400);
    }
  }

  /**
   * Endpoint 3: GET /ctc/bulk-upload/template
   * Downloads clean, standard formatted Excel template with instructions sheet.
   */
  static async downloadTemplate(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return sendError(res, 'Authentication required', 401);
      }

      const buffer = await BulkCtcUploadService.generateTemplate(companyId);

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="cmk_bulk_ctc_upload_template.xlsx"'
      );
      return res.status(200).send(buffer);
    } catch (error: any) {
      return sendError(res, 'Failed to generate CTC template', 500, error.message);
    }
  }
}
