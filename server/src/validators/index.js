const { body, param, query } = require('express-validator');
const { CAMP_STATUS, PATIENT_STATUS, GENDERS } = require('../utils/constants');

const objectId = (name, location = param) =>
  location(name).isMongoId().withMessage(`${name} must be a valid id`);

const register = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/\d/)
    .withMessage('Password must contain a number'),
];

const login = [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const departmentsRule = (optional) => {
  const chain = body('departments');
  return [
    (optional ? chain.optional() : chain)
      .isArray({ min: 1, max: 15 })
      .withMessage('Provide between 1 and 15 departments'),
    body('departments.*')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Department names cannot be empty')
      .isLength({ max: 40 }),
  ];
};

const createCamp = [
  body('name').trim().notEmpty().withMessage('Camp name is required').isLength({ max: 120 }),
  body('location').trim().notEmpty().withMessage('Location is required').isLength({ max: 200 }),
  body('date').isISO8601().withMessage('Date must be a valid date (YYYY-MM-DD)').toDate(),
  ...departmentsRule(false),
  body('status').optional().isIn(Object.values(CAMP_STATUS)).withMessage('Invalid camp status'),
];

const updateCamp = [
  objectId('id'),
  body('name').optional().trim().notEmpty().isLength({ max: 120 }),
  body('location').optional().trim().notEmpty().isLength({ max: 200 }),
  body('date').optional().isISO8601().withMessage('Date must be a valid date').toDate(),
  ...departmentsRule(true),
  body('status').optional().isIn(Object.values(CAMP_STATUS)).withMessage('Invalid camp status'),
];

const campIdParam = [objectId('id')];
const campIdNested = [objectId('campId')];

const registerPatient = [
  objectId('campId'),
  body('name').trim().notEmpty().withMessage('Patient name is required').isLength({ max: 80 }),
  body('age').isInt({ min: 0, max: 120 }).withMessage('Age must be between 0 and 120').toInt(),
  body('gender').isIn(GENDERS).withMessage(`Gender must be one of: ${GENDERS.join(', ')}`),
  body('phone')
    .optional({ values: 'falsy' })
    .trim()
    .matches(/^[6-9]\d{9}$/)
    .withMessage('Phone must be a valid 10-digit mobile number'),
  body('department').trim().notEmpty().withMessage('Department is required'),
  body('symptoms').optional().trim().isLength({ max: 500 }),
];

const listPatients = [
  objectId('campId'),
  query('status').optional().isIn(Object.values(PATIENT_STATUS)).withMessage('Invalid status'),
  query('department').optional().trim(),
  query('q').optional().trim().isLength({ max: 80 }),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

const updatePatientStatus = [
  objectId('id'),
  body('status').isIn(Object.values(PATIENT_STATUS)).withMessage('Invalid status'),
];

const callNext = [
  objectId('campId'),
  body('department').trim().notEmpty().withMessage('Department is required'),
];

module.exports = {
  register,
  login,
  createCamp,
  updateCamp,
  campIdParam,
  campIdNested,
  registerPatient,
  listPatients,
  updatePatientStatus,
  callNext,
};
