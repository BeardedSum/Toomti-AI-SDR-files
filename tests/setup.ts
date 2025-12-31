import { vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';

// Mock environment variables for testing
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/toomti_test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.OPENROUTER_API_KEY = 'test-openrouter-key';
process.env.GROQ_API_KEY = 'test-groq-key';
process.env.TOGETHER_API_KEY = 'test-together-key';
process.env.TWENTY_CRM_URL = 'http://localhost:3000';
process.env.TWENTY_CRM_API_KEY = 'test-twenty-key';
process.env.API_KEY = 'test-api-key';
process.env.JWT_SECRET = 'test-jwt-secret';

// Mock logger to prevent console output during tests
vi.mock('../src/utils/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    child: vi.fn(() => ({
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
    })),
  },
}));

// Mock Redis client
vi.mock('../src/config/redis', () => ({
  redisClient: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    setex: vi.fn(),
    expire: vi.fn(),
    keys: vi.fn(),
    quit: vi.fn(),
  },
  initializeRedis: vi.fn().mockResolvedValue(undefined),
  closeRedis: vi.fn().mockResolvedValue(undefined),
  cacheGet: vi.fn().mockResolvedValue(null),
  cacheSet: vi.fn().mockResolvedValue(undefined),
  cacheDelete: vi.fn().mockResolvedValue(undefined),
}));

// Global test lifecycle hooks
beforeAll(async () => {
  // Global setup before all tests
});

afterAll(async () => {
  // Global cleanup after all tests
});

beforeEach(() => {
  // Reset mocks before each test
  vi.clearAllMocks();
});

afterEach(() => {
  // Cleanup after each test
});

// Increase timeout for integration tests
vi.setConfig({ testTimeout: 10000 });
