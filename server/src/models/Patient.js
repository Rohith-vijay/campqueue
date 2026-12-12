const mongoose = require('mongoose');
const { PATIENT_STATUS, GENDERS } = require('../utils/constants');

const patientSchema = new mongoose.Schema(
  {
    camp: { type: mongoose.Schema.Types.ObjectId, ref: 'Camp', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    age: { type: Number, required: true, min: 0, max: 120 },
    gender: { type: String, enum: GENDERS, required: true },
    phone: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Phone must be a valid 10-digit Indian mobile number'],
    },
    department: { type: String, required: true, trim: true },
    symptoms: { type: String, trim: true, maxlength: 500, default: '' },
    tokenNumber: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: Object.values(PATIENT_STATUS),
      default: PATIENT_STATUS.WAITING,
    },
    calledAt: Date,
    completedAt: Date,
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// A token number is unique within a department of a camp. This is the
// database-level safety net behind the atomic counter.
patientSchema.index({ camp: 1, department: 1, tokenNumber: 1 }, { unique: true });
// Supports "next waiting patient in this department" and status filters.
patientSchema.index({ camp: 1, department: 1, status: 1, tokenNumber: 1 });

module.exports = mongoose.model('Patient', patientSchema);
