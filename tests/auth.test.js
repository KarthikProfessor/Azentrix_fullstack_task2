const request = require('supertest');
const createApp = require('../src/app');
const { setupTestDB, teardownTestDB } = require('./setup');

let app;

beforeAll(async () => {
  await setupTestDB();
  app = createApp();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Auth', () => {
  const credentials = { email: 'karthik@example.com', password: 'password123' };

  test('registers a new user and returns tokens', async () => {
    const res = await request(app).post('/api/auth/register').send(credentials);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user.email).toBe(credentials.email);
  });

  test('rejects duplicate registration', async () => {
    const res = await request(app).post('/api/auth/register').send(credentials);
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send(credentials);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  test('rejects login with wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  test('refreshes access token using a valid refresh token', async () => {
    const loginRes = await request(app).post('/api/auth/login').send(credentials);
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  test('logout revokes the refresh token', async () => {
    const loginRes = await request(app).post('/api/auth/login').send(credentials);
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: loginRes.body.refreshToken });
    expect(logoutRes.status).toBe(200);

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken });
    expect(refreshRes.status).toBe(401);
  });
});
