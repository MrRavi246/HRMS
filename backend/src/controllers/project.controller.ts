import { Request, Response } from 'express';
import { ProjectService } from '../services/project.service.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';

const idOf = (v: string | string[]) => (Array.isArray(v) ? v[0] : v);

export class ProjectController {
  static async index(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const projects = await ProjectService.getProjects(companyId, req.user!, {
        status: req.query.status as string,
        search: req.query.search as string,
        department: req.query.department as string,
      });
      return sendSuccess(res, projects, 'Projects retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to fetch projects', 500);
    }
  }

  static async show(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const project = await ProjectService.getProjectById(companyId, idOf(req.params.id));
      if (!project) return sendNotFound(res, 'Project not found');
      return sendSuccess(res, project, 'Project retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve project', 500);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const project = await ProjectService.createProject(companyId, req.user!, req.body);
      return sendSuccess(res, project, 'Project created successfully', 201);
    } catch (error: any) {
      const status = error.message?.includes('not permitted') ? 403 : 400;
      return sendError(res, error.message || 'Failed to create project', status);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const project = await ProjectService.updateProject(companyId, idOf(req.params.id), req.user!, req.body);
      return sendSuccess(res, project, 'Project updated successfully');
    } catch (error: any) {
      if (error.message === 'PROJECT_NOT_FOUND') return sendNotFound(res, 'Project not found');
      const status = error.message?.includes('Only the project') ? 403 : 400;
      return sendError(res, error.message || 'Failed to update project', status);
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const result = await ProjectService.softDeleteProject(companyId, idOf(req.params.id), req.user!);
      return sendSuccess(res, result, 'Project deleted successfully');
    } catch (error: any) {
      if (error.message === 'PROJECT_NOT_FOUND') return sendNotFound(res, 'Project not found');
      const status = error.message?.includes('Only the project') ? 403 : 400;
      return sendError(res, error.message || 'Failed to delete project', status);
    }
  }

  static async addMembers(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const memberIds: string[] = req.body.memberIds || (req.body.employeeId ? [req.body.employeeId] : []);
      const project = await ProjectService.addMembers(companyId, idOf(req.params.id), req.user!, memberIds);
      return sendSuccess(res, project, 'Members added successfully');
    } catch (error: any) {
      if (error.message === 'PROJECT_NOT_FOUND') return sendNotFound(res, 'Project not found');
      const status = error.message?.includes('not permitted') ? 403 : 400;
      return sendError(res, error.message || 'Failed to add members', status);
    }
  }

  static async removeMember(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const project = await ProjectService.removeMember(companyId, idOf(req.params.id), req.user!, idOf(req.params.employeeId));
      return sendSuccess(res, project, 'Member removed successfully');
    } catch (error: any) {
      if (error.message === 'PROJECT_NOT_FOUND') return sendNotFound(res, 'Project not found');
      const status = error.message?.includes('not permitted') ? 403 : 400;
      return sendError(res, error.message || 'Failed to remove member', status);
    }
  }
}
