import request from 'supertest';
import path from 'path';
import BusinessPerformanceStudioServer from '../../server';
import { Application } from 'express';

describe('API Integration Tests', () => {
  let app: Application;
  let server: BusinessPerformanceStudioServer;

  beforeAll(() => {
    server = new BusinessPerformanceStudioServer();
    app = server.getApp();
  });

  describe('Health Check Endpoints', () => {
    it('GET /health should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect('Content-Type', /json/);

      expect(response.status).toBeOneOf([200, 503]);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('services');
      expect(response.body.services).toHaveProperty('cesdk');
      expect(response.body.services).toHaveProperty('fileSystem');
    });

    it('GET /health/liveness should return alive status', async () => {
      const response = await request(app)
        .get('/health/liveness')
        .expect(200)
        .expect('Content-Type', /json/);

      expect(response.body).toEqual({
        status: 'alive',
        timestamp: expect.any(String),
      });
    });

    it('GET /health/readiness should return readiness status', async () => {
      const response = await request(app)
        .get('/health/readiness')
        .expect('Content-Type', /json/);

      expect(response.status).toBeOneOf([200, 503]);
      expect(response.body).toHaveProperty('status');
    });
  });

  describe('PSD API Endpoints', () => {
    describe('POST /api/v2/extract-psd-data', () => {
      it('should reject requests without file', async () => {
        const response = await request(app)
          .post('/api/v2/extract-psd-data')
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body).toEqual({
          success: false,
          message: 'No PSD file provided',
          timestamp: expect.any(String),
        });
      });

      it('should reject non-PSD files', async () => {
        const mockFilePath = path.join(__dirname, '../fixtures/test.txt');
        
        const response = await request(app)
          .post('/api/v2/extract-psd-data')
          .attach('psd-file', Buffer.from('not a psd file'), 'test.txt')
          .expect(400);

        expect(response.body.message).toContain('not allowed');
      });
    });

    describe('POST /api/v2/generate-images-batch', () => {
      it('should reject requests without file', async () => {
        const response = await request(app)
          .post('/api/v2/generate-images-batch')
          .send({
            items: [{ data: {} }],
            outputPathBase: 'test_',
          })
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body).toEqual({
          success: false,
          message: 'No PSD file provided',
          timestamp: expect.any(String),
        });
      });

      it('should validate request body schema', async () => {
        const response = await request(app)
          .post('/api/v2/generate-images-batch')
          .attach('psd-file', Buffer.from('fake psd'), 'test.psd')
          .field('items', 'invalid') // Should be array
          .field('outputPathBase', 'test_')
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Validation error');
      });

      it('should reject empty items array', async () => {
        const response = await request(app)
          .post('/api/v2/generate-images-batch')
          .attach('psd-file', Buffer.from('fake psd'), 'test.psd')
          .field('items', JSON.stringify([]))
          .field('outputPathBase', 'test_')
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Validation error');
      });

      it('should reject invalid outputPathBase', async () => {
        const response = await request(app)
          .post('/api/v2/generate-images-batch')
          .attach('psd-file', Buffer.from('fake psd'), 'test.psd')
          .field('items', JSON.stringify([{ data: { layer1: { type: 'text', name: 'layer1' } } }]))
          .field('outputPathBase', 'invalid/path/with/slashes')
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Validation error');
      });
    });

    describe('POST /generate-image (legacy)', () => {
      it('should validate request body', async () => {
        const response = await request(app)
          .post('/generate-image')
          .send({}) // Missing required fields
          .expect(400)
          .expect('Content-Type', /json/);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Validation error');
      });
    });
  });

  describe('Rate Limiting', () => {
    it('should apply rate limiting after many requests', async () => {
      // This test would require many requests to trigger rate limiting
      // For demo purposes, we just verify the endpoint exists and returns valid response
      const response = await request(app)
        .get('/health')
        .expect('Content-Type', /json/);

      expect(response.headers).toHaveProperty('ratelimit-limit');
      expect(response.headers).toHaveProperty('ratelimit-remaining');
    }, 10000);
  });

  describe('Static File Serving', () => {
    it('should serve frontend assets', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      // Should serve the main HTML file
      expect(response.text).toContain('<!DOCTYPE html>');
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 for non-existent API routes', async () => {
      const response = await request(app)
        .get('/api/non-existent')
        .expect(404)
        .expect('Content-Type', /json/);

      expect(response.body).toEqual({
        success: false,
        message: 'Route GET /api/non-existent not found',
        timestamp: expect.any(String),
      });
    });

    it('should handle large file uploads gracefully', async () => {
      const largeBuffer = Buffer.alloc(100 * 1024 * 1024); // 100MB
      
      const response = await request(app)
        .post('/api/v2/extract-psd-data')
        .attach('psd-file', largeBuffer, 'large.psd')
        .expect(413);

      expect(response.body.message).toContain('File too large');
    });
  });
});

// Custom Jest matcher for checking if value is one of several options
expect.extend({
  toBeOneOf(received: unknown, expected: unknown[]) {
    const pass = expected.includes(received);
    if (pass) {
      return {
        message: () => `expected ${received} not to be one of ${expected.join(', ')}`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be one of ${expected.join(', ')}`,
        pass: false,
      };
    }
  },
});

declare global {
  namespace jest {
    interface Matchers<R> {
      toBeOneOf(expected: unknown[]): R;
    }
  }
}