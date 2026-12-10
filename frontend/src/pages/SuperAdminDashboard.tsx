import React, { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { api } from '../services/api';

interface SuperSummary {
  totalCompanies: number;
  activeCompanies: number;
  trialCompanies: number;
  expiredSubscriptions: number;
  suspendedCompanies: number;
  totalEmployees: number;
  totalLeads: number;
  mrr: number;
  arr: number;
}

interface CompanyRow {
  _id: string;
  name: string;
  email: string;
  status: string;
  employeeCount: number;
  leadCount: number;
  maxEmployees: number;
  createdAt: string;
}

interface PlanRow {
  _id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  maxEmployees: number;
  maxLeads: number;
  trialDays: number;
}

export const SuperAdminDashboard: React.FC = () => {
  const [summary, setSummary] = useState<SuperSummary | null>(null);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', adminName: '', adminPassword: '', status: 'trial' });

  const load = async () => {
    const [d, c, p] = await Promise.all([
      api.get('/super-admin/dashboard'),
      api.get('/super-admin/companies'),
      api.get('/super-admin/plans'),
    ]);
    setSummary(d.data.data.summary);
    setCompanies(c.data.data || []);
    setPlans(p.data.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const updateCompanyStatus = async (id: string, status: string) => {
    await api.put(`/super-admin/companies/${id}`, { status });
    load();
  };

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/super-admin/companies', form);
    setShowAddCompany(false);
    setForm({ name: '', email: '', adminName: '', adminPassword: '', status: 'trial' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
            <Building2 className="h-6 w-6 text-brand-600" /> Skenetic Digital — Super Admin
          </h1>
          <p className="text-sm text-slate-500">Multi-tenant SaaS platform overview, companies, and subscription plans.</p>
        </div>
        <button onClick={() => setShowAddCompany(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Company
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="card p-4"><p className="text-xs text-slate-500">Total Companies</p><p className="text-2xl font-bold">{summary.totalCompanies}</p></div>
          <div className="card p-4"><p className="text-xs text-slate-500">Active / Trial</p><p className="text-2xl font-bold text-emerald-700">{summary.activeCompanies} / {summary.trialCompanies}</p></div>
          <div className="card p-4"><p className="text-xs text-slate-500">Total Employees</p><p className="text-2xl font-bold">{summary.totalEmployees}</p></div>
          <div className="card p-4"><p className="text-xs text-slate-500">Platform Leads</p><p className="text-2xl font-bold">{summary.totalLeads}</p></div>
          <div className="card p-4"><p className="text-xs text-slate-500">MRR / ARR</p><p className="text-lg font-bold text-brand-700">₹{summary.mrr.toLocaleString('en-IN')} / ₹{summary.arr.toLocaleString('en-IN')}</p></div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 font-bold text-navy-900">Registered Companies</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Employees</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => (
                <tr key={c._id}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{c.name}</td>
                  <td className="px-4 py-3 text-slate-600">{c.email}</td>
                  <td className="px-4 py-3">{c.employeeCount} / {c.maxEmployees}</td>
                  <td className="px-4 py-3">{c.leadCount}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{c.status}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {c.status !== 'active' && (
                      <button onClick={() => updateCompanyStatus(c._id, 'active')} className="btn-secondary py-1 px-2.5 text-xs">
                        Activate
                      </button>
                    )}
                    {c.status !== 'suspended' && (
                      <button onClick={() => updateCompanyStatus(c._id, 'suspended')} className="btn-secondary py-1 px-2.5 text-xs text-red-600">
                        Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="text-base font-bold text-navy-900 mb-3">Subscription Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((p) => (
            <div key={p._id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <h3 className="font-bold text-navy-900">{p.name}</h3>
              <p className="text-xl font-bold text-brand-700 mt-1">
                ₹{p.monthlyPrice.toLocaleString('en-IN')}<span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
              <p className="text-xs text-slate-500">₹{p.yearlyPrice.toLocaleString('en-IN')}/year • {p.trialDays}d trial</p>
              <p className="text-xs text-slate-600 mt-2">Up to {p.maxEmployees} employees • {p.maxLeads.toLocaleString()} leads</p>
            </div>
          ))}
        </div>
      </div>

      {showAddCompany && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddCompany} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Create Tenant Company</h2>
            <input className="input-field" required placeholder="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="input-field" required placeholder="Admin Name" value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} />
            <input className="input-field" type="email" required placeholder="Admin Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className="input-field" type="password" required minLength={8} placeholder="Admin Password" value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddCompany(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Create Company</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
