# CLAUDE.md

## Project Overview

**Name**: Toomti AI SDR + GTM Engine (Project HUNTER)  
**Purpose**: Automated sales development platform that detects Nigerian fleet operators in operational distress, scores them by urgency, researches their situation, and generates personalized outreach.  
**Tech Stack**: Node.js 20, Express, TypeScript, PostgreSQL, Twenty CRM, BullMQ, Redis, Vercel AI SDK, OpenRouter, **Next.js (Dashboard)**, **CopilotKit (AI UI)**, **Crawl4AI (Scraping)**, **Clay (Enrichment)**  
**Key Goals**: 
1. Generate 200+ qualified leads/month automatically
2. Achieve 20% outreach response rate
3. Reduce time-to-first-contact below 6 hours

## Directory Structure

```
toomti-ai-sdr/
├── dashboard/                  # Next.js CopilotKit Dashboard
│   ├── app/
│   │   ├── layout.tsx          # Root layout with CopilotKit provider
│   │   ├── page.tsx            # Main dashboard
│   │   ├── leads/              # Leads management page
│   │   ├── research/           # Research generation page
│   │   └── api/copilotkit/     # CopilotKit API route
│   ├── components/
│   │   ├── LeadTable.tsx       # Sortable/filterable leads table
│   │   ├── ScoreChart.tsx      # Radar chart for scores
│   │   ├── SignalTimeline.tsx  # Recent signals timeline
│   │   └── AIChat.tsx          # CopilotKit chat component
│   ├── lib/
│   │   └── api.ts              # API client for Express backend
│   └── package.json
├── src/
│   ├── api/                    # Express routes and controllers
│   │   ├── routes/
│   │   │   ├── signals.ts      # Signal processing endpoints
│   │   │   ├── leads.ts        # Lead scoring endpoints
│   │   │   ├── research.ts     # Research generation endpoints
│   │   │   └── outreach.ts     # Outreach generation endpoints
│   │   └── controllers/
│   ├── services/               # Business logic
│   │   ├── signals/            # Signal Intelligence System (Crawl4AI)
│   │   │   ├── crawl4ai.ts     # Core Crawl4AI wrapper
│   │   │   ├── sources/        # Source-specific adapters
│   │   │   │   ├── jobBoards.ts      # Generic job board scraper
│   │   │   │   ├── news.ts           # News source aggregator
│   │   │   │   ├── companyWebsites.ts # Company website analyzer
│   │   │   │   ├── linkedin.ts       # LinkedIn scraper
│   │   │   │   └── directories.ts    # Industry directory scraper
│   │   │   ├── detectors/      # AI-powered signal detection
│   │   │   │   ├── distressDetector.ts
│   │   │   │   ├── techStackDetector.ts
│   │   │   │   ├── fleetSizeDetector.ts
│   │   │   │   └── decisionMakerDetector.ts
│   │   │   ├── types.ts        # Signal types
│   │   │   └── index.ts        # Main orchestrator
│   │   ├── enrichment/         # Data enrichment services
│   │   │   ├── clayClient.ts   # Clay API integration
│   │   │   └── index.ts
│   │   ├── ai/                 # AI integration
│   │   │   ├── classifier.ts   # Distress signal classifier
│   │   │   ├── researcher.ts   # Company research generator
│   │   │   ├── outreachGen.ts  # Outreach message generator
│   │   │   ├── modelSelector.ts
│   │   │   └── safetyLayer.ts
│   │   ├── scoring/            # Lead scoring engine
│   │   │   └── scorer.ts
│   │   ├── crm/                # Twenty CRM integration
│   │   │   └── twentyClient.ts
│   │   └── queue/              # BullMQ job processors
│   │       ├── signalProcessor.ts
│   │       └── outreachScheduler.ts
│   ├── models/                 # Database models (TypeORM entities)
│   │   ├── DistressSignal.ts
│   │   ├── LeadScore.ts
│   │   ├── CompanyResearch.ts
│   │   ├── OutreachSequence.ts
│   │   └── JobPostScrape.ts
│   ├── prompts/                # AI prompt templates
│   │   ├── distressClassifier.ts
│   │   ├── companyResearch.ts
│   │   └── outreachGenerator.ts
│   ├── utils/                  # Helpers and utilities
│   │   ├── logger.ts
│   │   ├── validation.ts
│   │   └── constants.ts
│   ├── types/                  # TypeScript type definitions
│   │   ├── signals.ts
│   │   ├── leads.ts
│   │   ├── ai.ts
│   │   └── enrichment.ts
│   ├── middleware/             # Express middleware
│   │   ├── auth.ts
│   │   ├── errorHandler.ts
│   │   └── rateLimiter.ts
│   └── config/                 # Configuration
│       ├── database.ts
│       ├── redis.ts
│       └── ai.ts
├── tests/                      # Test files (mirrors src/ structure)
│   ├── services/
│   ├── api/
│   └── fixtures/
├── migrations/                 # Database migrations
├── scripts/                    # Utility scripts
│   ├── seed.ts                 # Seed test data
│   ├── runSignals.ts           # Manual signal detection trigger
│   └── testAI.ts               # AI prompt testing
├── docs/                       # Documentation
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── API.md
├── .env.example
├── package.json
├── tsconfig.json
├── docker-compose.yml
└── CLAUDE.md
```

## Project Documentation

| File | Description |
|------|-------------|
| `CLAUDE.md` | AI assistant instructions and coding standards (this file) |
| `PRD.md` | Product Requirements Document - problem statement, target customers, distress signals |
| `ARCHITECTURE.md` | Technical architecture - system design, database schema, API specs |
| `ROADMAP.md` | 11-week implementation roadmap with phases and milestones |
| `USER_STORIES.md` | Agile user stories with acceptance criteria |
| `Toomti_B2B_Fleet_ICPs_2025.md` | ICP research - Nigerian fleet operator market analysis |
| `Toomti_GTM_Strategy_V2.docx` | Go-to-market strategy document |

## Permissions

### Allowed Actions
- **Read**: All files in project
- **Write/Modify**: `src/`, `tests/`, `migrations/`, `scripts/`, `docs/`
- **Execute**: `npm test`, `npm run lint`, `npm run typecheck`, `npm run dev`, `git diff`
- **Create**: New files in allowed directories
- **Install**: npm packages needed for features

### Blocked Actions
- **Never modify**: `.env`, `.env.*`, `node_modules/`, `package-lock.json`
- **Never delete**: Any file without explicit user confirmation
- **Never execute**: `npm publish`, `git push`, database drops, production deploys
- **Never expose**: API keys, secrets, credentials in code or logs
- **Never commit**: `.env` files, API keys, or sensitive data

## Coding Standards

### Style
- **Formatter**: Prettier with default config
- **Linter**: ESLint with TypeScript rules
- **Type Safety**: Strict TypeScript, no `any` without justification comment
- **Naming**: camelCase for variables/functions, PascalCase for classes/types/interfaces

### TypeScript Patterns

```typescript
// Always use interfaces for object shapes
interface LeadScore {
  totalScore: number;
  components: ScoreComponents;
  recommendation: RecommendationType;
}

// Use enums for fixed string sets
enum SignalCategory {
  MANUAL_ADMIN = 'MANUAL_ADMIN',
  THEFT_FRAUD = 'THEFT_FRAUD',
  REACTIVE_MAINTENANCE = 'REACTIVE_MAINTENANCE',
  LEGACY_TECH = 'LEGACY_TECH',
  REGULATORY_FRICTION = 'REGULATORY_FRICTION',
}

// Zod for runtime validation
const ScoreRequestSchema = z.object({
  companyId: z.string().uuid(),
  includeSignals: z.boolean().optional().default(false),
});
```

### Path Aliases

Use these import aliases (configured in `tsconfig.json`) for cleaner imports:

| Alias | Path |
|-------|------|
| `@/*` | `src/*` |
| `@api/*` | `src/api/*` |
| `@services/*` | `src/services/*` |
| `@models/*` | `src/models/*` |
| `@utils/*` | `src/utils/*` |
| `@types/*` | `src/types/*` |
| `@prompts/*` | `src/prompts/*` |

```typescript
// Example usage
import { logger } from '@utils/logger';
import { LeadScore } from '@models/LeadScore';
import { classifyJobPost } from '@services/ai/classifier';
```

### Express Patterns

```typescript
// Route definition
// src/api/routes/leads.ts
import { Router } from 'express';
import { LeadController } from '../controllers/leadController';
import { validateRequest } from '../../middleware/validation';
import { ScoreRequestSchema } from '../../types/leads';

const router = Router();
const controller = new LeadController();

router.post(
  '/score',
  validateRequest(ScoreRequestSchema),
  controller.scoreLead.bind(controller)
);

export default router;

// Controller
// src/api/controllers/leadController.ts
export class LeadController {
  private scorer: LeadScorerService;

  constructor() {
    this.scorer = new LeadScorerService();
  }

  async scoreLead(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.scorer.score(req.body);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}
```

### AI Integration Pattern

```typescript
// src/services/ai/classifier.ts
import { generateObject } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { z } from 'zod';
import { DISTRESS_CLASSIFIER_PROMPT } from '../../prompts/distressClassifier';

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

const ClassificationSchema = z.object({
  is_fleet_related: z.boolean(),
  company_name: z.string(),
  distress_scores: z.object({
    manual_admin: z.number().min(0).max(100),
    theft_fraud: z.number().min(0).max(100),
    reactive_maintenance: z.number().min(0).max(100),
    legacy_tech: z.number().min(0).max(100),
    regulatory_friction: z.number().min(0).max(100),
  }),
  total_score: z.number().min(0).max(100),
  primary_signal: z.string(),
  evidence: z.array(z.string()),
  confidence: z.number().min(0).max(100),
});

export async function classifyJobPost(jobPost: JobPostInput): Promise<ClassificationResult> {
  const prompt = DISTRESS_CLASSIFIER_PROMPT
    .replace('{{job_title}}', jobPost.title)
    .replace('{{company_name}}', jobPost.company)
    .replace('{{description}}', jobPost.description);

  const { object } = await generateObject({
    model: openrouter('meta-llama/llama-3.2-3b-instruct'),
    schema: ClassificationSchema,
    prompt,
    temperature: 0.1,
  });

  return object;
}
```

### Frontend Integration (CopilotKit)

The dashboard uses Next.js with CopilotKit for AI-powered UI interactions.

```typescript
// dashboard/app/api/copilotkit/route.ts
import { CopilotRuntime, OpenAIAdapter } from "@copilotkit/runtime";

export async function POST(req: Request) {
  const copilotKit = new CopilotRuntime();
  return copilotKit.response(req, new OpenAIAdapter());
}
```

```typescript
// dashboard/components/AIChat.tsx
"use client";
import { CopilotChat } from "@copilotkit/react-ui";
import { useCopilotAction } from "@copilotkit/react-core";

export function AIChat() {
  useCopilotAction({
    name: "scoreLead",
    description: "Score a company lead based on distress signals",
    parameters: [
      { name: "companyId", type: "string", required: true }
    ],
    handler: async ({ companyId }) => {
      const res = await fetch(`/api/leads/score`, {
        method: "POST",
        body: JSON.stringify({ companyId })
      });
      return res.json();
    }
  });

  useCopilotAction({
    name: "generateResearch",
    description: "Generate AI research for a company",
    parameters: [
      { name: "companyId", type: "string", required: true }
    ],
    handler: async ({ companyId }) => {
      const res = await fetch(`/api/research/generate`, {
        method: "POST",
        body: JSON.stringify({ companyId })
      });
      return res.json();
    }
  });

  return <CopilotChat />;
}
```

### Web Scraping (Crawl4AI)

Crawl4AI is used for all web scraping, providing markdown output natively.

```typescript
// src/services/signals/crawl4ai.ts
import Crawl4AI from 'crawl4ai';

const crawler = new Crawl4AI({
  headless: true,
  timeout: 30000,
});

export async function scrapeToMarkdown(url: string): Promise<string> {
  const result = await crawler.crawl(url, {
    outputFormat: 'markdown',
    waitFor: '.content',
  });
  return result.markdown;
}

export async function scrapeWithSelectors<T>(
  url: string,
  selectors: Record<string, string>
): Promise<T> {
  const result = await crawler.crawl(url, {
    extract: selectors
  });
  return result.extracted as T;
}

export async function batchScrape(
  urls: string[],
  options: { rateLimit?: number; concurrency?: number } = {}
): Promise<ScrapedContent[]> {
  const { rateLimit = 1000, concurrency = 3 } = options;
  // Respects rate limits and handles retries
  return crawler.crawlBatch(urls, { rateLimit, concurrency });
}
```

### Data Enrichment (Clay)

Clay API is used for lead enrichment via waterfall logic.

```typescript
// src/services/enrichment/clayClient.ts
import { config } from '@/config';

export class ClayClient {
  private apiKey: string | undefined;
  private baseUrl = 'https://api.clay.com/v1';

  constructor() {
    this.apiKey = config.clayApiKey;
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  async enrichCompany(domain: string): Promise<CompanyEnrichment> {
    if (!this.isConfigured()) {
      return this.mockEnrichCompany(domain);
    }
    const response = await fetch(`${this.baseUrl}/enrich/company`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ domain }),
    });
    return response.json();
  }

  async findContacts(companyDomain: string, titles: string[]): Promise<Contact[]> {
    if (!this.isConfigured()) {
      return this.mockFindContacts(companyDomain, titles);
    }
    // Waterfall enrichment: Apollo → Hunter → Clearbit
    const response = await fetch(`${this.baseUrl}/enrich/contacts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ domain: companyDomain, titles }),
    });
    return response.json();
  }

  // Mock methods for development without API key
  private mockEnrichCompany(domain: string): CompanyEnrichment {
    return {
      name: domain.replace(/\.(com|ng|co).*/, ''),
      domain,
      industry: 'Logistics',
      employeeCount: '50-100',
      linkedInUrl: `https://linkedin.com/company/${domain.split('.')[0]}`,
    };
  }

  private mockFindContacts(domain: string, titles: string[]): Contact[] {
    return titles.map((title, i) => ({
      name: `Contact ${i + 1}`,
      title,
      email: `contact${i + 1}@${domain}`,
      linkedIn: null,
    }));
  }
}
```

### Signal Detection System

Multi-source signal intelligence that detects distress signals from various sources.

```typescript
// src/services/signals/index.ts
import { Crawl4AIClient } from './crawl4ai';
import { JobBoardScraper } from './sources/jobBoards';
import { NewsScraper } from './sources/news';
import { CompanyWebsiteScraper } from './sources/companyWebsites';
import { DistressDetector } from './detectors/distressDetector';

export class SignalIntelligenceService {
  private crawler: Crawl4AIClient;
  private jobBoards: JobBoardScraper;
  private news: NewsScraper;
  private websites: CompanyWebsiteScraper;
  private distressDetector: DistressDetector;

  constructor() {
    this.crawler = new Crawl4AIClient();
    this.jobBoards = new JobBoardScraper(this.crawler);
    this.news = new NewsScraper(this.crawler);
    this.websites = new CompanyWebsiteScraper(this.crawler);
    this.distressDetector = new DistressDetector();
  }

  async detectSignals(options: DetectionOptions): Promise<SignalReport> {
    const signals: Signal[] = [];

    // Parallel source scraping
    const [jobSignals, newsSignals, websiteSignals] = await Promise.all([
      options.includeJobs ? this.jobBoards.searchAll(options.keywords) : [],
      options.includeNews ? this.news.aggregateNews(options.keywords) : [],
      options.companyDomain ? this.websites.analyzeCompany(options.companyDomain) : null,
    ]);

    // Run distress detection on all content
    for (const content of [...jobSignals, ...newsSignals]) {
      const detected = await this.distressDetector.detectSignals(
        content.rawContent,
        content.sourceType
      );
      signals.push(...detected);
    }

    return {
      signals,
      sourcesScanned: {
        jobBoards: jobSignals.length,
        news: newsSignals.length,
        websites: websiteSignals ? 1 : 0,
      },
      generatedAt: new Date(),
    };
  }

  async runDailyDetection(): Promise<DailyReport> {
    const keywords = ['fleet manager', 'logistics', 'transport', 'haulage'];
    return this.detectSignals({
      keywords,
      includeJobs: true,
      includeNews: true,
    });
  }
}
```

**Signal Sources:**

| Source Type | Examples | Signal Types |
|-------------|----------|--------------|
| Job Boards | Jobberman, MyJobMag, LinkedIn Jobs | Hiring patterns, skill gaps, tech stack |
| News Sources | Google News, Nairametrics, BusinessDay | Expansions, problems, contracts, changes |
| Company Websites | Fleet operator websites | Tech footprint, fleet size, service areas |
| LinkedIn | Company pages, employee profiles | Decision makers, company size, growth |
| Industry Directories | LASMOTA, NURTW, MAN | Company listings, contact info |

### Error Handling

```typescript
// Custom error classes
// src/utils/errors.ts
export class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number = 500,
    public details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class AIError extends AppError {
  constructor(message: string, details?: unknown) {
    super('AI_ERROR', message, 503, details);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super('VALIDATION_ERROR', message, 400, details);
  }
}

// Centralized error middleware
// src/middleware/errorHandler.ts
export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logger.error({ error: err.message, stack: err.stack }, 'Request error');

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
};
```

### Testing

- **Framework**: Vitest (faster than Jest, TypeScript-native)
- **Coverage**: Minimum 70% for new code
- **Requirement**: Write tests for all new services
- **Command**: `npm test` or `npm run test:coverage`

```typescript
// tests/services/scoring/scorer.test.ts
import { describe, it, expect, vi } from 'vitest';
import { LeadScorerService } from '../../../src/services/scoring/scorer';

describe('LeadScorerService', () => {
  const scorer = new LeadScorerService();

  it('should calculate score based on signals', async () => {
    const signals = [
      { category: 'MANUAL_ADMIN', score: 80 },
      { category: 'THEFT_FRAUD', score: 90 },
    ];
    
    const result = await scorer.calculateScore(signals);
    
    expect(result.totalScore).toBeGreaterThan(70);
    expect(result.recommendation).toBe('HIGH_PRIORITY');
  });

  it('should apply sector multiplier for Oil & Gas', async () => {
    const result = await scorer.calculateScore(
      [{ category: 'MANUAL_ADMIN', score: 50 }],
      { sector: 'OIL_GAS' }
    );
    
    expect(result.sectorMultiplier).toBe(1.2);
  });
});
```

### Commits

- **Format**: Conventional commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`)
- **Scope**: Max 5 files per commit, atomic changes
- **Messages**: Imperative mood, 50 char limit for subject

```
feat: add job post scraper for Jobberman
fix: handle rate limiting in LinkedIn connector
docs: update API documentation for scoring endpoint
refactor: extract AI model selection to separate service
test: add integration tests for CRM sync
```

## Workflow

### Before Implementing

1. Read relevant PRD section or task description
2. Identify affected files and dependencies
3. Check existing patterns in codebase
4. Output implementation plan

### Implementation Loop

1. **Plan**: List files to create/modify
2. **Implement**: Write code with inline comments for complex logic
3. **Test**: Write/update tests, run `npm test`
4. **Lint**: Run `npm run lint && npm run typecheck`
5. **Review**: `git diff` → self-critique → fix issues
6. **Commit**: Conventional commit message

### When Stuck

- State what's unclear and ask for clarification
- Don't guess on business logic or API contracts
- Reference PRD or existing patterns for guidance

## Example Tasks

### New Scraper Service

```
Task: "Add Jobberman job post scraper"

Plan:
- Create src/services/scrapers/jobberman.ts
- Add Zod schema for scraped data
- Add to scraper index
- Write tests in tests/services/scrapers/jobberman.test.ts

Implementation:
1. Use Crawl4AI to fetch job listing pages
2. Parse markdown output for job details
3. Extract company name, title, description
4. Check for fleet-related keywords
5. Return structured JobPost objects
```

### AI Service Integration

```
Task: "Add company research generator"

Steps:
1. Create prompt template in src/prompts/companyResearch.ts
2. Create service in src/services/ai/researcher.ts
3. Use Vercel AI SDK with Claude 3.5 Sonnet
4. Add Zod schema for structured output
5. Implement caching in Redis (7 day TTL)
6. Write tests with mocked AI responses
```

### API Endpoint

```
Task: "Add POST /api/leads/score endpoint"

Steps:
1. Define route in src/api/routes/leads.ts
2. Create controller in src/api/controllers/leadController.ts
3. Add validation middleware with Zod schema
4. Call scoring service
5. Return structured response
6. Add integration test
```

## Common Pitfalls

- **Don't hardcode** environment-specific values (use `process.env`)
- **Don't skip validation** on API endpoints (use Zod middleware)
- **Don't ignore TypeScript errors** (fix or properly type with justification)
- **Don't commit** console.log statements (use logger)
- **Don't create circular dependencies** between modules
- **Don't forget error handling** in async functions
- **Don't expose PII** in logs or error messages

## Project-Specific Notes

### Nigerian Market Context

- **Currency**: Always handle NGN (₦) with kobo precision (100 kobo = ₦1)
- **Phone**: Nigerian format (+234...), validate with libphonenumber
- **Time**: Use Africa/Lagos timezone for all timestamps
- **Language**: Support Nigerian Pidgin in outreach templates
- **WhatsApp**: Primary B2B communication channel

### AI Model Usage

| Task | Model | Provider | Cost |
|------|-------|----------|------|
| Fast classification | Llama 3.2 3B | Groq | Free |
| Research generation | Claude 3.5 Sonnet | OpenRouter | ~$0.02/call |
| Outreach generation | Claude 3.5 Sonnet | OpenRouter | ~$0.01/call |
| Signal detection | Claude 3.5 Sonnet | OpenRouter | ~$0.01/call |
| CopilotKit Actions | GPT-4o-mini | OpenAI | ~$0.0015/action |

### Twenty CRM Integration

- Use GraphQL API for reads, REST for writes
- Extend with custom fields: `distressScore`, `primaryPain`, `lastSignalDate`
- Sync leads to "Toomti Pipeline" pipeline

### Rate Limits to Respect

- LinkedIn: 100 profile views/day
- Jobberman: 1 request/second
- Groq: 10,000 requests/day (free tier)
- OpenRouter: Based on credits ($)

## Quick Commands

```bash
# Development
npm run dev              # Start Express API server (port 3000)
npm run typecheck        # Run TypeScript type checking
npm run lint             # Run ESLint
npm test                 # Run tests
npm run test:coverage    # Run tests with coverage

# Dashboard (Next.js + CopilotKit)
cd dashboard && npm run dev    # Start dashboard (port 3001)
cd dashboard && npm run build  # Build dashboard for production
cd dashboard && npm start      # Start production dashboard

# Database
npm run migration:generate  # Generate new migration
npm run migration:run       # Run pending migrations
npm run seed                # Seed test data

# Signal Detection (Crawl4AI)
npm run signals:detect       # Run signal detection across all sources
npm run signals:jobs         # Detect signals from job boards only
npm run signals:news         # Detect signals from news sources only
npm run signals:daily        # Run daily signal detection cron

# Legacy Scrapers (being migrated to signals/)
npm run scraper:jobberman   # Run Jobberman scraper manually
npm run scraper:myjobmag    # Run MyJobMag scraper manually

# Utilities
npm run test:ai             # Test AI prompts interactively
npm run queue:dashboard     # Open BullMQ monitoring dashboard
```

## File Templates

### New Service

```typescript
// src/services/[name]/[name]Service.ts
import { logger } from '../../utils/logger';

export class [Name]Service {
  constructor(
    private readonly dependencies: Dependencies
  ) {}

  async doSomething(input: Input): Promise<Output> {
    logger.info({ input }, '[Name]Service.doSomething started');
    
    try {
      // Implementation
      const result = await this.process(input);
      
      logger.info({ result }, '[Name]Service.doSomething completed');
      return result;
    } catch (error) {
      logger.error({ error }, '[Name]Service.doSomething failed');
      throw error;
    }
  }
}
```

### New Route

```typescript
// src/api/routes/[name].ts
import { Router } from 'express';
import { [Name]Controller } from '../controllers/[name]Controller';
import { validateRequest } from '../../middleware/validation';
import { apiKeyAuth } from '../../middleware/auth';

const router = Router();
const controller = new [Name]Controller();

router.use(apiKeyAuth);

router.post(
  '/',
  validateRequest(CreateSchema),
  controller.create.bind(controller)
);

router.get(
  '/:id',
  controller.getById.bind(controller)
);

export default router;
```

---

*Last Updated: 2025-12-30*
