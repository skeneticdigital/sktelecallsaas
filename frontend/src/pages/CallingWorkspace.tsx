import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  FileText,
  History,
  PhoneCall,
  Save,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import { CallLog, Lead, LEAD_STATUSES } from '../types';

interface ScriptItem {
  _id: string;
  title: string;
  category: string;
  content: string;
}

export const CallingWorkspace: React.FC = () => {
  const { leadId } = useParams<{ leadId?: string }>();
  const navigate = useNavigate();

  const [lead, setLead] = useState<Lead | null>(null);
  const [history, setHistory] = useState<CallLog[]>([]);
  const [scripts, setScripts] = useState<ScriptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [callBanner, setCallBanner] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Call log form
  const [outcome, setOutcome] = useState('Interested');
  const [notes, setNotes] = useState('');
  const [customerResponse, setCustomerResponse] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [nextFollowUpAt, setNextFollowUpAt] = useState('');
  const [followUpReason, setFollowUpReason] = useState('');
  const [conversionValue, setConversionValue] = useState('');

  const loadWorkspace = async () => {
    setLoading(true);
    setError('');
    try {
      let activeLeadId = leadId;
      if (!activeLeadId) {
        const q = await api.get('/leads?limit=1&excludeDnc=true');
        activeLeadId = q.data.data.items?.[0]?._id;
      }
      if (!activeLeadId) {
        setLead(null);
        setLoading(false);
        return;
      }
      const [leadRes, callsRes, scriptsRes] = await Promise.all([
        api.get(`/leads/${activeLeadId}`),
        api.get(`/calls?leadId=${activeLeadId}&limit=20`),
        api.get('/operations/scripts'),
      ]);
      setLead(leadRes.data.data.lead);
      setHistory(callsRes.data.data.items || []);
      setScripts(scriptsRes.data.data || []);
    } catch {
      setError('Failed to load calling workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [leadId]);

  const handleInitiateCall = async () => {
    if (!lead) return;
    setError('');
    try {
      const { data } = await api.post('/calls/initiate', { leadId: lead._id });
      setCallBanner(data.data.message);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unable to initiate call');
    }
  };

  const handleSaveCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.post('/calls/log', {
        leadId: lead._id,
        outcome,
        notes,
        durationSeconds: Number(durationSeconds) || 0,
        customerResponse: customerResponse || undefined,
        rejectionReason: outcome === 'Lost' || outcome === 'Not Interested' ? rejectionReason : undefined,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : undefined,
        followUpReason: followUpReason || undefined,
        conversionValue: outcome === 'Converted' && conversionValue ? Number(conversionValue) : undefined,
      });
      setMessage('Call logged successfully!');
      setNotes('');
      setCustomerResponse('');
      setRejectionReason('');
      setNextFollowUpAt('');
      setFollowUpReason('');
      await loadWorkspace();
    } catch (err: unknown) {
      setError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to save call log'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading calling workspace...</div>;

  if (!lead) {
    return (
      <div className="card p-8 text-center">
        <p className="text-navy-800 font-semibold">No active lead selected for calling.</p>
        <button onClick={() => navigate('/my-leads')} className="btn-primary mt-4">
          Go to Leads
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Customer & Call Action Header */}
      <div className="card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-brand-600">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-navy-900">{lead.customerName}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
              {lead.status}
            </span>
            <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
              {lead.priority} Priority
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-slate-600">
            <span className="text-lg font-mono font-bold text-navy-900">{lead.phone}</span>
            {lead.businessName && <span>Business: {lead.businessName}</span>}
            {lead.location && <span>Location: {lead.location}</span>}
            {lead.requiredService && <span>Service: {lead.requiredService}</span>}
            <span>Source: {lead.source}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`tel:${lead.phone}`}
            onClick={handleInitiateCall}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700 shadow-sm"
          >
            <PhoneCall className="h-4 w-4" />
            Call Now
          </a>
        </div>
      </div>

      {callBanner && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800">
          {callBanner}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left/Center: Quick Call Logger */}
        <div className="lg:col-span-2 space-y-5">
          <form onSubmit={handleSaveCall} className="card p-5 space-y-4">
            <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
              <User className="h-4 w-4 text-brand-600" /> Log Call Outcome & Next Follow-up
            </h2>

            {/* Quick Outcome Pills */}
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-2">Call Outcome</label>
              <div className="flex flex-wrap gap-2">
                {LEAD_STATUSES.filter((s) => s !== 'New Lead' && s !== 'Not Called').map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOutcome(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      outcome === st
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-navy-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Call Notes *</label>
              <textarea
                required
                rows={3}
                className="input-field"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Summarize what the customer said, requirements, objections..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">Customer Response</label>
                <input
                  className="input-field"
                  value={customerResponse}
                  onChange={(e) => setCustomerResponse(e.target.value)}
                  placeholder="Positive, requested quote, busy..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">Call Duration (Seconds)</label>
                <input
                  type="number"
                  min={0}
                  className="input-field"
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number(e.target.value))}
                />
              </div>
            </div>

            {(outcome === 'Lost' || outcome === 'Not Interested') && (
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">
                  Reason for Rejection / Loss {outcome === 'Lost' ? '*' : ''}
                </label>
                <input
                  required={outcome === 'Lost'}
                  className="input-field"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Budget mismatch, chose competitor, not required..."
                />
              </div>
            )}

            {outcome === 'Converted' && (
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">Conversion Value (₹)</label>
                <input
                  type="number"
                  min={0}
                  className="input-field"
                  value={conversionValue}
                  onChange={(e) => setConversionValue(e.target.value)}
                  placeholder="e.g. 25000"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">
                  Next Follow-up Date & Time {outcome === 'Follow-up' ? '*' : ''}
                </label>
                <input
                  type="datetime-local"
                  required={outcome === 'Follow-up'}
                  className="input-field"
                  value={nextFollowUpAt}
                  onChange={(e) => setNextFollowUpAt(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-700 mb-1">Follow-up Reason</label>
                <input
                  className="input-field"
                  value={followUpReason}
                  onChange={(e) => setFollowUpReason(e.target.value)}
                  placeholder="Send proposal, decision maker call..."
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" />
                {saving ? 'Saving Call...' : 'Save Call Log'}
              </button>
            </div>
          </form>

          {/* Previous Call History */}
          <div className="card p-5">
            <h2 className="text-base font-bold text-navy-900 flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-brand-600" /> Previous Call History ({history.length})
            </h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-400">No calls logged for this lead yet.</p>
            ) : (
              <div className="space-y-3">
                {history.map((c) => (
                  <div key={c._id} className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-brand-700">{c.outcome}</span>
                      <span className="text-slate-500">{new Date(c.callDate).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-navy-800 mt-1">{c.notes}</p>
                    {c.nextFollowUpAt && (
                      <p className="text-xs text-orange-600 mt-1">
                        Next Follow-up: {new Date(c.nextFollowUpAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Calling Scripts */}
        <div className="card p-5 space-y-4 h-fit">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand-600" /> Calling Scripts
          </h2>
          {scripts.length === 0 ? (
            <p className="text-sm text-slate-400">No calling scripts created yet.</p>
          ) : (
            <div className="space-y-3">
              {scripts.map((s) => (
                <div key={s._id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">{s.title}</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(s.content)}
                      className="text-xs text-brand-600 hover:underline flex items-center gap-1"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                  <span className="inline-block text-[10px] font-semibold uppercase text-slate-500 mt-0.5">
                    {s.category}
                  </span>
                  <p className="text-xs text-slate-700 mt-2 whitespace-pre-wrap leading-relaxed">{s.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
