# Technical Architecture: Toomti AI SDR + GTM Engine

**Version**: 1.0  
**Author**: Toomti Engineering  
**Date**: 2025-12-30  
**Status**: Draft  

---

## 1. System Overview

### Architecture Style

**Modular Monolith** with clear service boundaries, designed for eventual microservices extraction. This approach:
- Simplifies initial deployment and debugging
- Allows rapid iteration without distributed systems complexity
- Provides clear migration path when scaling demands it

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              EXTERNAL DATA SOURCES                                   │
├─────────────────┬─────────────────┬─────────────────┬─────────────────┬────────────┤
│   LinkedIn      │   Job Boards    │   Company       │   News APIs     │   Clay     │
│   Sales Nav     │   (Jobberman,   │   Websites      │   (Google News, │   Platform │
│                 │   MyJobMag)     │                 │   BusinessDay)  │            │
└────────┬────────┴────────┬────────┴────────┬────────┴────────┬────────┴─────┬──────┘
         │                 │                 │                 │              │
         ▼                 ▼                 ▼                 ▼              ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              DATA COLLECTION SERVICE                                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  ┌────────────────┐ │
│  │ LinkedIn        │  │ Job Board       │  │ Web Scraper     │  │ News Monitor   │ │
│  │ Connector       │  │ Scrapers        │  │ (Crawl4AI)      │  │ Service        │ │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘  └───────┬────────┘ │
│           │                    │                    │                   │          │
│           └────────────────────┴────────────────────┴───────────────────┘          │
│                                         │                                           │
│                              ┌──────────▼──────────┐                               │
│                              │   Raw Data Queue    │                               │
│                              │   (BullMQ/Redis)    │                               │
│                              └──────────┬──────────┘                               │
└─────────────────────────────────────────┼───────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              INTELLIGENCE SERVICE                                    │
│  ┌─────────────────────────────────────────────────────────────────────────────┐   │
│  │                     AI Processing Pipeline                                   │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │   │
│  │  │ Signal      │  │ Lead        │  │ Research    │  │ Outreach    │        │   │
│  │  │ Classifier  │→│ Scorer      │→│ Generator   │→│ Generator   │        │   │
│  │  │ (Llama 3.2) │  │ (Custom)    │  │ (Claude)    │  │ (Claude)    │        │   │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │   │
│  └─────────────────────────────────────────────────────────────────────────────┘   │
│                                         │                                           │
│  ┌─────────────────────────────────────────────────────────────────────────────┐   │
│  │                     Vercel AI SDK + OpenRouter                               │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐                    │   │
│  │  │ Claude 3.5    │  │ Llama 3.2 3B  │  │ DeepSeek R1   │                    │   │
│  │  │ Sonnet        │  │ (via Groq)    │  │ (via Together)│                    │   │
│  │  └───────────────┘  └───────────────┘  └───────────────┘                    │   │
│  └─────────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────┬───────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                              │
├──────────────────┬──────────────────┬──────────────────┬───────────────────────────┤
│   Twenty CRM     │   PostgreSQL     │   Redis          │   Vector Store            │
│   (Lead Data)    │   (Custom Data)  │   (Cache/Queue)  │   (pgvector)             │
└──────────────────┴──────────────────┴──────────────────┴───────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              OUTPUT SERVICE                                          │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                     │
│  │ WhatsApp        │  │ Email           │  │ Dashboard       │                     │
│  │ Business API    │  │ (Future)        │  │ (React)         │                     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘                     │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Tech Stack

### Backend

| Component | Technology | Version | Justification |
|-----------|------------|---------|---------------|
| Runtime | Node.js | 20 LTS | Async I/O, massive npm ecosystem |
| Framework | Express | 4.x | Lightweight, middleware-based |
| Language | TypeScript | 5.x | Type safety, better tooling |
| Validation | Zod | 3.x | Runtime validation, TypeScript inference |
| HTTP Client | Axios | 1.x | Interceptors, retry logic |
| Job Queue | BullMQ | 5.x | Redis-backed, reliable, dashboard |
| Scheduling | node-cron | 3.x | Simple cron expressions |

### AI/ML

| Component | Technology | Purpose |
|-----------|------------|---------|
| AI SDK | Vercel AI SDK | 3.x | Unified interface for multiple LLMs |
| Model Router | OpenRouter | API | Single endpoint, model switching |
| Primary LLM | Claude 3.5 Sonnet | Research synthesis, outreach generation |
| Fast LLM | Llama 3.2 3B (Groq) | Classification, filtering |
| Deep Research | DeepSeek R1 (Together) | Complex analysis |
| Embeddings | text-embedding-3-small | Semantic similarity search |
| Vector Store | pgvector | PostgreSQL-native vectors |

### Data Layer

| Component | Technology | Purpose |
|-----------|------------|---------|
| CRM | Twenty CRM | 0.23+ | Lead management, pipeline tracking |
| Primary DB | PostgreSQL | 15 | CRM backend, custom tables |
| Cache | Redis | 7.x | Session, queue backend, rate limiting |
| Queue | BullMQ | Job processing, scheduling |

### Web Scraping

| Component | Technology | Purpose |
|-----------|------------|---------|
| Scraper | Crawl4AI | Web to markdown conversion |
| Browser | Playwright | JavaScript rendering |
| Proxy | Bright Data (optional) | IP rotation for scale |

### Frontend (Dashboard)

| Component | Technology | Version |
|-----------|------------|---------|
| Framework | React | 18.x |
| UI Kit | CopilotKit | Latest | Generative UI components |
| Styling | Tailwind CSS | 3.x |
| State | Zustand | 4.x |
| Charts | Recharts | 2.x |

### Infrastructure

| Component | Technology | Purpose |
|-----------|------------|---------|
| Hosting | Railway | Backend + DB + Redis |
| CRM Hosting | Railway/Docker | Twenty CRM instance |
| CI/CD | GitHub Actions | Automated pipelines |
| Monitoring | Sentry + Logflare | Errors + structured logs |
| Secrets | Doppler / Railway Secrets | Environment management |

---

## 3. Database Schema

### Twenty CRM Extension Tables

Twenty CRM provides standard objects (People, Companies, Opportunities). We extend with custom fields and tables.

```sql
-- Extension: Company Distress Signals
CREATE TABLE company_distress_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twenty_company_id UUID REFERENCES twenty_company(id),
  signal_type VARCHAR(50) NOT NULL, -- 'JOB_POST', 'NEWS', 'TECH_FOOTPRINT'
  signal_category VARCHAR(50), -- 'MANUAL_ADMIN', 'THEFT_FRAUD', 'LEGACY_TECH'
  source_url TEXT,
  raw_content TEXT,
  extracted_evidence JSONB, -- Array of evidence quotes
  signal_score INTEGER, -- 0-100
  detected_at TIMESTAMP DEFAULT NOW(),
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_signals_company ON company_distress_signals(twenty_company_id);
CREATE INDEX idx_signals_type ON company_distress_signals(signal_type);
CREATE INDEX idx_signals_processed ON company_distress_signals(processed);

-- Extension: Lead Scores
CREATE TABLE lead_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twenty_company_id UUID REFERENCES twenty_company(id),
  total_score INTEGER NOT NULL, -- 0-100 aggregate
  score_components JSONB, -- Breakdown by category
  sector_multiplier DECIMAL(3,2) DEFAULT 1.0,
  size_multiplier DECIMAL(3,2) DEFAULT 1.0,
  calculated_at TIMESTAMP DEFAULT NOW(),
  valid_until TIMESTAMP, -- Score expires after 30 days
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_scores_company ON lead_scores(twenty_company_id);
CREATE INDEX idx_scores_total ON lead_scores(total_score DESC);

-- Extension: Company Research
CREATE TABLE company_research (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twenty_company_id UUID REFERENCES twenty_company(id),
  research_brief TEXT, -- AI-generated summary
  decision_makers JSONB, -- Array of {name, title, linkedin}
  tech_stack_detected VARCHAR(100), -- 'TRAMIGO', 'CARTRACK', 'NO_STACK'
  pitch_angle TEXT,
  conversation_starters JSONB, -- Array of strings
  sources JSONB, -- Array of URLs used
  generated_at TIMESTAMP DEFAULT NOW(),
  model_used VARCHAR(50),
  tokens_used INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_research_company ON company_research(twenty_company_id);

-- Extension: Outreach Sequences
CREATE TABLE outreach_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twenty_company_id UUID REFERENCES twenty_company(id),
  twenty_person_id UUID, -- Target contact
  channel VARCHAR(20) NOT NULL, -- 'WHATSAPP', 'EMAIL', 'LINKEDIN'
  sequence_step INTEGER DEFAULT 1,
  message_content TEXT NOT NULL,
  personalization_data JSONB, -- Variables used in message
  scheduled_at TIMESTAMP,
  sent_at TIMESTAMP,
  status VARCHAR(20) DEFAULT 'DRAFT', -- 'DRAFT', 'SCHEDULED', 'SENT', 'REPLIED', 'BOUNCED'
  response_received_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_outreach_company ON outreach_sequences(twenty_company_id);
CREATE INDEX idx_outreach_status ON outreach_sequences(status);
CREATE INDEX idx_outreach_scheduled ON outreach_sequences(scheduled_at);

-- Extension: Job Post Scrapes
CREATE TABLE job_post_scrapes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(50) NOT NULL, -- 'JOBBERMAN', 'MYJOBMAG', 'LINKEDIN'
  source_url TEXT UNIQUE NOT NULL,
  job_title TEXT,
  company_name TEXT,
  company_matched_id UUID REFERENCES twenty_company(id),
  raw_description TEXT,
  keywords_detected JSONB, -- Array of matched keywords
  is_fleet_related BOOLEAN DEFAULT FALSE,
  relevance_score INTEGER, -- 0-100
  scraped_at TIMESTAMP DEFAULT NOW(),
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_jobs_company ON job_post_scrapes(company_name);
CREATE INDEX idx_jobs_fleet ON job_post_scrapes(is_fleet_related);
CREATE INDEX idx_jobs_processed ON job_post_scrapes(processed);

-- Extension: System Metrics
CREATE TABLE pipeline_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_date DATE NOT NULL,
  signals_detected INTEGER DEFAULT 0,
  leads_scored INTEGER DEFAULT 0,
  research_generated INTEGER DEFAULT 0,
  outreach_sent INTEGER DEFAULT 0,
  responses_received INTEGER DEFAULT 0,
  demos_booked INTEGER DEFAULT 0,
  total_ai_tokens INTEGER DEFAULT 0,
  total_ai_cost_usd DECIMAL(10,4) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(metric_date)
);
```

### Entity Relationship Diagram

```
┌───────────────────┐       ┌───────────────────────┐
│   Twenty Company  │──────<│ company_distress_     │
│   (CRM Standard)  │       │ signals               │
└─────────┬─────────┘       └───────────────────────┘
          │
          │ 1:1
          ▼
┌───────────────────┐       ┌───────────────────────┐
│   lead_scores     │       │ company_research      │
└───────────────────┘       └───────────────────────┘
          │
          │ 1:N
          ▼
┌───────────────────┐       ┌───────────────────────┐
│   Twenty Person   │──────<│ outreach_sequences    │
│   (CRM Standard)  │       └───────────────────────┘
└───────────────────┘

┌───────────────────┐
│  job_post_scrapes │──────> (matches to Twenty Company)
└───────────────────┘

┌───────────────────┐
│  pipeline_metrics │ (daily aggregates)
└───────────────────┘
```

---

## 4. API Design

### Internal Services

#### Signal Processor API

```typescript
// POST /api/signals/process
interface ProcessSignalRequest {
  sourceType: 'JOB_POST' | 'NEWS' | 'WEB_SCRAPE';
  sourceUrl: string;
  rawContent: string;
}

interface ProcessSignalResponse {
  success: boolean;
  data: {
    signalId: string;
    companyName: string;
    distressScore: number;
    primaryCategory: string;
    evidence: string[];
    matchedCompanyId?: string; // If matched to existing CRM record
  };
}
```

#### Lead Scorer API

```typescript
// POST /api/leads/score
interface ScoreLeadRequest {
  companyId: string; // Twenty CRM company ID
  includeSignals?: boolean;
}

interface ScoreLeadResponse {
  success: boolean;
  data: {
    totalScore: number;
    components: {
      manualAdmin: number;
      theftFraud: number;
      reactiveMaintenance: number;
      legacyTech: number;
      regulatoryFriction: number;
    };
    sectorMultiplier: number;
    sizeMultiplier: number;
    recommendation: 'HIGH_PRIORITY' | 'MEDIUM' | 'LOW' | 'DISQUALIFIED';
  };
}
```

#### Research Generator API

```typescript
// POST /api/research/generate
interface GenerateResearchRequest {
  companyId: string;
  companyName: string;
  website?: string;
  knownSignals?: string[];
}

interface GenerateResearchResponse {
  success: boolean;
  data: {
    researchId: string;
    brief: string;
    decisionMakers: Array<{
      name: string;
      title: string;
      linkedin?: string;
    }>;
    techStackDetected: string;
    pitchAngle: string;
    conversationStarters: string[];
    sources: string[];
    tokensUsed: number;
  };
}
```

#### Outreach Generator API

```typescript
// POST /api/outreach/generate
interface GenerateOutreachRequest {
  companyId: string;
  personId?: string;
  channel: 'WHATSAPP' | 'EMAIL' | 'LINKEDIN';
  researchId: string;
  sequenceStep: number;
}

interface GenerateOutreachResponse {
  success: boolean;
  data: {
    outreachId: string;
    messageContent: string;
    personalizationUsed: Record<string, string>;
    suggestedSendTime: string; // ISO timestamp
  };
}
```

### External Integrations

#### Twenty CRM GraphQL

```graphql
# Create Company with Distress Score
mutation CreateCompanyWithScore($input: CompanyCreateInput!) {
  createCompany(data: $input) {
    id
    name
    customFields {
      distressScore
      primaryPain
      lastSignalDate
    }
  }
}

# Query High-Priority Leads
query GetHighPriorityLeads($minScore: Int!) {
  companies(
    filter: {
      customFields: {
        distressScore: { gte: $minScore }
      }
    }
    orderBy: { customFields: { distressScore: DESC } }
    first: 50
  ) {
    edges {
      node {
        id
        name
        customFields
        people {
          edges {
            node {
              name
              title
              phone
            }
          }
        }
      }
    }
  }
}
```

### Response Standards

```typescript
// Success Response
interface SuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    page?: number;
    total?: number;
    processingTime?: number;
  };
}

// Error Response
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; issue: string }>;
  };
}

// Error Codes
enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  AI_ERROR = 'AI_ERROR',
  RATE_LIMITED = 'RATE_LIMITED',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}
```

---

## 5. AI Architecture

### Pipeline Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        AI PROCESSING PIPELINE                                │
└─────────────────────────────────────────────────────────────────────────────┘

     Raw Data                                                      Output
        │                                                            ▲
        ▼                                                            │
┌───────────────┐   ┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│   STAGE 1     │   │   STAGE 2     │   │   STAGE 3     │   │   STAGE 4     │
│   CLASSIFY    │──▶│   SCORE       │──▶│   RESEARCH    │──▶│   GENERATE    │
│               │   │               │   │               │   │               │
│ Model: Llama  │   │ Model: Rules  │   │ Model: Claude │   │ Model: Claude │
│ 3.2 3B (Groq) │   │ + Weights     │   │ 3.5 Sonnet    │   │ 3.5 Sonnet    │
│               │   │               │   │               │   │               │
│ Latency: <1s  │   │ Latency: <1s  │   │ Latency: ~30s │   │ Latency: ~10s │
│ Cost: Free    │   │ Cost: $0      │   │ Cost: ~$0.02  │   │ Cost: ~$0.01  │
└───────────────┘   └───────────────┘   └───────────────┘   └───────────────┘
       │                   │                   │                   │
       ▼                   ▼                   ▼                   ▼
  Fleet-related?      Score > 70?         Research           WhatsApp
  Yes/No              High Priority       Complete           Message Ready
```

### Model Selection Strategy

```typescript
// src/services/ai/modelSelector.ts
import { createOpenRouter } from '@openrouter/ai-sdk-provider';

export const modelSelector = {
  // Fast classification tasks
  classify: {
    model: 'meta-llama/llama-3.2-3b-instruct',
    provider: 'groq',
    maxTokens: 500,
    temperature: 0.1,
  },
  
  // Deep research tasks
  research: {
    model: 'anthropic/claude-3.5-sonnet',
    provider: 'openrouter',
    maxTokens: 2000,
    temperature: 0.3,
  },
  
  // Creative outreach generation
  outreach: {
    model: 'anthropic/claude-3.5-sonnet',
    provider: 'openrouter',
    maxTokens: 1000,
    temperature: 0.7,
  },
  
  // Complex analysis (fallback)
  analysis: {
    model: 'deepseek/deepseek-r1',
    provider: 'together',
    maxTokens: 4000,
    temperature: 0.2,
  },
};
```

### Prompt Templates

```typescript
// src/prompts/distressClassifier.ts
export const DISTRESS_CLASSIFIER_PROMPT = `
You are analyzing a job posting to detect operational distress signals in Nigerian fleet companies.

CONTEXT:
- Nigerian logistics companies often hire for roles that indicate operational problems
- "Digital exhaust" from job posts reveals systemic failures
- Your job is to identify and score distress signals

SIGNAL CATEGORIES (score each 0-100):
1. MANUAL_ADMIN: "Excel proficiency", "manual reporting", "waybill reconciliation", "daily logbook"
2. THEFT_FRAUD: "short landing", "product diversion", "fuel audit", "stock variance"
3. REACTIVE_MAINTENANCE: "breakdown recovery", "spare parts sourcing", "workshop management", "vulcanizer"
4. LEGACY_TECH: "Tramigo", "SMS tracking", "manual GPS", "T23 fleet"
5. REGULATORY_FRICTION: "VIO liaison", "FRSC audit", "police escort", "recovery operations"

INPUT:
Job Title: {{job_title}}
Company: {{company_name}}
Description: {{description}}

OUTPUT (JSON only, no explanation):
{
  "is_fleet_related": boolean,
  "company_name": "string",
  "distress_scores": {
    "manual_admin": 0-100,
    "theft_fraud": 0-100,
    "reactive_maintenance": 0-100,
    "legacy_tech": 0-100,
    "regulatory_friction": 0-100
  },
  "total_score": 0-100,
  "primary_signal": "CATEGORY_NAME",
  "evidence": ["exact quote 1", "exact quote 2"],
  "confidence": 0-100
}
`;

// src/prompts/companyResearch.ts
export const COMPANY_RESEARCH_PROMPT = `
You are a Nigerian fleet industry analyst researching a company for sales outreach.

COMPANY: {{company_name}}
WEBSITE: {{website_url}}
KNOWN DISTRESS SIGNALS:
{{distress_signals}}

RESEARCH OBJECTIVES:
1. Understand the company's fleet operations and scale
2. Identify specific operational pain points
3. Discover decision-makers (Ops Manager, Fleet Manager, MD)
4. Detect current technology stack (if any)
5. Craft a compelling pitch angle for Toomti

OUTPUT STRUCTURE:
## Company Overview
[Size, fleet type, routes, ownership - 2-3 sentences]

## Operational Pain Points
[Specific problems evidenced by signals/job posts - bullet points]

## Current Tech Stack
[Tracking/telematics detected, or "No visible digital fleet management"]

## Decision Makers
[Names, titles, LinkedIn URLs if found]

## Pitch Angle
[One paragraph: How Toomti specifically solves THEIR problems]

## Conversation Starters
1. [Specific question referencing their situation]
2. [Another question showing domain knowledge]
3. [ROI-focused question]

IMPORTANT:
- Use Nigerian business context (₦ currency, local references)
- Respect hierarchy - MD > Director > Manager
- Lead with ROI and cost savings
- Reference specific evidence, not generic claims
`;

// src/prompts/outreachGenerator.ts
export const WHATSAPP_OUTREACH_PROMPT = `
You are writing a WhatsApp message from Toomti to a Nigerian fleet operator.

CONTEXT:
Company: {{company_name}}
Contact: {{contact_name}} ({{contact_title}})
Distress Signal: {{primary_signal}}
Research Brief: {{research_brief}}
Sequence Step: {{step}} of 3

TOOMTI VALUE PROPS:
- 98% accuracy predicting vehicle failures
- 35% maintenance cost reduction
- Real-time GPS + theft alerts
- Proven with 500+ Nigerian vehicles

MESSAGE RULES:
1. NO emojis in first message
2. Keep under 160 characters for step 1
3. Reference SPECIFIC evidence (their job post, their route, their pain)
4. Ask ONE question to start conversation
5. Sound like a knowledgeable peer, not a salesperson
6. Use Nigerian professional tone (formal but warm)

STEP 1: First touch - establish relevance
STEP 2: Follow-up - provide value/insight
STEP 3: Final - clear CTA for demo

OUTPUT: Message text only, no explanation.
`;
```

### Safety Layer Implementation

```typescript
// src/services/ai/safetyLayer.ts
import { z } from 'zod';

// Input validation schema
const OutreachInputSchema = z.object({
  companyId: z.string().uuid(),
  personId: z.string().uuid().optional(),
  channel: z.enum(['WHATSAPP', 'EMAIL', 'LINKEDIN']),
  researchId: z.string().uuid(),
  sequenceStep: z.number().min(1).max(5),
});

// Output validation schema
const OutreachOutputSchema = z.object({
  messageContent: z.string()
    .min(10)
    .max(500)
    .refine(
      (msg) => !containsCompetitorDisparagement(msg),
      'Message contains competitor disparagement'
    )
    .refine(
      (msg) => !containsSpamTriggers(msg),
      'Message contains spam trigger words'
    ),
  personalizationUsed: z.record(z.string()),
});

// Spam trigger detection
function containsSpamTriggers(text: string): boolean {
  const triggers = [
    'guaranteed', 'act now', 'limited time', 'urgent',
    'don\'t miss', 'free trial', 'no obligation',
  ];
  return triggers.some((t) => text.toLowerCase().includes(t));
}

// Competitor disparagement detection
function containsCompetitorDisparagement(text: string): boolean {
  const competitors = ['cartrack', 'tramigo', 'ctrack'];
  const negativePatterns = ['worse', 'bad', 'terrible', 'avoid', 'don\'t use'];
  
  for (const competitor of competitors) {
    for (const pattern of negativePatterns) {
      if (text.toLowerCase().includes(`${competitor} ${pattern}`)) {
        return true;
      }
    }
  }
  return false;
}

// Rate limiting
const rateLimiter = {
  maxOutreachPerDay: 20,
  maxPerCompanyPerWeek: 3,
  cooldownAfterBounce: 7 * 24 * 60 * 60 * 1000, // 7 days
};
```

---

## 6. Security

### Authentication & Authorization

```typescript
// API Key authentication for internal services
// JWT for dashboard access

// src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export const apiKeyAuth = (req: Request, res: Response, next: NextFunction) => {
  const apiKey = req.headers['x-api-key'];
  if (apiKey !== process.env.INTERNAL_API_KEY) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED' } });
  }
  next();
};

export const jwtAuth = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED' } });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, error: { code: 'TOKEN_INVALID' } });
  }
};
```

### Data Protection

- **Encryption at rest**: PostgreSQL encryption, Redis encrypted volumes
- **TLS 1.3 in transit**: All API calls over HTTPS
- **PII handling**: Hash personal emails, no PII in logs
- **NDPR compliance**: Opt-out mechanism, data deletion capability

### Secret Management

```yaml
# Environment variables (Doppler/Railway)
OPENROUTER_API_KEY=sk-or-...
GROQ_API_KEY=gsk_...
TOGETHER_API_KEY=...
TWENTY_CRM_API_KEY=...
LINKEDIN_COOKIE=... # Encrypted
INTERNAL_API_KEY=...
JWT_SECRET=...
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
```

---

## 7. Scalability

### Horizontal Scaling Strategy

```
Current (MVP):
┌──────────────┐     ┌──────────────┐
│   Single     │────▶│  PostgreSQL  │
│   Node.js    │     │  (Railway)   │
│   Instance   │────▶│  Redis       │
└──────────────┘     └──────────────┘

Scale (Month 6):
┌──────────────┐     ┌──────────────┐
│   Node.js    │     │  PostgreSQL  │
│   Instance 1 │     │  Primary     │
└──────┬───────┘     └──────┬───────┘
       │                    │
       │     ┌──────────────┼──────────────┐
       │     │              │              │
┌──────▼─────▼──┐   ┌──────▼──────┐   ┌───▼────────┐
│  Load Balancer│   │  Read       │   │  Redis     │
│  (Railway)    │   │  Replica    │   │  Cluster   │
└───────────────┘   └─────────────┘   └────────────┘
```

### Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| API Latency (P95) | < 200ms | Non-AI endpoints |
| AI Classification (P95) | < 2s | Llama 3.2 via Groq |
| AI Research (P95) | < 60s | Claude 3.5 Sonnet |
| Queue Processing | < 5min | Signal to CRM entry |
| Uptime | 99% | Railway monitoring |

### Caching Strategy

```typescript
// Redis caching for expensive operations
const cacheKeys = {
  companyResearch: (id: string) => `research:${id}`,
  leadScore: (id: string) => `score:${id}`,
  jobPostProcessed: (url: string) => `job:${hash(url)}`,
};

const cacheTTL = {
  companyResearch: 7 * 24 * 60 * 60, // 7 days
  leadScore: 30 * 24 * 60 * 60, // 30 days
  jobPostProcessed: 90 * 24 * 60 * 60, // 90 days (permanent-ish)
};
```

---

## 8. Deployment

### Environments

| Environment | Purpose | URL | Branch |
|-------------|---------|-----|--------|
| Development | Local dev | localhost:3000 | feature/* |
| Staging | Pre-prod testing | staging.hunter.toomti.com | develop |
| Production | Live system | hunter.toomti.com | main |

### CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      
  deploy-staging:
    needs: test
    if: github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Railway Staging
        uses: railwayapp/railway-github-action@v1
        with:
          service: hunter-staging
          
  deploy-production:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to Railway Production
        uses: railwayapp/railway-github-action@v1
        with:
          service: hunter-production
```

### Rollback Procedure

```bash
# Automatic rollback triggers:
# - Error rate > 5% for 5 minutes
# - AI accuracy drops below 60%
# - Spam reports > 1%

# Manual rollback:
railway rollback --service hunter-production --to <previous-deployment-id>
```

---

## 9. Monitoring & Observability

### Logging

```typescript
// Structured logging with Pino
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: { colorize: true },
  },
});

// Usage
logger.info({ companyId, score }, 'Lead scored');
logger.error({ error: err.message, stack: err.stack }, 'AI request failed');
```

### Metrics Dashboard

```typescript
// Key metrics to track
const metrics = {
  pipeline: {
    signalsDetectedDaily: 'counter',
    leadsScored: 'counter',
    researchGenerated: 'counter',
    outreachSent: 'counter',
    responsesReceived: 'counter',
  },
  ai: {
    tokensUsed: 'counter',
    latencyMs: 'histogram',
    errorRate: 'gauge',
  },
  business: {
    pipelineValue: 'gauge',
    responseRate: 'gauge',
    costPerLead: 'gauge',
  },
};
```

### Alerting Rules

| Alert | Condition | Channel | Action |
|-------|-----------|---------|--------|
| High Error Rate | >5% 5xx in 5min | Slack + SMS | On-call investigates |
| AI Degradation | Accuracy <60% | Slack | Pause automation, manual review |
| Scraper Blocked | >3 consecutive failures | Slack | Rotate IP, check rate limits |
| CRM Sync Failed | >5 failed syncs | Email | Check Twenty CRM status |
| Budget Exceeded | AI spend >$50/day | Slack | Review prompts, consider caching |

---

*Document Generated: 2025-12-30*
