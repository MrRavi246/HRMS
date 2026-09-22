import rateLimit from 'express-rate-limit';
// Global rate limiter
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // limit each IP to 1000 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many requests from this IP, please try again after 15 minutes',
        data: null,
        error: 'RATE_LIMIT_EXCEEDED',
    },
});
// Sensitive endpoints limiter (auth, login)
export const authLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 20, // max 20 login attempts per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again shortly',
        data: null,
        error: 'AUTH_RATE_LIMIT_EXCEEDED',
    },
});
