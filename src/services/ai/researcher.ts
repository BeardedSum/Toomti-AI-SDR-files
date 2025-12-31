import { generateText } from 'ai';
import { modelSelector } from './modelSelector';
import { safetyLayer } from './safetyLayer';
import { webScraper } from '../scrapers/webscraper';
import { cache } from '@/config/redis';
import { logger, logAIRequest } from '@/utils/logger';
import { AIError } from '@/utils/errors';
import { AITaskType, AIModel } from '@/types/ai';
import { CompanyResearch, DecisionMaker, GenerateResearchRequest } from '@/types/leads';
import { buildResearchPrompt, parseResearchOutput } from '@/prompts/companyResearch';
import { CACHE_TTL, CACHE_KEYS } from '@/utils/constants';
import { generateId } from '@/utils';

/**
 * Company research generation service
 * Uses AI to generate intelligence briefs for sales outreach
 */
export class ResearcherService {
  private static instance: ResearcherService;

  private constructor() {}

  static getInstance(): ResearcherService {
    if (!ResearcherService.instance) {
      ResearcherService.instance = new ResearcherService();
    }
    return ResearcherService.instance;
  }

  /**
   * Generate research for a company
   */
  async generateResearch(request: GenerateResearchRequest): Promise<CompanyResearch> {
    const startTime = Date.now();
    const config = modelSelector.getConfig(AITaskType.RESEARCH);
    const cacheKey = `${CACHE_KEYS.RESEARCH}${request.companyId}`;

    logger.info(
      { companyId: request.companyId, companyName: request.companyName },
      'Generating company research'
    );

    // Check cache first
    const cached = await cache.get<CompanyResearch>(cacheKey);
    if (cached) {
      logger.info({ companyId: request.companyId }, 'Returning cached research');
      return cached;
    }

    try {
      // Scrape website content if URL provided
      let websiteContent = '';
      if (request.website) {
        try {
          websiteContent = await webScraper.scrapeToMarkdown(request.website);
          // Truncate to avoid token limits
          if (websiteContent.length > 5000) {
            websiteContent = websiteContent.substring(0, 5000) + '...';
          }
        } catch (error) {
          logger.warn(
            { website: request.website },
            'Failed to scrape website, continuing without'
          );
        }
      }

      const prompt = buildResearchPrompt({
        companyName: request.companyName,
        websiteUrl: request.website || '',
        distressSignals: request.knownSignals || [],
        websiteContent,
      });

      const model = modelSelector.getResearchModel();

      const { text, usage } = await generateText({
        model,
        prompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

      // Parse the structured output
      const parsed = parseResearchOutput(text);

      const latencyMs = Date.now() - startTime;

      logAIRequest(AITaskType.RESEARCH, AIModel.CLAUDE_35_SONNET, {
        inputTokens: usage?.promptTokens || 0,
        outputTokens: usage?.completionTokens || 0,
        latencyMs,
        success: true,
      });

      // Build research object
      const research: CompanyResearch = {
        id: generateId(),
        twentyCompanyId: request.companyId,
        researchBrief: parsed.overview,
        decisionMakers: parsed.decisionMakers,
        techStackDetected: parsed.techStack,
        pitchAngle: parsed.pitchAngle,
        conversationStarters: parsed.conversationStarters,
        sources: request.website ? [request.website] : [],
        generatedAt: new Date(),
        modelUsed: AIModel.CLAUDE_35_SONNET,
        tokensUsed: (usage?.totalTokens || 0),
      };

      // Cache the result
      await cache.set(cacheKey, research, CACHE_TTL.COMPANY_RESEARCH);

      logger.info(
        {
          companyId: request.companyId,
          tokensUsed: research.tokensUsed,
          latencyMs,
        },
        'Research generation completed'
      );

      return research;
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown error';

      logAIRequest(AITaskType.RESEARCH, AIModel.CLAUDE_35_SONNET, {
        inputTokens: 0,
        outputTokens: 0,
        latencyMs,
        success: false,
        error: message,
      });

      logger.error(
        { companyId: request.companyId, error: message },
        'Research generation failed'
      );

      throw new AIError(`Failed to generate research: ${message}`);
    }
  }

  /**
   * Refresh research for a company (bypass cache)
   */
  async refreshResearch(request: GenerateResearchRequest): Promise<CompanyResearch> {
    const cacheKey = `${CACHE_KEYS.RESEARCH}${request.companyId}`;
    await cache.del(cacheKey);
    return this.generateResearch(request);
  }

  /**
   * Get cached research if available
   */
  async getCachedResearch(companyId: string): Promise<CompanyResearch | null> {
    const cacheKey = `${CACHE_KEYS.RESEARCH}${companyId}`;
    return cache.get<CompanyResearch>(cacheKey);
  }

  /**
   * Extract decision makers from research text
   * (Additional extraction if main parsing fails)
   */
  extractDecisionMakers(text: string): DecisionMaker[] {
    const decisionMakers: DecisionMaker[] = [];

    // Common Nigerian business titles
    const titlePatterns = [
      /(?:MD|Managing Director)[:\s]+([A-Za-z\s]+)/gi,
      /(?:CEO|Chief Executive)[:\s]+([A-Za-z\s]+)/gi,
      /(?:Fleet Manager|Operations Manager|Transport Manager)[:\s]+([A-Za-z\s]+)/gi,
      /([A-Za-z\s]+)(?:\s*[-,]\s*)(MD|CEO|Fleet Manager|Operations Manager)/gi,
    ];

    for (const pattern of titlePatterns) {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        const name = match[1]?.trim();
        const title = match[2]?.trim() || 'Unknown';
        if (name && name.length > 2 && name.length < 50) {
          decisionMakers.push({ name, title });
        }
      }
    }

    // Deduplicate
    const unique = decisionMakers.filter(
      (dm, index, self) =>
        index === self.findIndex((d) => d.name.toLowerCase() === dm.name.toLowerCase())
    );

    return unique.slice(0, 5); // Max 5 decision makers
  }
}

export const researcherService = ResearcherService.getInstance();
export default researcherService;
