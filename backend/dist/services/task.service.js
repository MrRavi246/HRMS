import { SocketService } from './socket.service.js';
import { prisma } from '../config/prisma.js';
export class TaskService {
    static async getTasks(companyId, employeeId) {
        const where = { companyId };
        if (employeeId) {
            where.assignedToId = employeeId;
        }
        const tasks = await prisma.task.findMany({
            where,
            include: {
                subtasks: true,
                assignedTo: {
                    include: { user: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        return tasks.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description || '',
            priority: t.priority,
            dueDate: t.dueDate ? t.dueDate.toISOString().split('T')[0] : '2026-09-30',
            progress: t.progress,
            completed: t.completed,
            assignedTo: t.assignedTo.user.name,
            taskType: t.taskType,
            subtasks: t.subtasks.map((s) => ({
                id: s.id,
                title: s.title,
                done: s.done,
            })),
        }));
    }
    static async createTask(companyId, creatorId, payload) {
        const task = await prisma.task.create({
            data: {
                companyId,
                title: payload.title,
                description: payload.description || '',
                priority: payload.priority,
                dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
                assignedToId: payload.assignedToId,
                createdById: creatorId,
                taskType: payload.taskType || 'task',
                subtasks: {
                    create: (payload.subtasks || []).map((st) => ({
                        title: st,
                        done: false,
                    })),
                },
            },
            include: { subtasks: true },
        });
        SocketService.emitTaskCreated(companyId, task);
        return task;
    }
    static async toggleTaskCompletion(companyId, taskId) {
        const task = await prisma.task.findFirst({
            where: { id: taskId, companyId },
        });
        if (!task) {
            throw new Error('TASK_NOT_FOUND');
        }
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                completed: !task.completed,
                progress: !task.completed ? 100 : 50,
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return updated;
    }
    static async updateReviewStatus(companyId, taskId, status) {
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                reviewStatus: status,
                completed: status === 'approved',
                progress: status === 'approved' ? 100 : 75,
            },
        });
        SocketService.emitTaskReviewDecided(companyId, updated);
        return updated;
    }
    static async toggleSubtask(companyId, subtaskId) {
        const subtask = await prisma.subtask.findUnique({
            where: { id: subtaskId },
        });
        if (!subtask)
            throw new Error('SUBTASK_NOT_FOUND');
        const updated = await prisma.subtask.update({
            where: { id: subtaskId },
            data: { done: !subtask.done },
        });
        SocketService.emitSubtaskToggled(companyId, updated);
        return updated;
    }
}
