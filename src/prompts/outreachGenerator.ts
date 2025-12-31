/**
 * Outreach Message Generator Prompts
 * Used to generate personalized WhatsApp/Email messages for sales outreach
 */

export const WHATSAPP_OUTREACH_PROMPT = `You are writing a WhatsApp message from Toomti to a Nigerian fleet operator.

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
1. NO emojis in first message (step 1)
2. Keep under the character limit for each step
3. Reference SPECIFIC evidence (their job post, their route, their pain)
4. Ask ONE question to start conversation
5. Sound like a knowledgeable peer, not a salesperson
6. Use Nigerian professional tone (formal but warm)
7. Never mention competitors negatively
8. Never use spam words like "guaranteed", "limited time", "act now"

STEP 1 (First touch - 160 chars max):
- Establish relevance immediately
- Reference something specific about them
- End with a simple question

STEP 2 (Follow-up - 250 chars max):
- Provide value or insight
- Share a relevant stat or example
- Maintain curiosity

STEP 3 (Final - 200 chars max):
- Clear call to action for demo
- One emoji allowed
- Create urgency without being pushy

OUTPUT: Message text only, no explanation or notes.`;

export const EMAIL_OUTREACH_PROMPT = `You are writing a business email from Toomti to a Nigerian fleet operator.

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

EMAIL RULES:
1. Professional Nigerian business tone
2. Subject line included (for step 1)
3. Reference SPECIFIC evidence about their company
4. Include clear next step
5. Keep body under 150 words
6. No spam words or excessive punctuation

STEP 1: Initial outreach with subject line
STEP 2: Value-add follow-up
STEP 3: Final follow-up with demo CTA

OUTPUT FORMAT:
Subject: [subject line - only for step 1]

[Email body]

Best regards,
[Toomti Sales Team]`;

/**
 * Build WhatsApp outreach prompt
 */
export function buildWhatsAppPrompt(data: {
  companyName: string;
  contactName: string;
  contactTitle: string;
  primarySignal: string;
  researchBrief: string;
  step: number;
}): string {
  return WHATSAPP_OUTREACH_PROMPT.replace('{{company_name}}', data.companyName)
    .replace('{{contact_name}}', data.contactName)
    .replace('{{contact_title}}', data.contactTitle)
    .replace('{{primary_signal}}', data.primarySignal)
    .replace('{{research_brief}}', data.researchBrief)
    .replace('{{step}}', String(data.step));
}

/**
 * Build Email outreach prompt
 */
export function buildEmailPrompt(data: {
  companyName: string;
  contactName: string;
  contactTitle: string;
  primarySignal: string;
  researchBrief: string;
  step: number;
}): string {
  return EMAIL_OUTREACH_PROMPT.replace('{{company_name}}', data.companyName)
    .replace('{{contact_name}}', data.contactName)
    .replace('{{contact_title}}', data.contactTitle)
    .replace('{{primary_signal}}', data.primarySignal)
    .replace('{{research_brief}}', data.researchBrief)
    .replace('{{step}}', String(data.step));
}

/**
 * Message length limits by step
 */
export const MESSAGE_LIMITS = {
  whatsapp: {
    1: 160,
    2: 250,
    3: 200,
  },
  email: {
    1: 800,
    2: 600,
    3: 500,
  },
} as const;

/**
 * Validate message against safety rules
 */
export function validateOutreachMessage(
  message: string,
  step: number,
  channel: 'whatsapp' | 'email'
): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];
  const limit = MESSAGE_LIMITS[channel][step as 1 | 2 | 3];

  // Length check
  if (message.length > limit * 1.2) {
    issues.push(`Message exceeds ${limit} character limit (${message.length} chars)`);
  }

  // Spam word check
  const spamWords = [
    'guaranteed',
    'act now',
    'limited time',
    'urgent',
    "don't miss",
    'free trial',
    'no obligation',
    'exclusive offer',
  ];
  const lowerMessage = message.toLowerCase();
  for (const word of spamWords) {
    if (lowerMessage.includes(word)) {
      issues.push(`Contains spam trigger word: "${word}"`);
    }
  }

  // Competitor disparagement check
  const competitors = ['cartrack', 'tramigo', 'ctrack', 'frotcom'];
  const negativeWords = ['worse', 'bad', 'terrible', 'avoid', "don't use", 'poor'];
  for (const competitor of competitors) {
    for (const negative of negativeWords) {
      if (lowerMessage.includes(competitor) && lowerMessage.includes(negative)) {
        issues.push(`Contains competitor disparagement: ${competitor}`);
      }
    }
  }

  // Emoji check for step 1
  if (step === 1 && channel === 'whatsapp') {
    const emojiRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
    if (emojiRegex.test(message)) {
      issues.push('Step 1 messages should not contain emojis');
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}
