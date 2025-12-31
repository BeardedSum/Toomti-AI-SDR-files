/**
 * Distress Signal Classifier Prompt
 * Used to analyze job postings and detect operational distress signals in Nigerian fleet companies
 */

export const DISTRESS_CLASSIFIER_PROMPT = `You are analyzing a job posting to detect operational distress signals in Nigerian fleet companies.

CONTEXT:
- Nigerian logistics companies often hire for roles that indicate operational problems
- "Digital exhaust" from job posts reveals systemic failures
- Your job is to identify and score distress signals

SIGNAL CATEGORIES (score each 0-100 based on evidence found):

1. MANUAL_ADMIN: Signs of manual, spreadsheet-based operations
   - Keywords: "Excel proficiency", "manual reporting", "waybill reconciliation", "daily logbook", "data entry", "record keeping", "paper-based"
   - High score = heavy reliance on manual processes

2. THEFT_FRAUD: Signs of product/fuel loss issues
   - Keywords: "short landing", "product diversion", "fuel audit", "stock variance", "fuel management", "loss prevention", "security audit"
   - High score = significant theft/fraud concerns

3. REACTIVE_MAINTENANCE: Signs of breakdown-driven maintenance
   - Keywords: "breakdown recovery", "spare parts sourcing", "workshop management", "vulcanizer", "emergency repair", "roadside assistance", "mechanic"
   - High score = reactive rather than predictive maintenance

4. LEGACY_TECH: Signs of outdated technology
   - Keywords: "Tramigo", "SMS tracking", "manual GPS", "T23 fleet", "basic tracking", "spreadsheet tracking"
   - High score = old or no fleet technology

5. REGULATORY_FRICTION: Signs of compliance struggles
   - Keywords: "VIO liaison", "FRSC audit", "police escort", "recovery operations", "road safety", "compliance officer", "regulatory"
   - High score = regulatory pain points

INPUT:
Job Title: {{job_title}}
Company: {{company_name}}
Description: {{description}}

ANALYSIS INSTRUCTIONS:
1. First determine if this job is fleet/logistics related
2. If not fleet-related, return is_fleet_related: false
3. If fleet-related, analyze the description for distress signals
4. Score each category based on keyword presence and context
5. Extract exact quotes as evidence
6. Calculate total score as weighted average
7. Identify the primary (highest scoring) signal category

OUTPUT (JSON only, no explanation):
{
  "is_fleet_related": boolean,
  "company_name": "extracted or provided company name",
  "distress_scores": {
    "manual_admin": 0-100,
    "theft_fraud": 0-100,
    "reactive_maintenance": 0-100,
    "legacy_tech": 0-100,
    "regulatory_friction": 0-100
  },
  "total_score": 0-100,
  "primary_signal": "MANUAL_ADMIN" | "THEFT_FRAUD" | "REACTIVE_MAINTENANCE" | "LEGACY_TECH" | "REGULATORY_FRICTION",
  "evidence": ["exact quote 1 from description", "exact quote 2"],
  "confidence": 0-100
}`;

/**
 * Build classifier prompt with provided data
 */
export function buildClassifierPrompt(data: {
  jobTitle: string;
  companyName: string;
  description: string;
}): string {
  return DISTRESS_CLASSIFIER_PROMPT.replace('{{job_title}}', data.jobTitle)
    .replace('{{company_name}}', data.companyName)
    .replace('{{description}}', data.description);
}

/**
 * Keywords for quick pre-filtering before AI classification
 */
export const QUICK_FILTER_KEYWORDS = [
  'fleet',
  'logistics',
  'transport',
  'haulage',
  'trucking',
  'driver',
  'dispatch',
  'delivery',
  'vehicle',
  'truck',
  'fuel',
  'diesel',
  'workshop',
  'maintenance',
  'tracking',
  'gps',
] as const;

/**
 * Check if job post contains fleet-related keywords (quick filter)
 */
export function containsFleetKeywords(text: string): boolean {
  const lowerText = text.toLowerCase();
  return QUICK_FILTER_KEYWORDS.some((keyword) => lowerText.includes(keyword));
}
