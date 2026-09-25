import rateLimit from 'express-rate-limit';
// Global rate limiter scoped per authenticated token or IP address
export const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 3000, // expanded limit for office Wi-Fi NAT
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        // If request contains Bearer token, rate limit per user token
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            if (token)
                return `auth_${token.slice(-24)}`;
        }
        return req.ip || req.socket.remoteAddress || 'unknown';
    },
    message: {
        success: false,
        message: 'Rate limit exceeded, please try again shortly',
        data: null,
        error: 'RATE_LIMIT_EXCEEDED',
    },
});
// Sensitive endpoints limiter (auth, login)
export const authLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 30, // max 30 login attempts per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again shortly',
        data: null,
        error: 'AUTH_RATE_LIMIT_EXCEEDED',
    },
});
