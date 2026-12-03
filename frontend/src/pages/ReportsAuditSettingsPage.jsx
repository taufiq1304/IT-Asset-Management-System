import React, { useCallback, useEffect, useState } from 'react';
import { Download, CheckCheck, RefreshCw } from 'lucide-react';
import api, { downloadBlob, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Can, Card, DataTable, PageHeader, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

const REPORT_LABELS = {
  'asset-inventory': 'Asset Inventory',
  'asset-assignments': 'Asset Assignments',
  'asset-lifecycle': 'Asset Lifecycle',
  'warranties': 'Warranties',
  'expiring-warranties': 'Expiring Warranties',
  'warranty-claims': 'Warranty Claims',
  'maintenance': 'Maintenance',
  'repair-costs': 'Repair Costs',
  'procurement': 'Procurement',
  'vendor-performance': 'Vendor Performance',
  'asset-utilization': 'Asset Utilization',
  'depreciation': 'Depreciation',
  'retirements': 'Retirement & Disposal',
  'tickets': 'IT Tickets',
  'audit-logs': 'Audit Logs',
};

export function ReportsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [selected, setSelected] = useState('asset-inventory');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const types = Object.keys(REPORT_LABELS).filter((k) => k !== 'audit-logs' || hasPermission('AUDIT_VIEW'));

  const loadReport = useCallback(async (type) => {
    setLoading(true);
    try {
      const res = await api.get(`/reports/${type}?format=json`);
      setReport(res.data?.data);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { loadReport(selected); }, [selected, loadReport]);

  const exportFormat = async (format) => {
    try {
      await downloadBlob(`/reports/${selected}?format=${format}`, `${selected}.${format}`);
      toast.success(`Exported ${format.toUpperCase()}`);
    } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <div>
      <PageHeader
        title="Reports & Analytics Center"
        subtitle="Generate operational, financial, compliance, and lifecycle reports in CSV, Excel, or PDF"
        actions={
          <>
            <button onClick={() => exportFormat('csv')} className={btnSecondary}><Download className="h-4 w-4" /> CSV</button>
            <button onClick={() => exportFormat('xlsx')} className={btnSecondary}><Download className="h-4 w-4" /> Excel</button>
            <button onClick={() => exportFormat('pdf')} className={btnPrimary}><Download className="h-4 w-4" /> PDF</button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {types.map((t) => (
          <button
            key={t}
            onClick={() => setSelected(t)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              selected === t ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {REPORT_LABELS[t]}
          </button>
        ))}
      </div>

      <DataTable
        columns={(report?.columns || []).map((c) => ({ key: c.key, label: c.label }))}
        rows={report?.rows || []}
        loading={loading}
      />
    </div>
  );
}

export function NotificationsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications?limit=50');
      setRows(res.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    toast.success('All notifications marked as read');
    load();
  };

  const markOne = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Warranty expiry alerts, ticket assignments, transfer approvals, and stock warnings"
        actions={<button onClick={markAll} className={btnSecondary}><CheckCheck className="h-4 w-4" /> Mark All Read</button>}
      />

      <Card>
        {loading ? <p className="text-sm text-slate-500 py-8 text-center">Loading...</p> : (
          <div className="divide-y divide-slate-100">
            {rows.map((n) => (
              <div key={n.id} className={`flex items-start justify-between py-3 px-2 rounded-xl ${n.readAt ? 'opacity-65' : 'bg-indigo-50/40'}`}>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                  <p className="text-sm text-slate-600 mt-0.5">{n.message}</p>
                  <span className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</span>
                </div>
                {!n.readAt && (
                  <button onClick={() => markOne(n.id)} className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 shrink-0 ml-4">
                    Mark read
                  </button>
                )}
              </div>
            ))}
            {!rows.length && <p className="text-sm text-slate-400 py-10 text-center">You have no notifications.</p>}
          </div>
        )}
      </Card>
    </div>
  );
}

export function AuditLogsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '25' });
      if (search) qs.set('search', search);
      const res = await api.get(`/audit-logs?${qs}`);
      setRows(res.data?.data || []);
      setMeta(res.data?.meta || null);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [page, search, toast]);

  useEffect(() => { load(); }, [load]);

  const cols = [
    { key: 'createdAt', label: 'Timestamp', render: (r) => new Date(r.createdAt).toLocaleString() },
    { key: 'actor', label: 'Actor', render: (r) => r.User ? `${r.User.firstName} ${r.User.lastName}` : 'Anonymous/System' },
    { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-xs font-semibold text-indigo-700">{r.action}</span> },
    { key: 'entityType', label: 'Entity' },
    { key: 'entityId', label: 'Record ID', render: (r) => <span className="font-mono text-xs text-slate-500">{r.entityId || '—'}</span> },
    { key: 'ipAddress', label: 'IP Address' },
  ];

  return (
    <div>
      <PageHeader title="Immutable Audit Trail" subtitle="Append-only security, access, lifecycle, and configuration logs" />
      <DataTable
        columns={cols}
        rows={rows}
        loading={loading}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        meta={meta}
        onPageChange={setPage}
      />
    </div>
  );
}

export function SettingsPage() {
  const { user, hasPermission, logout } = useAuth();
  const toast = useToast();
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [settings, setSettings] = useState({});

  useEffect(() => {
    if (hasPermission('SETTINGS_MANAGE')) {
      api.get('/settings').then((r) => setSettings(r.data?.data?.settings || {})).catch(() => {});
    }
  }, [hasPermission]);

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', pwForm);
      toast.success('Password changed. Please sign in with your new password.');
      await logout();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/settings', settings);
      toast.success('System settings saved');
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const runScans = async () => {
    try {
      await api.post('/settings/run-scans');
      toast.success('Warranty, low-stock, maintenance, and overdue scans executed');
    } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <div>
      <PageHeader
        title="Settings & Security"
        subtitle={`${user?.email} · ${user?.role?.name?.replace(/_/g, ' ')}`}
        actions={
          <Can permission="SETTINGS_MANAGE">
            <button onClick={runScans} className={btnSecondary}><RefreshCw className="h-4 w-4" /> Run Automated Scans</button>
          </Can>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Change Password" subtitle="Minimum 10 characters with uppercase, lowercase, number, and symbol">
          <form onSubmit={changePassword} className="space-y-4">
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Current Password</label><input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">New Password</label><input type="password" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className={inputCls} /></div>
            <button type="submit" className={btnPrimary}>Update Password</button>
          </form>
        </Card>

        <Can permission="SETTINGS_MANAGE">
          <Card title="Enterprise Configuration">
            <form onSubmit={saveSettings} className="space-y-4">
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Organization Name</label><input value={settings.companyName || ''} onChange={(e) => setSettings({ ...settings, companyName: e.target.value })} className={inputCls} /></div>
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Default Currency</label><input value={settings.defaultCurrency || 'USD'} onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value })} className={inputCls} /></div>
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Default Useful Life (Years)</label><input type="number" min="1" value={settings.defaultUsefulLifeYears ?? 4} onChange={(e) => setSettings({ ...settings, defaultUsefulLifeYears: Number(e.target.value) })} className={inputCls} /></div>
              <button type="submit" className={btnPrimary}>Save Configuration</button>
            </form>
          </Card>
        </Can>
      </div>
    </div>
  );
}
