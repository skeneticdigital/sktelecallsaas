import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, PhoneCall, Plus, Search, Upload, UserCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Lead, LEAD_SOURCES, LEAD_STATUSES } from '../types';

interface EmployeeOption {
  id: string;
  name: string;
  role: string;
  isActive: boolean;
}

export const LeadsPage: React.FC = () => {
  const { user } = useAuth();
  const isManagerOrAdmin = user?.role === 'company_admin' || user?.role === 'manager';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showAssign, setShowAssign] = useState(false);

  // Add lead form
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    businessName: '',
    email: '',
    location: '',
    requiredService: '',
    source: 'Website',
    priority: 'Medium',
    description: '',
    assignedTelecallerId: '',
  });
  const [formError, setFormError] = useState('');

  // Import state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<{
    totalRows: number;
    validCount: number;
    invalidCount: number;
    duplicateCount: number;
  } | null>(null);
  const [importMsg, setImportMsg] = useState('');

  // Assign state
  const [assignStrategy, setAssignStrategy] = useState<'manual' | 'round_robin'>('round_robin');
  const [assignEmployeeIds, setAssignEmployeeIds] = useState<string[]>([]);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      if (source) params.set('source', source);
      const { data } = await api.get(`/leads?${params.toString()}`);
      setLeads(data.data.items || []);
      setTotal(data.data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [page, status, source]);

  useEffect(() => {
    if (isManagerOrAdmin) {
      api.get('/employees?activeOnly=true').then((r) => setEmployees(r.data.data || [])).catch(() => {});
    }
  }, [isManagerOrAdmin]);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      await api.post('/leads', form);
      setShowAdd(false);
      setForm({
        customerName: '',
        phone: '',
        businessName: '',
        email: '',
        location: '',
        requiredService: '',
        source: 'Website',
        priority: 'Medium',
        description: '',
        assignedTelecallerId: '',
      });
      fetchLeads();
    } catch (err: unknown) {
      setFormError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to add lead');
    }
  };

  const handleImportPreview = async (mode: 'preview' | 'confirm') => {
    if (!importFile) return;
    const fd = new FormData();
    fd.append('file', importFile);
    fd.append('mode', mode);
    const { data } = await api.post('/leads/import', fd);
    if (mode === 'preview') {
      setImportPreview(data.data);
    } else {
      setImportMsg(`Imported ${data.data.importedCount} leads (${data.data.duplicateCount} duplicates, ${data.data.invalidCount} invalid skipped).`);
      setImportPreview(null);
      fetchLeads();
    }
  };

  const handleAssign = async () => {
    if (selectedIds.length === 0 || assignEmployeeIds.length === 0) return;
    await api.post('/leads/assign', {
      leadIds: selectedIds,
      telecallerIds: assignEmployeeIds,
      strategy: assignStrategy,
    });
    setSelectedIds([]);
    setShowAssign(false);
    fetchLeads();
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            {user?.role === 'telecaller' ? 'My Assigned Leads' : 'Lead Management'}
          </h1>
          <p className="text-sm text-slate-500">Total {total} leads in workspace</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isManagerOrAdmin && selectedIds.length > 0 && (
            <button onClick={() => setShowAssign(true)} className="btn-secondary">
              <UserCheck className="h-4 w-4" /> Assign ({selectedIds.length})
            </button>
          )}
          {isManagerOrAdmin && (
            <button onClick={() => setShowImport(true)} className="btn-secondary">
              <Upload className="h-4 w-4" /> Bulk Import
            </button>
          )}
          <a
            href={`${import.meta.env.VITE_API_URL || '/api'}/leads/export`}
            className="btn-secondary"
            target="_blank"
            rel="noreferrer"
          >
            <Download className="h-4 w-4" /> Export
          </a>
          <button onClick={() => setShowAdd(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            className="input-field pl-9"
            placeholder="Search name, phone, business, service..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchLeads()}
          />
        </div>
        <select className="input-field w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select className="input-field w-auto" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">All Sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button onClick={fetchLeads} className="btn-secondary">Filter</button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                {isManagerOrAdmin && <th className="px-4 py-3 w-10"></th>}
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Service / Business</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                {isManagerOrAdmin && <th className="px-4 py-3">Assigned To</th>}
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-400">Loading leads...</td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-400">No leads found.</td></tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead._id} className="hover:bg-slate-50/70">
                    {isManagerOrAdmin && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead._id)}
                          onChange={() => toggleSelect(lead._id)}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 font-semibold text-navy-900">{lead.customerName}</td>
                    <td className="px-4 py-3 font-mono">{lead.phone}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{lead.requiredService || '—'}</div>
                      {lead.businessName && <div className="text-xs text-slate-400">{lead.businessName}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{lead.source}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                        {lead.status}
                      </span>
                    </td>
                    {isManagerOrAdmin && (
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {typeof lead.assignedTelecallerId === 'object' && lead.assignedTelecallerId
                          ? lead.assignedTelecallerId.name
                          : 'Unassigned'}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/calling/${lead._id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <PhoneCall className="h-3.5 w-3.5" /> CALL
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Page {page}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary py-1 px-3">
              Prev
            </button>
            <button disabled={leads.length < 20} onClick={() => setPage((p) => p + 1)} className="btn-secondary py-1 px-3">
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add Lead Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateLead} className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Add New Lead</h2>
            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <input className="input-field" required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
              <input className="input-field" required placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <input className="input-field" placeholder="Business Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
              <input className="input-field" placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              <input className="input-field" placeholder="Required Service" value={form.requiredService} onChange={(e) => setForm({ ...form, requiredService: e.target.value })} />
              <select className="input-field" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="input-field" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
              {isManagerOrAdmin && (
                <select className="input-field" value={form.assignedTelecallerId} onChange={(e) => setForm({ ...form, assignedTelecallerId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.role})</option>)}
                </select>
              )}
            </div>
            <textarea className="input-field" rows={2} placeholder="Lead Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Create Lead</button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Bulk Import Leads (Excel / CSV)</h2>
            <p className="text-xs text-slate-500">
              Columns supported: Customer Name, Phone Number, Business Name, Email, Location, Required Service, Source, Priority.
            </p>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => setImportFile(e.target.files?.[0] || null)} />
            {importPreview && (
              <div className="p-3 rounded-lg bg-slate-50 text-xs space-y-1">
                <p>Total Rows: <strong>{importPreview.totalRows}</strong></p>
                <p className="text-emerald-700">Valid Rows: <strong>{importPreview.validCount}</strong></p>
                <p className="text-amber-700">Duplicate Rows: <strong>{importPreview.duplicateCount}</strong></p>
                <p className="text-red-700">Invalid Rows: <strong>{importPreview.invalidCount}</strong></p>
              </div>
            )}
            {importMsg && <p className="text-sm text-emerald-700">{importMsg}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => { setShowImport(false); setImportPreview(null); setImportMsg(''); }} className="btn-secondary">Close</button>
              <button onClick={() => handleImportPreview('preview')} disabled={!importFile} className="btn-secondary">Validate & Preview</button>
              {importPreview && importPreview.validCount > 0 && (
                <button onClick={() => handleImportPreview('confirm')} className="btn-primary">Confirm Import</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {showAssign && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Assign {selectedIds.length} Selected Lead(s)</h2>
            <select className="input-field" value={assignStrategy} onChange={(e) => setAssignStrategy(e.target.value as 'manual' | 'round_robin')}>
              <option value="round_robin">Round-Robin Auto Distribution</option>
              <option value="manual">Manual Assignment</option>
            </select>
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1">
              {employees.map((e) => (
                <label key={e.id} className="flex items-center gap-2 text-sm p-1 hover:bg-slate-50 rounded">
                  <input
                    type="checkbox"
                    checked={assignEmployeeIds.includes(e.id)}
                    onChange={() =>
                      setAssignEmployeeIds((prev) =>
                        prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id]
                      )
                    }
                  />
                  <span>{e.name}</span>
                  <span className="text-xs text-slate-400">({e.role})</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAssign(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleAssign} disabled={assignEmployeeIds.length === 0} className="btn-primary">
                Assign Leads
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
