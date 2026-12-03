import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import {
  Can, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

const CLAIM_NEXT = {
  ISSUE_REPORTED: ['VERIFICATION', 'CLOSED'],
  VERIFICATION: ['ELIGIBLE', 'NOT_ELIGIBLE', 'CLOSED'],
  ELIGIBLE: ['CLAIM_SUBMITTED', 'CLOSED'],
  NOT_ELIGIBLE: ['CLOSED'],
  CLAIM_SUBMITTED: ['VENDOR_RESPONSE', 'CLOSED'],
  VENDOR_RESPONSE: ['APPROVED', 'REJECTED'],
  APPROVED: ['REPAIR_REPLACEMENT'],
  REJECTED: ['CLOSED'],
  REPAIR_REPLACEMENT: ['RETURNED'],
  RETURNED: ['CLOSED'],
  CLOSED: [],
};

export default function WarrantiesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('warranties');
  const [warranties, setWarranties] = useState([]);
  const [claims, setClaims] = useState([]);
  const [assets, setAssets] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [warrantyModal, setWarrantyModal] = useState(false);
  const [wForm, setWForm] = useState({
    assetId: '', vendorId: '', type: 'MANUFACTURER', startDate: '', endDate: '', coverage: '', supportContact: '', contractNumber: '',
  });
  const [claimModal, setClaimModal] = useState(false);
  const [cForm, setCForm] = useState({ assetId: '', warrantyId: '', problem: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, cRes] = await Promise.all([
        api.get('/warranties?limit=50'),
        api.get('/warranties/claims?limit=50'),
      ]);
      setWarranties(wRes.data?.data || []);
      setClaims(cRes.data?.data || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([api.get('/assets?limit=100'), api.get('/org/vendors?limit=100')])
      .then(([a, v]) => {
        setAssets(a.data?.data || []);
        setVendors(v.data?.data || []);
      })
      .catch(() => {});
  }, []);

  const createWarranty = async (e) => {
    e.preventDefault();
    try {
      await api.post('/warranties', wForm);
      toast.success('Warranty registered');
      setWarrantyModal(false);
      setWForm({ assetId: '', vendorId: '', type: 'MANUFACTURER', startDate: '', endDate: '', coverage: '', supportContact: '', contractNumber: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const createClaim = async (e) => {
    e.preventDefault();
    try {
      await api.post('/warranties/claims', cForm);
      toast.success('Warranty claim submitted');
      setClaimModal(false);
      setCForm({ assetId: '', warrantyId: '', problem: '' });
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const transitionClaim = async (id, status) => {
    try {
      await api.post(`/warranties/claims/${id}/transition`, { status });
      toast.success(`Claim moved to ${status}`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const scanExpiry = async () => {
    try {
      const res = await api.post('/warranties/scan-expiry');
      const d = res.data?.data;
      toast.success(`Scanned ${d.scanned} warranties — ${d.alerts} new alerts sent`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const wCols = [
    { key: 'warrantyNumber', label: 'Warranty #' },
    { key: 'asset', label: 'Asset', render: (r) => `${r.Asset?.assetTag || ''} — ${r.Asset?.name || ''}` },
    { key: 'vendor', label: 'Provider', render: (r) => r.Vendor?.name || '—' },
    { key: 'type', label: 'Type' },
    { key: 'dates', label: 'Term', render: (r) => `${r.startDate} → ${r.endDate}` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  const cCols = [
    { key: 'claimNumber', label: 'Claim #' },
    { key: 'asset', label: 'Asset', render: (r) => r.Asset?.assetTag || '—' },
    { key: 'warranty', label: 'Warranty', render: (r) => r.Warranty?.warrantyNumber || '—' },
    { key: 'problem', label: 'Issue', render: (r) => <span className="max-w-xs block truncate">{r.problem}</span> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'next',
      label: 'Next Step',
      render: (r) => (
        <Can permission="WARRANTY_CLAIM">
          <div className="flex flex-wrap gap-1">
            {(CLAIM_NEXT[r.status] || []).map((next) => (
              <button
                key={next}
                onClick={() => transitionClaim(r.id, next)}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                → {next.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </Can>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Warranties & Claims"
        subtitle="Monitor warranty coverage, 90/60/30/7-day expiry alerts, and vendor claims"
        actions={
          <>
            <Can any={['WARRANTY_EDIT', 'SETTINGS_MANAGE']}>
              <button onClick={scanExpiry} className={btnSecondary}><RefreshCw className="h-4 w-4" /> Scan Expiring</button>
            </Can>
            <Can permission="WARRANTY_CLAIM">
              <button onClick={() => setClaimModal(true)} className={btnSecondary}><Plus className="h-4 w-4" /> New Claim</button>
            </Can>
            <Can permission="WARRANTY_CREATE">
              <button onClick={() => setWarrantyModal(true)} className={btnPrimary}><Plus className="h-4 w-4" /> Add Warranty</button>
            </Can>
          </>
        }
      />

      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab('warranties')} className={tab === 'warranties' ? btnPrimary : btnSecondary}>Warranties ({warranties.length})</button>
        <button onClick={() => setTab('claims')} className={tab === 'claims' ? btnPrimary : btnSecondary}>Claims ({claims.length})</button>
      </div>

      {tab === 'warranties' ? (
        <DataTable columns={wCols} rows={warranties} loading={loading} />
      ) : (
        <DataTable columns={cCols} rows={claims} loading={loading} />
      )}

      <Modal open={warrantyModal} onClose={() => setWarrantyModal(false)} title="Register Warranty">
        <form onSubmit={createWarranty} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Asset *</label>
            <select required value={wForm.assetId} onChange={(e) => setWForm({ ...wForm, assetId: e.target.value })} className={inputCls}>
              <option value="">Select asset</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag} — {a.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Provider / Vendor</label>
              <select value={wForm.vendorId} onChange={(e) => setWForm({ ...wForm, vendorId: e.target.value })} className={inputCls}>
                <option value="">Default asset vendor</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
              <select value={wForm.type} onChange={(e) => setWForm({ ...wForm, type: e.target.value })} className={inputCls}>
                {['MANUFACTURER', 'EXTENDED', 'ONSITE', 'THIRD_PARTY'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date *</label>
              <input type="date" required value={wForm.startDate} onChange={(e) => setWForm({ ...wForm, startDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">End Date *</label>
              <input type="date" required value={wForm.endDate} onChange={(e) => setWForm({ ...wForm, endDate: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Coverage Details</label>
            <textarea rows={2} value={wForm.coverage} onChange={(e) => setWForm({ ...wForm, coverage: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWarrantyModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Warranty</button>
          </div>
        </form>
      </Modal>

      <Modal open={claimModal} onClose={() => setClaimModal(false)} title="Open Warranty Claim">
        <form onSubmit={createClaim} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Warranty *</label>
            <select
              required
              value={cForm.warrantyId}
              onChange={(e) => {
                const w = warranties.find((x) => x.id === e.target.value);
                setCForm({ ...cForm, warrantyId: e.target.value, assetId: w?.assetId || '' });
              }}
              className={inputCls}
            >
              <option value="">Select active warranty</option>
              {warranties.filter((w) => !['EXPIRED', 'CANCELLED'].includes(w.status)).map((w) => (
                <option key={w.id} value={w.id}>{w.warrantyNumber} — {w.Asset?.assetTag} ({w.Asset?.name})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Problem Description *</label>
            <textarea required rows={3} value={cForm.problem} onChange={(e) => setCForm({ ...cForm, problem: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClaimModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit Claim</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
