# Implementation Roadmap: Toomti AI SDR + GTM Engine

**Version**: 1.0  
**Date**: 2025-12-30  
**Total Duration**: 11 weeks  

---

## Overview

This roadmap breaks Project HUNTER into 6 phases, each building on the previous. The approach prioritizes **quick wins with manual validation** before full automation, reducing risk and allowing course correction.

```
Week 1        Week 2-3       Week 4         Week 5-6        Week 7-8       Week 9-11
┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────────┐   ┌─────────┐   ┌─────────┐
│ Phase 0 │──▶│ Phase 1 │──▶│ Phase 2 │──▶│  Phase 3    │──▶│ Phase 4 │──▶│ Phase 5 │
│ Setup   │   │ Signals │   │ Scoring │   │  Research   │   │ Outreach│   │Dashboard│
└─────────┘   └─────────┘   └─────────┘   └─────────────┘   └─────────┘   └─────────┘
    │              │             │              │                │             │
    ▼              ▼             ▼              ▼                ▼             ▼
  CRM Live    50 signals/wk   Leads scored   AI research     Messages     Full 
                                              generated      generated    automation
```

---

## Phase 0: Foundation Setup (Week 1)

### Objective
Get the development environment, CRM, and core infrastructure running.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **0.1** | Set up Railway project with PostgreSQL + Redis | Dev | 2 |
| **0.2** | Deploy Twenty CRM instance, configure custom fields | Dev | 4 |
| **0.3** | Initialize Node.js project with TypeScript, Express | Dev | 2 |
| **0.4** | Configure environment variables, secrets management | Dev | 1 |
| **0.5** | Set up GitHub repo with CI/CD workflow | Dev | 2 |
| **0.6** | Create database schema, run initial migrations | Dev | 3 |
| **0.7** | Test Twenty CRM API connectivity | Dev | 1 |

### Success Criteria
- [ ] Twenty CRM accessible at staging URL
- [ ] API endpoint `/health` returns 200
- [ ] Database migrations applied
- [ ] CI pipeline passes on push

### Dependencies
- Railway account with PostgreSQL + Redis
- Twenty CRM license/access
- GitHub repository access
- Environment secrets configured

### Technical Tasks

```bash
# Initialize project
mkdir toomti-ai-sdr && cd toomti-ai-sdr
npm init -y
npm install express typescript @types/express @types/node
npm install -D tsx vitest prettier eslint

# Set up TypeScript
npx tsc --init
# Configure for Node.js 20, strict mode

# Set up Railway
railway login
railway init
railway add -s postgres
railway add -s redis
```

---

## Phase 1: Signal Detection (Weeks 2-3)

### Objective
Build job board scrapers and the distress signal classifier. Generate first 100 raw signals.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **1.1** | Build Jobberman scraper with Crawl4AI | Dev | 6 |
| **1.2** | Build MyJobMag scraper | Dev | 4 |
| **1.3** | Create fleet-related keyword detection | Dev | 3 |
| **1.4** | Implement Llama 3.2 classifier via Groq | Dev | 6 |
| **1.5** | Set up BullMQ job queue for scraping | Dev | 4 |
| **1.6** | Create job_post_scrapes database table | Dev | 2 |
| **1.7** | Build signal storage service | Dev | 3 |
| **1.8** | Cron job for daily scraping | Dev | 2 |
| **1.9** | Manual validation of 50 signals | Suleiman | 4 |

### Success Criteria
- [ ] Scrapers running daily without failures
- [ ] 50+ fleet-related job posts detected per week
- [ ] Classifier accuracy >60% (validated manually)
- [ ] Signals stored in database with metadata

### Key Code: Job Post Classifier

```typescript
// src/services/ai/classifier.ts
import { generateObject } from 'ai';
import { groq } from '@ai-sdk/groq';
import { z } from 'zod';

const FLEET_KEYWORDS = [
  'fleet', 'logistics', 'haulage', 'truck', 'driver',
  'waybill', 'GPS', 'tracking', 'transport', 'vehicle',
  'fuel', 'diesel', 'maintenance', 'workshop', 'spare parts',
];

const ClassificationSchema = z.object({
  is_fleet_related: z.boolean(),
  distress_scores: z.object({
    manual_admin: z.number(),
    theft_fraud: z.number(),
    reactive_maintenance: z.number(),
    legacy_tech: z.number(),
    regulatory_friction: z.number(),
  }),
  total_score: z.number(),
  primary_signal: z.string(),
  evidence: z.array(z.string()),
});

export async function classifyJobPost(post: JobPost) {
  // Quick keyword check first (free)
  const hasFleetKeyword = FLEET_KEYWORDS.some(kw => 
    post.title.toLowerCase().includes(kw) || 
    post.description.toLowerCase().includes(kw)
  );
  
  if (!hasFleetKeyword) {
    return { is_fleet_related: false };
  }

  // AI classification (Groq free tier)
  const { object } = await generateObject({
    model: groq('llama-3.2-3b-preview'),
    schema: ClassificationSchema,
    prompt: buildClassifierPrompt(post),
    temperature: 0.1,
  });

  return object;
}
```

### Validation Checklist
- [ ] Review 20 classified "fleet-related" posts manually
- [ ] Review 10 classified "not fleet-related" posts
- [ ] Identify false positives/negatives patterns
- [ ] Adjust keywords/prompts based on findings

---

## Phase 2: Lead Scoring (Week 4)

### Objective
Implement the weighted scoring algorithm and CRM integration. Every signal becomes a scored lead.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **2.1** | Implement scoring algorithm with weights | Dev | 4 |
| **2.2** | Add sector/size multipliers | Dev | 2 |
| **2.3** | Build Twenty CRM sync service | Dev | 6 |
| **2.4** | Create/update Company records in CRM | Dev | 4 |
| **2.5** | Store scores in lead_scores table | Dev | 2 |
| **2.6** | Build scoring API endpoint | Dev | 2 |
| **2.7** | Dashboard view: High-priority leads list | Dev | 4 |

### Success Criteria
- [ ] All detected signals scored 0-100
- [ ] Scores visible in Twenty CRM
- [ ] Top 20 leads identifiable by score
- [ ] Scoring completes in <5 seconds

### Scoring Algorithm Implementation

```typescript
// src/services/scoring/scorer.ts
interface ScoreWeights {
  FUEL_DIVERSION: 100;
  WAYBILL_RECONCILIATION: 90;
  EXCEL_DEPENDENCY: 80;
  SECURITY_ESCORT: 75;
  LEGACY_TECH: 60;
  SPARE_PARTS: 50;
}

interface SectorMultipliers {
  OIL_GAS: 1.2;
  CONSTRUCTION: 1.1;
  COLD_CHAIN: 1.1;
  HAULAGE: 1.0;
  RIDE_HAILING: 0.9;
}

interface SizeMultipliers {
  LARGE: 1.2;    // 50+ vehicles
  MEDIUM: 1.0;   // 20-49 vehicles
  SMALL: 0.7;    // <20 vehicles
}

export function calculateLeadScore(
  signals: DistressSignal[],
  company: CompanyInfo
): LeadScore {
  // Sum base scores
  let baseScore = signals.reduce((sum, signal) => {
    return sum + WEIGHTS[signal.category] * (signal.score / 100);
  }, 0);

  // Normalize to 0-100
  baseScore = Math.min(100, baseScore);

  // Apply multipliers
  const sectorMult = SectorMultipliers[company.sector] || 1.0;
  const sizeMult = SizeMultipliers[company.sizeCategory] || 1.0;

  const finalScore = Math.round(baseScore * sectorMult * sizeMult);

  return {
    totalScore: Math.min(100, finalScore),
    components: calculateComponents(signals),
    sectorMultiplier: sectorMult,
    sizeMultiplier: sizeMult,
    recommendation: getRecommendation(finalScore),
  };
}

function getRecommendation(score: number): string {
  if (score >= 70) return 'HIGH_PRIORITY';
  if (score >= 50) return 'MEDIUM';
  if (score >= 30) return 'LOW';
  return 'DISQUALIFIED';
}
```

---

## Phase 3: Research Generation (Weeks 5-6)

### Objective
Build the AI research agent that produces company intelligence briefs. Every high-priority lead gets a research file.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **3.1** | Create research prompt template | Dev | 4 |
| **3.2** | Implement web scraper for company websites | Dev | 6 |
| **3.3** | Build Claude 3.5 Sonnet research service | Dev | 6 |
| **3.4** | Add decision-maker extraction logic | Dev | 4 |
| **3.5** | Store research in company_research table | Dev | 2 |
| **3.6** | Cache research results in Redis (7-day TTL) | Dev | 2 |
| **3.7** | Build research API endpoint | Dev | 2 |
| **3.8** | Manual review of 20 research briefs | Suleiman | 4 |

### Success Criteria
- [ ] Research generated in <60 seconds
- [ ] 80%+ of briefs deemed "useful" by sales review
- [ ] Decision makers found for >50% of companies
- [ ] Sources cited in every research brief

### Research Service Implementation

```typescript
// src/services/ai/researcher.ts
import { generateText } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { WebScraper } from '../scrapers/webscraper';
import { COMPANY_RESEARCH_PROMPT } from '../../prompts/companyResearch';

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

export async function generateCompanyResearch(
  company: CompanyInput
): Promise<CompanyResearch> {
  // Scrape company website
  let websiteContent = '';
  if (company.website) {
    websiteContent = await WebScraper.scrapeToMarkdown(company.website);
  }

  // Build prompt with all context
  const prompt = COMPANY_RESEARCH_PROMPT
    .replace('{{company_name}}', company.name)
    .replace('{{website_url}}', company.website || 'Not available')
    .replace('{{distress_signals}}', formatSignals(company.signals))
    .replace('{{website_content}}', websiteContent);

  // Generate research with Claude
  const { text, usage } = await generateText({
    model: openrouter('anthropic/claude-3.5-sonnet'),
    prompt,
    temperature: 0.3,
    maxTokens: 2000,
  });

  // Parse structured sections from response
  const research = parseResearchOutput(text);

  return {
    ...research,
    tokensUsed: usage.totalTokens,
    modelUsed: 'claude-3.5-sonnet',
    generatedAt: new Date(),
  };
}
```

---

## Phase 4: Outreach Generation (Weeks 7-8)

### Objective
Generate personalized WhatsApp/Email sequences. Each research brief converts to 3-step outreach.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **4.1** | Create outreach prompt templates (3 steps) | Dev | 4 |
| **4.2** | Build outreach generator service | Dev | 6 |
| **4.3** | Implement message safety layer | Dev | 4 |
| **4.4** | Store sequences in outreach_sequences table | Dev | 2 |
| **4.5** | Build scheduling service (BullMQ) | Dev | 4 |
| **4.6** | Create outreach API endpoint | Dev | 2 |
| **4.7** | A/B test framework for messages | Dev | 4 |
| **4.8** | Manual send: Test 20 messages | Suleiman | 4 |

### Success Criteria
- [ ] 3-step sequences generated for all high-priority leads
- [ ] Messages pass safety checks (no spam, no competitor attacks)
- [ ] Manual test achieves >10% response rate
- [ ] Sequences editable before send

### Outreach Generator Implementation

```typescript
// src/services/ai/outreachGen.ts
const SEQUENCE_CONFIGS = {
  1: { // First touch
    maxLength: 160,
    tone: 'curious',
    cta: 'question',
    emoji: false,
  },
  2: { // Follow-up
    maxLength: 250,
    tone: 'helpful',
    cta: 'insight',
    emoji: false,
  },
  3: { // Final push
    maxLength: 200,
    tone: 'direct',
    cta: 'demo',
    emoji: true,
  },
};

export async function generateOutreachMessage(
  input: OutreachInput
): Promise<OutreachMessage> {
  const config = SEQUENCE_CONFIGS[input.step];
  
  const prompt = WHATSAPP_OUTREACH_PROMPT
    .replace('{{company_name}}', input.company.name)
    .replace('{{contact_name}}', input.contact.name)
    .replace('{{contact_title}}', input.contact.title)
    .replace('{{primary_signal}}', input.research.primaryPain)
    .replace('{{research_brief}}', input.research.brief)
    .replace('{{step}}', String(input.step));

  const { text } = await generateText({
    model: openrouter('anthropic/claude-3.5-sonnet'),
    prompt,
    temperature: 0.7,
    maxTokens: 300,
  });

  // Safety validation
  const validated = await validateMessage(text, config);
  
  return {
    content: validated,
    step: input.step,
    personalization: extractPersonalization(text, input),
  };
}

async function validateMessage(
  message: string,
  config: SequenceConfig
): Promise<string> {
  // Length check
  if (message.length > config.maxLength * 1.2) {
    throw new ValidationError('Message too long');
  }

  // Spam check
  if (containsSpamTriggers(message)) {
    throw new ValidationError('Message contains spam triggers');
  }

  // Competitor check
  if (containsCompetitorAttack(message)) {
    throw new ValidationError('Message attacks competitors');
  }

  return message;
}
```

---

## Phase 5: Dashboard & Automation (Weeks 9-11)

### Objective
Build monitoring dashboard and complete the automation loop. Human-in-the-loop becomes optional.

### Deliverables

| Task | Description | Owner | Est. Hours |
|------|-------------|-------|------------|
| **5.1** | Build React dashboard with CopilotKit | Dev | 12 |
| **5.2** | Pipeline metrics visualization | Dev | 6 |
| **5.3** | Lead list with filters, actions | Dev | 6 |
| **5.4** | Response tracking integration | Dev | 4 |
| **5.5** | Full automation: signal → outreach | Dev | 8 |
| **5.6** | LinkedIn Sales Navigator sync | Dev | 8 |
| **5.7** | Alerting & monitoring setup | Dev | 4 |
| **5.8** | Documentation & handoff | Dev | 4 |

### Success Criteria
- [ ] Dashboard shows real-time pipeline metrics
- [ ] Full automation running for 2 weeks
- [ ] 200+ leads processed automatically
- [ ] Response rate tracking functional
- [ ] Alerts firing on anomalies

### Dashboard Components

```typescript
// React Dashboard Structure
src/dashboard/
├── pages/
│   ├── Overview.tsx       // Key metrics, funnel
│   ├── Leads.tsx          // Lead list, scoring, actions
│   ├── Research.tsx       // Research briefs viewer
│   ├── Outreach.tsx       // Sequence status, response tracking
│   └── Settings.tsx       // Configuration, API keys
├── components/
│   ├── MetricCard.tsx
│   ├── LeadTable.tsx
│   ├── ResearchPanel.tsx
│   ├── OutreachTimeline.tsx
│   └── AIChat.tsx         // CopilotKit integration
├── hooks/
│   ├── useLeads.ts
│   ├── useMetrics.ts
│   └── useCopilot.ts
└── api/
    └── client.ts          // API client
```

### Automation Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    AUTOMATED PIPELINE                            │
└─────────────────────────────────────────────────────────────────┘

Every 6 hours:
┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│  Scrape Job  │──▶│  Classify    │──▶│  Score       │
│  Boards      │   │  (Llama)     │   │  (Algorithm) │
└──────────────┘   └──────────────┘   └──────────────┘
                                             │
                                             ▼
                                      Score > 70?
                                             │
                            ┌────────────────┴────────────────┐
                            │ YES                             │ NO
                            ▼                                 ▼
                   ┌──────────────┐                     Log + Skip
                   │  Generate    │
                   │  Research    │
                   │  (Claude)    │
                   └──────────────┘
                            │
                            ▼
                   ┌──────────────┐
                   │  Generate    │
                   │  Outreach    │
                   │  (Claude)    │
                   └──────────────┘
                            │
                            ▼
                   ┌──────────────┐
                   │  Queue for   │
                   │  Manual      │
                   │  Review      │ ◀─── Human approval (optional)
                   └──────────────┘
                            │
                            ▼
                   ┌──────────────┐
                   │  Send via    │
                   │  WhatsApp    │
                   └──────────────┘
```

---

## Resource Requirements

### Team

| Role | Commitment | Phase |
|------|------------|-------|
| Suleiman (Founder) | 5-10 hrs/week | Validation, sales testing |
| Developer | Full-time | All phases |
| SDR (Hire) | Part-time from Month 2 | Outreach, follow-up |

### Infrastructure Costs

| Service | Monthly Cost | Notes |
|---------|--------------|-------|
| Railway (Pro) | ~$20 | PostgreSQL, Redis, 2 services |
| OpenRouter | ~$50-100 | Claude API usage (~5K calls/month) |
| Groq | Free | Llama 3.2 (10K requests/day) |
| Twenty CRM | Free/Self-hosted | Or $25/mo for cloud |
| Bright Data (optional) | $50 | Proxy rotation for scraping |

**Total**: ~$100-200/month

### Tools & Accounts

- [x] Railway account
- [x] OpenRouter API key
- [x] Groq API key
- [x] GitHub repository
- [ ] LinkedIn Sales Navigator (Team license recommended)
- [ ] WhatsApp Business API access
- [ ] Doppler (secrets management, optional)

---

## Risk Mitigation

| Risk | Mitigation | Contingency |
|------|------------|-------------|
| Scraper blocking | Respectful rate limits, IP rotation | Manual curation list |
| Low AI accuracy | Weekly prompt tuning, human validation | Increase human review |
| CRM sync issues | Error retries, manual backup | CSV import fallback |
| WhatsApp restrictions | Approved templates, gradual scale | Email as backup channel |
| Founder bandwidth | Hire SDR by Week 6 | Reduce automation scope |

---

## Go/No-Go Checkpoints

### Week 3: Signal Detection Review
- [ ] 50+ signals/week detected
- [ ] Classifier accuracy >60%
- **Decision**: Proceed or adjust keywords/prompts

### Week 4: Scoring Validation
- [ ] Manual review of top 20 scored leads
- [ ] Scores correlate with perceived quality
- **Decision**: Proceed or adjust weights

### Week 6: Research Quality Review
- [ ] 80% of research briefs useful for sales
- [ ] Cost per research <$0.05
- **Decision**: Proceed or simplify research scope

### Week 8: Outreach Pilot
- [ ] 20 manual sends completed
- [ ] Response rate >10%
- **Decision**: Automate or refine messaging

---

## Post-Launch (Month 4+)

### Optimization Priorities
1. A/B test outreach messaging
2. Add more job boards (Indeed, Ngcareers)
3. News monitoring integration
4. LinkedIn automation (connection requests)
5. Email channel addition

### Scale Milestones
- Month 3: 200 qualified leads/month
- Month 6: 500 qualified leads/month
- Month 9: Multi-country expansion (Ghana, Kenya)

---

*Document Generated: 2025-12-30*
