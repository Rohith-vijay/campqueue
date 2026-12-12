const campService = require('../services/campService');

async function list(_req, res) {
  res.json({ success: true, data: await campService.listCamps() });
}

async function getOne(req, res) {
  res.json({ success: true, data: await campService.getCampOrThrow(req.params.id) });
}

async function create(req, res) {
  const camp = await campService.createCamp(req.body, req.user._id);
  res.status(201).json({ success: true, data: camp });
}

async function update(req, res) {
  const { name, location, date, departments, status } = req.body;
  // Only pass whitelisted fields through, so clients can't overwrite createdBy etc.
  const changes = Object.fromEntries(
    Object.entries({ name, location, date, departments, status }).filter(([, v]) => v !== undefined)
  );
  res.json({ success: true, data: await campService.updateCamp(req.params.id, changes) });
}

async function remove(req, res) {
  await campService.deleteCamp(req.params.id);
  res.status(204).end();
}

async function stats(req, res) {
  res.json({ success: true, data: await campService.getCampStats(req.params.id) });
}

module.exports = { list, getOne, create, update, remove, stats };
