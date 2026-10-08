import { SocketService } from './socket.service.js';
import { prisma } from '../config/prisma.js';
import { normalizeRole, isAssignmentAllowed, isStatusTransitionAllowed, } from '../middleware/taskRbac.middleware.js';
import crypto from 'crypto';
export class TaskService {
    /**
     * Helper to format task data for client consumption
     */
    static formatTask(t) {
        const comments = Array.isArray(t.comments) ? t.comments : [];
        const attachments = Array.isArray(t.attachments) ? t.attachments : [];
        const status = (t.status || 'todo');
        const isCompleted = status === 'completed' || status === 'closed' || t.completed || t.progress === 100;
        return {
            id: t.id,
            title: t.title,
            description: t.description || '',
            status: status,
            priority: t.priority || 'medium',
            deadline: t.deadline ? t.deadline.toISOString() : (t.dueDate ? t.dueDate.toISOString() : null),
            dueDate: t.dueDate ? t.dueDate.toISOString().split('T')[0] : (t.deadline ? t.deadline.toISOString().split('T')[0] : null),
            assignedTo: t.assignedTo?.user?.name || t.assignedTo?.name || 'Assignee',
            assignedToId: t.assignedToId,
            assignedBy: t.assignedBy?.name || t.createdBy?.name || 'Leadership',
            assignedById: t.assignedById || t.createdById,
            department: t.department || t.assignedTo?.department || 'Operations',
            attachments,
            comments,
            progress: isCompleted ? 100 : (t.progress || 0),
            completed: isCompleted,
            isDeleted: !!t.isDeleted,
            taskType: t.taskType || 'task',
            subtasks: Array.isArray(t.subtasks)
                ? t.subtasks.map((s) => ({
                    id: s.id,
                    title: s.title,
                    done: isCompleted ? true : !!s.done,
                }))
                : [],
            createdAt: t.createdAt ? t.createdAt.toISOString() : new Date().toISOString(),
            updatedAt: t.updatedAt ? t.updatedAt.toISOString() : new Date().toISOString(),
        };
    }
    /**
     * List tasks with filters and role visibility
     */
    static async getTasks(companyId, currentUser, filters = {}) {
        const userRoleNorm = normalizeRole(currentUser.role);
        const where = {
            companyId,
            isDeleted: false,
        };
        // Filter by assigned to me
        if (filters.assignedToMe) {
            const empId = currentUser.employee?.id;
            if (empId) {
                where.assignedToId = empId;
            }
            else {
                where.OR = [
                    { assignedToId: currentUser.id },
                    { createdById: currentUser.id },
                ];
            }
        }
        else if (filters.employeeId) {
            where.assignedToId = filters.employeeId;
        }
        // Filter by department
        if (filters.department && filters.department !== 'all') {
            where.department = filters.department;
        }
        // Filter by status
        if (filters.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        // Filter by priority
        if (filters.priority && filters.priority !== 'all') {
            where.priority = filters.priority;
        }
        // Search by title
        if (filters.search && filters.search.trim()) {
            where.title = {
                contains: filters.search.trim(),
            };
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
        return tasks.map((t) => this.formatTask(t));
    }
    /**
     * Get single task by ID
     */
    static async getTaskById(companyId, taskId) {
        const task = await prisma.task.findFirst({
            where: {
                id: taskId,
                companyId,
                isDeleted: false,
            },
            include: {
                subtasks: true,
                assignedTo: {
                    include: { user: true },
                },
            },
        });
        if (!task)
            return null;
        return this.formatTask(task);
    }
    /**
     * Create task with role and assignment validation
     */
    static async createTask(companyId, creatorUser, payload) {
        const creatorRoleNorm = normalizeRole(creatorUser.role);
        const creatorDept = creatorUser.employee?.department;
        if (creatorRoleNorm === 'employee') {
            throw new Error('Employees are not permitted to create or assign tasks.');
        }
        // Resolve assignee employee record
        const targetIdentifier = payload.assignedTo;
        let targetEmployee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [
                    { id: targetIdentifier },
                    { userId: targetIdentifier },
                    { employeeCode: targetIdentifier },
                ],
            },
            include: { user: { include: { role: true } } },
        });
        if (!targetEmployee) {
            // Look up in users if not direct employee record
            const targetUser = await prisma.user.findFirst({
                where: { id: targetIdentifier, companyId },
                include: { role: true, employee: true },
            });
            if (targetUser && targetUser.employee) {
                targetEmployee = { ...targetUser.employee, user: targetUser };
            }
        }
        if (!targetEmployee) {
            throw new Error('Assignee employee not found.');
        }
        const targetRoleName = targetEmployee.user?.role?.name || targetEmployee.user?.role || 'employee';
        const targetRoleNorm = normalizeRole(targetRoleName);
        const targetDept = targetEmployee.department;
        // Check assignment permission hierarchy
        const validation = isAssignmentAllowed(creatorRoleNorm, creatorDept, targetRoleNorm, targetDept);
        if (!validation.allowed) {
            throw new Error(validation.reason || 'Assignment forbidden by role hierarchy.');
        }
        const deadlineDate = payload.deadline ? new Date(payload.deadline) : payload.dueDate ? new Date(payload.dueDate) : null;
        const task = await prisma.task.create({
            data: {
                companyId,
                title: payload.title.trim(),
                description: payload.description?.trim() || '',
                status: 'todo',
                priority: payload.priority || 'medium',
                deadline: deadlineDate,
                dueDate: deadlineDate,
                assignedToId: targetEmployee.id,
                assignedById: creatorUser.id,
                createdById: creatorUser.id,
                department: targetDept || 'General',
                attachments: payload.attachments || [],
                comments: [],
                isDeleted: false,
                subtasks: {
                    create: (payload.subtasks || []).map((st) => ({
                        title: st,
                        done: false,
                    })),
                },
            },
            include: {
                subtasks: true,
                assignedTo: {
                    include: { user: true },
                },
            },
        });
        // Notify assigned user (in app, socket, and console)
        console.log(`[TaskNotification] Task "${task.title}" assigned to ${targetEmployee.user?.name || targetEmployee.id} by ${creatorUser.name}`);
        SocketService.emitTaskCreated(companyId, task);
        return this.formatTask(task);
    }
    /**
     * Update task (role-validated)
     */
    static async updateTask(companyId, taskId, user, payload) {
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
            include: { assignedTo: { include: { user: true } } },
        });
        if (!existing) {
            throw new Error('TASK_NOT_FOUND');
        }
        const userRoleNorm = normalizeRole(user.role);
        const isCreator = existing.createdById === user.id || existing.assignedById === user.id;
        if (userRoleNorm === 'employee') {
            throw new Error('Employees are not permitted to edit tasks.');
        }
        if (userRoleNorm !== 'super_admin' && !isCreator) {
            throw new Error('Only the task creator or a Super Admin can edit this task.');
        }
        const dataToUpdate = {};
        if (payload.title)
            dataToUpdate.title = payload.title.trim();
        if (payload.description !== undefined)
            dataToUpdate.description = payload.description.trim();
        if (payload.priority)
            dataToUpdate.priority = payload.priority;
        if (payload.deadline) {
            const d = new Date(payload.deadline);
            dataToUpdate.deadline = d;
            dataToUpdate.dueDate = d;
        }
        if (payload.attachments)
            dataToUpdate.attachments = payload.attachments;
        // Handle assignee change if provided
        if (payload.assignedTo && payload.assignedTo !== existing.assignedToId) {
            const targetEmp = await prisma.employee.findFirst({
                where: {
                    companyId,
                    OR: [{ id: payload.assignedTo }, { userId: payload.assignedTo }],
                },
                include: { user: { include: { role: true } } },
            });
            if (!targetEmp)
                throw new Error('New assignee employee not found.');
            const targetRoleNorm = normalizeRole(targetEmp.user?.role?.name || targetEmp.user?.role);
            const validation = isAssignmentAllowed(userRoleNorm, user.employee?.department, targetRoleNorm, targetEmp.department);
            if (!validation.allowed) {
                throw new Error(validation.reason || 'Assignment forbidden by role hierarchy.');
            }
            dataToUpdate.assignedToId = targetEmp.id;
            dataToUpdate.department = targetEmp.department;
        }
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: dataToUpdate,
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return this.formatTask(updated);
    }
    /**
     * Soft delete task (role-validated)
     */
    static async softDeleteTask(companyId, taskId, user) {
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
        });
        if (!existing) {
            throw new Error('TASK_NOT_FOUND');
        }
        const userRoleNorm = normalizeRole(user.role);
        const isCreator = existing.createdById === user.id || existing.assignedById === user.id;
        if (userRoleNorm === 'employee') {
            throw new Error('Employees are not permitted to delete tasks.');
        }
        if (userRoleNorm !== 'super_admin' && !isCreator) {
            throw new Error('Only the task creator or a Super Admin can delete this task.');
        }
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: { isDeleted: true },
        });
        SocketService.emitTaskDeleted(companyId, taskId);
        return { id: taskId, isDeleted: true };
    }
    /**
     * Update status with linear progression and role checks
     */
    static async updateStatus(companyId, taskId, user, newStatus) {
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
            include: { assignedTo: true },
        });
        if (!existing) {
            throw new Error('TASK_NOT_FOUND');
        }
        const userRoleNorm = normalizeRole(user.role);
        const isAssignee = existing.assignedToId === user.employee?.id ||
            existing.assignedToId === user.id ||
            existing.assignedTo?.userId === user.id;
        const currentStatus = (existing.status || 'todo');
        const validation = isStatusTransitionAllowed(userRoleNorm, isAssignee, currentStatus, newStatus);
        if (!validation.allowed) {
            throw new Error(validation.reason || 'Status update not permitted.');
        }
        const isDone = newStatus === 'completed' || newStatus === 'closed';
        const progress = isDone ? 100 : newStatus === 'under_review' ? 75 : newStatus === 'in_progress' ? 50 : 0;
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                status: newStatus,
                completed: isDone,
                progress,
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return this.formatTask(updated);
    }
    /**
     * Add comment to task
     */
    static async addComment(companyId, taskId, user, message) {
        if (!message || !message.trim()) {
            throw new Error('Comment message is required.');
        }
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
            include: { assignedTo: true },
        });
        if (!existing)
            throw new Error('TASK_NOT_FOUND');
        const userRoleNorm = normalizeRole(user.role);
        const isAssignee = existing.assignedToId === user.employee?.id ||
            existing.assignedToId === user.id ||
            existing.assignedTo?.userId === user.id;
        if (userRoleNorm === 'employee' && !isAssignee) {
            throw new Error('Employees can only add comments on tasks assigned to them.');
        }
        const currentComments = Array.isArray(existing.comments) ? existing.comments : [];
        const newComment = {
            id: crypto.randomUUID(),
            userId: user.id,
            userName: user.name || 'User',
            userAvatar: user.avatar || '',
            message: message.trim(),
            createdAt: new Date().toISOString(),
        };
        const updatedComments = [...currentComments, newComment];
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: { comments: updatedComments },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return {
            comment: newComment,
            comments: updatedComments,
        };
    }
    /**
     * Add file attachment URLs
     */
    static async addAttachments(companyId, taskId, user, fileUrls) {
        if (!fileUrls || fileUrls.length === 0) {
            throw new Error('No attachment files provided.');
        }
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
            include: { assignedTo: true },
        });
        if (!existing)
            throw new Error('TASK_NOT_FOUND');
        const userRoleNorm = normalizeRole(user.role);
        const isAssignee = existing.assignedToId === user.employee?.id ||
            existing.assignedToId === user.id ||
            existing.assignedTo?.userId === user.id;
        if (userRoleNorm === 'employee' && !isAssignee) {
            throw new Error('Employees can only attach files on tasks assigned to them.');
        }
        const currentAttachments = Array.isArray(existing.attachments) ? existing.attachments : [];
        const updatedAttachments = Array.from(new Set([...currentAttachments, ...fileUrls]));
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: { attachments: updatedAttachments },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return {
            attachments: updatedAttachments,
        };
    }
    /**
     * Backward compatibility for toggle task completion
     */
    static async toggleTaskCompletion(companyId, taskId) {
        const task = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
        });
        if (!task)
            throw new Error('TASK_NOT_FOUND');
        const nextCompleted = !task.completed;
        const nextStatus = nextCompleted ? 'completed' : 'todo';
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                completed: nextCompleted,
                status: nextStatus,
                progress: nextCompleted ? 100 : 0,
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return this.formatTask(updated);
    }
    /**
     * Backward compatibility for review status
     */
    static async updateReviewStatus(companyId, taskId, status) {
        const isApproved = status === 'approved';
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                reviewStatus: status,
                status: isApproved ? 'completed' : 'in_progress',
                completed: isApproved,
                progress: isApproved ? 100 : 75,
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
            },
        });
        SocketService.emitTaskReviewDecided(companyId, updated);
        return this.formatTask(updated);
    }
    /**
     * Backward compatibility for subtasks toggle
     */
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
        const allSubtasks = await prisma.subtask.findMany({
            where: { taskId: subtask.taskId },
        });
        if (allSubtasks.length > 0) {
            const doneCount = allSubtasks.filter((s) => s.done).length;
            const progress = Math.round((doneCount / allSubtasks.length) * 100);
            const isAllDone = progress === 100;
            await prisma.task.update({
                where: { id: subtask.taskId },
                data: {
                    progress,
                    completed: isAllDone,
                    status: isAllDone ? 'completed' : 'in_progress',
                },
            });
        }
        SocketService.emitSubtaskToggled(companyId, updated);
        return updated;
    }
}
