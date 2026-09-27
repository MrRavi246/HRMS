import { prisma } from '../config/prisma.js';
export class PersonalTodoService {
    /**
     * Get all personal to-do items for the authenticated user
     */
    static async getTodos(companyId, userId, filter) {
        const where = { companyId, userId };
        if (filter?.status === 'active') {
            where.completed = false;
        }
        else if (filter?.status === 'completed') {
            where.completed = true;
        }
        if (filter?.category && filter.category !== 'all') {
            where.category = filter.category;
        }
        if (filter?.priority && filter.priority !== 'all') {
            where.priority = filter.priority;
        }
        const todos = await prisma.personalTodo.findMany({
            where,
            orderBy: [
                { completed: 'asc' },
                { order: 'asc' },
                { createdAt: 'desc' },
            ],
        });
        return todos.map((t) => ({
            id: t.id,
            companyId: t.companyId,
            userId: t.userId,
            title: t.title,
            description: t.description || '',
            category: t.category,
            priority: t.priority,
            dueDate: t.dueDate ? t.dueDate.toISOString().split('T')[0] : null,
            dueTime: t.dueTime || null,
            completed: t.completed,
            completedAt: t.completedAt ? t.completedAt.toISOString() : null,
            order: t.order,
            createdAt: t.createdAt.toISOString(),
            updatedAt: t.updatedAt.toISOString(),
        }));
    }
    /**
     * Create a new personal to-do item
     */
    static async createTodo(companyId, userId, input) {
        if (!input.title || !input.title.trim()) {
            throw new Error('Todo title is required');
        }
        const todo = await prisma.personalTodo.create({
            data: {
                companyId,
                userId,
                title: input.title.trim(),
                description: input.description?.trim() || null,
                category: input.category || 'work',
                priority: input.priority || 'medium',
                dueDate: input.dueDate ? new Date(input.dueDate) : null,
                dueTime: input.dueTime || null,
                completed: false,
            },
        });
        return {
            id: todo.id,
            companyId: todo.companyId,
            userId: todo.userId,
            title: todo.title,
            description: todo.description || '',
            category: todo.category,
            priority: todo.priority,
            dueDate: todo.dueDate ? todo.dueDate.toISOString().split('T')[0] : null,
            dueTime: todo.dueTime || null,
            completed: todo.completed,
            completedAt: null,
            order: todo.order,
            createdAt: todo.createdAt.toISOString(),
            updatedAt: todo.updatedAt.toISOString(),
        };
    }
    /**
     * Update an existing personal to-do item
     */
    static async updateTodo(companyId, userId, id, input) {
        const existing = await prisma.personalTodo.findFirst({
            where: { id, companyId, userId },
        });
        if (!existing) {
            throw new Error('Todo item not found or unauthorized');
        }
        const data = {};
        if (input.title !== undefined)
            data.title = input.title.trim();
        if (input.description !== undefined)
            data.description = input.description ? input.description.trim() : null;
        if (input.category !== undefined)
            data.category = input.category;
        if (input.priority !== undefined)
            data.priority = input.priority;
        if (input.dueDate !== undefined)
            data.dueDate = input.dueDate ? new Date(input.dueDate) : null;
        if (input.dueTime !== undefined)
            data.dueTime = input.dueTime || null;
        if (input.order !== undefined)
            data.order = input.order;
        if (input.completed !== undefined) {
            data.completed = input.completed;
            data.completedAt = input.completed ? new Date() : null;
        }
        const updated = await prisma.personalTodo.update({
            where: { id },
            data,
        });
        return {
            id: updated.id,
            companyId: updated.companyId,
            userId: updated.userId,
            title: updated.title,
            description: updated.description || '',
            category: updated.category,
            priority: updated.priority,
            dueDate: updated.dueDate ? updated.dueDate.toISOString().split('T')[0] : null,
            dueTime: updated.dueTime || null,
            completed: updated.completed,
            completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
            order: updated.order,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
        };
    }
    /**
     * Quick toggle completion status
     */
    static async toggleTodo(companyId, userId, id) {
        const existing = await prisma.personalTodo.findFirst({
            where: { id, companyId, userId },
        });
        if (!existing) {
            throw new Error('Todo item not found or unauthorized');
        }
        const newCompleted = !existing.completed;
        const updated = await prisma.personalTodo.update({
            where: { id },
            data: {
                completed: newCompleted,
                completedAt: newCompleted ? new Date() : null,
            },
        });
        return {
            id: updated.id,
            companyId: updated.companyId,
            userId: updated.userId,
            title: updated.title,
            description: updated.description || '',
            category: updated.category,
            priority: updated.priority,
            dueDate: updated.dueDate ? updated.dueDate.toISOString().split('T')[0] : null,
            dueTime: updated.dueTime || null,
            completed: updated.completed,
            completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
            order: updated.order,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
        };
    }
    /**
     * Delete a personal to-do item
     */
    static async deleteTodo(companyId, userId, id) {
        const existing = await prisma.personalTodo.findFirst({
            where: { id, companyId, userId },
        });
        if (!existing) {
            throw new Error('Todo item not found or unauthorized');
        }
        await prisma.personalTodo.delete({
            where: { id },
        });
        return { id, deleted: true };
    }
    /**
     * Clear all completed to-do items for the user
     */
    static async clearCompleted(companyId, userId) {
        const result = await prisma.personalTodo.deleteMany({
            where: {
                companyId,
                userId,
                completed: true,
            },
        });
        return { deletedCount: result.count };
    }
    /**
     * Reorder items
     */
    static async reorderTodos(companyId, userId, items) {
        const updates = items.map((item) => prisma.personalTodo.updateMany({
            where: { id: item.id, companyId, userId },
            data: { order: item.order },
        }));
        await prisma.$transaction(updates);
        return { success: true, count: items.length };
    }
}
