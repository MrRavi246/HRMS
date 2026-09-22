export interface TokenPayload {
    userId: string;
    email: string;
    role: string;
    companyId: string;
}
export declare const signToken: (payload: TokenPayload, expiresIn?: string | number) => string;
export declare const verifyToken: (token: string) => TokenPayload;
