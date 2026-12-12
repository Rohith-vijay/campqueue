const ROLES = Object.freeze({ ADMIN: 'admin', VOLUNTEER: 'volunteer' });

const CAMP_STATUS = Object.freeze({
  UPCOMING: 'upcoming',
  ACTIVE: 'active',
  COMPLETED: 'completed',
});

const PATIENT_STATUS = Object.freeze({
  WAITING: 'waiting',
  IN_CONSULTATION: 'in_consultation',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
});

// The queue is a small state machine. Only these moves are legal.
const ALLOWED_TRANSITIONS = Object.freeze({
  [PATIENT_STATUS.WAITING]: [PATIENT_STATUS.IN_CONSULTATION, PATIENT_STATUS.SKIPPED],
  [PATIENT_STATUS.IN_CONSULTATION]: [PATIENT_STATUS.COMPLETED, PATIENT_STATUS.SKIPPED],
  [PATIENT_STATUS.SKIPPED]: [PATIENT_STATUS.WAITING],
  [PATIENT_STATUS.COMPLETED]: [],
});

const GENDERS = Object.freeze(['female', 'male', 'other']);

module.exports = { ROLES, CAMP_STATUS, PATIENT_STATUS, ALLOWED_TRANSITIONS, GENDERS };
