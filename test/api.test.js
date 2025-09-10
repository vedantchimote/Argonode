const request = require('supertest');
const app = require('../app');

describe('API Endpoints', () => {
  test('GET /api/items should return all items', async () => {
    const response = await request(app).get('/api/items');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  test('POST /api/items should create a new item', async () => {
    const newItem = {
      name: 'Test Item',
      description: 'This is a test item'
    };

    const response = await request(app)
      .post('/api/items')
      .send(newItem);

    expect(response.status).toBe(201);
    expect(response.body.name).toBe(newItem.name);
    expect(response.body.description).toBe(newItem.description);
  });
});