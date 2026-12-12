const mongoose = require('mongoose');
const Camp = require('../models/Camp');
const Patient = require('../models/Patient');
const ApiError = require('../utils/ApiError');
const { PATIENT_STATUS } = require('../utils/constants');

async function getCampOrThrow(id) {
  const camp = await Camp.findById(id);
  if (!camp) throw ApiError.notFound('Camp not found');
  return camp;
}

function listCamps() {
  return Camp.find().sort({ date: -1 }).lean();
}

function createCamp(data, userId) {
  return Camp.create({ ...data, createdBy: userId });
}

async function updateCamp(id, data) {
  const camp = await getCampOrThrow(id);

  // Don't let an admin remove a department that already has patients in it,
  // otherwise those patients would point at a department that no longer exists.
  if (data.departments) {
    const kept = new Set(data.departments.map((d) => d.toLowerCase()));
    const removed = camp.departments.filter((d) => !kept.has(d.toLowerCase()));
    if (removed.length) {
      const inUse = await Patient.distinct('department', {
        camp: camp._id,
        department: { $in: removed },
      });
      if (inUse.length) {
        throw ApiError.conflict(
          `Cannot remove department(s) with registered patients: ${inUse.join(', ')}`
        );
      }
    }
  }

  Object.assign(camp, data);
  await camp.save();
  return camp;
}

async function deleteCamp(id) {
  const camp = await getCampOrThrow(id);
  const patientCount = await Patient.countDocuments({ camp: camp._id });
  if (patientCount > 0) {
    throw ApiError.conflict('This camp has registered patients and cannot be deleted');
  }
  await camp.deleteOne();
}

/**
 * Per-department counts for every status, computed in one aggregation.
 * Returns a row for every department of the camp, including empty ones.
 */
async function getCampStats(id) {
  const camp = await getCampOrThrow(id);

  const rows = await Patient.aggregate([
    { $match: { camp: new mongoose.Types.ObjectId(id) } },
    { $group: { _id: { department: '$department', status: '$status' }, count: { $sum: 1 } } },
  ]);

  const emptyCounts = () =>
    Object.fromEntries(Object.values(PATIENT_STATUS).map((s) => [s, 0]));

  const byDepartment = Object.fromEntries(camp.departments.map((d) => [d, emptyCounts()]));
  const totals = { ...emptyCounts(), all: 0 };

  for (const { _id, count } of rows) {
    if (!byDepartment[_id.department]) byDepartment[_id.department] = emptyCounts();
    byDepartment[_id.department][_id.status] = count;
    totals[_id.status] += count;
    totals.all += count;
  }

  return {
    camp: { id: camp.id, name: camp.name, status: camp.status },
    totals,
    departments: Object.entries(byDepartment).map(([department, counts]) => ({
      department,
      ...counts,
    })),
  };
}

module.exports = { getCampOrThrow, listCamps, createCamp, updateCamp, deleteCamp, getCampStats };
