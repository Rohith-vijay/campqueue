const mongoose = require('mongoose');
const { CAMP_STATUS } = require('../utils/constants');

const campSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    date: { type: Date, required: true },
    departments: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      validate: [
        {
          validator: (arr) => Array.isArray(arr) && arr.length > 0,
          message: 'A camp needs at least one department',
        },
        {
          validator: (arr) => new Set(arr.map((d) => d.toLowerCase())).size === arr.length,
          message: 'Department names must be unique',
        },
      ],
    },
    status: {
      type: String,
      enum: Object.values(CAMP_STATUS),
      default: CAMP_STATUS.UPCOMING,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

campSchema.index({ date: -1 });

module.exports = mongoose.model('Camp', campSchema);
