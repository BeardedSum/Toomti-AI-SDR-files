'use client';

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface ScoreData {
  category: string;
  score: number;
  fullMark: number;
}

const defaultData: ScoreData[] = [
  { category: 'Manual Admin', score: 65, fullMark: 100 },
  { category: 'Theft/Fraud', score: 85, fullMark: 100 },
  { category: 'Maintenance', score: 55, fullMark: 100 },
  { category: 'Legacy Tech', score: 78, fullMark: 100 },
  { category: 'Regulatory', score: 42, fullMark: 100 },
];

interface ScoreChartProps {
  data?: ScoreData[];
}

export function ScoreChart({ data = defaultData }: ScoreChartProps) {
  return (
    <div className="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis
            dataKey="category"
            tick={{ fill: '#64748b', fontSize: 12 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 100]}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
          />
          <Radar
            name="Signal Score"
            dataKey="score"
            stroke="#22c55e"
            fill="#22c55e"
            fillOpacity={0.5}
          />
          <Legend />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Alternative: Bar chart for score distribution
export function ScoreBarChart({
  data = defaultData,
}: {
  data?: ScoreData[];
}) {
  return (
    <div className="space-y-3">
      {data.map((item) => (
        <div key={item.category}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-slate-600">{item.category}</span>
            <span className="font-medium text-slate-900">{item.score}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${
                item.score >= 70
                  ? 'bg-green-500'
                  : item.score >= 50
                  ? 'bg-yellow-500'
                  : 'bg-red-500'
              }`}
              style={{ width: `${item.score}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
