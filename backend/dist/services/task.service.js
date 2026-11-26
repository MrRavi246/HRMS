import { SocketService } from './socket.service.js';
import { NotificationService } from './notification.service.js';
import { prisma } from '../config/prisma.js';
import { normalizeRole, isAssignmentAllowed, isStatusTransitionAllowed, } from '../middleware/taskRbac.middleware.js';
import crypto from 'crypto';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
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
            reviewStatus: t.reviewStatus || 'none',
            reviewerId: t.reviewerId || null,
            projectId: t.projectId || null,
            projectName: t.project?.name || null,
            projectColor: t.project?.color || null,
            assignees: Array.isArray(t.assignees)
                ? t.assignees.map((a) => ({
                    employeeId: a.employeeId,
                    role: a.role || 'member',
                    name: a.employee?.user?.name || a.employee?.department || a.employeeId,
                    department: a.employee?.department || null,
                }))
                : [],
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
     * Whether the user is part of a task's working group — the lead (primary
     * assignee) or any group member. Used to gate collaboration (comments/attachments).
     */
    static isTaskParticipant(task, user) {
        const empId = user.employee?.id;
        const leadMatch = (empId && task.assignedToId === empId) ||
            task.assignedToId === user.id ||
            task.assignedTo?.userId === user.id;
        const memberMatch = Array.isArray(task.assignees) &&
            task.assignees.some((a) => empId && a.employeeId === empId);
        return Boolean(leadMatch || memberMatch);
    }
    /**
     * List tasks with filters and role visibility
     */
    static async getTasks(companyId, currentUser, filters = {}) {
        const userRoleNorm = normalizeRole(currentUser.role);
        const conditions = [];
        // Role-based visibility (security): enforced regardless of client filters.
        // - super_admin / hr_manager: every task in the company
        // - department_manager: only their department's tasks
        // - employee: only tasks assigned to them (as lead or group member)
        const empId = currentUser.employee?.id;
        if (userRoleNorm === 'employee') {
            if (empId) {
                conditions.push({
                    OR: [
                        { assignedToId: empId },
                        { assignees: { some: { employeeId: empId } } },
                    ],
                });
            }
            else {
                conditions.push({
                    OR: [{ assignedToId: currentUser.id }, { createdById: currentUser.id }],
                });
            }
        }
        else if (userRoleNorm === 'department_manager') {
            const dept = currentUser.employee?.department;
            // Tasks in their department, plus any task assigned to them directly
            conditions.push({
                OR: [
                    ...(dept ? [{ department: dept }] : []),
                    ...(empId ? [{ assignedToId: empId }, { assignees: { some: { employeeId: empId } } }] : []),
                ],
            });
        }
        // super_admin / hr_manager: no visibility restriction
        // Explicit "assigned to me" filter (applies on top of visibility)
        if (filters.assignedToMe) {
            if (empId) {
                conditions.push({
                    OR: [
                        { assignedToId: empId },
                        { assignees: { some: { employeeId: empId } } },
                    ],
                });
            }
            else {
                conditions.push({
                    OR: [{ assignedToId: currentUser.id }, { createdById: currentUser.id }],
                });
            }
        }
        else if (filters.employeeId) {
            conditions.push({ assignedToId: filters.employeeId });
        }
        if (filters.projectId && filters.projectId !== 'all') {
            conditions.push({ projectId: filters.projectId });
        }
        if (filters.department && filters.department !== 'all') {
            conditions.push({ department: filters.department });
        }
        if (filters.status && filters.status !== 'all') {
            conditions.push({ status: filters.status });
        }
        if (filters.priority && filters.priority !== 'all') {
            conditions.push({ priority: filters.priority });
        }
        if (filters.search && filters.search.trim()) {
            conditions.push({ title: { contains: filters.search.trim() } });
        }
        const where = {
            companyId,
            isDeleted: false,
            ...(conditions.length > 0 ? { AND: conditions } : {}),
        };
        const isPaginated = filters.paginated === true || filters.paginated === 'true' || filters.page !== undefined;
        const pageNum = isPaginated ? Math.max(Number(filters.page) || 1, 1) : 1;
        const take = isPaginated ? Math.min(Math.max(Number(filters.limit) || 20, 1), 200) : undefined;
        const skip = isPaginated ? (pageNum - 1) * take : undefined;
        const [tasks, total] = await Promise.all([
            prisma.task.findMany({
                where,
                include: {
                    subtasks: true,
                    assignedTo: { include: { user: true } },
                    project: { select: { id: true, name: true, color: true } },
                    assignees: { include: { employee: { include: { user: true } } } },
                },
                orderBy: { createdAt: 'desc' },
                ...(isPaginated ? { skip, take } : {}),
            }),
            isPaginated ? prisma.task.count({ where }) : Promise.resolve(0),
        ]);
        const formattedTasks = tasks.map((t) => this.formatTask(t));
        if (isPaginated) {
            return {
                data: formattedTasks,
                tasks: formattedTasks,
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedTasks;
    }
    /**
     * Get single task by ID. When currentUser is provided, the same role-based
     * visibility as the list is enforced (an employee cannot read another's task).
     */
    static async getTaskById(companyId, taskId, currentUser) {
        const task = await prisma.task.findFirst({
            where: {
                id: taskId,
                companyId,
                isDeleted: false,
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
            },
        });
        if (!task)
            return null;
        if (currentUser && !this.canViewTask(task, currentUser)) {
            return null;
        }
        return this.formatTask(task);
    }
    /**
     * Whether a user may view a task under the role-based visibility rules.
     */
    static canViewTask(task, user) {
        const roleNorm = normalizeRole(user.role);
        if (roleNorm === 'super_admin' || roleNorm === 'hr_manager')
            return true;
        const empId = user.employee?.id;
        const isParticipant = this.isTaskParticipant(task, user);
        if (roleNorm === 'department_manager') {
            const sameDept = !!user.employee?.department &&
                (task.department || '').trim().toLowerCase() === user.employee.department.trim().toLowerCase();
            return sameDept || isParticipant;
        }
        // employee
        return isParticipant || (!empId && task.createdById === user.id);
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
        // Validate the project (if the task is being grouped under one)
        let projectId = null;
        if (payload.projectId) {
            const project = await prisma.project.findFirst({
                where: { id: payload.projectId, companyId, isDeleted: false },
                select: { id: true },
            });
            if (!project)
                throw new Error('Selected project not found.');
            projectId = project.id;
        }
        // Resolve and validate additional group members (collaborators). The lead is
        // the primary assignee above; each member goes through the same assignment rules.
        const memberIdentifiers = (payload.memberIds || []).filter((id) => id && id !== targetEmployee.id);
        const memberEmployees = memberIdentifiers.length > 0
            ? await prisma.employee.findMany({
                where: {
                    companyId,
                    OR: [
                        { id: { in: memberIdentifiers } },
                        { userId: { in: memberIdentifiers } },
                        { employeeCode: { in: memberIdentifiers } },
                    ],
                },
                include: { user: { include: { role: true } } },
            })
            : [];
        for (const member of memberEmployees) {
            const memberRoleNorm = normalizeRole(member.user?.role?.name || member.user?.role);
            const memberValidation = isAssignmentAllowed(creatorRoleNorm, creatorDept, memberRoleNorm, member.department);
            if (!memberValidation.allowed) {
                throw new Error(`${member.user?.name || 'A selected member'}: ${memberValidation.reason || 'assignment forbidden.'}`);
            }
        }
        // Assignee rows: the lead (primary) plus unique members
        const assigneeRows = [
            { employeeId: targetEmployee.id, role: 'lead' },
        ];
        const seenAssignees = new Set([targetEmployee.id]);
        for (const member of memberEmployees) {
            if (!seenAssignees.has(member.id)) {
                assigneeRows.push({ employeeId: member.id, role: 'member' });
                seenAssignees.add(member.id);
            }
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
                reviewerId: creatorUser.id,
                projectId,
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
                assignees: {
                    create: assigneeRows,
                },
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
            },
        });
        // Notify assigned user (in app, socket, and console)
        console.log(`[TaskNotification] Task "${task.title}" assigned to ${targetEmployee.user?.name || targetEmployee.id} by ${creatorUser.name}`);
        SocketService.emitTaskCreated(companyId, task);
        // Persistent notifications for the lead + members (not the creator)
        const assigneeUserIds = [
            targetEmployee.user?.id,
            ...memberEmployees.map((m) => m.user?.id),
        ].filter((id) => id && id !== creatorUser.id);
        NotificationService.createForUsers(companyId, assigneeUserIds, {
            type: 'task_assigned',
            title: 'New task assigned',
            body: `${creatorUser.name} assigned you "${task.title}".`,
            entityType: 'task',
            entityId: task.id,
            actorName: creatorUser.name,
        }).catch(() => { });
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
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
        // Keep the review flag in sync with the lifecycle: entering review flags it
        // pending; a direct completion by a reviewer counts as approved; moving back
        // to an active state clears any prior decision.
        const reviewStatus = newStatus === 'under_review'
            ? 'pending_review'
            : isDone
                ? 'approved'
                : newStatus === 'todo' || newStatus === 'in_progress'
                    ? 'none'
                    : existing.reviewStatus || 'none';
        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                status: newStatus,
                completed: isDone,
                progress,
                reviewStatus,
            },
            include: {
                subtasks: true,
                assignedTo: { include: { user: true } },
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        // Notify the reviewer when a task is submitted for review
        if (newStatus === 'under_review') {
            const reviewerUserId = existing.reviewerId || existing.createdById || existing.assignedById;
            if (reviewerUserId && reviewerUserId !== user.id) {
                NotificationService.createForUsers(companyId, [reviewerUserId], {
                    type: 'task_review_requested',
                    title: 'Task submitted for review',
                    body: `"${updated.title}" is awaiting your review sign-off.`,
                    entityType: 'task',
                    entityId: updated.id,
                    actorName: user.name,
                }).catch(() => { });
            }
        }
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
            include: { assignedTo: true, assignees: true },
        });
        if (!existing)
            throw new Error('TASK_NOT_FOUND');
        const userRoleNorm = normalizeRole(user.role);
        const isParticipant = this.isTaskParticipant(existing, user);
        if (userRoleNorm === 'employee' && !isParticipant) {
            throw new Error('Employees can only add comments on tasks assigned to them.');
        }
        const currentComments = Array.isArray(existing.comments) ? existing.comments : [];
        const newComment = {
            id: crypto.randomUUID(),
            userId: user.id,
            userName: user.name || 'User',
            userAvatar: sanitizeAvatarUrl(user.avatar, user.employee?.id || user.id, '') || '',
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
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
            include: { assignedTo: true, assignees: true },
        });
        if (!existing)
            throw new Error('TASK_NOT_FOUND');
        const userRoleNorm = normalizeRole(user.role);
        const isParticipant = this.isTaskParticipant(existing, user);
        if (userRoleNorm === 'employee' && !isParticipant) {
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
            },
        });
        SocketService.emitTaskStatusChanged(companyId, updated);
        return this.formatTask(updated);
    }
    /**
     * Reviewer decision on a task under review.
     * Only the task's reviewer (defaults to its creator) or a Super Admin may decide.
     * - approved          -> completed (100%)
     * - changes_requested -> back to in_progress (75%) for rework
     */
    static async reviewTask(companyId, taskId, user, status) {
        if (status !== 'approved' && status !== 'changes_requested') {
            throw new Error("Review decision must be 'approved' or 'changes_requested'.");
        }
        const existing = await prisma.task.findFirst({
            where: { id: taskId, companyId, isDeleted: false },
            include: { subtasks: true },
        });
        if (!existing)
            throw new Error('TASK_NOT_FOUND');
        const userRoleNorm = normalizeRole(user.role);
        const isReviewer = existing.reviewerId === user.id ||
            existing.createdById === user.id ||
            existing.assignedById === user.id;
        if (userRoleNorm !== 'super_admin' && !isReviewer) {
            throw new Error('Only the task reviewer or a Super Admin can approve or request changes.');
        }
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
            },
        });
        SocketService.emitTaskReviewDecided(companyId, updated);
        // Notify the working group (lead + members) of the review decision
        const decisionRecipients = [
            updated.assignedTo?.userId,
            ...(updated.assignees || []).map((a) => a.employee?.userId),
        ].filter((id) => id && id !== user.id);
        NotificationService.createForUsers(companyId, decisionRecipients, {
            type: isApproved ? 'task_approved' : 'task_changes_requested',
            title: isApproved ? 'Task approved' : 'Changes requested',
            body: isApproved
                ? `"${updated.title}" was approved and marked complete.`
                : `Changes were requested on "${updated.title}".`,
            entityType: 'task',
            entityId: updated.id,
            actorName: user.name,
        }).catch(() => { });
        return this.formatTask(updated);
    }
    /**
     * Backward compatibility wrapper (ungated) — prefer reviewTask.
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
                project: { select: { id: true, name: true, color: true } },
                assignees: { include: { employee: { include: { user: true } } } },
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
