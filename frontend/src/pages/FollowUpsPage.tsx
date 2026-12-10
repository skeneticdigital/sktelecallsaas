import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PhoneCall } from 'lucide-react';
import { api } from '../services/api';
import { FollowUp } from '../types';

export const FollowUpsPage: React.FC = () => {
  const [view, setView] = useState<'today' | 'overdue' | 'upcoming' | 'completed' | 'all'>('today');
  const [items, setItems] = useState<FollowUp[]>([]);
  const [counts, setCounts] = useState({ today: 0, overdue: 0, upcoming: 0, completed: 0 });
  const [loading, setLoading] = useState(true);

  const loadFollowUps = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/followups?view=${view}`);
      setItems(data.data.items || []);
      setCounts(data.data.counts || { today: 0, overdue: 0, upcoming: 0, completed: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFollowUps();
  }, [view]);

  const markComplete = async (id: string) => {
    await api.put(`/followups/${id}`, { status: 'completed' });
    loadFollowUps();
  };

  const tabs: { key: typeof view; label: string; badge?: number }[] = [
    { key: 'today', label: "Today's", badge: counts.today },
    { key: 'overdue', label: 'Overdue', badge: counts.overdue },
    { key: 'upcoming', label: 'Upcoming', badge: counts.upcoming },
    { key: 'completed', label: 'Completed', badge: counts.completed },
    { key: 'all', label: 'All' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Follow-up Management</h1>
        <p className="text-sm text-slate-500">Never miss a scheduled customer callback.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setView(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
              view === t.key ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-navy-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
            {t.badge !== undefined && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-xs ${
                  t.key === 'overdue' && t.badge > 0
                    ? 'bg-red-600 text-white'
                    : view === t.key
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">Loading follow-ups...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">No follow-ups in this view.</td></tr>
              ) : (
                items.map((f) => {
                  const leadId = typeof f.leadId === 'object' ? f.leadId._id : f.leadId;
                  return (
                    <tr key={f._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs font-medium text-navy-800 whitespace-nowrap">
                        {new Date(f.scheduledAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-navy-900">{f.customerName}</td>
                      <td className="px-4 py-3 font-mono">{f.phone}</td>
                      <td className="px-4 py-3 text-slate-600">{f.reason}</td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 capitalize">
                          {f.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <Link
                          to={`/calling/${leadId}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <PhoneCall className="h-3.5 w-3.5" /> CALL
                        </Link>
                        {f.status === 'pending' && (
                          <button
                            onClick={() => markComplete(f._id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-slate-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Done
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
