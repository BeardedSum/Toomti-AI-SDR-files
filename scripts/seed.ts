import 'dotenv/config';
import { initializeDatabase, closeDatabase, getRepository } from '../src/config/database';
import { DistressSignal } from '../src/models/DistressSignal';
import { LeadScore } from '../src/models/LeadScore';
import { JobPostScrape } from '../src/models/JobPostScrape';
import { SignalSourceType, SignalCategory, JobBoardSource } from '../src/types/signals';
import { RecommendationType } from '../src/types/leads';
import { logger } from '../src/utils/logger';

/**
 * Sample data for seeding
 */
const sampleCompanies = [
  {
    id: 'c1000000-0000-0000-0000-000000000001',
    name: 'ABC Haulage Nigeria Ltd',
    signals: [
      {
        category: SignalCategory.MANUAL_ADMIN,
        score: 85,
        evidence: ['Must be proficient in Excel', 'Daily report preparation'],
      },
      {
        category: SignalCategory.THEFT_FRAUD,
        score: 90,
        evidence: ['Fuel audit experience required', 'Short landing investigation'],
      },
    ],
    score: 82,
  },
  {
    id: 'c2000000-0000-0000-0000-000000000002',
    name: 'XYZ Logistics Solutions',
    signals: [
      {
        category: SignalCategory.REACTIVE_MAINTENANCE,
        score: 70,
        evidence: ['Breakdown recovery coordination', 'Spare parts sourcing'],
      },
      {
        category: SignalCategory.LEGACY_TECH,
        score: 65,
        evidence: ['Tramigo tracking experience', 'SMS-based reporting'],
      },
    ],
    score: 68,
  },
  {
    id: 'c3000000-0000-0000-0000-000000000003',
    name: 'Delta Oil Transport',
    signals: [
      {
        category: SignalCategory.THEFT_FRAUD,
        score: 95,
        evidence: ['Product diversion prevention', 'Gantry operations audit'],
      },
      {
        category: SignalCategory.REGULATORY_FRICTION,
        score: 80,
        evidence: ['VIO liaison duties', 'FRSC compliance management'],
      },
    ],
    score: 88,
  },
];

const sampleJobPosts = [
  {
    source: JobBoardSource.JOBBERMAN,
    title: 'Fleet Operations Manager',
    company: 'ABC Haulage Nigeria Ltd',
    description:
      'We are looking for a Fleet Operations Manager with Excel proficiency. Must prepare daily reports and manage waybill reconciliation. Experience with fuel audit and short landing investigation required.',
    isFleetRelated: true,
    relevanceScore: 85,
  },
  {
    source: JobBoardSource.MYJOBMAG,
    title: 'Transport Coordinator',
    company: 'XYZ Logistics Solutions',
    description:
      'Seeking experienced Transport Coordinator. Responsibilities include breakdown recovery coordination, spare parts sourcing, and working with Tramigo tracking systems.',
    isFleetRelated: true,
    relevanceScore: 70,
  },
  {
    source: JobBoardSource.JOBBERMAN,
    title: 'Logistics Security Officer',
    company: 'Delta Oil Transport',
    description:
      'Oil & Gas logistics company requires Security Officer for product diversion prevention and gantry operations. Must handle VIO liaison and FRSC compliance.',
    isFleetRelated: true,
    relevanceScore: 88,
  },
];

/**
 * Seed the database with sample data
 */
async function seed(): Promise<void> {
  logger.info('Starting database seed...');

  await initializeDatabase();

  const signalRepo = getRepository(DistressSignal);
  const scoreRepo = getRepository(LeadScore);
  const jobPostRepo = getRepository(JobPostScrape);

  try {
    // Clear existing data (optional - comment out if you want to keep)
    logger.info('Clearing existing seed data...');
    await signalRepo.delete({});
    await scoreRepo.delete({});
    await jobPostRepo.delete({});

    // Seed signals and scores
    for (const company of sampleCompanies) {
      // Create signals
      for (const signal of company.signals) {
        const signalEntity = signalRepo.create({
          twentyCompanyId: company.id,
          signalType: SignalSourceType.JOB_POST,
          signalCategory: signal.category,
          sourceUrl: `https://example.com/job/${Math.random().toString(36).slice(2)}`,
          rawContent: signal.evidence.join('. '),
          extractedEvidence: signal.evidence,
          signalScore: signal.score,
          processed: true,
        });

        await signalRepo.save(signalEntity);
        logger.info({ company: company.name, category: signal.category }, 'Signal created');
      }

      // Create lead score
      const recommendation =
        company.score >= 70
          ? RecommendationType.HIGH_PRIORITY
          : company.score >= 50
          ? RecommendationType.MEDIUM
          : RecommendationType.LOW;

      const validUntil = new Date();
      validUntil.setDate(validUntil.getDate() + 30);

      const scoreEntity = scoreRepo.create({
        twentyCompanyId: company.id,
        totalScore: company.score,
        scoreComponents: {
          manualAdmin: company.signals.find((s) => s.category === SignalCategory.MANUAL_ADMIN)?.score || 0,
          theftFraud: company.signals.find((s) => s.category === SignalCategory.THEFT_FRAUD)?.score || 0,
          reactiveMaintenance:
            company.signals.find((s) => s.category === SignalCategory.REACTIVE_MAINTENANCE)?.score || 0,
          legacyTech: company.signals.find((s) => s.category === SignalCategory.LEGACY_TECH)?.score || 0,
          regulatoryFriction:
            company.signals.find((s) => s.category === SignalCategory.REGULATORY_FRICTION)?.score || 0,
        },
        sectorMultiplier: 1.0,
        sizeMultiplier: 1.0,
        recommendation,
        validUntil,
      });

      await scoreRepo.save(scoreEntity);
      logger.info({ company: company.name, score: company.score }, 'Lead score created');
    }

    // Seed job posts
    for (const jobPost of sampleJobPosts) {
      const entity = jobPostRepo.create({
        source: jobPost.source,
        sourceUrl: `https://jobberman.com/job/${Math.random().toString(36).slice(2)}`,
        jobTitle: jobPost.title,
        companyName: jobPost.company,
        rawDescription: jobPost.description,
        isFleetRelated: jobPost.isFleetRelated,
        relevanceScore: jobPost.relevanceScore,
        processed: true,
      });

      await jobPostRepo.save(entity);
      logger.info({ title: jobPost.title, company: jobPost.company }, 'Job post created');
    }

    logger.info('Database seed completed successfully');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: message }, 'Database seed failed');
    throw error;
  } finally {
    await closeDatabase();
  }
}

// Run seed
seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
