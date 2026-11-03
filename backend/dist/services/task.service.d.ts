import { AuthenticatedUser } from '../middleware/auth.middleware.js';
export interface TaskFilterOptions {
    role?: string;
    employeeId?: string;
    department?: string;
    status?: string;
    priority?: string;
    search?: string;
    assignedToMe?: boolean;
    projectId?: string;
    page?: number | string;
    limit?: number | string;
    paginated?: boolean | string;
}
export declare class TaskService {
    /**
     * Helper to format task data for client consumption
     */
    private static formatTask;
    /**
     * Whether the user is part of a task's working group — the lead (primary
     * assignee) or any group member. Used to gate collaboration (comments/attachments).
     */
    private static isTaskParticipant;
    /**
     * List tasks with filters and role visibility
     */
    static getTasks(companyId: string, currentUser: AuthenticatedUser, filters?: TaskFilterOptions): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }[] | {
        data: {
            id: any;
            title: any;
            description: any;
            status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
            priority: any;
            deadline: any;
            dueDate: any;
            assignedTo: any;
            assignedToId: any;
            assignedBy: any;
            assignedById: any;
            department: any;
            attachments: any;
            comments: any;
            progress: any;
            completed: any;
            isDeleted: boolean;
            taskType: any;
            reviewStatus: any;
            reviewerId: any;
            projectId: any;
            projectName: any;
            projectColor: any;
            assignees: any;
            subtasks: any;
            createdAt: any;
            updatedAt: any;
        }[];
        tasks: {
            id: any;
            title: any;
            description: any;
            status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
            priority: any;
            deadline: any;
            dueDate: any;
            assignedTo: any;
            assignedToId: any;
            assignedBy: any;
            assignedById: any;
            department: any;
            attachments: any;
            comments: any;
            progress: any;
            completed: any;
            isDeleted: boolean;
            taskType: any;
            reviewStatus: any;
            reviewerId: any;
            projectId: any;
            projectName: any;
            projectColor: any;
            assignees: any;
            subtasks: any;
            createdAt: any;
            updatedAt: any;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Get single task by ID. When currentUser is provided, the same role-based
     * visibility as the list is enforced (an employee cannot read another's task).
     */
    static getTaskById(companyId: string, taskId: string, currentUser?: AuthenticatedUser): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    } | null>;
    /**
     * Whether a user may view a task under the role-based visibility rules.
     */
    private static canViewTask;
    /**
     * Create task with role and assignment validation
     */
    static createTask(companyId: string, creatorUser: AuthenticatedUser, payload: {
        title: string;
        description?: string;
        priority?: string;
        deadline?: string;
        dueDate?: string;
        assignedTo: string;
        attachments?: string[];
        subtasks?: string[];
        projectId?: string;
        memberIds?: string[];
    }): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Update task (role-validated)
     */
    static updateTask(companyId: string, taskId: string, user: AuthenticatedUser, payload: {
        title?: string;
        description?: string;
        priority?: string;
        deadline?: string;
        assignedTo?: string;
        attachments?: string[];
    }): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Soft delete task (role-validated)
     */
    static softDeleteTask(companyId: string, taskId: string, user: AuthenticatedUser): Promise<{
        id: string;
        isDeleted: boolean;
    }>;
    /**
     * Update status with linear progression and role checks
     */
    static updateStatus(companyId: string, taskId: string, user: AuthenticatedUser, newStatus: string): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Add comment to task
     */
    static addComment(companyId: string, taskId: string, user: AuthenticatedUser, message: string): Promise<{
        comment: {
            id: `${string}-${string}-${string}-${string}-${string}`;
            userId: string;
            userName: string;
            userAvatar: string;
            message: string;
            createdAt: string;
        };
        comments: (import("../../prisma/generated/client/runtime/library.js").JsonValue | {
            id: `${string}-${string}-${string}-${string}-${string}`;
            userId: string;
            userName: string;
            userAvatar: string;
            message: string;
            createdAt: string;
        })[];
    }>;
    /**
     * Add file attachment URLs
     */
    static addAttachments(companyId: string, taskId: string, user: AuthenticatedUser, fileUrls: string[]): Promise<{
        attachments: string[];
    }>;
    /**
     * Backward compatibility for toggle task completion
     */
    static toggleTaskCompletion(companyId: string, taskId: string): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Reviewer decision on a task under review.
     * Only the task's reviewer (defaults to its creator) or a Super Admin may decide.
     * - approved          -> completed (100%)
     * - changes_requested -> back to in_progress (75%) for rework
     */
    static reviewTask(companyId: string, taskId: string, user: AuthenticatedUser, status: 'approved' | 'changes_requested'): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Backward compatibility wrapper (ungated) — prefer reviewTask.
     */
    static updateReviewStatus(companyId: string, taskId: string, status: 'approved' | 'changes_requested'): Promise<{
        id: any;
        title: any;
        description: any;
        status: "completed" | "closed" | "todo" | "in_progress" | "under_review";
        priority: any;
        deadline: any;
        dueDate: any;
        assignedTo: any;
        assignedToId: any;
        assignedBy: any;
        assignedById: any;
        department: any;
        attachments: any;
        comments: any;
        progress: any;
        completed: any;
        isDeleted: boolean;
        taskType: any;
        reviewStatus: any;
        reviewerId: any;
        projectId: any;
        projectName: any;
        projectColor: any;
        assignees: any;
        subtasks: any;
        createdAt: any;
        updatedAt: any;
    }>;
    /**
     * Backward compatibility for subtasks toggle
     */
    static toggleSubtask(companyId: string, subtaskId: string): Promise<{
        createdAt: Date;
        id: string;
        updatedAt: Date;
        title: string;
        taskId: string;
        done: boolean;
    }>;
}
