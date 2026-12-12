const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const v = require('../validators');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../utils/constants');
const auth = require('../controllers/authController');
const camps = require('../controllers/campController');
const patients = require('../controllers/patientController');

const router = Router();
const h = asyncHandler;
const adminOnly = requireRole(ROLES.ADMIN);

// Slow down password guessing on auth endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, error: { message: 'Too many attempts, try again later' } },
});

router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));

// Auth
router.post('/auth/register', authLimiter, v.register, validate, h(auth.register));
router.post('/auth/login', authLimiter, v.login, validate, h(auth.login));
router.get('/auth/me', requireAuth, h(auth.me));

// Everything below needs a logged-in user. Scoped to these paths (not a bare
// router.use) so unknown /api routes still fall through to a 404, not a 401.
router.use(['/camps', '/patients'], requireAuth);

// Camps
router.get('/camps', h(camps.list));
router.post('/camps', adminOnly, v.createCamp, validate, h(camps.create));
router.get('/camps/:id', v.campIdParam, validate, h(camps.getOne));
router.patch('/camps/:id', adminOnly, v.updateCamp, validate, h(camps.update));
router.delete('/camps/:id', adminOnly, v.campIdParam, validate, h(camps.remove));
router.get('/camps/:id/stats', v.campIdParam, validate, h(camps.stats));

// Patients & queue
router.get('/camps/:campId/patients', v.listPatients, validate, h(patients.list));
router.post('/camps/:campId/patients', v.registerPatient, validate, h(patients.register));
router.post('/camps/:campId/queue/call-next', v.callNext, validate, h(patients.callNext));
router.patch('/patients/:id/status', v.updatePatientStatus, validate, h(patients.updateStatus));

module.exports = router;
