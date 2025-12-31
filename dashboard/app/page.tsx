'use client';

import { useState, useEffect } from 'react';
import { CopilotPopup } from '@copilotkit/react-ui';
import { useCopilotAction, useCopilotReadable } from '@copilotkit/react-core';
import { ScoreChart } from '@/components/ScoreChart';
import { SignalTimeline } from '@/components/SignalTimeline';
import { LeadTable } from '@/components/LeadTable';
import { api } from '@/lib/api';

// Types
interface DashboardStats {
  totalLeads: number;
  highPriorityLeads: number;
  signalsDetected: number;
  responseRate: number;
}

interface Signal {
  id: string;
  companyName: string;
  category: string;
  score: number;
  detectedAt: string;
  sourceType: string;
}

interface Lead {
  id: string;
  companyName: string;
  score: number;
  primarySignal: string;
  status: string;
  lastActivity: string;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalLeads: 0,
    highPriorityLeads: 0,
    signalsDetected: 0,
    responseRate: 0,
  });
  const [recentSignals, setRecentSignals] = useState<Signal[]>([]);
  const [topLeads, setTopLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  // Make dashboard data available to CopilotKit
  useCopilotReadable({
    description: 'Current dashboard statistics',
    value: JSON.stringify(stats),
  });

  useCopilotReadable({
    description: 'Recent distress signals detected',
    value: JSON.stringify(recentSignals),
  });

  // CopilotKit action: Score a lead
  useCopilotAction({
    name: 'scoreLead',
    description: 'Score a company lead based on distress signals',
    parameters: [
      {
        name: 'companyId',
        type: 'string',
        description: 'The ID of the company to score',
        required: true,
      },
    ],
    handler: async ({ companyId }) => {
      try {
        const result = await api.scoreLead(companyId);
        return `Lead scored successfully. Total score: ${result.totalScore}. Primary signal: ${result.primarySignal}`;
      } catch (error) {
        return `Error scoring lead: ${error}`;
      }
    },
  });

  // CopilotKit action: Run signal detection
  useCopilotAction({
    name: 'detectSignals',
    description: 'Run signal detection across all sources',
    parameters: [
      {
        name: 'keywords',
        type: 'string',
        description: 'Keywords to search for (comma-separated)',
        required: false,
      },
    ],
    handler: async ({ keywords }) => {
      try {
        const keywordList = keywords
          ? keywords.split(',').map((k: string) => k.trim())
          : ['fleet', 'logistics', 'haulage'];
        const result = await api.detectSignals(keywordList);
        return `Detected ${result.signals.length} signals from ${result.sourcesScanned.jobBoards} job posts, ${result.sourcesScanned.news} news articles, and ${result.sourcesScanned.directories} directory listings.`;
      } catch (error) {
        return `Error detecting signals: ${error}`;
      }
    },
  });

  // CopilotKit action: Sync to CRM
  useCopilotAction({
    name: 'syncToCRM',
    description: 'Sync a lead to Twenty CRM',
    parameters: [
      {
        name: 'leadId',
        type: 'string',
        description: 'The ID of the lead to sync',
        required: true,
      },
    ],
    handler: async ({ leadId }) => {
      try {
        await api.syncToCRM(leadId);
        return `Lead ${leadId} synced to Twenty CRM successfully.`;
      } catch (error) {
        return `Error syncing to CRM: ${error}`;
      }
    },
  });

  // Load dashboard data
  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        const [statsData, signalsData, leadsData] = await Promise.all([
          api.getDashboardStats(),
          api.getRecentSignals(10),
          api.getTopLeads(10),
        ]);
        setStats(statsData);
        setRecentSignals(signalsData);
        setTopLeads(leadsData);
      } catch (error) {
        console.error('Failed to load dashboard:', error);
        // Use mock data if API fails
        setStats({
          totalLeads: 147,
          highPriorityLeads: 23,
          signalsDetected: 89,
          responseRate: 18.5,
        });
        setRecentSignals([
          {
            id: '1',
            companyName: 'ABC Haulage Nigeria Ltd',
            category: 'THEFT_FRAUD',
            score: 85,
            detectedAt: new Date().toISOString(),
            sourceType: 'JOB_POST',
          },
          {
            id: '2',
            companyName: 'Lagos Logistics Co',
            category: 'MANUAL_ADMIN',
            score: 72,
            detectedAt: new Date().toISOString(),
            sourceType: 'NEWS_ARTICLE',
          },
        ]);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  return (
    <div className="space-y-8">
      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Leads"
          value={stats.totalLeads}
          change="+12%"
          trend="up"
        />
        <StatCard
          title="High Priority"
          value={stats.highPriorityLeads}
          change="+8%"
          trend="up"
        />
        <StatCard
          title="Signals Detected"
          value={stats.signalsDetected}
          change="+23%"
          trend="up"
        />
        <StatCard
          title="Response Rate"
          value={`${stats.responseRate}%`}
          change="+2.1%"
          trend="up"
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Signal Timeline */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Recent Signals
            </h2>
            <SignalTimeline signals={recentSignals} loading={loading} />
          </div>
        </div>

        {/* Score Distribution */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">
            Score Distribution
          </h2>
          <ScoreChart />
        </div>
      </div>

      {/* Top Leads Table */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">
          Top Priority Leads
        </h2>
        <LeadTable leads={topLeads} loading={loading} />
      </div>

      {/* CopilotKit Chat Popup */}
      <CopilotPopup
        instructions="You are an AI assistant for the Toomti AI SDR dashboard. Help users analyze leads, run signal detection, and manage their sales pipeline."
        labels={{
          title: 'Toomti AI Assistant',
          initial: 'How can I help you today? I can score leads, detect signals, or help analyze your pipeline.',
        }}
      />
    </div>
  );
}

// Stat Card Component
function StatCard({
  title,
  value,
  change,
  trend,
}: {
  title: string;
  value: string | number;
  change: string;
  trend: 'up' | 'down';
}) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <p className="text-sm font-medium text-slate-600">{title}</p>
      <div className="mt-2 flex items-baseline">
        <p className="text-2xl font-semibold text-slate-900">{value}</p>
        <span
          className={`ml-2 text-sm font-medium ${
            trend === 'up' ? 'text-green-600' : 'text-red-600'
          }`}
        >
          {change}
        </span>
      </div>
    </div>
  );
}
