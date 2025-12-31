'use client';

import { CopilotChat } from '@copilotkit/react-ui';
import { useCopilotAction, useCopilotReadable } from '@copilotkit/react-core';
import { api } from '@/lib/api';

interface AIChatProps {
  context?: Record<string, unknown>;
}

/**
 * AI Chat Component
 *
 * CopilotKit-powered chat interface with custom actions for the Toomti AI SDR.
 */
export function AIChat({ context }: AIChatProps) {
  // Make context available to CopilotKit
  if (context) {
    useCopilotReadable({
      description: 'Current page context',
      value: JSON.stringify(context),
    });
  }

  // Action: Score a lead
  useCopilotAction({
    name: 'scoreLead',
    description: 'Score a company lead based on distress signals',
    parameters: [
      {
        name: 'companyId',
        type: 'string',
        description: 'The company ID or domain to score',
        required: true,
      },
    ],
    handler: async ({ companyId }) => {
      try {
        const result = await api.scoreLead(companyId);
        return `Lead scored successfully!\n\nTotal Score: ${result.totalScore}/100\nPrimary Signal: ${result.primarySignal}\n\nScore Breakdown:\n${Object.entries(result.components)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join('\n')}`;
      } catch (error) {
        return `Error scoring lead: ${error}`;
      }
    },
  });

  // Action: Generate research
  useCopilotAction({
    name: 'generateResearch',
    description: 'Generate AI research for a company',
    parameters: [
      {
        name: 'companyId',
        type: 'string',
        description: 'The company ID or domain to research',
        required: true,
      },
    ],
    handler: async ({ companyId }) => {
      try {
        const result = await api.generateResearch(companyId);
        return `Research Generated:\n\n${result.research}\n\nPitch Angle:\n${result.pitchAngle}\n\nDecision Makers:\n${result.decisionMakers
          .map((dm) => `- ${dm.name} (${dm.title})`)
          .join('\n')}`;
      } catch (error) {
        return `Error generating research: ${error}`;
      }
    },
  });

  // Action: Preview outreach
  useCopilotAction({
    name: 'previewOutreach',
    description: 'Preview an outreach message for a company',
    parameters: [
      {
        name: 'companyId',
        type: 'string',
        description: 'The company ID or domain',
        required: true,
      },
      {
        name: 'channel',
        type: 'string',
        description: 'The outreach channel: whatsapp, email, or linkedin',
        required: true,
      },
    ],
    handler: async ({ companyId, channel }) => {
      try {
        const result = await api.previewOutreach(companyId, channel);
        return `${channel.toUpperCase()} Outreach Preview:\n\n${
          result.subject ? `Subject: ${result.subject}\n\n` : ''
        }${result.message}\n\nSuggested Send Time: ${result.suggestedSendTime}`;
      } catch (error) {
        return `Error previewing outreach: ${error}`;
      }
    },
  });

  // Action: Sync to CRM
  useCopilotAction({
    name: 'syncToCRM',
    description: 'Sync a lead to Twenty CRM',
    parameters: [
      {
        name: 'leadId',
        type: 'string',
        description: 'The lead ID to sync',
        required: true,
      },
    ],
    handler: async ({ leadId }) => {
      try {
        await api.syncToCRM(leadId);
        return `Successfully synced lead ${leadId} to Twenty CRM.`;
      } catch (error) {
        return `Error syncing to CRM: ${error}`;
      }
    },
  });

  // Action: Detect signals
  useCopilotAction({
    name: 'detectSignals',
    description: 'Run signal detection across all sources',
    parameters: [
      {
        name: 'keywords',
        type: 'string',
        description: 'Comma-separated keywords to search for',
        required: false,
      },
    ],
    handler: async ({ keywords }) => {
      try {
        const keywordList = keywords
          ? keywords.split(',').map((k: string) => k.trim())
          : ['fleet', 'logistics', 'haulage'];
        const result = await api.detectSignals(keywordList);
        return `Signal Detection Complete!\n\nFound ${result.signals.length} signals:\n- Job Boards: ${result.sourcesScanned.jobBoards} posts scanned\n- News: ${result.sourcesScanned.news} articles scanned\n- Directories: ${result.sourcesScanned.directories} listings scanned\n\nTop Signals:\n${result.signals
          .slice(0, 5)
          .map((s) => `- ${s.companyName}: ${s.category} (${s.score}/100)`)
          .join('\n')}`;
      } catch (error) {
        return `Error detecting signals: ${error}`;
      }
    },
  });

  // Action: Enrich company
  useCopilotAction({
    name: 'enrichCompany',
    description: 'Enrich company data using Clay API',
    parameters: [
      {
        name: 'domain',
        type: 'string',
        description: 'The company domain to enrich',
        required: true,
      },
    ],
    handler: async ({ domain }) => {
      try {
        const result = await api.enrichCompany(domain);
        return `Company Enriched:\n\nName: ${result.name}\nIndustry: ${result.industry}\nEmployees: ${result.employeeCount}\nLocation: ${result.location}`;
      } catch (error) {
        return `Error enriching company: ${error}`;
      }
    },
  });

  // Action: Analyze website
  useCopilotAction({
    name: 'analyzeWebsite',
    description: 'Analyze a company website for signals',
    parameters: [
      {
        name: 'domain',
        type: 'string',
        description: 'The company domain to analyze',
        required: true,
      },
    ],
    handler: async ({ domain }) => {
      try {
        const result = await api.analyzeWebsite(domain);
        return `Website Analysis for ${result.companyName}:\n\nServices: ${result.services.join(', ')}\nTech Stack: ${result.techStack.map((t) => t.name).join(', ')}\nFleet Size: ${result.fleetSize ? `${result.fleetSize.min}-${result.fleetSize.max} vehicles` : 'Unknown'}\nContacts Found: ${result.contacts.length}`;
      } catch (error) {
        return `Error analyzing website: ${error}`;
      }
    },
  });

  return (
    <CopilotChat
      className="h-[500px]"
      instructions={`You are an AI assistant for the Toomti AI SDR platform - an automated sales development tool for Nigerian fleet operators.

You can help users with:
1. Scoring leads based on distress signals
2. Generating AI research for companies
3. Previewing outreach messages (WhatsApp, Email, LinkedIn)
4. Syncing leads to Twenty CRM
5. Running signal detection across job boards, news, and directories
6. Enriching company data
7. Analyzing company websites

Always be helpful and provide actionable insights. When analyzing fleet operators, focus on:
- Manual admin pain (Excel tracking, paper-based systems)
- Theft/fraud indicators (fuel theft concerns)
- Reactive maintenance issues
- Legacy tech usage (old GPS systems)
- Regulatory friction (FRSC, LASMOTA issues)

The Nigerian fleet market context is important - WhatsApp is the primary B2B channel.`}
      labels={{
        title: 'Toomti AI Assistant',
        initial:
          "Hello! I'm your AI SDR assistant. I can help you score leads, generate research, preview outreach messages, or detect new signals. What would you like to do?",
        placeholder: 'Ask me about leads, signals, or outreach...',
      }}
    />
  );
}
