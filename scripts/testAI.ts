import 'dotenv/config';
import readline from 'readline';
import { classifierService } from '../src/services/ai/classifier';
import { researcherService } from '../src/services/ai/researcher';
import { outreachGeneratorService } from '../src/services/ai/outreachGen';
import { modelSelector } from '../src/services/ai/modelSelector';
import { AITaskType, OutreachChannel } from '../src/types/ai';
import { JobBoardSource } from '../src/types/signals';
import { logger } from '../src/utils/logger';

/**
 * Sample job posts for testing
 */
const sampleJobPosts = [
  {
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
  },
  {
    title: 'Marketing Coordinator',
    company: 'Digital Agency NG',
    description: `
      We need a Marketing Coordinator to manage our social media campaigns.

      Requirements:
      - Experience with Facebook, Instagram marketing
      - Content creation skills
      - Analytics and reporting
    `,
  },
];

/**
 * Interactive AI testing
 */
async function interactiveTest(): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt: string): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };

  console.log('\n=== Toomti AI SDR - AI Testing ===\n');
  console.log('Available tests:');
  console.log('  1. Classify job post');
  console.log('  2. Generate company research');
  console.log('  3. Generate outreach message');
  console.log('  4. Test all with sample data');
  console.log('  5. Check model availability');
  console.log('  0. Exit\n');

  while (true) {
    const choice = await question('\nSelect test (0-5): ');

    switch (choice) {
      case '1':
        await testClassification(question);
        break;
      case '2':
        await testResearch(question);
        break;
      case '3':
        await testOutreach(question);
        break;
      case '4':
        await testAll();
        break;
      case '5':
        checkModelAvailability();
        break;
      case '0':
        console.log('\nGoodbye!');
        rl.close();
        return;
      default:
        console.log('Invalid choice');
    }
  }
}

/**
 * Test job post classification
 */
async function testClassification(
  question: (prompt: string) => Promise<string>
): Promise<void> {
  console.log('\n--- Job Post Classification ---');
  console.log('Sample job posts:');
  sampleJobPosts.forEach((post, i) => {
    console.log(`  ${i + 1}. ${post.title} at ${post.company}`);
  });

  const choice = await question('\nSelect job post (1-2) or enter custom (c): ');

  let jobPost;
  if (choice === 'c') {
    const title = await question('Job title: ');
    const company = await question('Company name: ');
    const description = await question('Description: ');
    jobPost = { title, company, description };
  } else {
    const index = parseInt(choice, 10) - 1;
    if (index < 0 || index >= sampleJobPosts.length) {
      console.log('Invalid selection');
      return;
    }
    jobPost = sampleJobPosts[index];
  }

  console.log('\nClassifying...');
  const startTime = Date.now();

  try {
    const result = await classifierService.classifyJobPost({
      title: jobPost.title,
      company: jobPost.company,
      description: jobPost.description,
      sourceUrl: 'https://test.com/job/123',
      source: JobBoardSource.JOBBERMAN,
    });

    const duration = Date.now() - startTime;

    console.log('\n=== Classification Result ===');
    console.log(`Fleet Related: ${result.is_fleet_related}`);
    console.log(`Company: ${result.company_name}`);
    console.log(`Total Score: ${result.total_score}`);
    console.log(`Primary Signal: ${result.primary_signal}`);
    console.log(`Confidence: ${result.confidence}%`);
    console.log('\nDistress Scores:');
    Object.entries(result.distress_scores).forEach(([key, value]) => {
      console.log(`  ${key}: ${value}`);
    });
    console.log('\nEvidence:');
    result.evidence.forEach((e) => console.log(`  - ${e}`));
    console.log(`\nDuration: ${duration}ms`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.log(`\nError: ${message}`);
  }
}

/**
 * Test research generation
 */
async function testResearch(
  question: (prompt: string) => Promise<string>
): Promise<void> {
  console.log('\n--- Company Research Generation ---');

  const companyName = await question('Company name: ');
  const website = await question('Website (optional): ');
  const signals = await question('Known signals (comma-separated, optional): ');

  const companyId = 'test-' + Date.now();

  console.log('\nGenerating research...');
  const startTime = Date.now();

  try {
    const result = await researcherService.generateResearch({
      companyId,
      companyName,
      website: website || undefined,
      knownSignals: signals ? signals.split(',').map((s) => s.trim()) : undefined,
    });

    const duration = Date.now() - startTime;

    console.log('\n=== Research Result ===');
    console.log(`\nOverview:\n${result.researchBrief}`);
    console.log(`\nTech Stack: ${result.techStackDetected}`);
    console.log(`\nPitch Angle:\n${result.pitchAngle}`);
    console.log('\nConversation Starters:');
    result.conversationStarters.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
    console.log('\nDecision Makers:');
    result.decisionMakers.forEach((dm) => console.log(`  - ${dm.name}, ${dm.title}`));
    console.log(`\nTokens Used: ${result.tokensUsed}`);
    console.log(`Duration: ${duration}ms`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.log(`\nError: ${message}`);
  }
}

/**
 * Test outreach generation
 */
async function testOutreach(
  question: (prompt: string) => Promise<string>
): Promise<void> {
  console.log('\n--- Outreach Message Generation ---');

  const companyName = await question('Company name: ');
  const contactName = await question('Contact name: ');
  const contactTitle = await question('Contact title: ');
  const primarySignal = await question('Primary pain point: ');
  const step = await question('Sequence step (1-3): ');

  const companyId = 'test-' + Date.now();

  console.log('\nGenerating outreach...');
  const startTime = Date.now();

  try {
    const result = await outreachGeneratorService.generateOutreach({
      companyId,
      companyName,
      contact: { name: contactName, title: contactTitle },
      research: {
        id: 'test',
        twentyCompanyId: companyId,
        researchBrief: '',
        decisionMakers: [],
        techStackDetected: 'Unknown',
        pitchAngle: `Reduce operational costs for ${companyName}`,
        conversationStarters: [],
        sources: [],
        generatedAt: new Date(),
        modelUsed: '',
        tokensUsed: 0,
      },
      primarySignal,
      channel: OutreachChannel.WHATSAPP,
      step: parseInt(step, 10) || 1,
    });

    const duration = Date.now() - startTime;

    console.log('\n=== Outreach Result ===');
    console.log(`\nMessage:\n${result.messageContent}`);
    console.log(`\nCharacter count: ${result.messageContent.length}`);
    console.log('\nPersonalization used:');
    Object.entries(result.personalizationUsed).forEach(([k, v]) => {
      console.log(`  ${k}: ${v}`);
    });
    console.log(`\nSuggested send time: ${result.suggestedSendTime}`);
    console.log(`Duration: ${duration}ms`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.log(`\nError: ${message}`);
  }
}

/**
 * Test all AI services with sample data
 */
async function testAll(): Promise<void> {
  console.log('\n--- Running All AI Tests ---\n');

  const jobPost = sampleJobPosts[0];

  // Classification
  console.log('1. Testing Classification...');
  try {
    const classification = await classifierService.classifyJobPost({
      title: jobPost.title,
      company: jobPost.company,
      description: jobPost.description,
      sourceUrl: 'https://test.com/job/123',
      source: JobBoardSource.JOBBERMAN,
    });
    console.log(
      `   Result: Fleet=${classification.is_fleet_related}, Score=${classification.total_score}`
    );
  } catch (error) {
    console.log(`   Error: ${error instanceof Error ? error.message : 'Unknown'}`);
  }

  // Research (only if classification passed)
  console.log('\n2. Testing Research Generation...');
  try {
    const research = await researcherService.generateResearch({
      companyId: 'test-' + Date.now(),
      companyName: jobPost.company,
    });
    console.log(`   Result: Generated ${research.researchBrief.length} chars brief`);
    console.log(`   Tokens used: ${research.tokensUsed}`);
  } catch (error) {
    console.log(`   Error: ${error instanceof Error ? error.message : 'Unknown'}`);
  }

  // Outreach
  console.log('\n3. Testing Outreach Generation...');
  try {
    const outreach = await outreachGeneratorService.generateOutreach({
      companyId: 'test-' + Date.now(),
      companyName: jobPost.company,
      contact: { name: 'Test Contact', title: 'Fleet Manager' },
      research: {
        id: 'test',
        twentyCompanyId: 'test',
        researchBrief: '',
        decisionMakers: [],
        techStackDetected: 'Unknown',
        pitchAngle: 'Reduce costs',
        conversationStarters: [],
        sources: [],
        generatedAt: new Date(),
        modelUsed: '',
        tokensUsed: 0,
      },
      primarySignal: 'Manual admin pain',
      channel: OutreachChannel.WHATSAPP,
      step: 1,
    });
    console.log(`   Result: ${outreach.messageContent.length} chars message`);
  } catch (error) {
    console.log(`   Error: ${error instanceof Error ? error.message : 'Unknown'}`);
  }

  console.log('\n--- All Tests Complete ---\n');
}

/**
 * Check model availability
 */
function checkModelAvailability(): void {
  console.log('\n--- Model Availability ---\n');

  const tasks = [
    AITaskType.CLASSIFY,
    AITaskType.RESEARCH,
    AITaskType.OUTREACH,
    AITaskType.ANALYSIS,
  ];

  tasks.forEach((task) => {
    const available = modelSelector.isModelAvailable(task);
    const config = modelSelector.getConfig(task);
    console.log(
      `${task}: ${available ? '✓' : '✗'} (${config.model} via ${config.provider})`
    );
  });

  console.log('\nEnvironment variables:');
  console.log(`  OPENROUTER_API_KEY: ${process.env.OPENROUTER_API_KEY ? '✓ Set' : '✗ Missing'}`);
  console.log(`  GROQ_API_KEY: ${process.env.GROQ_API_KEY ? '✓ Set' : '✗ Missing'}`);
  console.log(`  TOGETHER_API_KEY: ${process.env.TOGETHER_API_KEY ? '✓ Set' : '✗ Missing'}`);
}

// Run interactive test
interactiveTest().catch((error) => {
  console.error('Test failed:', error);
  process.exit(1);
});
