export declare class AuthService {
    static login(credentials: {
        email: string;
        password: string;
        remember_me?: boolean;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        token: string;
        token_type: string;
        expires_at: string;
        user: {
            id: string;
            name: string;
            email: string;
            role: string;
            avatar: string | null;
            facePhotoUrl: string | null;
            phone: string | null;
            employeeId: string | null;
            employeeCode: string;
            department: string;
            designation: string;
            branch: string;
            salaryStructure: {
                ctc: number;
                grossSalary: number;
                basicSalary: number;
                hra: number;
                conveyance: number;
                specialAllowance: number;
                pfValue: number;
                ptAmount: number;
                tdsMonthly: number;
                bankName: string | null;
                accountNumber: string | null;
                ifscCode: string | null;
            } | null;
            reportingManager: string;
            reporting_manager: string;
            reportingManagerName: string;
            reportingManagerId: string | null;
            reporting_manager_id: string | null;
            joiningDate: string;
            shift: string;
            shiftName: string;
            shiftTiming: string;
            shiftIn: string;
            shiftOut: string;
            shiftStart: string;
            shiftEnd: string;
            shiftDetails: {
                name: string;
                inTime: string;
                outTime: string;
            };
            allowMobilePunch: boolean;
            company: {
                id: string;
                name: string;
            };
        };
    }>;
    static getProfile(userId: string): Promise<{
        id: string;
        name: string;
        email: string;
        role: string;
        avatar: string | null;
        facePhotoUrl: string | null;
        phone: string | null;
        employeeId: string | null;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        salaryStructure: {
            ctc: number;
            grossSalary: number;
            basicSalary: number;
            hra: number;
            conveyance: number;
            specialAllowance: number;
            pfValue: number;
            ptAmount: number;
            tdsMonthly: number;
            bankName: string | null;
            accountNumber: string | null;
            ifscCode: string | null;
        } | null;
        reportingManager: string;
        reporting_manager: string;
        reportingManagerName: string;
        reportingManagerId: string | null;
        reporting_manager_id: string | null;
        joiningDate: string;
        shift: string;
        shiftName: string;
        shiftTiming: string;
        shiftIn: string;
        shiftOut: string;
        shiftStart: string;
        shiftEnd: string;
        shiftDetails: {
            name: string;
            inTime: string;
            outTime: string;
        };
        allowMobilePunch: boolean;
        company: {
            id: string;
            name: string;
        };
    }>;
    static updateProfile(userId: string, data: {
        name?: string;
        phone?: string;
        avatar?: string;
    }): Promise<{
        id: string;
        name: string;
        email: string;
        role: string;
        avatar: string | null;
        facePhotoUrl: string | null;
        phone: string | null;
        employeeId: string | null;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        salaryStructure: {
            ctc: number;
            grossSalary: number;
            basicSalary: number;
            hra: number;
            conveyance: number;
            specialAllowance: number;
            pfValue: number;
            ptAmount: number;
            tdsMonthly: number;
            bankName: string | null;
            accountNumber: string | null;
            ifscCode: string | null;
        } | null;
        reportingManager: string;
        reporting_manager: string;
        reportingManagerName: string;
        reportingManagerId: string | null;
        reporting_manager_id: string | null;
        joiningDate: string;
        shift: string;
        shiftName: string;
        shiftTiming: string;
        shiftIn: string;
        shiftOut: string;
        shiftStart: string;
        shiftEnd: string;
        shiftDetails: {
            name: string;
            inTime: string;
            outTime: string;
        };
        allowMobilePunch: boolean;
        company: {
            id: string;
            name: string;
        };
    }>;
    static changePassword(userId: string, payload: {
        currentPassword: string;
        newPassword: string;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        message: string;
    }>;
    static logout(userId: string, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<boolean>;
}
