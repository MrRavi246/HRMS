export declare class TaskService {
    static getTasks(companyId: string, employeeId?: string): Promise<{
        id: string;
        title: string;
        description: string;
        priority: string;
        dueDate: string;
        progress: number;
        completed: boolean;
        assignedTo: string;
        taskType: string;
        subtasks: {
            id: string;
            title: string;
            done: boolean;
        }[];
    }[]>;
    static createTask(companyId: string, creatorId: string, payload: {
        title: string;
        description?: string;
        priority: string;
        dueDate?: string;
        assignedToId: string;
        taskType?: string;
        subtasks?: string[];
    }): Promise<{
        subtasks: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            title: string;
            taskId: string;
            done: boolean;
        }[];
    } & {
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        title: string;
        completed: boolean;
        priority: string;
        dueDate: Date | null;
        progress: number;
        assignedToId: string;
        createdById: string | null;
        taskType: string;
        reviewerId: string | null;
        reviewStatus: string;
    }>;
    static toggleTaskCompletion(companyId: string, taskId: string): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        title: string;
        completed: boolean;
        priority: string;
        dueDate: Date | null;
        progress: number;
        assignedToId: string;
        createdById: string | null;
        taskType: string;
        reviewerId: string | null;
        reviewStatus: string;
    }>;
    static updateReviewStatus(companyId: string, taskId: string, status: 'approved' | 'changes_requested'): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        title: string;
        completed: boolean;
        priority: string;
        dueDate: Date | null;
        progress: number;
        assignedToId: string;
        createdById: string | null;
        taskType: string;
        reviewerId: string | null;
        reviewStatus: string;
    }>;
    static toggleSubtask(companyId: string, subtaskId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        taskId: string;
        done: boolean;
    }>;
}
