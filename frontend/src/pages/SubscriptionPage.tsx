import React, { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { api } from '../services/api';

export const SubscriptionPage: React.FC = () => {
  const [data, setData] = useState<{
    company: { name: string; status: string; maxEmployees: number; maxLeads: number };
    plans: { _id: string; name: string; description?: string; monthlyPrice: number; yearlyPrice: number; maxEmployees: number; maxLeads: number }[];
  } | null>(null);
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/subscriptions/current').then((r) => setData(r.data.data));
  }, []);

  const handleUpgrade = async (planId: string) => {
    const { data: res } = await api.post('/subscriptions/create-order', { planId, billingCycle: cycle });
    setMsg(`Razorpay order ${res.data.orderId} created for ₹${res.data.amount}. Complete checkout with Razorpay SDK in production.`);
  };

  if (!data) return <div className="p-8 text-center text-slate-500">Loading subscription...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2"><CreditCard className="h-6 w-6 text-brand-600" /> Subscription & Billing</h1>
          <p className="text-sm text-slate-500">
            Workspace status: <strong className="uppercase text-brand-700">{data.company.status}</strong> • Limits: {data.company.maxEmployees} employees, {data.company.maxLeads.toLocaleString()} leads
          </p>
        </div>
        <div className="flex rounded-lg bg-slate-200 p-1 text-xs font-semibold">
          <button onClick={() => setCycle('monthly')} className={`px-3 py-1.5 rounded ${cycle === 'monthly' ? 'bg-white shadow-sm' : ''}`}>Monthly</button>
          <button onClick={() => setCycle('yearly')} className={`px-3 py-1.5 rounded ${cycle === 'yearly' ? 'bg-white shadow-sm' : ''}`}>Yearly</button>
        </div>
      </div>

      {msg && <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {data.plans.map((p) => (
          <div key={p._id} className="card p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-navy-900">{p.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{p.description}</p>
              <p className="text-3xl font-bold text-brand-700 mt-4">
                ₹{(cycle === 'yearly' ? p.yearlyPrice : p.monthlyPrice).toLocaleString('en-IN')}
                <span className="text-xs font-normal text-slate-500">/{cycle === 'yearly' ? 'year' : 'month'}</span>
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                <li>• Up to {p.maxEmployees} employees</li>
                <li>• Up to {p.maxLeads.toLocaleString()} leads</li>
              </ul>
            </div>
            <button onClick={() => handleUpgrade(p._id)} className="btn-primary w-full mt-6">
              Select {p.name}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
