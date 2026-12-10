import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';

interface AdminDashboardData {
  summary: {
    totalLeads: number;
    todaysNewLeads: number;
    totalCallsToday: number;
    totalCallsThisMonth: number;
    interestedLeads: number;
    pendingFollowUps: number;
    overdueFollowUps: number;
    convertedLeads: number;
    lostLeads: number;
    totalRevenue: number;
    overallConversionRate: number;
  };
  charts: {
    dailyCalls: { date: string; calls: number; interested: number; converted: number }[];
    leadSources: { source: string; leads: number; converted: number }[];
    serviceConversions: { service: string; leads: number; converted: number }[];
    employeePerformance: {
      employeeId: string;
      name: string;
      calls: number;
      interested: number;
      converted: number;
      conversionRate: number;
    }[];
  };
  recentActivities: { _id: string; description: string; createdAt: string; userId?: { name: string } }[];
}

export const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/admin')
      .then((r) => setData(r.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading organization analytics...</div>;
  if (!data) return <div className="card p-6 text-red-600">Failed to load dashboard data.</div>;

  const s = data.summary;
  const kpis = [
    { label: 'Total Leads', value: s.totalLeads },
    { label: "Today's New Leads", value: s.todaysNewLeads },
    { label: 'Calls Today', value: s.totalCallsToday },
    { label: 'Calls This Month', value: s.totalCallsThisMonth },
    { label: 'Interested Leads', value: s.interestedLeads },
    { label: 'Pending Follow-ups', value: s.pendingFollowUps },
    { label: 'Overdue Follow-ups', value: s.overdueFollowUps, danger: s.overdueFollowUps > 0 },
    { label: 'Converted Leads', value: s.convertedLeads },
    { label: 'Conversion Rate', value: `${s.overallConversionRate}%` },
    { label: 'Total Revenue', value: `₹${s.totalRevenue.toLocaleString('en-IN')}` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Company Operations Dashboard</h1>
        <p className="text-sm text-slate-500">Real-time telecalling metrics, team rankings, and conversion analytics.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="card p-4">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className={`text-xl font-bold mt-1 ${k.danger ? 'text-red-600' : 'text-navy-900'}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-4">Daily Calls & Conversions (Last 7 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.charts.dailyCalls}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="calls" stroke="#1d4ed8" strokeWidth={2} name="Calls" />
                <Line type="monotone" dataKey="interested" stroke="#f59e0b" strokeWidth={2} name="Interested" />
                <Line type="monotone" dataKey="converted" stroke="#10b981" strokeWidth={2} name="Converted" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-4">Lead Source Performance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.leadSources}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="leads" fill="#102a43" name="Total Leads" radius={[4, 4, 0, 0]} />
                <Bar dataKey="converted" fill="#10b981" name="Converted" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Employee Performance Rankings (This Month)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Calls</th>
                  <th className="px-3 py-2">Interested</th>
                  <th className="px-3 py-2">Converted</th>
                  <th className="px-3 py-2">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.charts.employeePerformance.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-center text-slate-400">No calling activity this month yet.</td></tr>
                ) : (
                  data.charts.employeePerformance.map((e) => (
                    <tr key={e.employeeId}>
                      <td className="px-3 py-2 font-semibold text-navy-900">{e.name}</td>
                      <td className="px-3 py-2">{e.calls}</td>
                      <td className="px-3 py-2">{e.interested}</td>
                      <td className="px-3 py-2 text-emerald-700 font-semibold">{e.converted}</td>
                      <td className="px-3 py-2">{e.conversionRate}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Recent Activities</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {data.recentActivities.length === 0 ? (
              <p className="text-sm text-slate-400">No recent activities.</p>
            ) : (
              data.recentActivities.map((a) => (
                <div key={a._id} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="text-navy-800 font-medium">{a.description}</p>
                  <p className="text-slate-400 mt-0.5">
                    {a.userId?.name || 'System'} • {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
