const Patient = require('../models/Patient');
const Counter = require('../models/Counter');
const ApiError = require('../utils/ApiError');
const { getCampOrThrow } = require('./campService');
const { CAMP_STATUS, PATIENT_STATUS, ALLOWED_TRANSITIONS } = require('../utils/constants');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Match a department case-insensitively and return the camp's canonical spelling.
function resolveDepartment(camp, department) {
  const match = camp.departments.find((d) => d.toLowerCase() === department.toLowerCase());
  if (!match) {
    throw ApiError.badRequest(
      `Department "${department}" is not part of this camp. Choose one of: ${camp.departments.join(', ')}`
    );
  }
  return match;
}

/** Build a case-insensitive regex that matches the exact department value. */
function departmentFilter(department) {
  return { $regex: `^${escapeRegex(department)}$`, $options: 'i' };
}

async function registerPatient(campId, data, userId) {
  const camp = await getCampOrThrow(campId);
  if (camp.status === CAMP_STATUS.COMPLETED) {
    throw ApiError.conflict('This camp is completed. New registrations are closed.');
  }

  const department = resolveDepartment(camp, data.department);
  const tokenNumber = await Counter.next(`${camp.id}:${department}`);

  return Patient.create({
    ...data,
    camp: camp._id,
    department,
    tokenNumber,
    status: PATIENT_STATUS.WAITING,
    registeredBy: userId,
  });
}

async function listPatients(campId, { status, department, q, page = 1, limit = 20 }) {
  await getCampOrThrow(campId);

  const filter = { camp: campId };
  if (status) filter.status = status;
  if (department) filter.department = departmentFilter(department);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const or = [{ name: rx }, { phone: rx }];
    if (/^\d+$/.test(q)) or.push({ tokenNumber: Number(q) });
    filter.$or = or;
  }

  const [items, total] = await Promise.all([
    Patient.find(filter)
      .sort({ department: 1, tokenNumber: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

  return { items, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

function timestampsFor(status) {
  if (status === PATIENT_STATUS.IN_CONSULTATION) return { calledAt: new Date() };
  if (status === PATIENT_STATUS.COMPLETED) return { completedAt: new Date() };
  return {};
}

/**
 * Move a patient to a new status, enforcing the queue state machine.
 * The update is conditional on the status we validated against, so if two
 * volunteers act on the same patient at once, only one of them wins.
 */
async function updateStatus(patientId, nextStatus) {
  const patient = await Patient.findById(patientId);
  if (!patient) throw ApiError.notFound('Patient not found');

  const allowed = ALLOWED_TRANSITIONS[patient.status];
  if (!allowed.includes(nextStatus)) {
    throw ApiError.conflict(`Cannot move a patient from "${patient.status}" to "${nextStatus}"`);
  }

  const updated = await Patient.findOneAndUpdate(
    { _id: patient._id, status: patient.status },
    { $set: { status: nextStatus, ...timestampsFor(nextStatus) } },
    { returnDocument: 'after' }
  );
  if (!updated) {
    throw ApiError.conflict('This patient was just updated by someone else. Refresh and retry.');
  }
  return updated;
}

/**
 * Atomically pick the lowest waiting token in a department and mark it
 * in consultation. findOneAndUpdate guarantees two doctors pressing
 * "Call next" at the same time get different patients.
 */
async function callNext(campId, departmentInput) {
  const camp = await getCampOrThrow(campId);
  if (camp.status !== CAMP_STATUS.ACTIVE) {
    throw ApiError.conflict('Start the camp (set it to active) before calling patients');
  }
  const department = resolveDepartment(camp, departmentInput);

  const patient = await Patient.findOneAndUpdate(
    { camp: camp._id, department, status: PATIENT_STATUS.WAITING },
    { $set: { status: PATIENT_STATUS.IN_CONSULTATION, calledAt: new Date() } },
    { returnDocument: 'after', sort: { tokenNumber: 1 } }
  );
  if (!patient) throw ApiError.notFound(`No one is waiting in ${department}`);
  return patient;
}

module.exports = { registerPatient, listPatients, updateStatus, callNext };
