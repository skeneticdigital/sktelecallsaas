import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, ChevronDown, ChevronUp, Clock, Copy, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export const ScriptsPage: React.FC = () => {
  const { user } = useAuth();
  const canEdit = user?.role === 'company_admin' || user?.role === 'manager';
  const [scripts, setScripts] = useState<{ _id: string; title: string; category: string; content: string }[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('First Contact');
  const [content, setContent] = useState('');

  const load = () => api.get('/operations/scripts').then((r) => setScripts(r.data.data || []));
  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/operations/scripts', { title, category, content });
    setShowAdd(false);
    setTitle('');
    setContent('');
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Calling Scripts</h1>
          <p className="text-sm text-slate-500">Standardized pitch and objection-handling scripts for telecallers.</p>
        </div>
        {canEdit && (
          <button onClick={() => setShowAdd(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> New Script
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {scripts.map((s) => (
          <div key={s._id} className="card p-5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-brand-600">{s.category}</span>
                <h3 className="text-base font-bold text-navy-900">{s.title}</h3>
              </div>
              <div className="flex gap-2">
                <button onClick={() => navigator.clipboard.writeText(s.content)} className="btn-secondary py-1 px-2 text-xs">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                {canEdit && (
                  <button
                    onClick={async () => {
                      await api.delete(`/operations/scripts/${s._id}`);
                      load();
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{s.content}</p>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2"><FileText className="h-4 w-4" /> Create Calling Script</h2>
            <input className="input-field" required placeholder="Script Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option>First Contact</option>
              <option>Follow-up</option>
              <option>Interested Customer</option>
              <option>Not Interested Customer</option>
              <option>Appointment Confirmation</option>
              <option>Sales Closing</option>
            </select>
            <textarea className="input-field" required rows={5} placeholder="Script text..." value={content} onChange={(e) => setContent(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Script</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const TargetsPage: React.FC = () => {
  const [targets, setTargets] = useState<{
    _id: string;
    employeeId?: { name: string };
    dailyCallTarget: number;
    weeklyCallTarget: number;
    monthlyCallTarget: number;
    conversionTarget: number;
    revenueTarget: number;
  }[]>([]);
  useEffect(() => {
    api.get('/operations/targets').then((r) => setTargets(r.data.data || []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Targets & Incentives</h1>
        <p className="text-sm text-slate-500">Daily, weekly, monthly calling and conversion targets.</p>
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Daily Calls</th>
              <th className="px-4 py-3">Weekly Calls</th>
              <th className="px-4 py-3">Monthly Calls</th>
              <th className="px-4 py-3">Conversions</th>
              <th className="px-4 py-3">Revenue Target</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {targets.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-400">No targets configured yet.</td></tr>
            ) : (
              targets.map((t) => (
                <tr key={t._id}>
                  <td className="px-4 py-3 font-semibold text-navy-900">{t.employeeId?.name || 'Employee'}</td>
                  <td className="px-4 py-3">{t.dailyCallTarget}</td>
                  <td className="px-4 py-3">{t.weeklyCallTarget}</td>
                  <td className="px-4 py-3">{t.monthlyCallTarget}</td>
                  <td className="px-4 py-3">{t.conversionTarget}</td>
                  <td className="px-4 py-3">₹{(t.revenueTarget || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AttendancePage: React.FC = () => {
  const [records, setRecords] = useState<{
    _id: string;
    date: string;
    employeeId?: { name: string };
    checkIn?: string;
    checkOut?: string;
    workingMinutes: number;
    lateArrival: boolean;
    status: string;
  }[]>([]);
  const [msg, setMsg] = useState('');

  const load = () => api.get('/operations/attendance').then((r) => setRecords(r.data.data || []));
  useEffect(() => { load(); }, []);

  const checkIn = async () => {
    try {
      await api.post('/operations/attendance/check-in', {});
      setMsg('Checked in successfully.');
      load();
    } catch (err: unknown) {
      setMsg((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error');
    }
  };

  const checkOut = async () => {
    try {
      await api.post('/operations/attendance/check-out', {});
      setMsg('Checked out successfully.');
      load();
    } catch (err: unknown) {
      setMsg((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Attendance</h1>
          <p className="text-sm text-slate-500">Daily check-in, check-out, and working hours.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={checkIn} className="btn-primary"><Clock className="h-4 w-4" /> Check In</button>
          <button onClick={checkOut} className="btn-secondary">Check Out</button>
        </div>
      </div>
      {msg && <div className="p-3 rounded-lg bg-blue-50 text-sm text-blue-800">{msg}</div>}
      <div className="card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Check In</th>
              <th className="px-4 py-3">Check Out</th>
              <th className="px-4 py-3">Working Hrs</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.map((r) => (
              <tr key={r._id}>
                <td className="px-4 py-3 font-mono">{r.date}</td>
                <td className="px-4 py-3 font-semibold">{r.employeeId?.name || 'You'}</td>
                <td className="px-4 py-3 text-xs">{r.checkIn ? new Date(r.checkIn).toLocaleTimeString() : '—'}</td>
                <td className="px-4 py-3 text-xs">{r.checkOut ? new Date(r.checkOut).toLocaleTimeString() : '—'}</td>
                <td className="px-4 py-3">{(r.workingMinutes / 60).toFixed(1)}h</td>
                <td className="px-4 py-3 capitalize">{r.lateArrival ? 'Late' : r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }[]>([]);
  const load = () => api.get('/operations/notifications').then((r) => setItems(r.data.data?.items || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2"><Bell className="h-5 w-5" /> Notifications</h1>
        <button
          onClick={async () => {
            await api.put('/operations/notifications/read-all');
            load();
          }}
          className="btn-secondary"
        >
          <CheckCircle2 className="h-4 w-4" /> Mark All Read
        </button>
      </div>
      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="card p-8 text-center text-slate-400">No notifications yet.</div>
        ) : (
          items.map((n) => (
            <div key={n._id} className={`card p-4 ${!n.isRead ? 'border-l-4 border-l-brand-600' : ''}`}>
              <div className="flex justify-between">
                <h3 className="text-sm font-bold text-navy-900">{n.title}</h3>
                <span className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</span>
              </div>
              <p className="text-sm text-slate-600 mt-1">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

function format12Hour(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '09:30').split(':');
  let h = parseInt(hStr || '9', 10);
  const m = (mStr || '00').padStart(2, '0');
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m} ${period}`;
}

const TimeClockModal: React.FC<{
  title: string;
  value: string;
  onSave: (val: string) => void;
  onClose: () => void;
}> = ({ title, value, onSave, onClose }) => {
  const [hStr, mStr] = (value || '09:30').split(':');
  const rawH = parseInt(hStr || '9', 10);
  const [hour, setHour] = useState<number>(rawH % 12 || 12);
  const [minute, setMinute] = useState<number>(parseInt(mStr || '0', 10));
  const [period, setPeriod] = useState<'AM' | 'PM'>(rawH >= 12 ? 'PM' : 'AM');

  const changeHour = (delta: number) => {
    setHour((h) => {
      const next = h + delta;
      if (next > 12) return 1;
      if (next < 1) return 12;
      return next;
    });
  };

  const changeMinute = (delta: number) => {
    setMinute((m) => (m + delta + 60) % 60);
  };

  const handleDone = () => {
    let h24 = hour % 12;
    if (period === 'PM') h24 += 12;
    onSave(`${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-xs rounded-2xl bg-[#0b1222] text-white p-6 shadow-2xl border border-white/10 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center text-xs font-bold tracking-widest uppercase text-orange-400">
          {title}
        </div>

        <div className="flex items-center justify-center gap-3">
          {/* Hour */}
          <div className="flex flex-col items-center gap-2">
            <button type="button" onClick={() => changeHour(1)} className="p-1 text-slate-300 hover:text-white">
              <ChevronUp className="h-5 w-5" />
            </button>
            <div className="w-16 h-16 rounded-xl bg-[#182236] border border-white/10 flex items-center justify-center text-3xl font-bold">
              {String(hour).padStart(2, '0')}
            </div>
            <button type="button" onClick={() => changeHour(-1)} className="p-1 text-slate-300 hover:text-white">
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          <div className="text-3xl font-bold text-orange-500 pb-1">:</div>

          {/* Minute */}
          <div className="flex flex-col items-center gap-2">
            <button type="button" onClick={() => changeMinute(1)} className="p-1 text-slate-300 hover:text-white">
              <ChevronUp className="h-5 w-5" />
            </button>
            <div className="w-16 h-16 rounded-xl bg-[#182236] border border-white/10 flex items-center justify-center text-3xl font-bold">
              {String(minute).padStart(2, '0')}
            </div>
            <button type="button" onClick={() => changeMinute(-1)} className="p-1 text-slate-300 hover:text-white">
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* AM / PM */}
          <div className="flex flex-col gap-2 ml-1">
            <button
              type="button"
              onClick={() => setPeriod('AM')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                period === 'AM' ? 'bg-orange-500 text-white' : 'bg-[#182236] text-slate-400 hover:text-white'
              }`}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => setPeriod('PM')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                period === 'PM' ? 'bg-orange-500 text-white' : 'bg-[#182236] text-slate-400 hover:text-white'
              }`}
            >
              PM
            </button>
          </div>
        </div>

        <hr className="border-white/10" />

        {/* Quick minute presets */}
        <div className="grid grid-cols-4 gap-2">
          {[0, 15, 30, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinute(m)}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                minute === m ? 'bg-indigo-500 text-white' : 'bg-[#182236] text-slate-300 hover:text-white'
              }`}
            >
              :{String(m).padStart(2, '0')}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDone}
          className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-sm font-bold text-white transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState({
    workStartTime: '09:30',
    workEndTime: '18:30',
    lateThresholdMinutes: 15,
    defaultAssignmentStrategy: 'round_robin',
    dncEnforcement: true,
    timezone: 'Asia/Kolkata',
  });
  const [saved, setSaved] = useState(false);
  const [clockField, setClockField] = useState<'workStartTime' | 'workEndTime' | null>(null);

  useEffect(() => {
    api.get('/operations/settings').then((r) => {
      if (r.data.data?.settings) setSettings((s) => ({ ...s, ...r.data.data.settings }));
    }).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.put('/operations/settings', settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Company Settings</h1>
        <p className="text-sm text-slate-500">Configure telecalling rules, DNC compliance, and attendance defaults.</p>
      </div>
      <form onSubmit={handleSave} className="card p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-navy-700 mb-1">Work Start Time</label>
            <button
              type="button"
              onClick={() => setClockField('workStartTime')}
              className="input-field flex items-center justify-between text-left hover:border-brand-600"
            >
              <span className="font-semibold text-navy-900">{format12Hour(settings.workStartTime)}</span>
              <Clock className="h-4 w-4 text-orange-500" />
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-700 mb-1">Work End Time</label>
            <button
              type="button"
              onClick={() => setClockField('workEndTime')}
              className="input-field flex items-center justify-between text-left hover:border-brand-600"
            >
              <span className="font-semibold text-navy-900">{format12Hour(settings.workEndTime)}</span>
              <Clock className="h-4 w-4 text-orange-500" />
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-navy-700 mb-1">Default Lead Assignment Strategy</label>
          <select className="input-field" value={settings.defaultAssignmentStrategy} onChange={(e) => setSettings({ ...settings, defaultAssignmentStrategy: e.target.value })}>
            <option value="round_robin">Round-Robin</option>
            <option value="equal_distribution">Equal Distribution</option>
            <option value="manual">Manual</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-navy-800">
          <input type="checkbox" checked={settings.dncEnforcement} onChange={(e) => setSettings({ ...settings, dncEnforcement: e.target.checked })} />
          Enforce Do Not Call (DNC) exclusion in calling queues
        </label>
        <div className="flex items-center justify-between pt-2">
          {saved ? <span className="text-sm text-emerald-700 font-medium">Settings saved!</span> : <span />}
          <button type="submit" className="btn-primary"><Save className="h-4 w-4" /> Save Settings</button>
        </div>
      </form>

      {clockField && (
        <TimeClockModal
          title={clockField === 'workStartTime' ? 'SET WORK START TIME' : 'SET WORK END TIME'}
          value={settings[clockField]}
          onSave={(val) => setSettings((s) => ({ ...s, [clockField]: val }))}
          onClose={() => setClockField(null)}
        />
      )}
    </div>
  );
};
