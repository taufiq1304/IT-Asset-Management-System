import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, QrCode } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  Can, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

const STATUSES = [
  'REQUESTED', 'APPROVED', 'ORDERED', 'RECEIVED', 'VERIFIED', 'IN_STOCK',
  'ASSIGNED', 'IN_USE', 'UNDER_REPAIR', 'IN_TRANSIT', 'LOST', 'STOLEN', 'RETIRED', 'DISPOSED',
];

export default function AssetsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [lookups, setLookups] = useState({ categories: [], models: [], vendors: [], locations: [], departments: [] });
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: '', assetTag: '', serialNumber: '', categoryId: '', modelId: '',
    vendorId: '', locationId: '', departmentId: '', purchaseDate: '', purchaseCost: '', condition: 'NEW', notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      const res = await api.get(`/assets?${params}`);
      setRows(res.data?.data || []);
      setMeta(res.data?.meta || null);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([
      api.get('/org/categories?limit=100'),
      api.get('/org/models?limit=100'),
      api.get('/org/vendors?limit=100'),
      api.get('/org/locations?limit=100'),
      api.get('/org/departments?limit=100'),
    ]).then(([c, m, v, l, d]) => {
      setLookups({
        categories: c.data?.data || [],
        models: m.data?.data || [],
        vendors: v.data?.data || [],
        locations: l.data?.data || [],
        departments: d.data?.data || [],
      });
    }).catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.purchaseCost) delete payload.purchaseCost;
      if (!payload.purchaseDate) delete payload.purchaseDate;
      if (!payload.serialNumber) delete payload.serialNumber;
      if (!payload.assetTag) delete payload.assetTag;
      await api.post('/assets', payload);
      toast.success('Asset created');
      setCreateOpen(false);
      setForm({ name: '', assetTag: '', serialNumber: '', categoryId: '', modelId: '', vendorId: '', locationId: '', departmentId: '', purchaseDate: '', purchaseCost: '', condition: 'NEW', notes: '' });
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'assetTag',
      label: 'Asset Tag',
      render: (r) => (
        <div>
          <div className="font-semibold text-indigo-600">{r.assetTag}</div>
          <div className="text-xs text-slate-400">{r.assetCode}</div>
        </div>
      ),
    },
    {
      key: 'name',
      label: 'Asset',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.name}</div>
          <div className="text-xs text-slate-500">{r.serialNumber || 'No S/N'}</div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (r) => r.AssetCategory?.name || '—' },
    { key: 'location', label: 'Location', render: (r) => r.Location?.name || '—' },
    {
      key: 'assignee',
      label: 'Current User',
      render: (r) => r.currentUser ? `${r.currentUser.firstName} ${r.currentUser.lastName}` : <span className="text-slate-400">Unassigned</span>,
    },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'qr',
      label: 'QR',
      render: (r) => (
        <button
          onClick={(e) => { e.stopPropagation(); navigate(`/assets/${r.id}`); }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
          title="View details & QR"
        >
          <QrCode className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="IT Assets"
        subtitle="Track hardware, software, lifecycle status, assignments, and QR tags"
        actions={
          <Can permission="ASSET_CREATE">
            <button onClick={() => setCreateOpen(true)} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Add Asset
            </button>
          </Can>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search tag, code, serial, name..."
        meta={meta}
        onPageChange={setPage}
        onRowClick={(r) => navigate(`/assets/${r.id}`)}
        filters={
          <>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={`${inputCls} w-40`}>
              <option value="">All Statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </select>
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} className={`${inputCls} w-40`}>
              <option value="">All Categories</option>
              {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </>
        }
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register New Asset" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} placeholder="e.g. MacBook Pro 16 M3" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset Tag</label>
            <input value={form.assetTag} onChange={(e) => setForm({ ...form, assetTag: e.target.value })} className={inputCls} placeholder="Auto-generated if empty" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Serial Number</label>
            <input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={inputCls}>
              <option value="">Select category</option>
              {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Model</label>
            <select value={form.modelId} onChange={(e) => setForm({ ...form, modelId: e.target.value })} className={inputCls}>
              <option value="">Select model</option>
              {lookups.models.map((m) => <option key={m.id} value={m.id}>{m.manufacturer} {m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Vendor</label>
            <select value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })} className={inputCls}>
              <option value="">Select vendor</option>
              {lookups.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
            <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} className={inputCls}>
              <option value="">Select location</option>
              {lookups.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
            <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputCls}>
              <option value="">Select department</option>
              {lookups.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Purchase Cost (USD)</label>
            <input type="number" step="0.01" min="0" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Purchase Date</label>
            <input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Condition</label>
            <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className={inputCls}>
              {['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" disabled={saving} className={btnPrimary}>{saving ? 'Saving...' : 'Create Asset'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
