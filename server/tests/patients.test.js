const { describe, test, before: beforeAll, after: afterAll, beforeEach, afterEach } = require('node:test');
const { expect } = require('expect');
const mongoose = require('mongoose');
const { app, request, startDb, stopDb, clearDb, registerUser, auth } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

let token;
let campId;

async function createCamp(status = 'active') {
  const res = await request(app)
    .post('/api/camps')
    .set(auth(token))
    .send({ name: 'Camp', location: 'Hall', date: '2026-12-20', departments: ['General', 'Eye'], status });
  return res.body.data._id;
}

const addPatient = (body = {}) =>
  request(app)
    .post(`/api/camps/${campId}/patients`)
    .set(auth(token))
    .send({ name: 'Ravi', age: 40, gender: 'male', department: 'General', ...body });

beforeEach(async () => {
  ({ token } = await registerUser());
  campId = await createCamp();
});

describe('Patient registration', () => {
  test('assigns sequential tokens per department', async () => {
    const a = await addPatient();
    const b = await addPatient();
    const c = await addPatient({ department: 'eye' }); // case-insensitive match
    expect(a.status).toBe(201);
    expect([a.body.data.tokenNumber, b.body.data.tokenNumber]).toEqual([1, 2]);
    expect(c.body.data.tokenNumber).toBe(1);
    expect(c.body.data.department).toBe('Eye'); // stored with canonical spelling
  });

  test('concurrent registrations never get duplicate tokens', async () => {
    const results = await Promise.all(Array.from({ length: 15 }, () => addPatient()));
    const tokens = results.map((r) => r.body.data.tokenNumber).sort((x, y) => x - y);
    expect(tokens).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  test('validates patient input', async () => {
    const res = await addPatient({ name: '', age: 200, gender: 'x', phone: '12345' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'age', 'gender', 'phone']));
  });

  test('rejects a department that is not part of the camp', async () => {
    const res = await addPatient({ department: 'Cardiology' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/not part of this camp/);
  });

  test('blocks registration once a camp is completed', async () => {
    await request(app).patch(`/api/camps/${campId}`).set(auth(token)).send({ status: 'completed' });
    expect((await addPatient()).status).toBe(409);
  });

  test('persists the patient in MongoDB', async () => {
    const res = await addPatient({ phone: '9876543210', symptoms: 'fever' });
    const doc = await mongoose.model('Patient').findById(res.body.data._id).lean();
    expect(doc).toMatchObject({ name: 'Ravi', phone: '9876543210', symptoms: 'fever', status: 'waiting' });
  });
});

describe('Queue workflow', () => {
  test('call-next picks the lowest waiting token and stamps calledAt', async () => {
    await addPatient({ name: 'First' });
    await addPatient({ name: 'Second' });

    const res = await request(app)
      .post(`/api/camps/${campId}/queue/call-next`)
      .set(auth(token))
      .send({ department: 'General' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'First', status: 'in_consultation' });
    expect(res.body.data.calledAt).toBeDefined();
  });

  test('two simultaneous call-next requests get different patients', async () => {
    await addPatient({ name: 'A' });
    await addPatient({ name: 'B' });
    const call = () =>
      request(app).post(`/api/camps/${campId}/queue/call-next`).set(auth(token)).send({ department: 'General' });
    const [r1, r2] = await Promise.all([call(), call()]);
    expect(new Set([r1.body.data.name, r2.body.data.name])).toEqual(new Set(['A', 'B']));
  });

  test('call-next on an empty queue returns 404', async () => {
    const res = await request(app)
      .post(`/api/camps/${campId}/queue/call-next`)
      .set(auth(token))
      .send({ department: 'Eye' });
    expect(res.status).toBe(404);
  });

  test('call-next requires an active camp', async () => {
    campId = await createCamp('upcoming');
    await addPatient();
    const res = await request(app)
      .post(`/api/camps/${campId}/queue/call-next`)
      .set(auth(token))
      .send({ department: 'General' });
    expect(res.status).toBe(409);
  });

  test('enforces legal status transitions', async () => {
    const id = (await addPatient()).body.data._id;
    const move = (status) => request(app).patch(`/api/patients/${id}/status`).set(auth(token)).send({ status });

    expect((await move('completed')).status).toBe(409); // waiting -> completed is not allowed
    expect((await move('in_consultation')).status).toBe(200);
    const done = await move('completed');
    expect(done.status).toBe(200);
    expect(done.body.data.completedAt).toBeDefined();
    expect((await move('waiting')).status).toBe(409); // completed is terminal
  });

  test('skipped patients can be put back in the queue', async () => {
    const id = (await addPatient()).body.data._id;
    const move = (status) => request(app).patch(`/api/patients/${id}/status`).set(auth(token)).send({ status });
    expect((await move('skipped')).status).toBe(200);
    expect((await move('waiting')).status).toBe(200);
  });
});

describe('Listing and stats', () => {
  test('filters, searches and paginates', async () => {
    await addPatient({ name: 'Lakshmi', phone: '9876543210' });
    await addPatient({ name: 'Ravi' });
    await addPatient({ name: 'Anjali', department: 'Eye' });

    const base = `/api/camps/${campId}/patients`;
    const byDept = await request(app).get(`${base}?department=Eye`).set(auth(token));
    expect(byDept.body.data.map((p) => p.name)).toEqual(['Anjali']);

    const byPhone = await request(app).get(`${base}?q=98765`).set(auth(token));
    expect(byPhone.body.data.map((p) => p.name)).toEqual(['Lakshmi']);

    const page = await request(app).get(`${base}?limit=2&page=2`).set(auth(token));
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, pages: 2 });
  });

  test('department filter is case-insensitive and matches canonical spelling', async () => {
    await addPatient({ name: 'Anjali', department: 'Eye' })
    // lowercase query should still match the stored canonical "Eye"
    const res = await request(app).get(`/api/camps/${campId}/patients?department=eye`)
      .set(auth(token))
    expect(res.status).toBe(200)
    expect(res.body.data.map((p) => p.name)).toEqual(['Anjali'])
    expect(res.body.data[0].department).toBe('Eye') // stored with canonical spelling
  });

  test('search input with regex characters does not crash', async () => {
    const res = await request(app).get(`/api/camps/${campId}/patients?q=(.*`).set(auth(token));
    expect(res.status).toBe(200);
  });

  test('stats aggregate counts per department and status', async () => {
    await addPatient();
    await addPatient();
    await addPatient({ department: 'Eye' });
    await request(app).post(`/api/camps/${campId}/queue/call-next`).set(auth(token)).send({ department: 'General' });

    const res = await request(app).get(`/api/camps/${campId}/stats`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.totals).toMatchObject({ all: 3, waiting: 2, in_consultation: 1 });
    const general = res.body.data.departments.find((d) => d.department === 'General');
    expect(general).toMatchObject({ waiting: 1, in_consultation: 1 });
  });
});
