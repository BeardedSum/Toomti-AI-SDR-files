import { SignalCategory, SignalSourceType, JobBoardSource } from '../../src/types/signals';
import { RecommendationType, CompanySector } from '../../src/types/leads';
import { OutreachChannel } from '../../src/types/ai';

/**
 * Test fixtures for Toomti AI SDR
 */

// Sample company IDs
export const TEST_COMPANY_IDS = {
  highPriority: 'c1000000-0000-0000-0000-000000000001',
  mediumPriority: 'c2000000-0000-0000-0000-000000000002',
  lowPriority: 'c3000000-0000-0000-0000-000000000003',
};

// Sample job posts for classification testing
export const sampleJobPosts = {
  fleetRelated: {
    title: 'Fleet Operations Manager',
    company: 'ABC Haulage Nigeria Ltd',
    description: `
      We are seeking an experienced Fleet Operations Manager to join our growing logistics company.

      Requirements:
      - Must be proficient in Microsoft Excel for daily reporting
      - Experience with waybill reconciliation and logbook management
      - Knowledge of fuel audit procedures
      - Ability to investigate short landing incidents
      - Experience with Tramigo tracking systems is a plus
      - Must coordinate with VIO for vehicle documentation

      Responsibilities:
      - Daily fleet status reporting
      - Fuel consumption analysis
      - Driver performance monitoring
      - Breakdown recovery coordination
      - Spare parts inventory management
    `,
    sourceUrl: 'https://jobberman.com/job/123',
    source: JobBoardSource.JOBBERMAN,
  },
  notFleetRelated: {
    title: 'Marketing Coordinator',
    company: 'Digital Agency NG',
    description: `
      We need a Marketing Coordinator to manage our social media campaigns.

      Requirements:
      - Experience with Facebook, Instagram marketing
      - Content creation skills
      - Analytics and reporting
    `,
    sourceUrl: 'https://jobberman.com/job/456',
    source: JobBoardSource.JOBBERMAN,
  },
  oilAndGas: {
    title: 'Transport Security Officer',
    company: 'Delta Oil Transport',
    description: `
      Oil & Gas logistics company requires Security Officer for product diversion prevention
      and gantry operations. Must handle VIO liaison and FRSC compliance.
      Experience with tanker fleet operations required.
    `,
    sourceUrl: 'https://myjobmag.com/job/789',
    source: JobBoardSource.MYJOBMAG,
  },
};

// Sample classification results
export const sampleClassificationResults = {
  highDistress: {
    is_fleet_related: true,
    company_name: 'ABC Haulage Nigeria Ltd',
    distress_scores: {
      manual_admin: 85,
      theft_fraud: 90,
      reactive_maintenance: 70,
      legacy_tech: 65,
      regulatory_friction: 60,
    },
    total_score: 82,
    primary_signal: 'THEFT_FRAUD',
    evidence: [
      'Must be proficient in Excel for daily reporting',
      'Fuel audit procedures required',
      'Short landing investigation experience',
    ],
    confidence: 88,
  },
  lowDistress: {
    is_fleet_related: true,
    company_name: 'XYZ Logistics',
    distress_scores: {
      manual_admin: 30,
      theft_fraud: 20,
      reactive_maintenance: 25,
      legacy_tech: 15,
      regulatory_friction: 20,
    },
    total_score: 25,
    primary_signal: 'MANUAL_ADMIN',
    evidence: ['Basic reporting requirements'],
    confidence: 75,
  },
  notFleet: {
    is_fleet_related: false,
    company_name: 'Digital Agency NG',
    distress_scores: {
      manual_admin: 0,
      theft_fraud: 0,
      reactive_maintenance: 0,
      legacy_tech: 0,
      regulatory_friction: 0,
    },
    total_score: 0,
    primary_signal: 'NONE',
    evidence: [],
    confidence: 95,
  },
};

// Sample distress signals
export const sampleDistressSignals = [
  {
    twentyCompanyId: TEST_COMPANY_IDS.highPriority,
    signalType: SignalSourceType.JOB_POST,
    signalCategory: SignalCategory.MANUAL_ADMIN,
    sourceUrl: 'https://jobberman.com/job/123',
    rawContent: 'Must be proficient in Excel for daily reporting',
    extractedEvidence: ['Excel reporting', 'Manual data entry'],
    signalScore: 85,
    processed: true,
  },
  {
    twentyCompanyId: TEST_COMPANY_IDS.highPriority,
    signalType: SignalSourceType.JOB_POST,
    signalCategory: SignalCategory.THEFT_FRAUD,
    sourceUrl: 'https://jobberman.com/job/123',
    rawContent: 'Fuel audit and short landing investigation',
    extractedEvidence: ['Fuel audit', 'Short landing'],
    signalScore: 90,
    processed: true,
  },
  {
    twentyCompanyId: TEST_COMPANY_IDS.mediumPriority,
    signalType: SignalSourceType.JOB_POST,
    signalCategory: SignalCategory.REACTIVE_MAINTENANCE,
    sourceUrl: 'https://myjobmag.com/job/456',
    rawContent: 'Breakdown recovery coordination required',
    extractedEvidence: ['Breakdown recovery', 'Reactive maintenance'],
    signalScore: 70,
    processed: true,
  },
];

// Sample lead scores
export const sampleLeadScores = {
  highPriority: {
    twentyCompanyId: TEST_COMPANY_IDS.highPriority,
    totalScore: 85,
    scoreComponents: {
      manualAdmin: 85,
      theftFraud: 90,
      reactiveMaintenance: 70,
      legacyTech: 65,
      regulatoryFriction: 60,
    },
    sectorMultiplier: 1.2,
    sizeMultiplier: 1.0,
    recommendation: RecommendationType.HIGH_PRIORITY,
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  },
  mediumPriority: {
    twentyCompanyId: TEST_COMPANY_IDS.mediumPriority,
    totalScore: 55,
    scoreComponents: {
      manualAdmin: 50,
      theftFraud: 40,
      reactiveMaintenance: 70,
      legacyTech: 45,
      regulatoryFriction: 50,
    },
    sectorMultiplier: 1.0,
    sizeMultiplier: 1.0,
    recommendation: RecommendationType.MEDIUM,
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  },
};

// Sample company research
export const sampleCompanyResearch = {
  twentyCompanyId: TEST_COMPANY_IDS.highPriority,
  researchBrief: `
    ABC Haulage Nigeria Ltd is a mid-sized logistics company based in Lagos,
    operating a fleet of 50+ vehicles primarily serving the FMCG sector.
    They are currently experiencing operational challenges around fuel management
    and driver accountability.
  `,
  decisionMakers: [
    { name: 'Chukwu Emeka', title: 'Fleet Manager', linkedinUrl: '' },
    { name: 'Adebayo Ojo', title: 'Operations Director', linkedinUrl: '' },
  ],
  techStackDetected: 'Tramigo GPS, Excel-based reporting, WhatsApp for driver communication',
  pitchAngle: 'Reduce fuel theft by 30% with real-time monitoring and automated reconciliation',
  conversationStarters: [
    'I noticed you are hiring for fuel audit expertise - a common challenge we solve',
    'Many Lagos-based haulers have reduced fuel losses by 30% with automated monitoring',
  ],
  sources: ['https://jobberman.com/job/123'],
  modelUsed: 'claude-3-5-sonnet-20241022',
  tokensUsed: 1500,
};

// Sample outreach messages
export const sampleOutreachMessages = {
  whatsappStep1: {
    companyId: TEST_COMPANY_IDS.highPriority,
    companyName: 'ABC Haulage Nigeria Ltd',
    contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
    channel: OutreachChannel.WHATSAPP,
    step: 1,
    messageContent: `Good morning Chukwu! I saw ABC Haulage is expanding - impressive growth. Many fleet managers I talk to mention fuel reconciliation as a headache. Is that something on your radar?`,
  },
  emailStep1: {
    companyId: TEST_COMPANY_IDS.highPriority,
    companyName: 'ABC Haulage Nigeria Ltd',
    contact: { name: 'Adebayo Ojo', title: 'Operations Director' },
    channel: OutreachChannel.EMAIL,
    step: 1,
    subject: 'Fleet efficiency for ABC Haulage',
    messageContent: `Hi Adebayo,\n\nI noticed ABC Haulage is hiring for fleet operations roles. Many operations directors I speak with are looking to reduce time spent on manual reporting.\n\nWould you be open to a brief chat about how other Lagos haulers are automating their fleet oversight?\n\nBest regards`,
  },
};

// Mock AI responses
export const mockAIResponses = {
  classification: sampleClassificationResults.highDistress,
  research: {
    researchBrief: sampleCompanyResearch.researchBrief,
    decisionMakers: sampleCompanyResearch.decisionMakers,
    techStackDetected: sampleCompanyResearch.techStackDetected,
    pitchAngle: sampleCompanyResearch.pitchAngle,
    conversationStarters: sampleCompanyResearch.conversationStarters,
  },
  outreach: {
    message: sampleOutreachMessages.whatsappStep1.messageContent,
    suggestedSendTime: 'Tuesday 10:00 AM',
    personalizationUsed: {
      companyName: true,
      contactName: true,
      painPoint: true,
      industry: true,
    },
  },
};

// Helper to create mock request/response
export function createMockRequest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    ...overrides,
  };
}

export function createMockResponse(): {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
} {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
  return res;
}

// Import vi for mock creation
import { vi } from 'vitest';
