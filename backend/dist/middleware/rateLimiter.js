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
    max: 10, // max 10 login attempts per minute per IP to prevent brute-force
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again in 1 minute',
        data: null,
        error: 'AUTH_RATE_LIMIT_EXCEEDED',
    },
});
// Face matching rate limiter (scan & match, match-punch)
export const faceMatchLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60, // max 60 face scans per minute per device/token
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            if (token)
                return `face_match_${token.slice(-24)}`;
        }
        return `face_match_${req.ip || req.socket.remoteAddress || 'unknown'}`;
    },
    message: {
        success: false,
        message: 'Too many face recognition requests, please slow down',
        data: null,
        error: 'FACE_RATE_LIMIT_EXCEEDED',
    },
});
// Face enrollment rate limiter (enrollment, bulk/create-and-enroll)
export const faceEnrollLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 20, // max 20 enrollments per minute per admin/kiosk
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            if (token)
                return `face_enroll_${token.slice(-24)}`;
        }
        return `face_enroll_${req.ip || req.socket.remoteAddress || 'unknown'}`;
    },
    message: {
        success: false,
        message: 'Too many face enrollment requests, please try again shortly',
        data: null,
        error: 'ENROLL_RATE_LIMIT_EXCEEDED',
    },
});
// Kiosk device registration limiter (guards against brute-forcing admin PIN)
export const kioskRegisterLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15, // max 15 registration attempts per 15 minutes per IP
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        return `kiosk_reg_${req.ip || req.socket.remoteAddress || 'unknown'}`;
    },
    message: {
        success: false,
        message: 'Too many kiosk registration attempts from this network, please try again later',
        data: null,
        error: 'KIOSK_REGISTRATION_RATE_LIMIT_EXCEEDED',
    },
});
// Internal cron endpoint limiter (max 10 triggers per hour per IP)
export const cronLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        return `cron_${req.ip || req.socket.remoteAddress || 'unknown'}`;
    },
    message: {
        success: false,
        message: 'Cron trigger rate limit exceeded (maximum 10 executions per hour)',
        data: null,
        error: 'CRON_RATE_LIMIT_EXCEEDED',
    },
});
