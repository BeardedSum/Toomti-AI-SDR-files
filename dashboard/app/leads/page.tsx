'use client';

import { useState, useEffect } from 'react';
import { CopilotPopup } from '@copilotkit/react-ui';
import { useCopilotAction, useCopilotReadable } from '@copilotkit/react-core';
import { LeadTable } from '@/components/LeadTable';
import { api } from '@/lib/api';

interface Lead {
  id: string;
  companyName: string;
  score: number;
  primarySignal: string;
  status: string;
  lastActivity: string;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  // Make leads available to CopilotKit
  useCopilotReadable({
    description: 'Current list of leads',
    value: JSON.stringify(leads),
  });

  // CopilotKit action: Filter leads
  useCopilotAction({
    name: 'filterLeads',
    description: 'Filter leads by status or signal type',
    parameters: [
      {
        name: 'filterType',
        type: 'string',
        description: 'The filter type: "all", "hot", "warm", "cold", or a signal category',
        required: true,
      },
    ],
    handler: async ({ filterType }) => {
      setFilter(filterType.toLowerCase());
      return `Leads filtered by ${filterType}`;
    },
  });

  // CopilotKit action: Export leads
  useCopilotAction({
    name: 'exportLeads',
    description: 'Export leads to CSV',
    parameters: [],
    handler: async () => {
      const csv = leads
        .map(
          (l) =>
            `${l.companyName},${l.score},${l.primarySignal},${l.status},${l.lastActivity}`
        )
        .join('\n');
      const header = 'Company,Score,Signal,Status,Last Activity\n';
      // In a real app, trigger download
      return `Generated CSV with ${leads.length} leads:\n${header}${csv.slice(0, 500)}...`;
    },
  });

  useEffect(() => {
    const loadLeads = async () => {
      try {
        setLoading(true);
        const data = await api.getTopLeads(50);
        setLeads(data);
      } catch (error) {
        console.error('Failed to load leads:', error);
      } finally {
        setLoading(false);
      }
    };

    loadLeads();
  }, []);

  const filteredLeads = leads.filter((lead) => {
    if (filter === 'all') return true;
    if (['hot', 'warm', 'cold'].includes(filter)) {
      return lead.status.toLowerCase() === filter;
    }
    return lead.primarySignal.toLowerCase().includes(filter);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leads</h1>
          <p className="text-slate-600">
            Manage and score your fleet operator leads
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50">
            Export
          </button>
          <button className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
            Add Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex space-x-2">
        {['all', 'hot', 'warm', 'cold'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              filter === f
                ? 'bg-primary-100 text-primary-700'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Lead table */}
      <div className="bg-white rounded-lg shadow">
        <LeadTable leads={filteredLeads} loading={loading} />
      </div>

      {/* Stats footer */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-slate-600">Total Leads</p>
          <p className="text-2xl font-bold text-slate-900">{leads.length}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-slate-600">Hot Leads</p>
          <p className="text-2xl font-bold text-red-600">
            {leads.filter((l) => l.status === 'Hot').length}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-slate-600">Avg Score</p>
          <p className="text-2xl font-bold text-slate-900">
            {leads.length
              ? Math.round(leads.reduce((a, b) => a + b.score, 0) / leads.length)
              : 0}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-slate-600">Synced to CRM</p>
          <p className="text-2xl font-bold text-green-600">
            {Math.round(leads.length * 0.7)}
          </p>
        </div>
      </div>

      {/* CopilotKit Chat */}
      <CopilotPopup
        instructions="You are helping manage leads for the Toomti AI SDR. You can filter leads, export them, or help analyze the pipeline."
        labels={{
          title: 'Lead Assistant',
          initial: 'How can I help with your leads?',
        }}
      />
    </div>
  );
}
