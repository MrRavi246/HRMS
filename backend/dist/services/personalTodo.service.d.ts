export interface CreatePersonalTodoInput {
    title: string;
    description?: string;
    category?: string;
    priority?: string;
    dueDate?: string;
    dueTime?: string;
}
export interface UpdatePersonalTodoInput {
    title?: string;
    description?: string;
    category?: string;
    priority?: string;
    dueDate?: string | null;
    dueTime?: string | null;
    completed?: boolean;
    order?: number;
}
export declare class PersonalTodoService {
    /**
     * Get all personal to-do items for the authenticated user
     */
    static getTodos(companyId: string, userId: string, filter?: {
        status?: string;
        category?: string;
        priority?: string;
    }): Promise<{
        id: string;
        companyId: string;
        userId: string;
        title: string;
        description: string;
        category: string;
        priority: string;
        dueDate: string | null;
        dueTime: string | null;
        completed: boolean;
        completedAt: string | null;
        order: number;
        createdAt: string;
        updatedAt: string;
    }[]>;
    /**
     * Create a new personal to-do item
     */
    static createTodo(companyId: string, userId: string, input: CreatePersonalTodoInput): Promise<{
        id: string;
        companyId: string;
        userId: string;
        title: string;
        description: string;
        category: string;
        priority: string;
        dueDate: string | null;
        dueTime: string | null;
        completed: boolean;
        completedAt: null;
        order: number;
        createdAt: string;
        updatedAt: string;
    }>;
    /**
     * Update an existing personal to-do item
     */
    static updateTodo(companyId: string, userId: string, id: string, input: UpdatePersonalTodoInput): Promise<{
        id: string;
        companyId: string;
        userId: string;
        title: string;
        description: string;
        category: string;
        priority: string;
        dueDate: string | null;
        dueTime: string | null;
        completed: boolean;
        completedAt: string | null;
        order: number;
        createdAt: string;
        updatedAt: string;
    }>;
    /**
     * Quick toggle completion status
     */
    static toggleTodo(companyId: string, userId: string, id: string): Promise<{
        id: string;
        companyId: string;
        userId: string;
        title: string;
        description: string;
        category: string;
        priority: string;
        dueDate: string | null;
        dueTime: string | null;
        completed: boolean;
        completedAt: string | null;
        order: number;
        createdAt: string;
        updatedAt: string;
    }>;
    /**
     * Delete a personal to-do item
     */
    static deleteTodo(companyId: string, userId: string, id: string): Promise<{
        id: string;
        deleted: boolean;
    }>;
    /**
     * Clear all completed to-do items for the user
     */
    static clearCompleted(companyId: string, userId: string): Promise<{
        deletedCount: number;
    }>;
    /**
     * Reorder items
     */
    static reorderTodos(companyId: string, userId: string, items: {
        id: string;
        order: number;
    }[]): Promise<{
        success: boolean;
        count: number;
    }>;
}
