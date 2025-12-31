# Product Requirements Document: Toomti AI SDR + GTM Engine

**Version**: 1.0  
**Author**: Suleiman Usman Mohammed / Toomti Engineering  
**Date**: 2025-12-30  
**Status**: Draft  
**Codename**: Project HUNTER  

---

## 1. Executive Summary

Toomti AI SDR + GTM Engine ("Project HUNTER") is an automated sales development and go-to-market intelligence platform that identifies, researches, scores, and engages Nigerian fleet operators experiencing operational distress. By detecting "digital exhaust" signals—job postings for waybill reconcilers, legacy tracking systems, fuel theft patterns—the system finds companies bleeding money and positions Toomti as their salvation before they even know they're searching for solutions.

**The Vision**: Transform Toomti's sales from reactive ("we found you at a conference") to predictive ("we knew you'd call before your third truck broke down this month").

---

## 2. Problem Statement

### Target Users (Internal)

| Persona | Role | Pain Points | Goals |
|---------|------|-------------|-------|
| **Sales Lead** | Closes B2B fleet deals | Cold outreach has 2% response rate; wastes time on unqualified leads | 10+ qualified meetings/week with distressed fleet operators |
| **Founder/CMO** | Drives revenue growth | Manual prospecting doesn't scale; can't track ROI on BD efforts | Predictable pipeline of ₦3-15M ACV deals |
| **SDR (Future Hire)** | Generates pipeline | No system for lead scoring; relies on gut feel | Clear scoring rubric and warm intro sequences |

### Target Leads (External)

Referencing the research document "Digital Exhaust of Distress," our ideal prospects are:

| Segment | Example Companies | Distress Signals | Annual Contract Value |
|---------|-------------------|------------------|----------------------|
| **Long-Haul Haulage** | T40, Regional transporters | "Waybill reconciliation" job posts, Tramigo T23 tech | ₦3-8M per 50-truck fleet |
| **Oil & Gas Downstream** | IPMAN members, Independent depots | "Product diversion" mentions, "Gantry operations" hires | ₦5-12M (high theft risk) |
| **Construction Equipment** | Julius Berger subs, RCC contractors | "Engine hours" tracking needs, "Diesel bowser" management | ₦5-15M per 50-machine fleet |
| **Ride-Hailing Aggregators** | Bolt/Uber partners, Fleet aggregators | "Driver retention" issues, "Utilization" complaints | ₦1.5-4M per 100-vehicle fleet |
| **FMCG/Cold Chain** | Beverage distributors, Dairy haulers | "Spoilage" losses, "Temperature monitoring" needs | ₦2-6M (cold chain premium) |

### Current State (How We Prospect Today)

1. **Manual LinkedIn stalking**: 2-3 hours/day scrolling for fleet manager profiles
2. **Conference fishing**: Wait for LogiTrans Nigeria, hope to meet the right people
3. **Referral dependency**: Pray existing customers introduce us to peers
4. **Zero lead scoring**: Every "company with trucks" looks the same
5. **No automation**: Copy-paste personalized messages, hope they land

**Result**: ~5 qualified conversations/month, unpredictable revenue, founder-dependent sales

### Opportunity

- **Nigeria Freight & Logistics Market**: $10.95B (2025), growing 6.57% CAGR
- **Addressable Fleet Operators**: 5,000+ companies with 20+ vehicles
- **Digital Distress Detection**: Job boards, tech footprints, news signals create targetable data
- **First-Mover Advantage**: No Nigerian competitor uses AI SDR for fleet telematics

---

## 3. Solution Overview

### Product Vision

An AI-powered GTM engine that continuously mines Nigerian digital signals to identify fleet operators in operational pain, scores them by distress intensity, researches their specific situation, and generates personalized outreach sequences—turning "cold calls" into "we saw your job post for a waybill officer, let's talk."

### System Architecture (High-Level)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            DATA COLLECTION LAYER                             │
├──────────────────┬──────────────────┬──────────────────┬───────────────────┤
│  LinkedIn Sales  │   Job Boards     │   News/Mentions  │   Tech Footprints │
│   Navigator      │  (Jobberman,     │  (Google News,   │   (Web Scraping)  │
│   (Lead Source)  │   MyJobMag)      │   Nairametrics)  │                   │
└────────┬─────────┴────────┬─────────┴────────┬─────────┴─────────┬─────────┘
         │                  │                  │                   │
         ▼                  ▼                  ▼                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ORCHESTRATION LAYER (Clay)                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │  Enrichment │  │   Scoring   │  │  Research   │  │  Sequence   │        │
│  │   Waterfall │  │   Engine    │  │  Generation │  │  Builder    │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
└────────────────────────────┬────────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      INTELLIGENCE LAYER (Node.js + AI)                       │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                    Vercel AI SDK + OpenRouter                        │    │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐           │    │
│  │  │ Claude 3.5    │  │ DeepSeek      │  │ Llama 3.2     │           │    │
│  │  │ Sonnet        │  │ (Research)    │  │ (Fast Tasks)  │           │    │
│  │  └───────────────┘  └───────────────┘  └───────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────┬────────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         OUTPUT LAYER                                         │
├──────────────────┬──────────────────┬──────────────────────────────────────┤
│   Twenty CRM     │   WhatsApp       │   Email Sequences                     │
│   (Lead Storage) │   (Outreach)     │   (Backup Channel)                   │
└──────────────────┴──────────────────┴──────────────────────────────────────┘
```

### Key Features (Prioritized)

| Priority | Feature | Description | Success Metric |
|----------|---------|-------------|----------------|
| **P0 (MVP)** | Distress Signal Detection | Scrape job boards for fleet-related posts with "waybill," "Excel," "spare parts" keywords | >50 distress signals/week |
| **P0** | Lead Scoring Engine | Apply weighted "Digital Exhaust" algorithm (0-100 score) | >70 score = qualified lead |
| **P0** | Company Research Agent | Generate 200-word company intelligence brief from web data | Research complete in <60 seconds |
| **P0** | Twenty CRM Integration | Auto-populate leads with scores, research, and distress signals | 100% leads captured, zero manual entry |
| **P1** | Personalized Outreach Generation | AI-written WhatsApp/Email sequences referencing specific pain | >15% response rate (vs 2% baseline) |
| **P1** | LinkedIn Sales Navigator Sync | Import leads from saved searches automatically | Real-time sync with <1 hour lag |
| **P1** | Tech Stack Detection | Identify Tramigo, Cartrack, or "no-stack" via web scraping | >80% accuracy on tech fingerprints |
| **P2** | News & Regulatory Monitoring | Track fuel price spikes, FRSC audits, company mentions | Same-day alerts for opportunity triggers |
| **P2** | Competitive Intelligence | Monitor competitor customer announcements | Know when Cartrack loses a customer |
| **P2** | Dashboard & Analytics | Conversion funnel, response rates, deal velocity | Real-time reporting with weekly digests |

---

## 4. AI-Specific Requirements

### Data Sources

| Data Type | Source | Volume | Quality Checks | Refresh | Access |
|-----------|--------|--------|----------------|---------|--------|
| **Job Postings** | Jobberman, MyJobMag, LinkedIn Jobs | ~200/day (fleet-related) | Keyword relevance scoring | Daily | Web scraping (Crawl4AI) |
| **Company Profiles** | LinkedIn, Company websites | ~500 companies | Data completeness check | Weekly | Sales Navigator API + Crawl4AI |
| **News/Mentions** | Google News, BusinessDay, Guardian | ~50/day | Relevance + recency filter | Hourly | RSS + Google News API |
| **Tech Footprints** | Company websites, job posts | Per-company | Manual validation sample | On-demand | Crawl4AI |
| **Enrichment Data** | Apollo, Hunter.io, Clearbit | Per-lead | Email verification | On-demand | Clay waterfall |

### Model Specifications

| Component | Model | Provider | Purpose | Cost Estimate |
|-----------|-------|----------|---------|---------------|
| **Primary Analysis** | Claude 3.5 Sonnet | OpenRouter | Lead scoring, research synthesis, outreach generation | $0.003/1K input, $0.015/1K output |
| **Fast Classification** | Llama 3.2 3B | Groq | Job post relevance filtering, quick categorization | Free tier (10K requests/day) |
| **Deep Research** | DeepSeek R1 | Together AI | Complex company analysis, competitive intel | $0.001/1K tokens |
| **Embeddings** | text-embedding-3-small | OpenAI | Semantic search for similar leads/companies | $0.00002/1K tokens |

### AI Prompts (Core)

#### Distress Signal Classifier
```
You are analyzing a job posting to detect operational distress signals in Nigerian fleet companies.

SIGNAL CATEGORIES (score each 0-100):
1. MANUAL_ADMIN: Keywords like "Excel proficiency", "manual reporting", "waybill reconciliation"
2. THEFT_FRAUD: Keywords like "short landing", "product diversion", "fuel audit"
3. REACTIVE_MAINTENANCE: Keywords like "breakdown recovery", "spare parts sourcing", "workshop management"
4. LEGACY_TECH: Mentions of "Tramigo", "SMS tracking", "manual GPS"
5. REGULATORY_FRICTION: Keywords like "VIO liaison", "FRSC audit", "police escort"

OUTPUT FORMAT:
{
  "company_name": "string",
  "distress_score": 0-100,
  "primary_signal": "CATEGORY",
  "evidence": ["quote1", "quote2"],
  "toomti_pitch_angle": "one-sentence recommendation"
}
```

#### Company Research Agent
```
Research this Nigerian fleet company and produce an intelligence brief for sales outreach.

COMPANY: {{company_name}}
WEBSITE: {{website_url}}
KNOWN SIGNALS: {{distress_signals}}

REQUIRED OUTPUT:
1. COMPANY OVERVIEW: Size, fleet type, routes, ownership structure
2. OPERATIONAL PAIN POINTS: Specific problems evidenced by job posts/news
3. CURRENT TECH STACK: Any tracking/telematics mentioned, or "no visible stack"
4. DECISION MAKERS: Names/titles of Ops Manager, Fleet Manager, MD
5. PITCH ANGLE: Specific Toomti value prop for THIS company
6. CONVERSATION STARTERS: 3 specific questions to open dialogue

TONE: Nigerian business context, respect hierarchy, lead with ROI
```

### Safety & Guardrails

| Risk | Mitigation | Detection | Threshold |
|------|------------|-----------|-----------|
| **Spam/Reputation Damage** | Rate limiting (max 20 outreach/day/channel), opt-out respect | Bounce rate, spam reports | <2% spam rate |
| **Data Accuracy** | Human review of high-value leads before outreach | Confidence scoring | >85% confidence required for auto-outreach |
| **Hallucination** | Grounding in scraped data, citation requirements | Claim verification | All claims must have source URL |
| **Competitor Sensitivity** | No disparagement, factual comparisons only | Manual review of competitive mentions | Zero negative competitor language |
| **PII Protection** | Hash personal emails, encrypt at rest | Access logs, PII detection | Zero PII in logs |

### Rollback Criteria

- **Response rate drops below 5%** → Pause outreach, review messaging
- **Spam reports exceed 1%** → Immediate halt, audit sequences
- **Lead quality score accuracy below 60%** → Retrain scoring model
- **CRM sync failures >3 consecutive** → Alert + manual backup

---

## 5. Success Metrics

| Category | Metric | Target (Month 1) | Target (Month 3) | Measurement |
|----------|--------|------------------|------------------|-------------|
| **Pipeline** | Qualified Leads Generated | 50/month | 200/month | Twenty CRM count |
| **Engagement** | Outreach Response Rate | 10% | 20% | Replies / Messages sent |
| **Conversion** | Leads → Demo Booked | 20% | 30% | Demo calls / Qualified leads |
| **Revenue** | Pipeline Value Created | ₦50M | ₦200M | Sum of (Lead score × ACV estimate) |
| **Efficiency** | Time to First Contact | <24 hours | <6 hours | Signal detection → Outreach sent |
| **AI Quality** | Lead Score Accuracy | 60% | 80% | Manual validation of 20 leads/week |
| **Cost** | Cost per Qualified Lead | ₦5,000 | ₦2,500 | Total spend / Qualified leads |

---

## 6. Technical Requirements

### Tech Stack

| Layer | Technology | Version | Justification |
|-------|------------|---------|---------------|
| **Orchestration** | Clay | Latest | Best-in-class data enrichment + waterfall logic |
| **Web Scraping** | Crawl4AI | 0.3.x | Open source, markdown output, stealth mode |
| **AI Integration** | Vercel AI SDK | 3.x | Multi-model support, streaming, TypeScript-first |
| **Model Router** | OpenRouter | API | Single endpoint for Claude, Llama, DeepSeek |
| **Backend** | Node.js + Express | 20 LTS | Async I/O, TypeScript support |
| **CRM** | Twenty CRM | 0.23+ | Open source, self-hosted, API-first |
| **Database** | PostgreSQL | 15 | Twenty CRM backend, custom tables |
| **Validation** | Zod | 3.x | TypeScript-first schema validation |
| **Queue** | BullMQ + Redis | 7.x | Job scheduling, rate limiting |
| **Frontend (Dashboard)** | React + CopilotKit | 18.x | Generative UI for AI interactions |

### Integrations

| System | Purpose | Priority | Notes |
|--------|---------|----------|-------|
| **LinkedIn Sales Navigator** | Lead source | P0 | Cookie-based auth, rate limit 100 profiles/day |
| **Clay** | Enrichment + workflows | P0 | API key, webhook callbacks |
| **Twenty CRM** | Lead storage | P0 | Self-hosted, GraphQL API |
| **WhatsApp Business** | Primary outreach | P1 | Cloud API, approved templates |
| **Jobberman/MyJobMag** | Job scraping | P0 | Web scraping (respectful rate limits) |
| **Google News API** | News monitoring | P2 | Custom Search API, 100 queries/day free |

### Non-Functional Requirements

- **Latency**: Lead scoring <5 seconds, Research generation <60 seconds
- **Availability**: 99% uptime (acceptable: nightly maintenance windows)
- **Scalability**: Support 1,000 leads/month processing
- **Security**: Encrypted at rest, API keys in env vars, no hardcoded secrets
- **Compliance**: NDPR-compliant data handling, opt-out mechanism

---

## 7. Timeline & Milestones

| Phase | Deliverable | Duration | Dependencies | Success Criteria |
|-------|-------------|----------|--------------|------------------|
| **Phase 0: Foundation** | Environment setup, Twenty CRM deployment | 1 week | Server provisioning | CRM accessible, API tested |
| **Phase 1: MVP Signal Detection** | Job board scrapers + Distress classifier | 2 weeks | Crawl4AI setup | 50+ signals/week detected |
| **Phase 2: Lead Scoring** | Weighted scoring engine + CRM integration | 1 week | Phase 1 complete | Leads auto-populated with scores |
| **Phase 3: Research Agent** | Company research generation | 2 weeks | Phase 2 complete | <60 second research briefs |
| **Phase 4: Outreach Generation** | Personalized message sequences | 1 week | Phase 3 complete | 10 templates, A/B testing ready |
| **Phase 5: Dashboard** | Conversion funnel, analytics | 2 weeks | Phases 1-4 complete | Real-time metrics visible |
| **Phase 6: Automation** | Full pipeline automation, LinkedIn sync | 2 weeks | Phase 5 complete | Zero manual intervention for standard flow |

**Total Timeline**: 11 weeks to full automation

---

## 8. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **LinkedIn blocks scraping** | High | High | Use official Sales Navigator API where possible; rotate IPs; respectful rate limits |
| **Low signal quality** | Medium | Medium | A/B test keyword sets; human validation sample; feedback loop |
| **CRM integration complexity** | Medium | Medium | Start with Twenty's standard schema; custom fields later |
| **AI hallucination in research** | Medium | High | Require source URLs; confidence thresholds; human review for high-value |
| **WhatsApp template rejection** | Medium | Medium | Pre-approved templates; avoid sales language in first touch |
| **Founder bandwidth** | High | High | Hire SDR by Month 2; automate manual review tasks |

---

## 9. Out of Scope (V1)

- **Multi-country expansion**: Nigeria only for MVP
- **Inbound lead capture**: Website forms, chatbots (separate project)
- **Sales call recording/analysis**: Future integration with Gong/Chorus
- **Proposal generation**: Manual for now, automate in V2
- **Competitor win/loss tracking**: Manual logging, automate later
- **Integration with Toomti product**: No auto-demo booking or device assignment

---

## 10. Open Questions

- [ ] **LinkedIn API access**: Do we need Sales Navigator Team license for API, or scraping-only approach?
- [ ] **Clay pricing**: Confirm Clay credits sufficient for 1,000 enrichments/month
- [ ] **WhatsApp Business verification**: Timeline for Meta Business verification?
- [ ] **Twenty CRM hosting**: Self-host on Railway or use Twenty Cloud?
- [ ] **SDR hire timing**: Month 2 or wait for proven pipeline?

---

## Appendix

### Glossary

| Term | Definition |
|------|------------|
| **Digital Exhaust** | Observable data signals (job posts, tech footprints, news) indicating operational distress |
| **Distress Score** | 0-100 weighted score indicating likelihood a company needs Toomti |
| **Waterfall Enrichment** | Sequential data lookup across multiple providers until data found |
| **SDR** | Sales Development Representative - focuses on outreach and qualification |
| **ACV** | Annual Contract Value - yearly revenue per customer |
| **ICP** | Ideal Customer Profile - detailed description of target buyer |

### References

- [Digital Exhaust Research Document](./research/digital-exhaust-distress.md)
- [Toomti B2B Fleet ICPs 2025](./research/Toomti_B2B_Fleet_ICPs_2025.md)
- [Toomti Brand Strategy](./brand/Toomti_Brand_Strategy.md)
- [Clay Documentation](https://docs.clay.com)
- [Twenty CRM API](https://twenty.com/developers/rest-api)
- [Vercel AI SDK](https://sdk.vercel.ai/docs)

### Distress Score Algorithm Reference

```
Base Score Components:
- FUEL_DIVERSION_SIGNAL: +100 (immediate financial pain)
- WAYBILL_RECONCILIATION_MANUAL: +90 (systemic admin failure)
- EXCEL_DEPENDENCY_FLEET: +80 (data siloing)
- SECURITY_ESCORT_MENTION: +75 (high-value assets)
- LEGACY_TECH_TRAMIGO: +60 (obsolete systems)
- SPARE_PARTS_SOURCING: +50 (reactive maintenance)

Sector Multipliers:
- Oil & Gas Downstream: 1.2x
- Construction Equipment: 1.1x
- Cold Chain/FMCG: 1.1x

Company Size Multipliers:
- 50+ vehicles: 1.2x
- 20-49 vehicles: 1.0x
- <20 vehicles: 0.7x (below ICP threshold)
```

---

*Document Generated: 2025-12-30*  
*Next Review: 2025-01-13*



THIS IS THE RESEARCH I DID ON GEMINI
Here is the comprehensive list of your Tech Stack based on our conversation, categorized by function (Sales Engine vs. Product Engine).

1. The GTM Engine (Sales & Lead Gen)
This is your "AI SDR" factory designed to find, research, and pitch leads automatically.

Lead Source: LinkedIn Sales Navigator (The raw database of people).

Enrichment & Orchestration: Clay (The workflow tool to combine data sources).

Web Scraping: Crawl4AI (Open Source Python library to turn websites into Markdown).

Intelligence & Analysis: Vercel AI SDK + OpenRouter (Accessing models like Claude 3.5 Sonnet or DeepSeek to analyze leads).

CRM: Twenty CRM (Open Source CRM to store qualified leads).

Orchestrator: Node.js Script (Your custom code that ties Crawl4AI, AI SDK, and Twenty CRM together).

2. The Product Engine 
This is the stack for building your client-facing applications .

Frontend: React, TypeScript, TailwindCSS, Next.js (Implied for best use of Vercel AI SDK).

Backend: Node.js, Express.

Database: Postgres, TypeORM.

AI User Interface: CopilotKit (specifically using the ag-ui standard for "Generative UI" components).

AI Integration: Vercel AI SDK (Standardized API for connecting LLMs to your frontend).

3. Key Libraries & Utilities
Validation: zod (For enforcing strict JSON output from the AI).

API Requests: axios (For talking to Twenty CRM and other APIs).

Environment: dotenv (For managing API keys securely).

Would you like me to generate a package.json file that includes all these dependencies so you can install them in one go?