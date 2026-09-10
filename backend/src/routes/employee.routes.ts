import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { getEmployeesQuerySchema } from '../validators/employee.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(getEmployeesQuerySchema, 'query'), EmployeeController.index);
router.get('/:id', EmployeeController.show);

export default router;
