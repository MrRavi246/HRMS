import { AuthenticatedUser } from '../middleware/auth.middleware.js';
export interface ProjectFilterOptions {
    status?: string;
    search?: string;
    department?: string;
}
export declare class ProjectService {
    /**
     * Shape a project (with its members + task counts) for client consumption.
     */
    private static formatProject;
    private static memberInclude;
    static getProjects(companyId: string, _user: AuthenticatedUser, filters?: ProjectFilterOptions): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    }[]>;
    static getProjectById(companyId: string, projectId: string): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    } | null>;
    /**
     * Resolve a list of Employee ids/userIds/codes to Employee records in the company.
     */
    private static resolveEmployees;
    static createProject(companyId: string, user: AuthenticatedUser, payload: {
        name: string;
        description?: string;
        status?: string;
        color?: string;
        department?: string;
        ownerId?: string;
        deadline?: string;
        startDate?: string;
        memberIds?: string[];
    }): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    }>;
    static updateProject(companyId: string, projectId: string, user: AuthenticatedUser, payload: {
        name?: string;
        description?: string;
        status?: string;
        color?: string;
        department?: string;
        deadline?: string;
        startDate?: string;
    }): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    }>;
    static softDeleteProject(companyId: string, projectId: string, user: AuthenticatedUser): Promise<{
        id: string;
        isDeleted: boolean;
    }>;
    static addMembers(companyId: string, projectId: string, user: AuthenticatedUser, memberIds: string[]): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    } | null>;
    static removeMember(companyId: string, projectId: string, user: AuthenticatedUser, employeeId: string): Promise<{
        id: any;
        name: any;
        description: any;
        status: any;
        color: any;
        department: any;
        ownerId: any;
        ownerName: any;
        startDate: any;
        deadline: any;
        members: any;
        memberCount: any;
        taskCount: any;
        completedTaskCount: any;
        progress: number;
        createdAt: any;
        updatedAt: any;
    } | null>;
}
