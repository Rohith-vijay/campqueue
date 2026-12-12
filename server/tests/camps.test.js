const { describe, test, before: beforeAll, after: afterAll, beforeEach, afterEach } = require('node:test');
const { expect } = require('expect');
const { app, request, startDb, stopDb, clearDb, registerUser, auth } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

const campBody = {
  name: 'Health Camp',
  location: 'Community Hall',
  date: '2026-12-20',
  departments: ['General', 'Eye'],
};

async function setup() {
  const admin = await registerUser();
  const volunteer = await registerUser();
  return { admin: admin.token, volunteer: volunteer.token };
}

describe('Camps', () => {
  test('admin can create, read, update and list camps', async () => {
    const { admin } = await setup();

    const created = await request(app).post('/api/camps').set(auth(admin)).send(campBody);
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('upcoming');
    const id = created.body.data._id;

    const updated = await request(app).patch(`/api/camps/${id}`).set(auth(admin)).send({ status: 'active' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('active');

    const list = await request(app).get('/api/camps').set(auth(admin));
    expect(list.body.data).toHaveLength(1);
  });

  test('volunteers cannot create camps', async () => {
    const { volunteer } = await setup();
    const res = await request(app).post('/api/camps').set(auth(volunteer)).send(campBody);
    expect(res.status).toBe(403);
  });

  test('validates camp input', async () => {
    const { admin } = await setup();
    const res = await request(app)
      .post('/api/camps')
      .set(auth(admin))
      .send({ name: '', location: 'X', date: 'tomorrow', departments: [] });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'date', 'departments']));
  });

  test('rejects duplicate department names (case-insensitive)', async () => {
    const { admin } = await setup();
    const res = await request(app)
      .post('/api/camps')
      .set(auth(admin))
      .send({ ...campBody, departments: ['Eye', 'eye'] });
    expect(res.status).toBe(400);
  });

  test('invalid and unknown ids give 400 and 404', async () => {
    const { admin } = await setup();
    expect((await request(app).get('/api/camps/123').set(auth(admin))).status).toBe(400);
    expect((await request(app).get('/api/camps/507f1f77bcf86cd799439011').set(auth(admin))).status).toBe(404);
  });

  test('cannot delete a camp with patients, or remove a department in use', async () => {
    const { admin } = await setup();
    const camp = (await request(app).post('/api/camps').set(auth(admin)).send(campBody)).body.data;
    await request(app)
      .post(`/api/camps/${camp._id}/patients`)
      .set(auth(admin))
      .send({ name: 'P', age: 30, gender: 'male', department: 'Eye' });

    const del = await request(app).delete(`/api/camps/${camp._id}`).set(auth(admin));
    expect(del.status).toBe(409);

    const patch = await request(app)
      .patch(`/api/camps/${camp._id}`)
      .set(auth(admin))
      .send({ departments: ['General'] });
    expect(patch.status).toBe(409);
    expect(patch.body.error.message).toMatch(/Eye/);
  });

  test('can delete an empty camp', async () => {
    const { admin } = await setup();
    const camp = (await request(app).post('/api/camps').set(auth(admin)).send(campBody)).body.data;
    expect((await request(app).delete(`/api/camps/${camp._id}`).set(auth(admin))).status).toBe(204);
  });
});
