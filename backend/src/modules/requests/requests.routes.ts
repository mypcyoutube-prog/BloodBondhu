import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as ctrl from './requests.controller';
import {
  createRequestSchema,
  feedQuerySchema,
  fulfillSchema,
  idParamSchema,
  reportSchema,
  respondSchema,
  updateRequestSchema
} from './requests.schema';

const router = Router();

router.use(authenticate);

router.post('/', validate(createRequestSchema), ctrl.create);
router.get('/', validate(feedQuerySchema, 'query'), ctrl.feed);
router.get('/mine', ctrl.mine);
router.get('/:id', validate(idParamSchema, 'params'), ctrl.detail);
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateRequestSchema), ctrl.update);
router.post('/:id/fulfill', validate(idParamSchema, 'params'), validate(fulfillSchema), ctrl.fulfill);
router.post('/:id/close', validate(idParamSchema, 'params'), ctrl.close);
router.post('/:id/respond', validate(idParamSchema, 'params'), validate(respondSchema), ctrl.respond);
router.delete('/:id/respond', validate(idParamSchema, 'params'), ctrl.cancelRespond);
router.get('/:id/responders', validate(idParamSchema, 'params'), ctrl.responders);
router.post('/:id/contact', validate(idParamSchema, 'params'), ctrl.contact);
router.post('/:id/report', validate(idParamSchema, 'params'), validate(reportSchema), ctrl.report);

export default router;
