import { prisma } from '../config/prisma.js';
import { normalizeRole } from '../middleware/taskRbac.middleware.js';
export class ProjectService {
    /**
     * Shape a project (with its members + task counts) for client consumption.
     */
    static formatProject(p) {
        const members = Array.isArray(p.members) ? p.members : [];
        const tasks = Array.isArray(p.tasks) ? p.tasks : [];
        const activeTasks = tasks.filter((t) => !t.isDeleted);
        const completedTasks = activeTasks.filter((t) => t.status === 'completed' || t.status === 'closed' || t.completed);
        return {
            id: p.id,
            name: p.name,
            description: p.description || '',
            status: p.status || 'active',
            color: p.color || null,
            department: p.department || null,
            ownerId: p.ownerId || null,
            ownerName: p.ownerName || null,
            startDate: p.startDate ? p.startDate.toISOString() : null,
            deadline: p.deadline ? p.deadline.toISOString() : null,
            members: members.map((m) => ({
                id: m.id,
                employeeId: m.employeeId,
                role: m.role || 'member',
                name: m.employee?.user?.name || m.employee?.department || m.employeeId,
                department: m.employee?.department || null,
            })),
            memberCount: members.length,
            taskCount: activeTasks.length,
            completedTaskCount: completedTasks.length,
            progress: activeTasks.length > 0
                ? Math.round((completedTasks.length / activeTasks.length) * 100)
                : 0,
            createdAt: p.createdAt ? p.createdAt.toISOString() : new Date().toISOString(),
            updatedAt: p.updatedAt ? p.updatedAt.toISOString() : new Date().toISOString(),
        };
    }
    static memberInclude = {
        members: { include: { employee: { include: { user: true } } } },
        tasks: { select: { id: true, status: true, completed: true, isDeleted: true } },
    };
    static async getProjects(companyId, _user, filters = {}) {
        const where = { companyId, isDeleted: false };
        if (filters.status && filters.status !== 'all')
            where.status = filters.status;
        if (filters.department && filters.department !== 'all')
            where.department = filters.department;
        if (filters.search && filters.search.trim()) {
            where.name = { contains: filters.search.trim() };
        }
        const projects = await prisma.project.findMany({
            where,
            include: this.memberInclude,
            orderBy: { createdAt: 'desc' },
        });
        return projects.map((p) => this.formatProject(p));
    }
    static async getProjectById(companyId, projectId) {
        const project = await prisma.project.findFirst({
            where: { id: projectId, companyId, isDeleted: false },
            include: this.memberInclude,
        });
        if (!project)
            return null;
        return this.formatProject(project);
    }
    /**
     * Resolve a list of Employee ids/userIds/codes to Employee records in the company.
     */
    static async resolveEmployees(companyId, identifiers) {
        const unique = Array.from(new Set(identifiers.filter(Boolean)));
        if (unique.length === 0)
            return [];
        return prisma.employee.findMany({
            where: {
                companyId,
                OR: [
                    { id: { in: unique } },
                    { userId: { in: unique } },
                    { employeeCode: { in: unique } },
                ],
            },
            include: { user: true },
        });
    }
    static async createProject(companyId, user, payload) {
        const roleNorm = normalizeRole(user.role);
        if (roleNorm === 'employee') {
            throw new Error('Employees are not permitted to create projects.');
        }
        if (!payload.name || !payload.name.trim()) {
            throw new Error('Project name is required.');
        }
        // Owner defaults to the creating user's employee record (if any)
        const ownerEmployeeId = payload.ownerId || user.employee?.id || null;
        let ownerName = user.name || null;
        if (payload.ownerId && payload.ownerId !== user.employee?.id) {
            const [owner] = await this.resolveEmployees(companyId, [payload.ownerId]);
            ownerName = owner?.user?.name || ownerName;
        }
        // Department managers scope their projects to their own department by default
        const department = payload.department ||
            (roleNorm === 'department_manager' ? user.employee?.department : undefined) ||
            null;
        const memberEmployees = await this.resolveEmployees(companyId, payload.memberIds || []);
        const ownerIdResolved = ownerEmployeeId;
        // Build the unique member set (owner + provided members)
        const memberData = [];
        const seen = new Set();
        if (ownerIdResolved) {
            memberData.push({ employeeId: ownerIdResolved, role: 'owner' });
            seen.add(ownerIdResolved);
        }
        for (const emp of memberEmployees) {
            if (!seen.has(emp.id)) {
                memberData.push({ employeeId: emp.id, role: 'member' });
                seen.add(emp.id);
            }
        }
        const project = await prisma.project.create({
            data: {
                companyId,
                name: payload.name.trim(),
                description: payload.description?.trim() || null,
                status: payload.status || 'active',
                color: payload.color || null,
                department,
                ownerId: ownerIdResolved,
                ownerName,
                startDate: payload.startDate ? new Date(payload.startDate) : null,
                deadline: payload.deadline ? new Date(payload.deadline) : null,
                createdById: user.id,
                members: { create: memberData },
            },
            include: this.memberInclude,
        });
        return this.formatProject(project);
    }
    static async updateProject(companyId, projectId, user, payload) {
        const existing = await prisma.project.findFirst({
            where: { id: projectId, companyId, isDeleted: false },
        });
        if (!existing)
            throw new Error('PROJECT_NOT_FOUND');
        const roleNorm = normalizeRole(user.role);
        const isCreator = existing.createdById === user.id || existing.ownerId === user.employee?.id;
        if (roleNorm !== 'super_admin' && roleNorm !== 'hr_manager' && !isCreator) {
            throw new Error('Only the project owner, HR, or a Super Admin can edit this project.');
        }
        const data = {};
        if (payload.name)
            data.name = payload.name.trim();
        if (payload.description !== undefined)
            data.description = payload.description?.trim() || null;
        if (payload.status)
            data.status = payload.status;
        if (payload.color !== undefined)
            data.color = payload.color || null;
        if (payload.department !== undefined)
            data.department = payload.department || null;
        if (payload.deadline !== undefined)
            data.deadline = payload.deadline ? new Date(payload.deadline) : null;
        if (payload.startDate !== undefined)
            data.startDate = payload.startDate ? new Date(payload.startDate) : null;
        const updated = await prisma.project.update({
            where: { id: projectId },
            data,
            include: this.memberInclude,
        });
        return this.formatProject(updated);
    }
    static async softDeleteProject(companyId, projectId, user) {
        const existing = await prisma.project.findFirst({
            where: { id: projectId, companyId, isDeleted: false },
        });
        if (!existing)
            throw new Error('PROJECT_NOT_FOUND');
        const roleNorm = normalizeRole(user.role);
        const isCreator = existing.createdById === user.id || existing.ownerId === user.employee?.id;
        if (roleNorm !== 'super_admin' && roleNorm !== 'hr_manager' && !isCreator) {
            throw new Error('Only the project owner, HR, or a Super Admin can delete this project.');
        }
        // Detach tasks from the project but keep them (SetNull is also enforced at DB level)
        await prisma.task.updateMany({ where: { projectId, companyId }, data: { projectId: null } });
        await prisma.project.update({ where: { id: projectId }, data: { isDeleted: true } });
        return { id: projectId, isDeleted: true };
    }
    static async addMembers(companyId, projectId, user, memberIds) {
        const existing = await prisma.project.findFirst({
            where: { id: projectId, companyId, isDeleted: false },
        });
        if (!existing)
            throw new Error('PROJECT_NOT_FOUND');
        if (normalizeRole(user.role) === 'employee') {
            throw new Error('Employees are not permitted to manage project members.');
        }
        const employees = await this.resolveEmployees(companyId, memberIds);
        for (const emp of employees) {
            await prisma.projectMember.upsert({
                where: { projectId_employeeId: { projectId, employeeId: emp.id } },
                update: {},
                create: { projectId, employeeId: emp.id, role: 'member' },
            });
        }
        return this.getProjectById(companyId, projectId);
    }
    static async removeMember(companyId, projectId, user, employeeId) {
        const existing = await prisma.project.findFirst({
            where: { id: projectId, companyId, isDeleted: false },
        });
        if (!existing)
            throw new Error('PROJECT_NOT_FOUND');
        if (normalizeRole(user.role) === 'employee') {
            throw new Error('Employees are not permitted to manage project members.');
        }
        await prisma.projectMember.deleteMany({ where: { projectId, employeeId } });
        return this.getProjectById(companyId, projectId);
    }
}
