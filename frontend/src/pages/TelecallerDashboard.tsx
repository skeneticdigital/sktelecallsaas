import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PhoneCall } from 'lucide-react';
import { api } from '../services/api';
import { Lead } from '../types';

interface TelecallerSummary {
  totalAssignedLeads: number;
  todaysAssignedLeads: number;
  callsCompletedToday: number;
  callsThisMonth: number;
  pendingCalls: number;
  interestedLeads: number;
  followUpsDueToday: number;
  completedFollowUpsToday: number;
  convertedLeads: number;
  dailyTarget: number;
  monthlyTarget: number;
  targetAchievementPct: number;
}

export const TelecallerDashboard: React.FC = () => {
  const [summary, setSummary] = useState<TelecallerSummary | null>(null);
  const [queue, setQueue] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dashboard/telecaller');
      setSummary(data.data.summary);
      setQueue(data.data.callingQueue || []);
    } catch {
      setError('Failed to load telecaller dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#05070a] p-10 text-center text-slate-400">
        Loading your calling workspace...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl bg-[#05070a] p-6 text-red-400 border border-red-900/40">
        {error || 'Unable to load dashboard'}
      </div>
    );
  }

  const targetPct = Math.round(summary.targetAchievementPct);

  return (
    <div className="space-y-6">
      {/* Main Dark Telecaller Performance Panel (matches requested design) */}
      <div className="rounded-2xl bg-[#030508] text-white p-6 sm:p-7 border border-white/10 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Telecaller Dashboard</h1>
            <p className="text-sm text-slate-400 mt-0.5">Today&apos;s performance</p>
          </div>
          {queue[0] && (
            <Link
              to={`/calling/${queue[0]._id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <PhoneCall className="h-4 w-4" />
              Start Calling Next Lead
            </Link>
          )}
        </div>

        {/* 2x2 Tinted Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#071120] border border-[#122642] p-5">
            <div className="text-3xl font-bold text-[#3b82f6]">{summary.totalAssignedLeads}</div>
            <div className="text-sm text-slate-300 mt-2">Assigned Leads</div>
          </div>

          <div className="rounded-2xl bg-[#041810] border border-[#0c3624] p-5">
            <div className="text-3xl font-bold text-[#10b981]">{summary.callsCompletedToday}</div>
            <div className="text-sm text-slate-300 mt-2">Calls Completed</div>
          </div>

          <div className="rounded-2xl bg-[#1a1004] border border-[#3a2409] p-5">
            <div className="text-3xl font-bold text-[#f59e0b]">{summary.interestedLeads}</div>
            <div className="text-sm text-slate-300 mt-2">Interested Leads</div>
          </div>

          <div className="rounded-2xl bg-[#130824] border border-[#2d1352] p-5">
            <div className="text-3xl font-bold text-[#a855f7]">{summary.convertedLeads}</div>
            <div className="text-sm text-slate-300 mt-2">Conversions</div>
          </div>
        </div>

        {/* Today's Follow-ups */}
        <div className="space-y-3 pt-1">
          <h2 className="text-lg font-bold text-white">Today&apos;s Follow-ups</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Pending follow-ups</span>
              <span className="text-base font-bold text-white">{summary.followUpsDueToday}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Completed follow-ups</span>
              <span className="text-base font-bold text-white">{summary.completedFollowUpsToday ?? 0}</span>
            </div>
          </div>
        </div>

        <hr className="border-white/10" />

        {/* My Daily Target */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-white">My Daily Target</h2>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">
              {summary.callsCompletedToday} / {summary.dailyTarget} Calls
            </span>
            <span className="text-base font-bold text-white">{targetPct}%</span>
          </div>
          <div className="w-full h-2.5 bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#22c55e] rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, targetPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Today's Calling Activity Table (Matching Dark Theme) */}
      <div className="rounded-2xl bg-[#030508] text-white border border-white/10 overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Today&apos;s Calling Activity</h2>
            <p className="text-xs text-slate-400">Click CALL to open the dedicated calling workspace</p>
          </div>
          <Link to="/my-leads" className="text-xs font-semibold text-blue-400 hover:underline">
            View All My Leads
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 text-xs uppercase text-slate-400 border-b border-white/10">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Required Service</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Next Follow-up</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {queue.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No pending leads in your calling queue.
                  </td>
                </tr>
              ) : (
                queue.map((lead) => (
                  <tr key={lead._id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-semibold text-white">{lead.customerName}</td>
                    <td className="px-4 py-3 font-mono text-blue-300">{lead.phone}</td>
                    <td className="px-4 py-3 text-slate-300">{lead.businessName || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{lead.location || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{lead.requiredService || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/20">
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/calling/${lead._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        CALL
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
