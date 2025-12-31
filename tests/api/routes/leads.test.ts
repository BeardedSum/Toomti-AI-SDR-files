import { describe, it, expect, vi, beforeEach } from 'vitest';
import express, { Express } from 'express';
import request from 'supertest';
import leadRoutes from '../../../src/api/routes/leads';
import { TEST_COMPANY_IDS, sampleLeadScores } from '../../fixtures';
import { RecommendationType } from '../../../src/types/leads';

// Mock dependencies
vi.mock('../../../src/services/scoring/scorer', () => ({
  LeadScorerService: vi.fn().mockImplementation(() => ({
    scoreCompany: vi.fn(),
    calculateScore: vi.fn(),
  })),
}));

vi.mock('../../../src/services/crm/twentyClient', () => ({
  twentyCrmClient: {
    getCompany: vi.fn(),
    updateCompany: vi.fn(),
    createNote: vi.fn(),
    testConnection: vi.fn(),
  },
}));

vi.mock('../../../src/config/database', () => ({
  getRepository: vi.fn(() => ({
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
  })),
}));

vi.mock('../../../src/middleware/auth', () => ({
  apiKeyAuth: vi.fn((req, res, next) => next()),
  jwtAuth: vi.fn((req, res, next) => next()),
  requireRole: vi.fn(() => (req: unknown, res: unknown, next: () => void) => next()),
}));

describe('Lead Routes', () => {
  let app: Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/leads', leadRoutes);
    vi.clearAllMocks();
  });

  describe('POST /api/leads/score', () => {
    it('should score a company and return lead score', async () => {
      const { LeadScorerService } = await import('../../../src/services/scoring/scorer');
      const mockScorer = new LeadScorerService();
      (mockScorer.scoreCompany as ReturnType<typeof vi.fn>).mockResolvedValue(
        sampleLeadScores.highPriority
      );

      const response = await request(app)
        .post('/api/leads/score')
        .send({ companyId: TEST_COMPANY_IDS.highPriority })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalScore).toBeDefined();
    });

    it('should validate companyId is required', async () => {
      const response = await request(app).post('/api/leads/score').send({}).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should validate companyId format', async () => {
      const response = await request(app)
        .post('/api/leads/score')
        .send({ companyId: 'invalid-uuid' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/leads/high-priority', () => {
    it('should return high priority leads', async () => {
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        find: vi.fn().mockResolvedValue([sampleLeadScores.highPriority]),
        createQueryBuilder: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnThis(),
          andWhere: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          take: vi.fn().mockReturnThis(),
          getMany: vi.fn().mockResolvedValue([sampleLeadScores.highPriority]),
        }),
      });

      const response = await request(app).get('/api/leads/high-priority').expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter by minimum score', async () => {
      const { getRepository } = await import('../../../src/config/database');
      const mockQueryBuilder = {
        where: vi.fn().mockReturnThis(),
        andWhere: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        take: vi.fn().mockReturnThis(),
        getMany: vi.fn().mockResolvedValue([]),
      };
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
      });

      await request(app).get('/api/leads/high-priority?minScore=80').expect(200);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalled();
    });

    it('should limit results', async () => {
      const { getRepository } = await import('../../../src/config/database');
      const mockQueryBuilder = {
        where: vi.fn().mockReturnThis(),
        andWhere: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        take: vi.fn().mockReturnThis(),
        getMany: vi.fn().mockResolvedValue([]),
      };
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
      });

      await request(app).get('/api/leads/high-priority?limit=5').expect(200);

      expect(mockQueryBuilder.take).toHaveBeenCalledWith(5);
    });
  });

  describe('POST /api/leads/:companyId/sync', () => {
    it('should sync lead to CRM', async () => {
      const { twentyCrmClient } = await import('../../../src/services/crm/twentyClient');
      (twentyCrmClient.updateCompany as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: TEST_COMPANY_IDS.highPriority,
        name: 'ABC Haulage Nigeria Ltd',
      });

      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        findOne: vi.fn().mockResolvedValue(sampleLeadScores.highPriority),
      });

      const response = await request(app)
        .post(`/api/leads/${TEST_COMPANY_IDS.highPriority}/sync`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(twentyCrmClient.updateCompany).toHaveBeenCalled();
    });

    it('should return 404 for non-existent lead', async () => {
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        findOne: vi.fn().mockResolvedValue(null),
      });

      const response = await request(app)
        .post(`/api/leads/${TEST_COMPANY_IDS.lowPriority}/sync`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /api/leads/:companyId', () => {
    it('should return lead score for company', async () => {
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        findOne: vi.fn().mockResolvedValue(sampleLeadScores.highPriority),
      });

      const response = await request(app)
        .get(`/api/leads/${TEST_COMPANY_IDS.highPriority}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.twentyCompanyId).toBe(TEST_COMPANY_IDS.highPriority);
    });

    it('should return 404 for non-existent company', async () => {
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        findOne: vi.fn().mockResolvedValue(null),
      });

      const response = await request(app)
        .get(`/api/leads/00000000-0000-0000-0000-000000000000`)
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/leads/recommendations/:recommendation', () => {
    it('should return leads by recommendation type', async () => {
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        find: vi.fn().mockResolvedValue([sampleLeadScores.highPriority]),
      });

      const response = await request(app)
        .get(`/api/leads/recommendations/${RecommendationType.HIGH_PRIORITY}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should validate recommendation type', async () => {
      const response = await request(app)
        .get('/api/leads/recommendations/INVALID_TYPE')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
