const { matchedData } = require('express-validator');
const patientService = require('../services/patientService');

async function register(req, res) {
  const { name, age, gender, phone, department, symptoms } = req.body;
  const patient = await patientService.registerPatient(
    req.params.campId,
    { name, age, gender, phone: phone || undefined, department, symptoms },
    req.user._id
  );
  res.status(201).json({ success: true, data: patient });
}

async function list(req, res) {
  // In Express 5 req.query is re-parsed on every access, so values sanitized by
  // express-validator (e.g. page -> Number) must be read via matchedData.
  const filters = matchedData(req, { locations: ['query'] });
  const { items, meta } = await patientService.listPatients(req.params.campId, filters);
  res.json({ success: true, data: items, meta });
}

async function updateStatus(req, res) {
  const patient = await patientService.updateStatus(req.params.id, req.body.status);
  res.json({ success: true, data: patient });
}

async function callNext(req, res) {
  const patient = await patientService.callNext(req.params.campId, req.body.department);
  res.json({ success: true, data: patient });
}

module.exports = { register, list, updateStatus, callNext };
