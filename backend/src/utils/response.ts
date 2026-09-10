import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  error?: string | null;
  errors?: Record<string, string[]>;
}

export const sendSuccess = <T>(res: Response, data: T, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

export const sendError = (res: Response, message = 'Internal Server Error', statusCode = 500, error?: any) => {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    error: error || (statusCode === 500 ? 'INTERNAL_SERVER_ERROR' : 'ERROR'),
  });
};

export const sendNotFound = (res: Response, message = 'Resource not found') => {
  return res.status(404).json({
    success: false,
    message,
    data: null,
    error: 'NOT_FOUND',
  });
};

export const sendUnauthorized = (res: Response, message = 'Unauthorized access') => {
  return res.status(401).json({
    success: false,
    message,
    data: null,
    error: 'UNAUTHORIZED',
  });
};

export const sendForbidden = (res: Response, message = 'Forbidden: insufficient permissions') => {
  return res.status(403).json({
    success: false,
    message,
    data: null,
    error: 'FORBIDDEN',
  });
};

export const sendValidation = (res: Response, message = 'Validation error', errors?: Record<string, string[]>) => {
  return res.status(422).json({
    success: false,
    message,
    data: null,
    error: 'VALIDATION_ERROR',
    errors,
  });
};
