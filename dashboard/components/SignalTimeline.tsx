'use client';

interface Signal {
  id: string;
  companyName: string;
  category: string;
  score: number;
  detectedAt: string;
  sourceType: string;
}

interface SignalTimelineProps {
  signals: Signal[];
  loading?: boolean;
}

const categoryColors: Record<string, { bg: string; text: string; icon: string }> = {
  THEFT_FRAUD: { bg: 'bg-red-100', text: 'text-red-800', icon: '🔴' },
  MANUAL_ADMIN: { bg: 'bg-orange-100', text: 'text-orange-800', icon: '📋' },
  REACTIVE_MAINTENANCE: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: '🔧' },
  LEGACY_TECH: { bg: 'bg-purple-100', text: 'text-purple-800', icon: '💾' },
  REGULATORY_FRICTION: { bg: 'bg-blue-100', text: 'text-blue-800', icon: '📜' },
  EXPANSION: { bg: 'bg-green-100', text: 'text-green-800', icon: '📈' },
  FINANCIAL_DISTRESS: { bg: 'bg-pink-100', text: 'text-pink-800', icon: '💰' },
  HIRING_SURGE: { bg: 'bg-teal-100', text: 'text-teal-800', icon: '👥' },
  default: { bg: 'bg-slate-100', text: 'text-slate-800', icon: '📌' },
};

const sourceTypeLabels: Record<string, string> = {
  JOB_POST: 'Job Board',
  NEWS_ARTICLE: 'News',
  COMPANY_WEBSITE: 'Website',
  LINKEDIN_PROFILE: 'LinkedIn',
  INDUSTRY_DIRECTORY: 'Directory',
};

export function SignalTimeline({ signals, loading }: SignalTimelineProps) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="animate-pulse flex items-center space-x-4">
            <div className="h-10 w-10 bg-slate-200 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (signals.length === 0) {
    return (
      <div className="text-center py-8 text-slate-500">
        No signals detected yet. Run signal detection to find leads.
      </div>
    );
  }

  return (
    <div className="flow-root">
      <ul role="list" className="-mb-8">
        {signals.map((signal, idx) => {
          const colors = categoryColors[signal.category] || categoryColors.default;
          const isLast = idx === signals.length - 1;

          return (
            <li key={signal.id}>
              <div className="relative pb-8">
                {!isLast && (
                  <span
                    className="absolute left-5 top-5 -ml-px h-full w-0.5 bg-slate-200"
                    aria-hidden="true"
                  />
                )}
                <div className="relative flex items-start space-x-3">
                  {/* Icon */}
                  <div
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full ${colors.bg}`}
                  >
                    <span className="text-lg">{colors.icon}</span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-900">
                        {signal.companyName}
                      </p>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${colors.bg} ${colors.text}`}
                      >
                        {signal.score}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center space-x-2 text-sm text-slate-500">
                      <span className={`px-1.5 py-0.5 rounded text-xs ${colors.bg} ${colors.text}`}>
                        {signal.category.replace(/_/g, ' ')}
                      </span>
                      <span>•</span>
                      <span>{sourceTypeLabels[signal.sourceType] || signal.sourceType}</span>
                      <span>•</span>
                      <time dateTime={signal.detectedAt}>
                        {formatTimeAgo(signal.detectedAt)}
                      </time>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex-shrink-0">
                    <button className="text-slate-400 hover:text-slate-600">
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
