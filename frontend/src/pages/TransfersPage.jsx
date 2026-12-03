import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  Can, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export default function TransfersPage() {
  const toast = useToast();
  const [tab, setTab] = useState('transfers');
  const [transfers, setTransfers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [lookups, setLookups] = useState({ assets: [], users: [], departments: [], locations: [] });
  const [form, setForm] = useState({ assetId: '', toUserId: '', toDepartmentId: '', toLocationId: '', reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, aRes] = await Promise.all([
        api.get('/assets/transfers?limit=50'),
        api.get('/assets/assignments?limit=50'),
      ]);
      setTransfers(tRes.data?.data || []);
      setAssignments(aRes.data?.data || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([
      api.get('/assets?limit=100'),
      api.get('/users?limit=100'),
      api.get('/org/departments?limit=100'),
      api.get('/org/locations?limit=100'),
    ]).then(([a, u, d, l]) => {
      setLookups({
        assets: a.data?.data || [],
        users: u.data?.data || [],
        departments: d.data?.data || [],
        locations: l.data?.data || [],
      });
    }).catch(() => {});
  }, []);

  const createTransfer = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.toUserId) delete payload.toUserId;
      if (!payload.toDepartmentId) delete payload.toDepartmentId;
      if (!payload.toLocationId) delete payload.toLocationId;
      await api.post('/assets/transfers', payload);
      toast.success('Transfer request created');
      setOpen(false);
      setForm({ assetId: '', toUserId: '', toDepartmentId: '', toLocationId: '', reason: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const act = async (id, action) => {
    try {
      await api.post(`/assets/transfers/${id}/${action}`);
      toast.success(`Transfer ${action} completed`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const transferCols = [
    { key: 'transferNumber', label: 'Transfer #' },
    { key: 'asset', label: 'Asset', render: (r) => `${r.Asset?.assetTag || ''} — ${r.Asset?.name || ''}` },
    { key: 'from', label: 'From', render: (r) => r.fromUser ? `${r.fromUser.firstName} ${r.fromUser.lastName}` : (r.fromLocation?.name || r.fromDepartment?.name || 'Stock') },
    { key: 'to', label: 'To', render: (r) => r.toUser ? `${r.toUser.firstName} ${r.toUser.lastName}` : (r.toLocation?.name || r.toDepartment?.name || '—') },
    { key: 'reason', label: 'Reason' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.status === 'REQUESTED' && (
            <>
              <Can any={['ASSET_TRANSFER', 'REQUEST_APPROVE']}>
                <button onClick={() => act(r.id, 'approve')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700">Approve</button>
                <button onClick={() => act(r.id, 'reject')} className="rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-700">Reject</button>
              </Can>
            </>
          )}
          {r.status === 'APPROVED' && (
            <Can permission="ASSET_TRANSFER">
              <button onClick={() => act(r.id, 'dispatch')} className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-medium text-white">Dispatch</button>
            </Can>
          )}
          {r.status === 'IN_TRANSIT' && (
            <button onClick={() => act(r.id, 'accept')} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white">Accept</button>
          )}
        </div>
      ),
    },
  ];

  const assignmentCols = [
    { key: 'asset', label: 'Asset', render: (r) => `${r.Asset?.assetTag || ''} — ${r.Asset?.name || ''}` },
    { key: 'assignee', label: 'Employee', render: (r) => r.assignee ? `${r.assignee.firstName} ${r.assignee.lastName}` : '—' },
    { key: 'department', label: 'Department', render: (r) => r.Department?.name || '—' },
    { key: 'assignedAt', label: 'Assigned Date', render: (r) => new Date(r.assignedAt).toLocaleDateString() },
    { key: 'returnedAt', label: 'Returned Date', render: (r) => r.returnedAt ? new Date(r.returnedAt).toLocaleDateString() : 'Active' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Assignments & Transfers"
        subtitle="Manage employee assignments and inter-department / inter-location transfers"
        actions={
          <Can permission="ASSET_TRANSFER">
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Request Transfer</button>
          </Can>
        }
      />

      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab('transfers')} className={tab === 'transfers' ? btnPrimary : btnSecondary}>Transfers ({transfers.length})</button>
        <button onClick={() => setTab('assignments')} className={tab === 'assignments' ? btnPrimary : btnSecondary}>Assignment History ({assignments.length})</button>
      </div>

      {tab === 'transfers' ? (
        <DataTable columns={transferCols} rows={transfers} loading={loading} />
      ) : (
        <DataTable columns={assignmentCols} rows={assignments} loading={loading} />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Request Asset Transfer">
        <form onSubmit={createTransfer} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset *</label>
            <select required value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className={inputCls}>
              <option value="">Select asset</option>
              {lookups.assets.filter((a) => ['IN_STOCK', 'ASSIGNED', 'IN_USE'].includes(a.status)).map((a) => (
                <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target User</label>
            <select value={form.toUserId} onChange={(e) => setForm({ ...form, toUserId: e.target.value })} className={inputCls}>
              <option value="">Optional — stock or dept transfer</option>
              {lookups.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Department</label>
            <select value={form.toDepartmentId} onChange={(e) => setForm({ ...form, toDepartmentId: e.target.value })} className={inputCls}>
              <option value="">Keep current</option>
              {lookups.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Location</label>
            <select value={form.toLocationId} onChange={(e) => setForm({ ...form, toLocationId: e.target.value })} className={inputCls}>
              <option value="">Keep current</option>
              {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason *</label>
            <textarea required rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputCls} />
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
