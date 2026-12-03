import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Can, Card, DataTable, Modal, PageHeader, StatCard, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export function MaintenancePage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ assetId: '', maintenanceType: 'CORRECTIVE', priority: 'MEDIUM', problem: '', cost: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, aRes] = await Promise.all([
        api.get('/operations/maintenance?limit=50'),
        api.get('/operations/maintenance/analytics').catch(() => ({ data: { data: null } })),
      ]);
      setRows(mRes.data?.data || []);
      setAnalytics(aRes.data?.data || null);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/assets?limit=100').then((r) => setAssets(r.data?.data || [])).catch(() => {}); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/operations/maintenance', { ...form, cost: form.cost ? Number(form.cost) : undefined });
      toast.success('Maintenance ticket created');
      setOpen(false);
      setForm({ assetId: '', maintenanceType: 'CORRECTIVE', priority: 'MEDIUM', problem: '', cost: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const setStatus = async (id, status) => {
    try {
      await api.put(`/operations/maintenance/${id}`, { status });
      toast.success(`Updated to ${status}`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const cols = [
    { key: 'recordNumber', label: 'Record #' },
    { key: 'asset', label: 'Asset', render: (r) => `${r.Asset?.assetTag || ''} — ${r.Asset?.name || ''}` },
    { key: 'maintenanceType', label: 'Type' },
    { key: 'priority', label: 'Priority', render: (r) => <StatusBadge value={r.priority} /> },
    { key: 'problem', label: 'Problem', render: (r) => <span className="max-w-xs block truncate">{r.problem}</span> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <Can any={['MAINTENANCE_MANAGE', 'ASSET_REPAIR']}>
          <div className="flex gap-1">
            {r.status === 'OPEN' && <button onClick={() => setStatus(r.id, 'IN_PROGRESS')} className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs text-white">Start</button>}
            {['OPEN', 'IN_PROGRESS', 'WAITING_PARTS'].includes(r.status) && (
              <button onClick={() => setStatus(r.id, 'COMPLETED')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Complete</button>
            )}
          </div>
        </Can>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Maintenance & Repairs"
        subtitle="Preventive schedules, corrective repairs, and failure analytics"
        actions={
          <Can any={['MAINTENANCE_MANAGE', 'ASSET_REPAIR']}>
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Log Maintenance</button>
          </Can>
        }
      />

      {analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Completed Repairs" value={analytics.repairCount} tone="indigo" />
          <StatCard label="Total Repair Cost" value={`$${analytics.repairCost.toLocaleString()}`} tone="rose" />
          <StatCard label="Avg Repair Duration" value={`${analytics.averageRepairHours} hrs`} tone="amber" />
        </div>
      )}

      <DataTable columns={cols} rows={rows} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title="Create Maintenance Record">
        <form onSubmit={create} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset *</label>
            <select required value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className={inputCls}>
              <option value="">Select asset</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
              <select value={form.maintenanceType} onChange={(e) => setForm({ ...form, maintenanceType: e.target.value })} className={inputCls}>
                <option value="CORRECTIVE">CORRECTIVE</option>
                <option value="PREVENTIVE">PREVENTIVE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Problem / Work Scope *</label>
            <textarea required rows={3} value={form.problem} onChange={(e) => setForm({ ...form, problem: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Estimated Cost</label>
            <input type="number" step="0.01" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function TicketsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: 'NEW_LAPTOP', priority: 'MEDIUM', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/operations/tickets?limit=50');
      setRows(res.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/operations/tickets', form);
      toast.success('Service request submitted');
      setOpen(false);
      setForm({ category: 'NEW_LAPTOP', priority: 'MEDIUM', description: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const transition = async (id, status) => {
    try {
      await api.post(`/operations/tickets/${id}/transition`, { status });
      toast.success(`Ticket moved to ${status}`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const cols = [
    { key: 'ticketNumber', label: 'Ticket #' },
    { key: 'category', label: 'Category', render: (r) => r.category.replace(/_/g, ' ') },
    { key: 'priority', label: 'Priority', render: (r) => <StatusBadge value={r.priority} /> },
    { key: 'description', label: 'Description', render: (r) => <span className="max-w-xs block truncate">{r.description}</span> },
    { key: 'requester', label: 'Requester', render: (r) => r.requester ? `${r.requester.firstName} ${r.requester.lastName}` : '—' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {hasPermission('TICKET_MANAGE') && r.status === 'OPEN' && (
            <button onClick={() => transition(r.id, 'IN_PROGRESS')} className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs text-white">Start</button>
          )}
          {hasPermission('TICKET_MANAGE') && ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING'].includes(r.status) && (
            <button onClick={() => transition(r.id, 'RESOLVED')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Resolve</button>
          )}
          {r.status === 'RESOLVED' && (
            <button onClick={() => transition(r.id, 'CLOSED')} className="rounded-lg bg-slate-700 px-2.5 py-1 text-xs text-white">Close</button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="IT Service Requests (ITSM)"
        subtitle="Request hardware, replacements, repairs, software, or IT support"
        actions={
          <Can permission="TICKET_CREATE">
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> New Request</button>
          </Can>
        }
      />

      <DataTable columns={cols} rows={rows} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title="Submit IT Service Request">
        <form onSubmit={create} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {['NEW_LAPTOP', 'REPLACEMENT', 'REPAIR', 'ACCESSORY', 'SOFTWARE', 'TRANSFER', 'WARRANTY', 'OTHER'].map((c) => (
                  <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Description *</label>
            <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function RetirementsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [disposeTarget, setDisposeTarget] = useState(null);
  const [form, setForm] = useState({ assetId: '', reason: '' });
  const [disposeForm, setDisposeForm] = useState({ disposalMethod: 'Certified E-Waste Recycling', certificateNumber: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/operations/retirements?limit=50');
      setRows(res.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get('/assets?limit=100').then((r) => setAssets(r.data?.data || [])).catch(() => {}); }, []);

  const request = async (e) => {
    e.preventDefault();
    try {
      await api.post('/operations/retirements', form);
      toast.success('Retirement request submitted');
      setOpen(false);
      setForm({ assetId: '', reason: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const act = async (id, action, body = {}) => {
    try {
      await api.post(`/operations/retirements/${id}/${action}`, body);
      toast.success(`Retirement ${action} completed`);
      setDisposeTarget(null);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const cols = [
    { key: 'retirementNumber', label: 'Retirement #' },
    { key: 'asset', label: 'Asset', render: (r) => `${r.Asset?.assetTag || ''} — ${r.Asset?.name || ''}` },
    { key: 'reason', label: 'Reason' },
    { key: 'dataWipeStatus', label: 'Data Wipe', render: (r) => <StatusBadge value={r.dataWipeStatus} /> },
    { key: 'certificateNumber', label: 'Certificate #' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.status === 'REQUESTED' && (
            <Can any={['ASSET_RETIRE', 'REQUEST_APPROVE']}>
              <button onClick={() => act(r.id, 'approve')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Approve</button>
              <button onClick={() => act(r.id, 'reject')} className="rounded-lg bg-rose-100 px-2.5 py-1 text-xs text-rose-700">Reject</button>
            </Can>
          )}
          {r.status === 'APPROVED' && (
            <Can any={['ASSET_RETIRE', 'ASSET_DISPOSE']}>
              <button onClick={() => act(r.id, 'verify-wipe')} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white">Verify Wipe</button>
            </Can>
          )}
          {r.status === 'DATA_WIPED' && (
            <Can permission="ASSET_DISPOSE">
              <button onClick={() => setDisposeTarget(r)} className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-white">Dispose</button>
            </Can>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Retirement & Disposal"
        subtitle="Approval, NIST data-wipe verification, and certified asset disposal"
        actions={
          <Can permission="ASSET_RETIRE">
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Request Retirement</button>
          </Can>
        }
      />

      <DataTable columns={cols} rows={rows} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title="Request Asset Retirement">
        <form onSubmit={request} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset *</label>
            <select required value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className={inputCls}>
              <option value="">Select asset</option>
              {assets.filter((a) => !['RETIRED', 'DISPOSED'].includes(a.status)).map((a) => (
                <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason *</label>
            <textarea required rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(disposeTarget)} onClose={() => setDisposeTarget(null)} title="Record Certified Disposal">
        <form onSubmit={(e) => { e.preventDefault(); act(disposeTarget.id, 'dispose', disposeForm); }} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Disposal Method *</label>
            <input required value={disposeForm.disposalMethod} onChange={(e) => setDisposeForm({ ...disposeForm, disposalMethod: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Certificate Number *</label>
            <input required value={disposeForm.certificateNumber} onChange={(e) => setDisposeForm({ ...disposeForm, certificateNumber: e.target.value })} className={inputCls} placeholder="e.g. CERT-2026-004" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDisposeTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Finalize Disposal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
