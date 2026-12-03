import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  Can, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export default function ProcurementPage() {
  const toast = useToast();
  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '', justification: '', vendorId: '', submit: true,
    itemDesc: '', categoryId: '', quantity: 1, unitPrice: 1000, taxRate: 0,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, oRes] = await Promise.all([
        api.get('/procurement/requests?limit=50'),
        api.get('/procurement/orders?limit=50').catch(() => ({ data: { data: [] } })),
      ]);
      setRequests(rRes.data?.data || []);
      setOrders(oRes.data?.data || []);
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    Promise.all([api.get('/org/categories?limit=100'), api.get('/org/vendors?limit=100')])
      .then(([c, v]) => {
        setCategories(c.data?.data || []);
        setVendors(v.data?.data || []);
      }).catch(() => {});
  }, []);

  const createRequest = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement/requests', {
        title: form.title,
        justification: form.justification,
        vendorId: form.vendorId || undefined,
        submit: form.submit,
        items: [{
          description: form.itemDesc || form.title,
          categoryId: form.categoryId || undefined,
          quantity: Number(form.quantity),
          unitPrice: Number(form.unitPrice),
          taxRate: Number(form.taxRate || 0),
        }],
      });
      toast.success('Purchase request created');
      setOpen(false);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const actReq = async (id, action) => {
    try {
      await api.post(`/procurement/requests/${id}/${action}`, action === 'reject' ? { reason: 'Rejected in review' } : {});
      toast.success('Request updated');
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const createPoFromPr = async (pr) => {
    try {
      await api.post('/procurement/orders', { requestId: pr.id, vendorId: pr.vendorId || vendors[0]?.id });
      toast.success('Purchase order drafted');
      setTab('orders');
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const actPo = async (id, action) => {
    try {
      const res = await api.post(`/procurement/orders/${id}/${action}`, {});
      if (action === 'receive') {
        const count = res.data?.data?.assetIds?.length || 0;
        toast.success(`Goods received (${count} assets & warranties registered)`);
      } else {
        toast.success('Purchase order issued');
      }
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const reqCols = [
    { key: 'requestNumber', label: 'PR #' },
    { key: 'title', label: 'Title' },
    { key: 'totalEstimate', label: 'Estimate', render: (r) => `$${Number(r.totalEstimate || 0).toLocaleString()}` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.status === 'DRAFT' && <button onClick={() => actReq(r.id, 'submit')} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white">Submit</button>}
          {r.status === 'SUBMITTED' && (
            <Can permission="REQUEST_APPROVE">
              <button onClick={() => actReq(r.id, 'manager-approve')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Mgr Approve</button>
            </Can>
          )}
          {r.status === 'MANAGER_APPROVED' && (
            <Can permission="PROCUREMENT_MANAGE">
              <button onClick={() => actReq(r.id, 'procurement-approve')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Proc Approve</button>
            </Can>
          )}
          {r.status === 'PROCUREMENT_APPROVED' && (
            <Can permission="PROCUREMENT_MANAGE">
              <button onClick={() => createPoFromPr(r)} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white">Create PO</button>
            </Can>
          )}
        </div>
      ),
    },
  ];

  const poCols = [
    { key: 'poNumber', label: 'PO #' },
    { key: 'vendor', label: 'Vendor', render: (r) => r.Vendor?.name || '—' },
    { key: 'total', label: 'Total', render: (r) => `$${Number(r.total || 0).toLocaleString()}` },
    { key: 'orderDate', label: 'Order Date' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <Can permission="PROCUREMENT_MANAGE">
          <div className="flex gap-1">
            {r.status === 'DRAFT' && <button onClick={() => actPo(r.id, 'issue')} className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs text-white">Issue PO</button>}
            {['ISSUED', 'PARTIAL'].includes(r.status) && (
              <button onClick={() => actPo(r.id, 'receive')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs text-white">Receive Goods</button>
            )}
          </div>
        </Can>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Procurement & Purchase Orders"
        subtitle="Approval workflows, PO issuance, and automatic asset & warranty onboarding on receipt"
        actions={
          <Can any={['PROCUREMENT_MANAGE', 'REQUEST_APPROVE']}>
            <button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="h-4 w-4" /> New Purchase Request</button>
          </Can>
        }
      />

      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab('requests')} className={tab === 'requests' ? btnPrimary : btnSecondary}>Purchase Requests ({requests.length})</button>
        <button onClick={() => setTab('orders')} className={tab === 'orders' ? btnPrimary : btnSecondary}>Purchase Orders ({orders.length})</button>
      </div>

      {tab === 'requests' ? (
        <DataTable columns={reqCols} rows={requests} loading={loading} />
      ) : (
        <DataTable columns={poCols} rows={orders} loading={loading} />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New Purchase Request">
        <form onSubmit={createRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Request Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Business Justification *</label>
            <textarea required rows={2} value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Vendor</label>
              <select value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })} className={inputCls}>
                <option value="">Select vendor</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={inputCls}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Line Item Description *</label>
            <input required value={form.itemDesc} onChange={(e) => setForm({ ...form, itemDesc: e.target.value })} className={inputCls} placeholder="e.g. Dell Latitude 7440" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
              <input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Unit Price</label>
              <input type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tax %</label>
              <input type="number" min="0" step="0.1" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} className={inputCls} />
            </div>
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
