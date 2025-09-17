
const request = require('supertest');
const app = require('../app');

describe('Version Management APIs', () => {
  beforeAll(async () => {
    // Create test data for different versions
    await request(app)
      .post('/api/items/create-version-test-data')
      .expect(201);
  });

  describe('GET /api/items/by-node-version/:version', () => {
    test('should return items for current Node.js version', async () => {
      const currentVersion = process.version;
      const response = await request(app)
        .get(`/api/items/by-node-version/${currentVersion}`)
        .expect(200);

      expect(response.body).toHaveProperty('items');
      expect(response.body).toHaveProperty('requestedVersion', currentVersion);
      expect(response.body).toHaveProperty('currentVersion', currentVersion);
      expect(response.body.isCurrentVersion).toBe(true);
      expect(Array.isArray(response.body.items)).toBe(true);
    });

    test('should return items for Node.js v18', async () => {
      const response = await request(app)
        .get('/api/items/by-node-version/v18.17.0')
        .expect(200);

      expect(response.body).toHaveProperty('requestedVersion', 'v18.17.0');
      expect(response.body.isCurrentVersion).toBe(false);
      expect(response.body.compatibility).toBeDefined();
    });

    test('should return items for Node.js v16', async () => {
      const response = await request(app)
        .get('/api/items/by-node-version/v16.20.0')
        .expect(200);

      expect(response.body).toHaveProperty('requestedVersion', 'v16.20.0');
      expect(response.body.isCurrentVersion).toBe(false);
    });

    test('should return 404 for version with no items', async () => {
      const response = await request(app)
        .get('/api/items/by-node-version/v14.0.0')
        .expect(404);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toContain('No items found');
    });
  });

  describe('GET /api/items/by-patch-status', () => {
    test('should return items segregated by patch status', async () => {
      const response = await request(app)
        .get('/api/items/by-patch-status')
        .expect(200);

      expect(response.body).toHaveProperty('patched');
      expect(response.body).toHaveProperty('unpatched');
      expect(response.body).toHaveProperty('pending');
      expect(response.body).toHaveProperty('summary');
      expect(response.body.summary).toHaveProperty('total');
      expect(response.body.summary).toHaveProperty('patched');
      expect(response.body.summary).toHaveProperty('unpatched');
      expect(response.body.summary).toHaveProperty('pending');
    });
  });

  describe('POST /api/patch/apply-node-migration', () => {
    test('should apply Node.js migration successfully', async () => {
      const migrationData = {
        targetVersion: 'v20.5.0',
        migrationSteps: ['update-dependencies', 'run-tests', 'restart-services'],
        dryRun: true
      };

      const response = await request(app)
        .post('/api/patch/apply-node-migration')
        .send(migrationData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('migration');
      expect(response.body.migration.toVersion).toBe('v20.5.0');
      expect(response.body.migration.dryRun).toBe(true);
    });

    test('should reject migration to same version', async () => {
      const currentVersion = process.version;
      const migrationData = {
        targetVersion: currentVersion,
        dryRun: true
      };

      const response = await request(app)
        .post('/api/patch/apply-node-migration')
        .send(migrationData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Already running target version');
    });

    test('should handle migration without request body', async () => {
      const response = await request(app)
        .post('/api/patch/apply-node-migration')
        .send({})
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.migration.toVersion).toBe('v20.5.0'); // default
    });
  });
});
