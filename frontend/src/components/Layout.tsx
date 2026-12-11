import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  Clock,
  CreditCard,
  FileText,
  Headphones,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Phone,
  PhoneCall,
  PhoneForwarded,
  Settings,
  Shield,
  Target,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';

interface NavItem {
  label: string;
  path: string;
  icon: React.FC<{ className?: string }>;
  roles: string[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['company_admin', 'manager', 'telecaller'] },
  { label: 'Super Admin', path: '/super-admin', icon: Building2, roles: ['super_admin'] },
  { label: 'My Leads', path: '/my-leads', icon: PhoneForwarded, roles: ['telecaller'] },
  { label: 'All Leads', path: '/leads', icon: Users, roles: ['company_admin', 'manager'] },
  { label: 'Calling', path: '/calling', icon: PhoneCall, roles: ['telecaller', 'manager', 'company_admin'] },
  { label: 'Call History', path: '/call-history', icon: Headphones, roles: ['telecaller', 'manager', 'company_admin'] },
  { label: 'Follow-ups', path: '/followups', icon: CalendarClock, roles: ['telecaller', 'manager', 'company_admin'] },
  { label: 'Employees', path: '/employees', icon: Users, roles: ['company_admin', 'manager'] },
  { label: 'Performance', path: '/performance', icon: TrendingUp, roles: ['company_admin', 'manager'] },
  { label: 'Targets', path: '/targets', icon: Target, roles: ['company_admin', 'manager', 'telecaller'] },
  { label: 'Scripts', path: '/scripts', icon: FileText, roles: ['company_admin', 'manager', 'telecaller'] },
  { label: 'Reports', path: '/reports', icon: BarChart3, roles: ['company_admin', 'manager'] },
  { label: 'Attendance', path: '/attendance', icon: Clock, roles: ['company_admin', 'manager', 'telecaller'] },
  { label: 'Subscription', path: '/subscription', icon: CreditCard, roles: ['company_admin'] },
  { label: 'Notifications', path: '/notifications', icon: Bell, roles: ['company_admin', 'manager', 'telecaller', 'super_admin'] },
  { label: 'Settings', path: '/settings', icon: Settings, roles: ['company_admin', 'super_admin'] },
];

function getRoleTitle(role?: string): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'company_admin':
      return 'Company Admin';
    case 'manager':
      return 'Manager';
    case 'telecaller':
      return 'Telecaller';
    default:
      return 'User';
  }
}

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);

  // Telecaller shows personal name; Company Admin / Manager / Super Admin show role title
  const roleTitle = getRoleTitle(user?.role);
  const displayName = user?.role === 'telecaller' ? user?.name || 'Telecaller' : roleTitle;
  const avatarInitial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    if (!user || user.role === 'super_admin') return;
    const fetchCount = () => {
      api
        .get('/operations/notifications')
        .then((res) => setUnreadCount(res.data?.data?.unreadCount || 0))
        .catch(() => {});
    };
    fetchCount();
    const timer = setInterval(fetchCount, 60000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const visibleItems = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-navy-800">
          <Link to={user?.role === 'super_admin' ? '/super-admin' : '/dashboard'} className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">Skenetic CallFlow</div>
              <div className="text-[11px] text-navy-300 truncate max-w-[140px]">
                {user?.companyName || 'Telecalling CRM'}
              </div>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-navy-300 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-600 text-white'
                    : 'text-navy-200 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-navy-800">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{displayName}</p>
              {user?.role === 'telecaller' && (
                <p className="text-xs text-navy-300">Telecaller</p>
              )}
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg text-navy-300 hover:bg-navy-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-navy-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-navy-800 hidden sm:inline">
              {user?.companyName || 'Skenetic CallFlow'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg text-navy-600 hover:bg-slate-100"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            {/* Clickable Profile Avatar + Details Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="h-9 w-9 rounded-full bg-navy-900 text-white text-sm font-bold flex items-center justify-center hover:bg-brand-600 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                title="View Account Details"
              >
                {avatarInitial}
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden z-50">
                  <div className="bg-navy-900 px-4 py-3.5 text-white flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-brand-600 flex items-center justify-center text-base font-bold shrink-0">
                      {avatarInitial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{displayName}</p>
                      <p className="text-xs text-navy-200 truncate">{user?.companyName || 'Skenetic Digital'}</p>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5 text-xs text-navy-800">
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-brand-600 shrink-0" />
                      <span className="text-slate-500">Access:</span>
                      <span className="font-semibold">{roleTitle}</span>
                    </div>
                    {user?.role === 'telecaller' && user?.name && (
                      <div className="flex items-center gap-2.5">
                        <Users className="h-4 w-4 text-brand-600 shrink-0" />
                        <span className="text-slate-500">Name:</span>
                        <span className="font-semibold truncate">{user.name}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 text-brand-600 shrink-0" />
                      <span className="truncate font-medium">{user?.email}</span>
                    </div>
                    {user?.phone && (
                      <div className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 text-brand-600 shrink-0" />
                        <span className="font-medium">{user.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 p-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
