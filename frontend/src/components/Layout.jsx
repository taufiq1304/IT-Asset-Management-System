import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Laptop, ArrowLeftRight, ShieldCheck, Wrench, LifeBuoy,
  ShoppingCart, Building2, Boxes, Trash2, Users, FileBarChart, Bell,
  ClipboardList, Settings, LogOut, Menu, X, QrCode, ShieldAlert, ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, perm: 'DASHBOARD_VIEW' },
    ],
  },
  {
    label: 'Asset Lifecycle',
    items: [
      { to: '/assets', label: 'Assets', icon: Laptop, perm: 'ASSET_VIEW' },
      { to: '/transfers', label: 'Assignments & Transfers', icon: ArrowLeftRight, any: ['ASSET_VIEW', 'ASSET_ASSIGN', 'ASSET_TRANSFER'] },
      { to: '/warranties', label: 'Warranties & Claims', icon: ShieldCheck, any: ['WARRANTY_VIEW', 'WARRANTY_CLAIM'] },
      { to: '/maintenance', label: 'Maintenance & Repairs', icon: Wrench, any: ['MAINTENANCE_MANAGE', 'ASSET_REPAIR', 'ASSET_VIEW'] },
      { to: '/retirements', label: 'Retirement & Disposal', icon: Trash2, any: ['ASSET_RETIRE', 'ASSET_DISPOSE'] },
    ],
  },
  {
    label: 'Operations & Supply',
    items: [
      { to: '/tickets', label: 'IT Service Requests', icon: LifeBuoy, any: ['TICKET_CREATE', 'TICKET_MANAGE'] },
      { to: '/procurement', label: 'Procurement & POs', icon: ShoppingCart, any: ['PROCUREMENT_MANAGE', 'REQUEST_APPROVE'] },
      { to: '/vendors', label: 'Vendors & Contracts', icon: Building2, any: ['VENDOR_MANAGE', 'PROCUREMENT_MANAGE', 'WARRANTY_VIEW'] },
      { to: '/inventory', label: 'Inventory Stock', icon: Boxes, any: ['INVENTORY_MANAGE', 'ASSET_VIEW'] },
    ],
  },
  {
    label: 'Governance & Admin',
    items: [
      { to: '/organization', label: 'Organization & Catalog', icon: Building2, any: ['SETTINGS_MANAGE', 'USER_VIEW', 'ASSET_CREATE'] },
      { to: '/users', label: 'Users & RBAC', icon: Users, any: ['USER_VIEW', 'ROLE_MANAGE'] },
      { to: '/reports', label: 'Reports & Exports', icon: FileBarChart, perm: 'REPORT_VIEW' },
      { to: '/audit-logs', label: 'Audit Trail', icon: ClipboardList, perm: 'AUDIT_VIEW' },
      { to: '/settings', label: 'Settings & Security', icon: Settings, perm: 'DASHBOARD_VIEW' },
    ],
  },
];

export default function Layout() {
  const { user, logout, hasPermission, hasAnyPermission } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [scanInput, setScanInput] = useState('');
  const [profileMenu, setProfileMenu] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/notifications?limit=1')
      .then((res) => {
        if (active) setUnreadCount(res.data?.meta?.unread || 0);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleScanSubmit = (e) => {
    e.preventDefault();
    const val = scanInput.trim();
    if (!val) return;
    const token = val.includes('/scan/') ? val.split('/scan/').pop() : val;
    setScanInput('');
    navigate(`/scan/${encodeURIComponent(token)}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const canSeeItem = (item) => {
    if (item.perm) return hasPermission(item.perm);
    if (item.any) return hasAnyPermission(...item.any);
    return true;
  };

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-bold text-white tracking-tight">AssetGuard</div>
          <div className="text-[11px] text-slate-400">Enterprise ITAM</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter(canSeeItem);
          if (!visible.length) return null;
          return (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
              <div className="space-y-1">
                {visible.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="rounded-xl bg-slate-800/70 px-3 py-2.5">
          <div className="text-xs font-semibold text-white truncate">
            {user?.firstName} {user?.lastName}
          </div>
          <div className="text-[11px] text-indigo-300 truncate">{user?.role?.name?.replace(/_/g, ' ')}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">{navContent}</aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur">
          <div className="flex items-center gap-3 flex-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleScanSubmit} className="hidden sm:flex items-center max-w-sm w-full relative">
              <QrCode className="h-4 w-4 text-slate-400 absolute left-3" />
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Paste QR token or scan URL..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/notifications"
              className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                onClick={() => setProfileMenu((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                  {user?.firstName?.[0]}{user?.lastName?.[0]}
                </div>
                <span className="hidden md:inline font-medium text-slate-700">{user?.firstName}</span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {profileMenu && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white py-2 shadow-lg z-40"
                  onMouseLeave={() => setProfileMenu(false)}
                >
                  <div className="border-b border-slate-100 px-4 py-2">
                    <div className="text-sm font-semibold text-slate-900">{user?.firstName} {user?.lastName}</div>
                    <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                  </div>
                  <Link
                    to="/settings"
                    onClick={() => setProfileMenu(false)}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-4 w-4" /> Profile & Security
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
