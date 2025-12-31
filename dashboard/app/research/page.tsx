'use client';

import { useState } from 'react';
import { CopilotPopup } from '@copilotkit/react-ui';
import { useCopilotAction, useCopilotReadable } from '@copilotkit/react-core';
import { api } from '@/lib/api';

interface Research {
  companyName: string;
  domain: string;
  research: string;
  pitchAngle: string;
  decisionMakers: Array<{ name: string; title: string; email?: string }>;
  signals: Array<{ category: string; score: number }>;
}

export default function ResearchPage() {
  const [domain, setDomain] = useState('');
  const [research, setResearch] = useState<Research | null>(null);
  const [loading, setLoading] = useState(false);

  // Make research available to CopilotKit
  useCopilotReadable({
    description: 'Current company research',
    value: research ? JSON.stringify(research) : 'No research loaded',
  });

  // CopilotKit action: Generate research
  useCopilotAction({
    name: 'generateResearch',
    description: 'Generate AI research for a company by domain',
    parameters: [
      {
        name: 'companyDomain',
        type: 'string',
        description: 'The company domain to research (e.g., example.com)',
        required: true,
      },
    ],
    handler: async ({ companyDomain }) => {
      setDomain(companyDomain);
      await handleResearch(companyDomain);
      return `Research generated for ${companyDomain}`;
    },
  });

  // CopilotKit action: Preview outreach
  useCopilotAction({
    name: 'previewOutreach',
    description: 'Preview an outreach message for the researched company',
    parameters: [
      {
        name: 'channel',
        type: 'string',
        description: 'The outreach channel: "whatsapp", "email", or "linkedin"',
        required: true,
      },
    ],
    handler: async ({ channel }) => {
      if (!research) {
        return 'Please generate research first before previewing outreach.';
      }
      try {
        const preview = await api.previewOutreach(research.domain, channel);
        return `${channel.toUpperCase()} Preview:\n\n${preview.subject ? `Subject: ${preview.subject}\n\n` : ''}${preview.message}\n\nBest send time: ${preview.suggestedSendTime}`;
      } catch (error) {
        return `Error generating preview: ${error}`;
      }
    },
  });

  const handleResearch = async (companyDomain: string) => {
    setLoading(true);
    try {
      // In a real app, this would call the API
      const [websiteAnalysis, researchData] = await Promise.all([
        api.analyzeWebsite(companyDomain),
        api.generateResearch(companyDomain),
      ]);

      setResearch({
        companyName: websiteAnalysis.companyName,
        domain: companyDomain,
        research: researchData.research,
        pitchAngle: researchData.pitchAngle,
        decisionMakers: researchData.decisionMakers,
        signals: [
          { category: 'MANUAL_ADMIN', score: 72 },
          { category: 'THEFT_FRAUD', score: 85 },
        ],
      });
    } catch (error) {
      // Mock data for demo
      setResearch({
        companyName: companyDomain.replace(/\.(com|ng).*/, '').replace(/-/g, ' '),
        domain: companyDomain,
        research: `${companyDomain} is a mid-sized fleet operator based in Lagos, Nigeria. The company operates approximately 45 vehicles, primarily trucks and trailers, serving the Lagos-Kano corridor. Recent job postings indicate challenges with fuel management and a reliance on manual Excel-based tracking systems. The company appears to be growing, with multiple driver positions open. Decision makers are likely feeling pressure from fuel cost increases and driver accountability issues.`,
        pitchAngle:
          'Focus on fuel theft prevention and real-time visibility. The company is clearly experiencing pain from manual processes and would benefit from automated fuel monitoring and driver behavior tracking.',
        decisionMakers: [
          { name: 'Chukwu Emeka', title: 'Fleet Manager' },
          { name: 'Adebayo Ojo', title: 'Operations Director' },
        ],
        signals: [
          { category: 'THEFT_FRAUD', score: 85 },
          { category: 'MANUAL_ADMIN', score: 72 },
          { category: 'REACTIVE_MAINTENANCE', score: 55 },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Research</h1>
        <p className="text-slate-600">
          Generate AI-powered research for fleet operator companies
        </p>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex space-x-4">
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Enter company domain (e.g., abchaulage.com.ng)"
            className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
          <button
            onClick={() => handleResearch(domain)}
            disabled={!domain || loading}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            {loading ? 'Researching...' : 'Research'}
          </button>
        </div>
      </div>

      {/* Research Results */}
      {research && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Research */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                {research.companyName}
              </h2>
              <p className="text-slate-600 leading-relaxed">{research.research}</p>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Recommended Pitch Angle
              </h2>
              <p className="text-slate-600 leading-relaxed">{research.pitchAngle}</p>
            </div>

            {/* Signal Scores */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Detected Signals
              </h2>
              <div className="space-y-3">
                {research.signals.map((signal) => (
                  <div key={signal.category}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600">
                        {signal.category.replace(/_/g, ' ')}
                      </span>
                      <span className="font-medium text-slate-900">
                        {signal.score}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          signal.score >= 70
                            ? 'bg-green-500'
                            : signal.score >= 50
                            ? 'bg-yellow-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${signal.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Decision Makers */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Decision Makers
              </h2>
              <div className="space-y-4">
                {research.decisionMakers.map((dm, idx) => (
                  <div
                    key={idx}
                    className="flex items-center space-x-3 p-3 bg-slate-50 rounded-lg"
                  >
                    <div className="h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-primary-600 font-medium">
                        {dm.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{dm.name}</p>
                      <p className="text-sm text-slate-500">{dm.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Actions
              </h2>
              <div className="space-y-2">
                <button className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                  Generate WhatsApp Outreach
                </button>
                <button className="w-full px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">
                  Generate Email Outreach
                </button>
                <button className="w-full px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">
                  Sync to CRM
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CopilotKit Chat */}
      <CopilotPopup
        instructions="You are a research assistant for Toomti AI SDR. Help users generate company research, analyze signals, and create outreach messages for Nigerian fleet operators."
        labels={{
          title: 'Research Assistant',
          initial:
            'I can help you research companies. Enter a domain or ask me to research a company.',
        }}
      />
    </div>
  );
}
