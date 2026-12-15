import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, PhoneCall, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

export const LoginPage: React.FC = () => {
  const { login, registerCompany } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Wake up Render free-tier backend in the background as soon as the login page opens
  useEffect(() => {
    api.get('/health').catch(() => {});
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [phone, setPhone] = useState('');
  const [industry, setIndustry] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await registerCompany({ companyName, adminName, email, phone, password, industry });
      navigate(user.role === 'super_admin' ? '/super-admin' : '/dashboard');
    } catch (err: unknown) {
      const e = err as { code?: string; response?: { status?: number; data?: { message?: string } } };
      let msg = e?.response?.data?.message;
      if (!msg) {
        if (e?.code === 'ECONNABORTED') {
          msg = 'Server took too long to respond. Please check backend & MongoDB Atlas connection.';
        } else if (!e?.response) {
          msg = 'Cannot connect to backend API. Check VITE_API_URL in Vercel frontend settings.';
        } else {
          msg = `Login failed (HTTP ${e.response.status}). Please check your credentials.`;
        }
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-navy-900 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-600 flex items-center justify-center">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Skenetic CallFlow</h1>
              <p className="text-xs text-navy-200">Manage Calls. Track Follow-ups. Convert More Leads.</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="flex rounded-lg bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                mode === 'register' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Register Company
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-navy-700 mb-1">Company Name</label>
                  <input
                    className="input-field"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Acme Sales Pvt Ltd"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-navy-700 mb-1">Admin Name</label>
                    <input
                      className="input-field"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Full Name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy-700 mb-1">Phone</label>
                    <input
                      className="input-field"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 9876543210"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-700 mb-1">Industry (Optional)</label>
                  <input
                    className="input-field"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="Real Estate, EdTech, Agency..."
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Work Email</label>
              <input
                type="email"
                name="callflow_work_email"
                autoComplete="off"
                className="input-field"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your work email"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="callflow_work_password"
                  autoComplete="new-password"
                  className="input-field pr-10"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-navy-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In to Workspace' : 'Start Free Trial'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Multi-Tenant Isolated SaaS by Skenetic Digital</span>
          </div>
        </div>
      </div>
    </div>
  );
};
