import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../services/api';

export const ReportsPage: React.FC = () => {
  const [daily, setDaily] = useState<{ _id: string; totalCalls: number; interested: number; converted: number; lost: number }[]>([]);
  const [conversion, setConversion] = useState<{
    bySource: { _id: string; total: number; converted: number; revenue: number }[];
    byService: { _id: string; total: number; converted: number; revenue: number }[];
    lostReasons: { _id: string; count: number }[];
  } | null>(null);

  useEffect(() => {
    Promise.all([api.get('/reports/daily'), api.get('/reports/conversion')]).then(([d, c]) => {
      setDaily(d.data.data || []);
      setConversion(c.data.data || null);
    });
  }, []);

  const exportUrl = (fmt: 'xlsx' | 'csv' | 'pdf') =>
    `${import.meta.env.VITE_API_URL || '/api'}/reports/export/${fmt}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Reports & Analytics</h1>
          <p className="text-sm text-slate-500">Exportable calling, conversion, source, and lost-lead reports.</p>
        </div>
        <div className="flex gap-2">
          <a href={exportUrl('xlsx')} target="_blank" rel="noreferrer" className="btn-secondary">
            <Download className="h-4 w-4" /> Excel
          </a>
          <a href={exportUrl('csv')} target="_blank" rel="noreferrer" className="btn-secondary">
            <Download className="h-4 w-4" /> CSV
          </a>
          <a href={exportUrl('pdf')} target="_blank" rel="noreferrer" className="btn-primary">
            <Download className="h-4 w-4" /> PDF
          </a>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-base font-bold text-navy-900 mb-3">Daily Calling Report</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Total Calls</th>
                <th className="px-4 py-2">Interested</th>
                <th className="px-4 py-2">Converted</th>
                <th className="px-4 py-2">Lost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {daily.length === 0 ? (
                <tr><td colSpan={5} className="p-4 text-center text-slate-400">No calling data yet.</td></tr>
              ) : (
                daily.map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-2 font-mono">{r._id}</td>
                    <td className="px-4 py-2 font-semibold">{r.totalCalls}</td>
                    <td className="px-4 py-2">{r.interested}</td>
                    <td className="px-4 py-2 text-emerald-700 font-semibold">{r.converted}</td>
                    <td className="px-4 py-2 text-red-600">{r.lost}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {conversion && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5">
            <h2 className="text-base font-bold text-navy-900 mb-3">Lead Source Report</h2>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Leads</th>
                  <th className="px-3 py-2">Converted</th>
                  <th className="px-3 py-2">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {conversion.bySource.map((s) => (
                  <tr key={s._id}>
                    <td className="px-3 py-2 font-medium">{s._id}</td>
                    <td className="px-3 py-2">{s.total}</td>
                    <td className="px-3 py-2 text-emerald-700">{s.converted}</td>
                    <td className="px-3 py-2">₹{(s.revenue || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-5">
            <h2 className="text-base font-bold text-navy-900 mb-3">Lost Lead Reasons</h2>
            <div className="space-y-2">
              {conversion.lostReasons.length === 0 ? (
                <p className="text-sm text-slate-400">No lost leads recorded.</p>
              ) : (
                conversion.lostReasons.map((l) => (
                  <div key={l._id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-sm">
                    <span>{l._id}</span>
                    <span className="font-bold text-red-600">{l.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
