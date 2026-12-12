const { describe, test, before: beforeAll, after: afterAll, beforeEach, afterEach } = require('node:test');
const { expect } = require('expect');
const { app, request, startDb, stopDb, clearDb, registerUser, auth } = require('./helpers');

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

describe('Auth', () => {
  test('first user becomes admin, second becomes volunteer', async () => {
    const first = await registerUser();
    const second = await registerUser();
    expect(first.user.role).toBe('admin');
    expect(second.user.role).toBe('volunteer');
  });

  test('never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'a@test.dev', password: 'Password1' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects invalid registration input with field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('rejects duplicate email with 409', async () => {
    await registerUser({ email: 'dup@test.dev' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'B', email: 'dup@test.dev', password: 'Password1' });
    expect(res.status).toBe(409);
  });

  test('login succeeds with correct credentials and fails otherwise', async () => {
    await registerUser({ email: 'login@test.dev', password: 'Password1' });

    const ok = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'Password1' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeDefined();

    const bad = await request(app).post('/api/auth/login').send({ email: 'login@test.dev', password: 'Wrong1234' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe('Invalid email or password');
  });

  test('protected routes need a valid token', async () => {
    expect((await request(app).get('/api/camps')).status).toBe(401);
    expect((await request(app).get('/api/camps').set(auth('garbage'))).status).toBe(401);

    const { token } = await registerUser();
    const me = await request(app).get('/api/auth/me').set(auth(token));
    expect(me.status).toBe(200);
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
  });
});
