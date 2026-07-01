const request = require('supertest');
const createApp = require('../src/app');
const { setupTestDB, teardownTestDB } = require('./setup');

let app;
let userAToken;
let userBToken;

beforeAll(async () => {
  await setupTestDB();
  app = createApp();

  const userA = await request(app)
    .post('/api/auth/register')
    .send({ email: 'usera@example.com', password: 'password123' });
  userAToken = userA.body.accessToken;

  const userB = await request(app)
    .post('/api/auth/register')
    .send({ email: 'userb@example.com', password: 'password123' });
  userBToken = userB.body.accessToken;
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Notes CRUD', () => {
  let noteId;

  test('creates a note', async () => {
    const res = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Interview prep', body: 'React hooks deep dive', tags: ['react', 'interview'] });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Interview prep');
    noteId = res.body._id;
  });

  test('lists only the current user\'s notes (data isolation)', async () => {
    await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ title: 'User B private note', tags: ['private'] });

    const resA = await request(app)
      .get('/api/notes')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(resA.status).toBe(200);
    expect(resA.body.every((n) => n.title !== 'User B private note')).toBe(true);
  });

  test('searches notes by tag', async () => {
    const res = await request(app)
      .get('/api/notes?search=react')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].tags).toContain('react');
  });

  test('updates a note', async () => {
    const res = await request(app)
      .put(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Interview prep (updated)' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Interview prep (updated)');
  });

  test('a user cannot access another user\'s note by id', async () => {
    const res = await request(app)
      .get(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(res.status).toBe(404);
  });

  test('soft-deletes a note into trash', async () => {
    const res = await request(app)
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(getRes.status).toBe(404); // not visible in normal listing
  });

  test('lists trashed notes', async () => {
    const res = await request(app)
      .get('/api/notes/trash/all')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.some((n) => n._id === noteId)).toBe(true);
  });

  test('restores a note from trash', async () => {
    const res = await request(app)
      .post(`/api/notes/${noteId}/restore`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(getRes.status).toBe(200);
  });

  test('permanently deletes a note from trash', async () => {
    await request(app)
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${userAToken}`);

    const res = await request(app)
      .delete(`/api/notes/${noteId}/permanent`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);

    const trashRes = await request(app)
      .get('/api/notes/trash/all')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(trashRes.body.some((n) => n._id === noteId)).toBe(false);
  });

  test('rejects requests without an access token', async () => {
    const res = await request(app).get('/api/notes');
    expect(res.status).toBe(401);
  });
});
