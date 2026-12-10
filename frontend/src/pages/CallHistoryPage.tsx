import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { CallLog, LEAD_STATUSES } from '../types';

export const CallHistoryPage: React.FC = () => {
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [period, setPeriod] = useState('month');
  const [outcome, setOutcome] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCalls = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (period) params.set('period', period);
      if (outcome) params.set('outcome', outcome);
      const { data } = await api.get(`/calls?${params.toString()}`);
      setCalls(data.data.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, [period, outcome]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Call History</h1>
          <p className="text-sm text-slate-500">Complete audit log of all telecalling interactions.</p>
        </div>
        <div className="flex gap-2">
          <select className="input-field w-auto" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="">All Time</option>
          </select>
          <select className="input-field w-auto" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">All Outcomes</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Telecaller</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading call logs...</td></tr>
              ) : calls.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">No calls found for selected filters.</td></tr>
              ) : (
                calls.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(c.callDate).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{c.customerName}</td>
                    <td className="px-4 py-3 font-mono">{c.phone}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {typeof c.telecallerId === 'object' ? c.telecallerId.name : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.durationSeconds}s</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                        {c.outcome}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{c.notes}</td>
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
