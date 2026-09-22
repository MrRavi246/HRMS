export const sendSuccess = (res, data, message = 'Success', statusCode = 200) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
    });
};
export const sendError = (res, message = 'Internal Server Error', statusCode = 500, error) => {
    return res.status(statusCode).json({
        success: false,
        message,
        data: null,
        error: error || (statusCode === 500 ? 'INTERNAL_SERVER_ERROR' : 'ERROR'),
    });
};
export const sendNotFound = (res, message = 'Resource not found') => {
    return res.status(404).json({
        success: false,
        message,
        data: null,
        error: 'NOT_FOUND',
    });
};
export const sendUnauthorized = (res, message = 'Unauthorized access') => {
    return res.status(401).json({
        success: false,
        message,
        data: null,
        error: 'UNAUTHORIZED',
    });
};
export const sendForbidden = (res, message = 'Forbidden: insufficient permissions') => {
    return res.status(403).json({
        success: false,
        message,
        data: null,
        error: 'FORBIDDEN',
    });
};
export const sendValidation = (res, message = 'Validation error', errors) => {
    return res.status(422).json({
        success: false,
        message,
        data: null,
        error: 'VALIDATION_ERROR',
        errors,
    });
};
