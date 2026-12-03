import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, QrCode, UserPlus, RotateCcw, CheckCircle, Upload, Download, Trash2, Loader2,
} from 'lucide-react';
import api, { downloadBlob, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Can, Card, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export function AssetDetailPage({ scanMode = false }) {
  const { id, token } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [asset, setAsset] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [users, setUsers] = useState([]);
  const [qrUrl, setQrUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ userId: '', expectedReturnAt: '', remarks: '' });
  const [returnModal, setReturnModal] = useState(false);
  const [returnForm, setReturnForm] = useState({ condition: 'GOOD', remarks: '' });
  const [statusModal, setStatusModal] = useState(false);
  const [statusForm, setStatusForm] = useState({ status: 'UNDER_REPAIR', reason: '', remarks: '' });
  const [qrModal, setQrModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = scanMode ? `/assets/scan/${encodeURIComponent(token)}` : `/assets/${id}`;
      const res = await api.get(endpoint);
      const loaded = res.data?.data;
      setAsset(loaded);
      setError('');
      const docs = await api.get(`/documents?entityType=Asset&entityId=${loaded.id}`);
      setDocuments(docs.data?.data || []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, token, scanMode]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get('/users?limit=100').then((r) => setUsers(r.data?.data || [])).catch(() => {});
  }, []);

  const openQr = async () => {
    try {
      const res = await api.get(`/assets/${asset.id}/qr`, { responseType: 'blob' });
      setQrUrl(URL.createObjectURL(res.data));
      setQrModal(true);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/assets/${asset.id}/assign`, assignForm);
      toast.success('Asset assigned');
      setAssignModal(false);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/assets/${asset.id}/return`, returnForm);
      toast.success('Asset returned to stock');
      setReturnModal(false);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const handleAcknowledge = async () => {
    try {
      await api.post(`/assets/${asset.id}/acknowledge`);
      toast.success('Receipt acknowledged');
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/assets/${asset.id}/status`, statusForm);
      toast.success('Asset status updated');
      setStatusModal(false);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('entityType', 'Asset');
    fd.append('entityId', asset.id);
    try {
      await api.post('/documents', fd);
      toast.success('Document uploaded');
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const handleDeleteDoc = async (docId) => {
    try {
      await api.delete(`/documents/${docId}`);
      toast.success('Document removed');
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-24 text-slate-500"><Loader2 className="h-6 w-6 animate-spin mr-2" />Loading asset...</div>;
  }
  if (error) return <div className="rounded-2xl bg-rose-50 p-6 text-rose-700">{error}</div>;
  if (!asset) return null;

  return (
    <div>
      <div className="mb-4">
        <Link to="/assets" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to Assets
        </Link>
      </div>

      <PageHeader
        title={`${asset.assetTag} — ${asset.name}`}
        subtitle={`${asset.assetCode} · Serial: ${asset.serialNumber || 'N/A'} · Condition: ${asset.condition}`}
        actions={
          <>
            <StatusBadge value={asset.status} />
            <button onClick={openQr} className={btnSecondary}><QrCode className="h-4 w-4" /> QR Code</button>
            {asset.status === 'ASSIGNED' && asset.currentUserId === user?.id && (
              <button onClick={handleAcknowledge} className={btnPrimary}><CheckCircle className="h-4 w-4" /> Acknowledge Receipt</button>
            )}
            <Can permission="ASSET_ASSIGN">
              {asset.status === 'IN_STOCK' && (
                <button onClick={() => setAssignModal(true)} className={btnPrimary}><UserPlus className="h-4 w-4" /> Assign</button>
              )}
              {['ASSIGNED', 'IN_USE'].includes(asset.status) && (
                <button onClick={() => setReturnModal(true)} className={btnSecondary}><RotateCcw className="h-4 w-4" /> Return</button>
              )}
            </Can>
            <Can permission="ASSET_EDIT">
              <button onClick={() => setStatusModal(true)} className={btnSecondary}>Update Status</button>
            </Can>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card title="Asset Profile" className="lg:col-span-2">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div><dt className="text-xs text-slate-500">Category</dt><dd className="font-medium mt-0.5">{asset.AssetCategory?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Model</dt><dd className="font-medium mt-0.5">{asset.AssetModel ? `${asset.AssetModel.manufacturer || ''} ${asset.AssetModel.name}` : '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Vendor</dt><dd className="font-medium mt-0.5">{asset.Vendor?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Department</dt><dd className="font-medium mt-0.5">{asset.Department?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Location</dt><dd className="font-medium mt-0.5">{asset.Location?.name || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Current User</dt><dd className="font-medium mt-0.5">{asset.currentUser ? `${asset.currentUser.firstName} ${asset.currentUser.lastName}` : 'Unassigned'}</dd></div>
            <div><dt className="text-xs text-slate-500">Purchase Date</dt><dd className="font-medium mt-0.5">{asset.purchaseDate || '—'}</dd></div>
            {asset.purchaseCost !== undefined && (
              <div><dt className="text-xs text-slate-500">Purchase Cost</dt><dd className="font-medium mt-0.5">${Number(asset.purchaseCost || 0).toLocaleString()}</dd></div>
            )}
            <div><dt className="text-xs text-slate-500">Useful Life</dt><dd className="font-medium mt-0.5">{asset.usefulLifeYears} years</dd></div>
          </dl>
          {asset.notes && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{asset.notes}</p>}
        </Card>

        <Card
          title="Documents"
          actions={
            <Can permission="ASSET_EDIT">
              <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                <Upload className="h-4 w-4" /> Upload
                <input type="file" className="hidden" onChange={handleUpload} />
              </label>
            </Can>
          }
        >
          <div className="space-y-2">
            {documents.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-sm">
                <span className="truncate font-medium text-slate-700">{d.originalName}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => downloadBlob(`/documents/${d.id}/download`, d.originalName)} className="p-1 text-slate-500 hover:text-indigo-600">
                    <Download className="h-4 w-4" />
                  </button>
                  <Can permission="ASSET_EDIT">
                    <button onClick={() => handleDeleteDoc(d.id)} className="p-1 text-slate-400 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Can>
                </div>
              </div>
            ))}
            {!documents.length && <p className="text-xs text-slate-400 py-4 text-center">No attachments uploaded.</p>}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Immutable Lifecycle History">
          <ol className="relative border-l border-slate-200 ml-3 space-y-5">
            {(asset.history || []).map((h) => (
              <li key={h.id} className="ml-5">
                <span className="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 ring-4 ring-white" />
                <div className="flex items-center gap-2">
                  <StatusBadge value={h.newStatus} />
                  {h.oldStatus && <span className="text-xs text-slate-400">from {h.oldStatus}</span>}
                </div>
                <p className="mt-1 text-sm text-slate-700">{h.reason || 'Status transition'}</p>
                <p className="text-xs text-slate-400">
                  {h.User ? `${h.User.firstName} ${h.User.lastName}` : 'System'} · {new Date(h.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        </Card>

        <div className="space-y-6">
          <Card title="Warranties">
            {(asset.Warranties || []).map((w) => (
              <div key={w.id} className="flex items-center justify-between py-2 border-b last:border-0 border-slate-100 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{w.warrantyNumber} ({w.type})</div>
                  <div className="text-xs text-slate-500">{w.startDate} → {w.endDate}</div>
                </div>
                <StatusBadge value={w.status} />
              </div>
            ))}
            {!asset.Warranties?.length && <p className="text-xs text-slate-400">No warranties registered.</p>}
          </Card>

          <Card title="Maintenance Records">
            {(asset.MaintenanceRecords || []).map((m) => (
              <div key={m.id} className="flex items-center justify-between py-2 border-b last:border-0 border-slate-100 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{m.recordNumber} · {m.maintenanceType}</div>
                  <div className="text-xs text-slate-500">{m.problem}</div>
                </div>
                <StatusBadge value={m.status} />
              </div>
            ))}
            {!asset.MaintenanceRecords?.length && <p className="text-xs text-slate-400">No maintenance history.</p>}
          </Card>
        </div>
      </div>

      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign Asset">
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Employee *</label>
            <select required value={assignForm.userId} onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })} className={inputCls}>
              <option value="">Select user</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Expected Return Date</label>
            <input type="date" value={assignForm.expectedReturnAt} onChange={(e) => setAssignForm({ ...assignForm, expectedReturnAt: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
            <textarea rows={2} value={assignForm.remarks} onChange={(e) => setAssignForm({ ...assignForm, remarks: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Assign Asset</button>
          </div>
        </form>
      </Modal>

      <Modal open={returnModal} onClose={() => setReturnModal(false)} title="Return Asset to Stock">
        <form onSubmit={handleReturn} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Return Condition</label>
            <select value={returnForm.condition} onChange={(e) => setReturnForm({ ...returnForm, condition: e.target.value })} className={inputCls}>
              {['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
            <textarea rows={2} value={returnForm.remarks} onChange={(e) => setReturnForm({ ...returnForm, remarks: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Record Return</button>
          </div>
        </form>
      </Modal>

      <Modal open={statusModal} onClose={() => setStatusModal(false)} title="Update Asset Status">
        <form onSubmit={handleStatusChange} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Status</label>
            <select value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })} className={inputCls}>
              {['IN_STOCK', 'IN_USE', 'UNDER_REPAIR', 'LOST', 'STOLEN'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reason *</label>
            <input required value={statusForm.reason} onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStatusModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Update</button>
          </div>
        </form>
      </Modal>

      <Modal open={qrModal} onClose={() => setQrModal(false)} title={`Asset QR Label — ${asset.assetTag}`}>
        <div className="flex flex-col items-center space-y-4">
          {qrUrl && <img src={qrUrl} alt={asset.assetTag} className="w-56 h-56 rounded-xl border border-slate-200 p-2" />}
          <div className="text-center text-xs text-slate-500">
            <p className="font-semibold text-slate-800">{asset.assetTag} · {asset.name}</p>
            <p className="mt-1">Requires authenticated login to view asset details.</p>
          </div>
          <button onClick={() => window.print()} className={btnPrimary}>Print Label</button>
        </div>
      </Modal>
    </div>
  );
}
