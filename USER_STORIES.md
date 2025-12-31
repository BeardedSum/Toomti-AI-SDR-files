# User Stories: Toomti AI SDR + GTM Engine

**Version**: 1.0  
**Date**: 2025-12-30  

---

## Story Format

```
As a [persona]
I want [action]
So that [outcome]

Acceptance Criteria:
- [ ] Criterion 1
- [ ] Criterion 2

Technical Notes:
- Implementation details
- Dependencies
```

---

## Phase 0: Foundation (Week 1)

### HUNT-001: Project Initialization
**Priority**: P0 | **Points**: 3 | **Sprint**: 1

As a developer  
I want a properly configured Node.js/TypeScript project  
So that I can start building the AI SDR system

**Acceptance Criteria**:
- [ ] Project initialized with `npm init`
- [ ] TypeScript configured with strict mode
- [ ] ESLint + Prettier configured
- [ ] Vitest configured for testing
- [ ] Basic Express server running on port 3000
- [ ] `/health` endpoint returns `{ status: 'ok' }`

**Technical Notes**:
```json
// package.json dependencies
{
  "express": "^4.18.2",
  "typescript": "^5.3.0",
  "zod": "^3.22.0",
  "axios": "^1.6.0",
  "pino": "^8.16.0",
  "bullmq": "^5.0.0"
}
```

---

### HUNT-002: Database Setup
**Priority**: P0 | **Points**: 2 | **Sprint**: 1

As a developer  
I want PostgreSQL database provisioned with schema migrations  
So that I can store signals, scores, and research data

**Acceptance Criteria**:
- [ ] Railway PostgreSQL instance provisioned
- [ ] TypeORM configured with migrations
- [ ] Initial migration creates all 6 tables
- [ ] Seed script creates test data
- [ ] Connection works from local dev

**Technical Notes**:
```sql
-- Tables: company_distress_signals, lead_scores, company_research, 
--         outreach_sequences, job_post_scrapes, pipeline_metrics
```

---

### HUNT-003: Twenty CRM Deployment
**Priority**: P0 | **Points**: 3 | **Sprint**: 1

As a sales lead  
I want Twenty CRM deployed and configured  
So that I can view and manage leads in a familiar interface

**Acceptance Criteria**:
- [ ] Twenty CRM deployed on Railway (Docker)
- [ ] Custom fields added: distressScore, primaryPain, lastSignalDate
- [ ] "Toomti Pipeline" pipeline created
- [ ] API key generated for integration
- [ ] Test company created via API

**Technical Notes**:
- Use Twenty's official Docker image
- Configure with PostgreSQL (separate DB or same instance)
- Set up webhook for lead updates

---

### HUNT-004: Redis Cache Setup
**Priority**: P0 | **Points**: 1 | **Sprint**: 1

As a developer  
I want Redis provisioned for caching and job queues  
So that I can implement rate limiting and async processing

**Acceptance Criteria**:
- [ ] Railway Redis instance provisioned
- [ ] BullMQ connected and working
- [ ] Test queue created and processed
- [ ] Cache service with get/set/delete operations

---

## Phase 1: Signal Detection (Weeks 2-3)

### HUNT-005: Jobberman Job Scraper
**Priority**: P0 | **Points**: 5 | **Sprint**: 2

As a sales lead  
I want job posts scraped from Jobberman automatically  
So that I can discover companies hiring for fleet roles

**Acceptance Criteria**:
- [ ] Scraper fetches logistics/transport job listings
- [ ] Extracts: title, company, description, URL, posted date
- [ ] Respects rate limit (1 request/second)
- [ ] Handles pagination (up to 10 pages)
- [ ] Stores raw posts in `job_post_scrapes` table
- [ ] Deduplicates based on URL
- [ ] Runs via BullMQ job

**Technical Notes**:
```typescript
// Use Crawl4AI for markdown extraction
import { Crawl4AI } from 'crawl4ai';

const scraper = new Crawl4AI();
const markdown = await scraper.crawl('https://jobberman.com/jobs?search=logistics');
```

**Test Cases**:
- [ ] Successfully scrapes 50+ jobs
- [ ] No duplicate entries
- [ ] Handles network errors gracefully

---

### HUNT-006: MyJobMag Scraper
**Priority**: P0 | **Points**: 3 | **Sprint**: 2

As a sales lead  
I want job posts scraped from MyJobMag  
So that I have multiple sources for fleet-related signals

**Acceptance Criteria**:
- [ ] Scraper fetches logistics/transport job listings
- [ ] Same output format as Jobberman scraper
- [ ] Handles different HTML structure
- [ ] Runs on same schedule

---

### HUNT-007: Fleet Keyword Detector
**Priority**: P0 | **Points**: 2 | **Sprint**: 2

As a developer  
I want quick keyword filtering before AI classification  
So that I save API costs on irrelevant posts

**Acceptance Criteria**:
- [ ] Function checks title + description for fleet keywords
- [ ] Keyword list configurable via constants file
- [ ] Returns boolean `isFleetRelated`
- [ ] 95%+ recall (catches almost all real fleet posts)

**Technical Notes**:
```typescript
const FLEET_KEYWORDS = [
  'fleet', 'logistics', 'haulage', 'truck', 'driver',
  'waybill', 'GPS', 'tracking', 'transport', 'vehicle',
  'fuel', 'diesel', 'maintenance', 'workshop', 'spare parts',
  'operations manager', 'fleet manager', 'logistics officer',
];
```

---

### HUNT-008: Distress Signal Classifier (Llama)
**Priority**: P0 | **Points**: 5 | **Sprint**: 2

As a sales lead  
I want job posts classified by distress signals  
So that I can identify companies with operational pain

**Acceptance Criteria**:
- [ ] Uses Llama 3.2 3B via Groq API
- [ ] Returns scores for 5 distress categories
- [ ] Extracts evidence quotes from job description
- [ ] Calculates total distress score (0-100)
- [ ] Identifies primary signal category
- [ ] Confidence score >70 for actionable signals
- [ ] Latency <2 seconds

**Technical Notes**:
```typescript
// Vercel AI SDK with Groq
import { groq } from '@ai-sdk/groq';
import { generateObject } from 'ai';
```

**Test Cases**:
- [ ] Correctly identifies "waybill reconciliation" as MANUAL_ADMIN
- [ ] Correctly identifies "fuel audit" as THEFT_FRAUD
- [ ] Ignores generic office jobs

---

### HUNT-009: Signal Processing Queue
**Priority**: P0 | **Points**: 3 | **Sprint**: 2

As a developer  
I want a job queue for processing signals  
So that scraping and classification happen asynchronously

**Acceptance Criteria**:
- [ ] BullMQ queue: `signal-processor`
- [ ] Jobs: `scrape-jobberman`, `scrape-myjobmag`, `classify-post`
- [ ] Retry logic (3 attempts, exponential backoff)
- [ ] Dead letter queue for failed jobs
- [ ] Dashboard accessible (Bull Board)

---

### HUNT-010: Daily Scraping Cron
**Priority**: P0 | **Points**: 2 | **Sprint**: 3

As a sales lead  
I want scrapers to run automatically every 6 hours  
So that I get fresh signals without manual intervention

**Acceptance Criteria**:
- [ ] Cron job triggers at 00:00, 06:00, 12:00, 18:00 WAT
- [ ] Queues scraping jobs for all sources
- [ ] Logs execution start/complete
- [ ] Alerts on failure (>3 consecutive)

---

## Phase 2: Lead Scoring (Week 4)

### HUNT-011: Scoring Algorithm
**Priority**: P0 | **Points**: 3 | **Sprint**: 3

As a sales lead  
I want leads scored by distress intensity  
So that I can prioritize high-potential opportunities

**Acceptance Criteria**:
- [ ] Implements weighted scoring algorithm
- [ ] Base score from 5 distress categories
- [ ] Sector multiplier (Oil & Gas = 1.2x)
- [ ] Size multiplier (50+ vehicles = 1.2x)
- [ ] Returns recommendation: HIGH/MEDIUM/LOW/DISQUALIFIED
- [ ] Stores in `lead_scores` table

**Technical Notes**:
```typescript
// Score weights from PRD
const WEIGHTS = {
  FUEL_DIVERSION: 100,
  WAYBILL_RECONCILIATION: 90,
  EXCEL_DEPENDENCY: 80,
  SECURITY_ESCORT: 75,
  LEGACY_TECH: 60,
  SPARE_PARTS: 50,
};
```

---

### HUNT-012: CRM Sync Service
**Priority**: P0 | **Points**: 5 | **Sprint**: 3

As a sales lead  
I want signals automatically synced to Twenty CRM  
So that I can manage leads in one place

**Acceptance Criteria**:
- [ ] Creates Company record if not exists
- [ ] Updates custom fields (distressScore, primaryPain)
- [ ] Links signals to company
- [ ] Assigns to "Toomti Pipeline" pipeline
- [ ] Handles API rate limits
- [ ] Logs all CRM operations

**Technical Notes**:
```typescript
// Twenty CRM GraphQL mutation
const CREATE_COMPANY = gql`
  mutation CreateCompany($input: CompanyCreateInput!) {
    createCompany(data: $input) {
      id
      name
    }
  }
`;
```

---

### HUNT-013: Scoring API Endpoint
**Priority**: P0 | **Points**: 2 | **Sprint**: 3

As a developer  
I want an API endpoint to trigger lead scoring  
So that scores can be recalculated on demand

**Acceptance Criteria**:
- [ ] POST `/api/leads/score` with `companyId`
- [ ] Returns score breakdown and recommendation
- [ ] Validates input with Zod
- [ ] Requires API key authentication
- [ ] Latency <5 seconds

---

## Phase 3: Research Generation (Weeks 5-6)

### HUNT-014: Company Website Scraper
**Priority**: P1 | **Points**: 3 | **Sprint**: 4

As a researcher  
I want company websites scraped for context  
So that research briefs include real company information

**Acceptance Criteria**:
- [ ] Accepts URL, returns markdown content
- [ ] Extracts about page, services, contact info
- [ ] Handles JavaScript-rendered pages (Playwright)
- [ ] Timeout after 30 seconds
- [ ] Caches results in Redis (7 days)

---

### HUNT-015: Research Prompt Template
**Priority**: P1 | **Points**: 2 | **Sprint**: 4

As a developer  
I want a well-crafted research prompt  
So that AI generates useful sales intelligence

**Acceptance Criteria**:
- [ ] Prompt produces structured output sections
- [ ] Includes Nigerian business context
- [ ] Requires source citations
- [ ] Generates 3 conversation starters
- [ ] Identifies pitch angle specific to company

---

### HUNT-016: Research Generator Service
**Priority**: P1 | **Points**: 5 | **Sprint**: 4

As a sales lead  
I want AI-generated research briefs for high-priority leads  
So that I can have informed conversations

**Acceptance Criteria**:
- [ ] Uses Claude 3.5 Sonnet via OpenRouter
- [ ] Combines: company website + distress signals + known info
- [ ] Generates 200-300 word brief
- [ ] Extracts decision maker names/titles
- [ ] Detects tech stack (Tramigo, Cartrack, No-Stack)
- [ ] Latency <60 seconds
- [ ] Cost <$0.05 per research

**Technical Notes**:
```typescript
// Vercel AI SDK with OpenRouter
import { createOpenRouter } from '@openrouter/ai-sdk-provider';

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

const { text } = await generateText({
  model: openrouter('anthropic/claude-3.5-sonnet'),
  prompt,
  maxTokens: 2000,
});
```

---

### HUNT-017: Research Caching
**Priority**: P1 | **Points**: 2 | **Sprint**: 4

As a developer  
I want research results cached  
So that duplicate requests don't waste API credits

**Acceptance Criteria**:
- [ ] Redis cache with 7-day TTL
- [ ] Cache key: `research:{companyId}`
- [ ] Returns cached result if exists and fresh
- [ ] Option to force refresh

---

## Phase 4: Outreach Generation (Weeks 7-8)

### HUNT-018: Outreach Prompt Templates
**Priority**: P1 | **Points**: 3 | **Sprint**: 5

As a sales lead  
I want message templates for 3-step sequences  
So that outreach is consistent but personalized

**Acceptance Criteria**:
- [ ] Step 1: First touch (160 chars, one question)
- [ ] Step 2: Follow-up (250 chars, provide value)
- [ ] Step 3: Final push (200 chars, demo CTA)
- [ ] Nigerian business tone
- [ ] No emojis in step 1-2
- [ ] References specific company pain

---

### HUNT-019: Outreach Generator Service
**Priority**: P1 | **Points**: 5 | **Sprint**: 5

As a sales lead  
I want personalized outreach messages generated  
So that I can engage leads with relevant content

**Acceptance Criteria**:
- [ ] Uses Claude 3.5 Sonnet
- [ ] Incorporates research brief
- [ ] Personalizes for contact name/title
- [ ] References specific distress signal
- [ ] Generates all 3 steps at once
- [ ] Stores in `outreach_sequences` table

---

### HUNT-020: Message Safety Layer
**Priority**: P1 | **Points**: 3 | **Sprint**: 5

As a founder  
I want outreach messages validated for safety  
So that we don't damage brand reputation

**Acceptance Criteria**:
- [ ] Checks for spam trigger words
- [ ] Blocks competitor disparagement
- [ ] Enforces length limits
- [ ] Validates no PII leakage
- [ ] Throws error on violation (blocks send)

**Technical Notes**:
```typescript
const SPAM_TRIGGERS = [
  'guaranteed', 'act now', 'limited time', 'urgent',
  'don\'t miss', 'free trial', 'no obligation',
];
```

---

### HUNT-021: Outreach Scheduling Queue
**Priority**: P1 | **Points**: 3 | **Sprint**: 6

As a sales lead  
I want outreach scheduled for optimal times  
So that messages are sent during business hours

**Acceptance Criteria**:
- [ ] BullMQ delayed jobs
- [ ] Sends step 1 immediately (or scheduled)
- [ ] Step 2 after 3 days if no response
- [ ] Step 3 after 5 more days
- [ ] Respects WAT business hours (9am-5pm)
- [ ] Cancels sequence on response

---

## Phase 5: Dashboard (Weeks 9-11)

### HUNT-022: Dashboard Foundation
**Priority**: P2 | **Points**: 5 | **Sprint**: 6

As a founder  
I want a dashboard to monitor pipeline health  
So that I can track GTM performance

**Acceptance Criteria**:
- [ ] React app with Tailwind CSS
- [ ] Authentication with JWT
- [ ] Responsive design
- [ ] Navigation: Overview, Leads, Research, Outreach, Settings

---

### HUNT-023: Pipeline Metrics Cards
**Priority**: P2 | **Points**: 3 | **Sprint**: 6

As a founder  
I want key metrics displayed prominently  
So that I can see pipeline health at a glance

**Acceptance Criteria**:
- [ ] Signals detected (today/week/month)
- [ ] Leads scored (count + high-priority %)
- [ ] Research generated (count)
- [ ] Outreach sent (count + response rate)
- [ ] Auto-refresh every 60 seconds

---

### HUNT-024: Lead List View
**Priority**: P2 | **Points**: 5 | **Sprint**: 7

As a sales lead  
I want to browse and filter scored leads  
So that I can manage my prospecting workflow

**Acceptance Criteria**:
- [ ] Table with: Company, Score, Primary Pain, Last Signal
- [ ] Filters: Score range, Sector, Status
- [ ] Sort by: Score, Date
- [ ] Click to view full research
- [ ] Actions: Mark contacted, Archive, Generate outreach

---

### HUNT-025: Research Viewer
**Priority**: P2 | **Points**: 3 | **Sprint**: 7

As a sales lead  
I want to read full research briefs  
So that I can prepare for conversations

**Acceptance Criteria**:
- [ ] Displays formatted research markdown
- [ ] Shows decision maker cards
- [ ] Lists conversation starters
- [ ] Links to source URLs
- [ ] Button to regenerate research

---

### HUNT-026: Outreach Status Tracker
**Priority**: P2 | **Points**: 3 | **Sprint**: 7

As a sales lead  
I want to track outreach sequence status  
So that I know who to follow up with

**Acceptance Criteria**:
- [ ] Timeline view of sequence steps
- [ ] Status: Draft, Scheduled, Sent, Replied
- [ ] Edit message before send
- [ ] Manual send button
- [ ] Response logging

---

### HUNT-027: CopilotKit Integration
**Priority**: P2 | **Points**: 5 | **Sprint**: 7

As a founder  
I want AI chat in the dashboard  
So that I can ask questions about my pipeline

**Acceptance Criteria**:
- [ ] CopilotKit sidebar
- [ ] "How many high-priority leads this week?"
- [ ] "Summarize research for [company]"
- [ ] "Draft a follow-up for [lead]"
- [ ] Uses pipeline data as context

---

## Backlog (Future Phases)

### HUNT-028: LinkedIn Sales Navigator Sync
**Priority**: P2 | **Sprint**: 8+

Import saved searches from LinkedIn Sales Navigator automatically.

### HUNT-029: News Monitoring Service
**Priority**: P2 | **Sprint**: 8+

Monitor Google News for fuel price spikes, FRSC audits, company mentions.

### HUNT-030: WhatsApp Business API Integration
**Priority**: P1 | **Sprint**: 8+

Send outreach via WhatsApp Cloud API with approved templates.

### HUNT-031: Email Channel
**Priority**: P2 | **Sprint**: 8+

Add email as backup outreach channel when WhatsApp unavailable.

### HUNT-032: A/B Testing Framework
**Priority**: P2 | **Sprint**: 8+

Test different message variants and track performance.

### HUNT-033: Multi-Country Expansion
**Priority**: P3 | **Sprint**: 12+

Adapt scrapers and messaging for Ghana, Kenya, South Africa.

---

## Story Estimation Guide

| Points | Complexity | Examples |
|--------|------------|----------|
| 1 | Trivial | Config change, copy update |
| 2 | Simple | New endpoint, basic CRUD |
| 3 | Medium | New service, integration |
| 5 | Complex | AI service, major feature |
| 8 | Very Complex | Full subsystem, architectural |

---

*Document Generated: 2025-12-30*
