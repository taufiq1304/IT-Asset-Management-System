import React, { useCallback, useEffect, useState } from 'react';
import { Plus, BarChart2 } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  Can, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export function VendorsPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [perf, setPerf] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', email: '', phone: '', contactName: '', supportEmail: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/org/vendors?limit=50');
      setRows(res.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/org/vendors', form);
      toast.success('Vendor added');
      setOpen(false);
      setForm({ name: '', code: '', email: '', phone: '', contactName: '', supportEmail: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const viewPerf = async (id) => {
    try {
      const res = await api.get(`/org/vendors/${id}/performance`);
      setPerf(res.data?.data);
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const cols = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Vendor' },
    { key: 'contactName', label: 'Contact' },
    { key: 'supportEmail', label: 'Support Email' },
    { key: 'rating', label: 'Rating', render: (r) => r.rating ?? '—' },
    {
      key: 'perf',
      label: 'Analytics',
      render: (r) => (
        <button onClick={() => viewPerf(r.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700">
          <BarChart2 className="h-3.5 w-3.5" /> Performance
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Vendors & Contracts"
        subtitle="Manage hardware/service providers, support contacts, and SLA performance"
        actions={
          <Can permission="VENDOR_MANAGE">
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Add Vendor</button>
          </Can>
        }
      />

      <DataTable columns={cols} rows={rows} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Vendor">
        <form onSubmit={create} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Vendor Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputCls} placeholder="VND-..." /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Contact Name</label><input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Support Email</label><input type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Vendor</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(perf)} onClose={() => setPerf(null)} title={`Vendor Performance — ${perf?.vendor?.name || ''}`}>
        {perf && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Assets Supplied</dt><dd className="text-lg font-bold">{perf.assets}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Total Purchase Spend</dt><dd className="text-lg font-bold">${perf.purchaseTotal.toLocaleString()}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Warranty Claims</dt><dd className="text-lg font-bold">{perf.claims} ({perf.approvedClaims} approved)</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Avg Claim Resolution</dt><dd className="text-lg font-bold">{perf.avgResolutionDays} days</dd></div>
            <div className="rounded-xl bg-slate-50 p-3 col-span-2"><dt className="text-xs text-slate-500">Total Repair Cost</dt><dd className="text-lg font-bold">${perf.repairCost.toLocaleString()}</dd></div>
          </dl>
        )}
      </Modal>
    </div>
  );
}

export function InventoryPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState(null);
  const [form, setForm] = useState({ name: '', itemType: 'CONSUMABLE', quantity: 10, reorderLevel: 5, unitCost: '' });
  const [moveForm, setMoveForm] = useState({ movementType: 'IN', quantity: 1, reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/inventory?limit=50');
      setRows(res.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory', {
        ...form,
        quantity: Number(form.quantity),
        reorderLevel: Number(form.reorderLevel),
        unitCost: form.unitCost ? Number(form.unitCost) : undefined,
      });
      toast.success('Inventory item created');
      setOpen(false);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const submitMove = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/inventory/${moveTarget.id}/move`, { ...moveForm, quantity: Number(moveForm.quantity) });
      toast.success('Stock updated');
      setMoveTarget(null);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const cols = [
    { key: 'sku', label: 'SKU' },
    { key: 'name', label: 'Item' },
    { key: 'itemType', label: 'Type' },
    { key: 'location', label: 'Location', render: (r) => r.Location?.name || 'Central' },
    {
      key: 'quantity',
      label: 'On Hand',
      render: (r) => (
        <span className={r.quantity <= r.reorderLevel ? 'font-bold text-rose-600' : 'font-semibold text-slate-800'}>
          {r.quantity} {r.quantity <= r.reorderLevel ? '(Low)' : ''}
        </span>
      ),
    },
    { key: 'reorderLevel', label: 'Reorder At' },
    {
      key: 'actions',
      label: 'Stock',
      render: (r) => (
        <Can permission="INVENTORY_MANAGE">
          <button onClick={() => setMoveTarget(r)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50">
            Adjust / Move
          </button>
        </Can>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Inventory & Consumables"
        subtitle="Track accessories, consumables, stock movements, and low-stock thresholds"
        actions={
          <Can permission="INVENTORY_MANAGE">
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Add Stock Item</button>
          </Can>
        }
      />

      <DataTable columns={cols} rows={rows} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title="New Inventory Item">
        <form onSubmit={create} className="space-y-4">
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Item Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
              <select value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })} className={inputCls}>
                <option value="ACCESSORY">ACCESSORY</option>
                <option value="CONSUMABLE">CONSUMABLE</option>
              </select>
            </div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Opening Qty</label><input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Reorder Level</label><input type="number" min="0" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Unit Cost</label><input type="number" min="0" step="0.01" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Item</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(moveTarget)} onClose={() => setMoveTarget(null)} title={`Stock Movement — ${moveTarget?.name || ''}`}>
        <form onSubmit={submitMove} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Movement Type</label>
              <select value={moveForm.movementType} onChange={(e) => setMoveForm({ ...moveForm, movementType: e.target.value })} className={inputCls}>
                {['IN', 'OUT', 'ADJUSTMENT'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Quantity *</label><input type="number" min="1" required value={moveForm.quantity} onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })} className={inputCls} /></div>
          </div>
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Reason</label><input value={moveForm.reason} onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMoveTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Apply Movement</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
