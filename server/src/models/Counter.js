const mongoose = require('mongoose');

/**
 * One document per (camp, department). `seq` is incremented atomically with
 * $inc, so two volunteers registering at the same moment never get the same
 * token number. Reading max(tokenNumber) + 1 would race.
 */
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

counterSchema.statics.next = async function next(key) {
  const doc = await this.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return doc.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
