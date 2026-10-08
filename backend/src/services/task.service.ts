import { SocketService } from './socket.service.js';
import { prisma } from '../config/prisma.js';

export class TaskService {
  static async getTasks(companyId: string, employeeId?: string) {
    const where: any = { companyId };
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

    return tasks.map((t) => {
      const isApproved = (t as any).reviewStatus === 'approved';
      const isDone = t.completed || t.progress === 100 || isApproved;
      return {
        id: t.id,
        title: t.title,
        description: t.description || '',
        priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.toISOString().split('T')[0] : '2026-09-30',
        progress: isDone ? 100 : t.progress,
        completed: isDone,
        assignedTo: t.assignedTo?.user?.name || 'Me',
        taskType: t.taskType,
        reviewStatus: (t as any).reviewStatus || 'none',
        subtasks: t.subtasks.map((s) => ({
          id: s.id,
          title: s.title,
          done: isDone ? true : s.done,
        })),
      };
    });
  }

  static async createTask(
    companyId: string,
    creatorId: string,
    payload: {
      title: string;
      description?: string;
      priority: string;
      dueDate?: string;
      assignedToId: string;
      taskType?: string;
      subtasks?: string[];
    }
  ) {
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

  static async toggleTaskCompletion(companyId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      throw new Error('TASK_NOT_FOUND');
    }

    const nextCompleted = !task.completed;
    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        completed: nextCompleted,
        progress: nextCompleted ? 100 : 0,
      },
    });

    await prisma.subtask.updateMany({
      where: { taskId },
      data: { done: nextCompleted },
    }).catch(() => {});

    SocketService.emitTaskStatusChanged(companyId, updated);
    return updated;
  }

  static async updateReviewStatus(companyId: string, taskId: string, status: 'approved' | 'changes_requested') {
    const isApproved = status === 'approved';
    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        reviewStatus: status,
        completed: isApproved,
        progress: isApproved ? 100 : 75,
      },
    });

    if (isApproved) {
      await prisma.subtask.updateMany({
        where: { taskId },
        data: { done: true },
      }).catch(() => {});
    }

    SocketService.emitTaskReviewDecided(companyId, updated);
    return updated;
  }

  static async toggleSubtask(companyId: string, subtaskId: string) {
    const subtask = await prisma.subtask.findUnique({
      where: { id: subtaskId },
    });
    if (!subtask) throw new Error('SUBTASK_NOT_FOUND');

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
      await prisma.task.update({
        where: { id: subtask.taskId },
        data: {
          progress,
          completed: progress === 100,
        },
      });
    }

    SocketService.emitSubtaskToggled(companyId, updated);
    return updated;
  }

  static async deleteTask(companyId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, companyId },
    });
    if (!task) {
      return null;
    }

    await prisma.subtask.deleteMany({
      where: { taskId },
    }).catch(() => {});

    await prisma.task.delete({
      where: { id: taskId },
    });

    SocketService.emitTaskDeleted(companyId, taskId);
    return taskId;
  }

  static async bulkDeleteTasks(companyId: string, taskIds: string[]) {
    if (!taskIds || taskIds.length === 0) return [];

    const existing = await prisma.task.findMany({
      where: { id: { in: taskIds }, companyId },
      select: { id: true },
    });
    const idsToDelete = existing.map((t) => t.id);
    if (idsToDelete.length === 0) return [];

    await prisma.subtask.deleteMany({
      where: { taskId: { in: idsToDelete } },
    }).catch(() => {});

    await prisma.task.deleteMany({
      where: { id: { in: idsToDelete }, companyId },
    });

    for (const id of idsToDelete) {
      SocketService.emitTaskDeleted(companyId, id);
    }
    return idsToDelete;
  }
}
