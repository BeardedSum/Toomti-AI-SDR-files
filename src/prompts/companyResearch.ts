/**
 * Company Research Generator Prompt
 * Used to generate intelligence briefs for sales outreach
 */

export const COMPANY_RESEARCH_PROMPT = `You are a Nigerian fleet industry analyst researching a company for sales outreach.

COMPANY: {{company_name}}
WEBSITE: {{website_url}}
KNOWN DISTRESS SIGNALS:
{{distress_signals}}

ADDITIONAL CONTEXT (if available):
{{website_content}}

RESEARCH OBJECTIVES:
1. Understand the company's fleet operations and scale
2. Identify specific operational pain points
3. Discover decision-makers (Ops Manager, Fleet Manager, MD)
4. Detect current technology stack (if any)
5. Craft a compelling pitch angle for Toomti

TOOMTI VALUE PROPS (for context):
- 98% accuracy in predicting vehicle failures before they happen
- 35% reduction in maintenance costs
- Real-time GPS tracking with theft alerts
- Proven with 500+ vehicles across Nigeria
- Nigerian-built solution that understands local context

OUTPUT STRUCTURE:

## Company Overview
[Size, fleet type (trucks/tankers/equipment), routes/coverage, ownership structure - 2-3 sentences. If unknown, state what can be inferred.]

## Operational Pain Points
[Specific problems evidenced by signals/job posts. Be specific to THIS company, not generic.]
- [Pain point 1 with evidence]
- [Pain point 2 with evidence]
- [Pain point 3 with evidence]

## Current Tech Stack
[Any tracking/telematics systems mentioned, or "No visible digital fleet management detected"]

## Decision Makers
[List names, titles, and LinkedIn URLs if discoverable. Format as:]
- Name, Title - LinkedIn URL (if found)
- If none found: "Decision makers not identified - recommend LinkedIn research"

## Pitch Angle
[One paragraph: How Toomti specifically solves THIS company's problems. Reference their specific pains, not generic benefits. Lead with ROI.]

## Conversation Starters
[Three specific questions to open dialogue - reference their situation specifically]
1. [Question referencing their specific pain point]
2. [Question showing industry knowledge]
3. [ROI-focused question]

IMPORTANT GUIDELINES:
- Use Nigerian business context (NGN currency, local references)
- Respect hierarchy - MD > Director > Manager
- Lead with ROI and cost savings, not technology features
- Reference specific evidence, not generic claims
- If information is not available, say so clearly
- Do not make up facts or decision maker names`;

/**
 * Build company research prompt with provided data
 */
export function buildResearchPrompt(data: {
  companyName: string;
  websiteUrl: string;
  distressSignals: string[];
  websiteContent?: string;
}): string {
  const signalsText =
    data.distressSignals.length > 0
      ? data.distressSignals.map((s) => `- ${s}`).join('\n')
      : 'No specific signals detected yet';

  return COMPANY_RESEARCH_PROMPT.replace('{{company_name}}', data.companyName)
    .replace('{{website_url}}', data.websiteUrl || 'Not available')
    .replace('{{distress_signals}}', signalsText)
    .replace('{{website_content}}', data.websiteContent || 'No website content available');
}

/**
 * Parse research output into structured sections
 */
export function parseResearchOutput(text: string): {
  overview: string;
  painPoints: string[];
  techStack: string;
  decisionMakers: Array<{ name: string; title: string; linkedin?: string }>;
  pitchAngle: string;
  conversationStarters: string[];
} {
  const sections = {
    overview: '',
    painPoints: [] as string[],
    techStack: '',
    decisionMakers: [] as Array<{ name: string; title: string; linkedin?: string }>,
    pitchAngle: '',
    conversationStarters: [] as string[],
  };

  // Extract Company Overview
  const overviewMatch = text.match(
    /## Company Overview\s*\n([\s\S]*?)(?=\n## |\n\n##|$)/i
  );
  if (overviewMatch) {
    sections.overview = overviewMatch[1].trim();
  }

  // Extract Pain Points
  const painPointsMatch = text.match(
    /## Operational Pain Points\s*\n([\s\S]*?)(?=\n## |\n\n##|$)/i
  );
  if (painPointsMatch) {
    const painPointsText = painPointsMatch[1];
    sections.painPoints = painPointsText
      .split('\n')
      .filter((line) => line.trim().startsWith('-'))
      .map((line) => line.replace(/^-\s*/, '').trim());
  }

  // Extract Tech Stack
  const techMatch = text.match(
    /## Current Tech Stack\s*\n([\s\S]*?)(?=\n## |\n\n##|$)/i
  );
  if (techMatch) {
    sections.techStack = techMatch[1].trim();
  }

  // Extract Decision Makers
  const dmMatch = text.match(
    /## Decision Makers\s*\n([\s\S]*?)(?=\n## |\n\n##|$)/i
  );
  if (dmMatch) {
    const dmText = dmMatch[1];
    const dmLines = dmText.split('\n').filter((line) => line.trim().startsWith('-'));
    for (const line of dmLines) {
      const match = line.match(/-\s*([^,]+),\s*([^-]+)(?:-\s*(.+))?/);
      if (match) {
        sections.decisionMakers.push({
          name: match[1].trim(),
          title: match[2].trim(),
          linkedin: match[3]?.trim(),
        });
      }
    }
  }

  // Extract Pitch Angle
  const pitchMatch = text.match(/## Pitch Angle\s*\n([\s\S]*?)(?=\n## |\n\n##|$)/i);
  if (pitchMatch) {
    sections.pitchAngle = pitchMatch[1].trim();
  }

  // Extract Conversation Starters
  const startersMatch = text.match(/## Conversation Starters\s*\n([\s\S]*?)$/i);
  if (startersMatch) {
    const startersText = startersMatch[1];
    sections.conversationStarters = startersText
      .split('\n')
      .filter((line) => /^\d+\./.test(line.trim()))
      .map((line) => line.replace(/^\d+\.\s*/, '').trim());
  }

  return sections;
}
