import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as ctrl from './notifications.controller';
import { idParamSchema, listQuerySchema } from './notifications.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate(listQuerySchema, 'query'), ctrl.list);
router.post('/read-all', ctrl.markAllRead);
router.post('/:id/read', validate(idParamSchema, 'params'), ctrl.markRead);
router.delete('/:id', validate(idParamSchema, 'params'), ctrl.remove);

export default router;
