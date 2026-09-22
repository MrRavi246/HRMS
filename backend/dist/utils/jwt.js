import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export const signToken = (payload, expiresIn = env.JWT_EXPIRES_IN) => {
    const options = {
        expiresIn: expiresIn,
    };
    return jwt.sign(payload, env.JWT_SECRET, options);
};
export const verifyToken = (token) => {
    return jwt.verify(token, env.JWT_SECRET);
};
