import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, UserCheck, UserX } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface EmployeeRow {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
  employeeCode: string;
  department: string;
}

interface PerfRow {
  employeeId: string;
  name: string;
  role: string;
  assignedLeads: number;
  callsAttempted: number;
  interested: number;
  followUpsCompleted: number;
  conversions: number;
  lost: number;
  conversionPct: number;
  dailyTarget: number;
}

export const EmployeesPage: React.FC<{ initialTab?: 'list' | 'performance' }> = ({ initialTab = 'list' }) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'list' | 'performance'>(initialTab);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [perf, setPerf] = useState<PerfRow[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    role: 'telecaller',
    department: 'Telecalling',
    newPassword: '',
  });
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'telecaller',
    department: 'Telecalling',
    dailyCallTarget: 60,
  });
  const [error, setError] = useState('');

  const loadData = async () => {
    const [eRes, pRes] = await Promise.all([
      api.get('/employees'),
      api.get('/employees/performance').catch(() => ({ data: { data: [] } })),
    ]);
    setEmployees(eRes.data.data || []);
    setPerf(pRes.data.data || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/employees', form);
      setShowAdd(false);
      setForm({ name: '', email: '', phone: '', password: '', role: 'telecaller', department: 'Telecalling', dailyCallTarget: 60 });
      loadData();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to add employee');
    }
  };

  const openEdit = (emp: EmployeeRow) => {
    setError('');
    setEditing(emp);
    setEditForm({
      name: emp.name,
      phone: emp.phone || '',
      role: emp.role,
      department: emp.department || 'Telecalling',
      newPassword: '',
    });
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    try {
      await api.put(`/employees/${editing.id}`, {
        name: editForm.name,
        phone: editForm.phone,
        role: editForm.role,
        department: editForm.department,
        ...(editForm.newPassword.trim().length >= 8 ? { newPassword: editForm.newPassword.trim() } : {}),
      });
      setEditing(null);
      loadData();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update employee');
    }
  };

  const handleDelete = async (emp: EmployeeRow) => {
    if (!window.confirm(`Delete employee "${emp.name}" (${emp.email})?`)) return;
    try {
      await api.delete(`/employees/${emp.id}`);
      loadData();
    } catch (err: unknown) {
      alert((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete employee');
    }
  };

  const toggleActive = async (emp: EmployeeRow) => {
    await api.put(`/employees/${emp.id}`, { isActive: !emp.isActive });
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            {tab === 'performance' ? 'Employee Performance' : 'Employee Management'}
          </h1>
          <p className="text-sm text-slate-500">Manage telecallers, admins, roles, and track calling metrics.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab('list')} className={tab === 'list' ? 'btn-primary' : 'btn-secondary'}>
            Employees
          </button>
          <button onClick={() => setTab('performance')} className={tab === 'performance' ? 'btn-primary' : 'btn-secondary'}>
            Performance
          </button>
          {user?.role === 'company_admin' && (
            <button onClick={() => setShowAdd(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Add Employee
            </button>
          )}
        </div>
      </div>

      {tab === 'list' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  {user?.role === 'company_admin' && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-mono text-xs">{e.employeeCode}</td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{e.name}</td>
                    <td className="px-4 py-3 text-slate-600">{e.email}</td>
                    <td className="px-4 py-3 capitalize">{e.role.replace('_', ' ')}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${e.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                        {e.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {user?.role === 'company_admin' && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button onClick={() => openEdit(e)} className="btn-secondary py-1 px-2.5 text-xs" title="Edit Employee">
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          {e.id !== user.id && (
                            <>
                              <button onClick={() => toggleActive(e)} className="btn-secondary py-1 px-2.5 text-xs">
                                {e.isActive ? <><UserX className="h-3.5 w-3.5" /> Deactivate</> : <><UserCheck className="h-3.5 w-3.5" /> Activate</>}
                              </button>
                              <button
                                onClick={() => handleDelete(e)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                                title="Delete Employee"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Calls</th>
                  <th className="px-4 py-3">Interested</th>
                  <th className="px-4 py-3">Follow-ups Done</th>
                  <th className="px-4 py-3">Conversions</th>
                  <th className="px-4 py-3">Conv. %</th>
                  <th className="px-4 py-3">Daily Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {perf.map((p) => (
                  <tr key={p.employeeId}>
                    <td className="px-4 py-3 font-semibold text-navy-900">{p.name}</td>
                    <td className="px-4 py-3">{p.assignedLeads}</td>
                    <td className="px-4 py-3">{p.callsAttempted}</td>
                    <td className="px-4 py-3">{p.interested}</td>
                    <td className="px-4 py-3">{p.followUpsCompleted}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{p.conversions}</td>
                    <td className="px-4 py-3">{p.conversionPct}%</td>
                    <td className="px-4 py-3">{p.dailyTarget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Add Employee</h2>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <input className="input-field" required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="input-field" type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className="input-field" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input className="input-field" type="password" required minLength={8} placeholder="Initial Password (min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="telecaller">Telecaller</option>
              <option value="company_admin">Admin</option>
            </select>
            <input className="input-field" type="number" placeholder="Daily Call Target" value={form.dailyCallTarget} onChange={(e) => setForm({ ...form, dailyCallTarget: Number(e.target.value) })} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Create Employee</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleEditSave} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Edit Employee</h2>
            <p className="text-xs text-slate-500">{editing.email}</p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Full Name</label>
              <input className="input-field" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Phone</label>
              <input className="input-field" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Role</label>
              <select className="input-field" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                <option value="telecaller">Telecaller</option>
                <option value="company_admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Reset Password (Optional, min 8 chars)</label>
              <input
                className="input-field"
                type="password"
                minLength={8}
                placeholder="Leave blank to keep current password"
                value={editForm.newPassword}
                onChange={(e) => setEditForm({ ...editForm, newPassword: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
