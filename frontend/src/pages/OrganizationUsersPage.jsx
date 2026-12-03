import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Pencil, History } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Can, Card, DataTable, Modal, PageHeader, StatusBadge, btnPrimary, btnSecondary, inputCls,
} from '../components/ui';

export function OrganizationPage() {
  const toast = useToast();
  const [tab, setTab] = useState('departments');
  const [data, setData] = useState({ departments: [], locations: [], teams: [], categories: [], models: [] });
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, l, t, c, m] = await Promise.all([
        api.get('/org/departments?limit=100'),
        api.get('/org/locations?limit=100'),
        api.get('/org/teams?limit=100'),
        api.get('/org/categories?limit=100'),
        api.get('/org/models?limit=100'),
      ]);
      setData({
        departments: d.data?.data || [],
        locations: l.data?.data || [],
        teams: t.data?.data || [],
        categories: c.data?.data || [],
        models: m.data?.data || [],
      });
    } catch (err) { toast.error(errorMessage(err)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (tab === 'categories') payload.isCustom = true;
      await api.post(`/org/${tab}`, payload);
      toast.success('Record created');
      setOpen(false);
      setForm({});
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const tabConfigs = {
    departments: { label: 'Departments', cols: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'description', label: 'Description' }] },
    locations: { label: 'Locations', cols: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'city', label: 'City' }, { key: 'country', label: 'Country' }] },
    teams: { label: 'Teams', cols: [{ key: 'name', label: 'Team Name' }, { key: 'dept', label: 'Department', render: (r) => r.Department?.name || '—' }, { key: 'description', label: 'Description' }] },
    categories: { label: 'Asset Categories', cols: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Category' }, { key: 'assetType', label: 'Type' }, { key: 'isCustom', label: 'Custom', render: (r) => r.isCustom ? 'Custom' : 'System' }] },
    models: { label: 'Asset Models', cols: [{ key: 'name', label: 'Model' }, { key: 'manufacturer', label: 'Manufacturer' }, { key: 'modelNumber', label: 'Model #' }, { key: 'cat', label: 'Category', render: (r) => r.AssetCategory?.name || '—' }] },
  };

  return (
    <div>
      <PageHeader
        title="Organization & Asset Catalog"
        subtitle="Manage departments, branches, teams, custom asset categories, and hardware models"
        actions={
          <Can any={['SETTINGS_MANAGE', 'ASSET_CREATE', 'USER_EDIT']}>
            <button onClick={() => { setForm({}); setOpen(true); }} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Add {tabConfigs[tab].label.slice(0, -1)}
            </button>
          </Can>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(tabConfigs).map(([key, cfg]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? btnPrimary : btnSecondary}>
            {cfg.label} ({data[key].length})
          </button>
        ))}
      </div>

      <DataTable columns={tabConfigs[tab].cols} rows={data[tab]} loading={loading} />

      <Modal open={open} onClose={() => setOpen(false)} title={`Add ${tabConfigs[tab].label}`}>
        <form onSubmit={create} className="space-y-4">
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Name *</label><input required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          {tab !== 'teams' && tab !== 'models' && (
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Code *</label><input required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputCls} /></div>
          )}
          {tab === 'locations' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
                <select value={form.type || 'BRANCH'} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputCls}>
                  {['HQ', 'BRANCH', 'WAREHOUSE', 'REMOTE'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">City</label><input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputCls} /></div>
            </div>
          )}
          {tab === 'categories' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Asset Type</label>
              <select value={form.assetType || 'HARDWARE'} onChange={(e) => setForm({ ...form, assetType: e.target.value })} className={inputCls}>
                {['HARDWARE', 'SOFTWARE', 'ACCESSORY', 'CONSUMABLE'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}
          {tab === 'models' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category *</label>
                <select required value={form.categoryId || ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={inputCls}>
                  <option value="">Select category</option>
                  {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Manufacturer</label><input value={form.manufacturer || ''} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} className={inputCls} /></div>
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Model Number</label><input value={form.modelNumber || ''} onChange={(e) => setForm({ ...form, modelNumber: e.target.value })} className={inputCls} /></div>
            </>
          )}
          {tab === 'teams' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
              <select value={form.departmentId || ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputCls}>
                <option value="">Select department</option>
                {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const emptyUserForm = { firstName: '', lastName: '', email: '', roleId: '', departmentId: '', locationId: '', password: '' };

export function UsersPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState(hasPermission('USER_VIEW') ? 'users' : 'roles');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [allPerms, setAllPerms] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [rolePermIds, setRolePermIds] = useState([]);
  const [form, setForm] = useState(emptyUserForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [uRes, rRes, dRes, lRes, pRes] = await Promise.all([
        hasPermission('USER_VIEW') ? api.get('/users?limit=100') : Promise.resolve({ data: { data: [] } }),
        api.get('/users/roles'),
        api.get('/org/departments?limit=100').catch(() => ({ data: { data: [] } })),
        api.get('/org/locations?limit=100').catch(() => ({ data: { data: [] } })),
        hasPermission('ROLE_MANAGE') ? api.get('/users/permissions') : Promise.resolve({ data: { data: [] } }),
      ]);
      setUsers(uRes.data?.data || []);
      setRoles(rRes.data?.data || []);
      setDepartments(dRes.data?.data || []);
      setLocations(lRes.data?.data || []);
      setAllPerms(pRes.data?.data || []);
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [hasPermission, toast]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditTarget(null);
    setForm(emptyUserForm);
    setOpen(true);
  };

  const openEdit = (u) => {
    setEditTarget(u);
    setForm({
      firstName: u.firstName || '',
      lastName: u.lastName || '',
      email: u.email || '',
      roleId: u.roleId || u.role?.id || '',
      departmentId: u.departmentId || '',
      locationId: u.locationId || '',
      password: '',
    });
    setOpen(true);
  };

  const saveUser = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (!payload.departmentId) payload.departmentId = null;
      if (!payload.locationId) payload.locationId = null;
      if (editTarget) {
        delete payload.password;
        await api.put(`/users/${editTarget.id}`, payload);
        toast.success('User updated');
      } else {
        if (!payload.departmentId) delete payload.departmentId;
        if (!payload.locationId) delete payload.locationId;
        await api.post('/users', payload);
        toast.success('User created');
      }
      setOpen(false);
      setForm(emptyUserForm);
      setEditTarget(null);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const toggleStatus = async (u) => {
    const next = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/users/${u.id}/status`, { status: next });
      toast.success(`User marked ${next}`);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const viewAssetHistory = async (u) => {
    try {
      const res = await api.get(`/users/${u.id}/assets`);
      setHistoryTarget({ user: u, ...res.data?.data });
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const openRoleEditor = (role) => {
    setSelectedRole(role);
    setRolePermIds((role.Permissions || []).map((p) => p.id));
  };

  const saveRolePerms = async () => {
    try {
      await api.put(`/users/roles/${selectedRole.id}/permissions`, { permissionIds: rolePermIds });
      toast.success('Role permissions updated');
      setSelectedRole(null);
      load();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const userCols = [
    { key: 'employeeCode', label: 'Emp Code' },
    { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (r) => r.role?.name?.replace(/_/g, ' ') || '—' },
    { key: 'department', label: 'Department', render: (r) => r.Department?.name || '—' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => viewAssetHistory(r)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
            title="View user asset history"
          >
            <History className="h-3.5 w-3.5" /> Assets
          </button>
          <Can permission="USER_EDIT">
            <button
              onClick={() => openEdit(r)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              onClick={() => toggleStatus(r)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
            >
              {r.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
            </button>
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users & Role-Based Access Control"
        subtitle="Manage user lifecycle, account activation, and granular RBAC permission matrices"
        actions={
          <Can permission="USER_CREATE">
            <button onClick={openCreate} className={btnPrimary}><Plus className="h-4 w-4" /> New User</button>
          </Can>
        }
      />

      <div className="mb-4 flex gap-2">
        {hasPermission('USER_VIEW') && (
          <button onClick={() => setTab('users')} className={tab === 'users' ? btnPrimary : btnSecondary}>Users ({users.length})</button>
        )}
        <button onClick={() => setTab('roles')} className={tab === 'roles' ? btnPrimary : btnSecondary}>Roles & Permissions ({roles.length})</button>
      </div>

      {tab === 'users' ? (
        <DataTable columns={userCols} rows={users} loading={loading} error={error} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <Card
              key={r.id}
              title={r.name.replace(/_/g, ' ')}
              subtitle={r.description}
              actions={
                r.name !== 'SUPER_ADMIN' && (
                  <Can permission="ROLE_MANAGE">
                    <button onClick={() => openRoleEditor(r)} className={btnSecondary}>
                      <Shield className="h-4 w-4" /> Edit Permissions
                    </button>
                  </Can>
                )
              }
            >
              <div className="flex flex-wrap gap-1.5">
                {(r.Permissions || []).map((p) => (
                  <span key={p.id} className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700">{p.code}</span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editTarget ? 'Edit User' : 'Create User'}>
        <form onSubmit={saveUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">First Name *</label><input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold text-slate-600 mb-1">Last Name *</label><input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={inputCls} /></div>
          </div>
          <div><label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Role *</label>
              <select required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className={inputCls}>
                <option value="">Select role</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
              <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputCls}>
                <option value="">Optional</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
              <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} className={inputCls}>
                <option value="">Optional</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            {!editTarget && (
              <div><label className="block text-xs font-semibold text-slate-600 mb-1">Initial Password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputCls} placeholder="Auto-generated if empty" /></div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editTarget ? 'Save Changes' : 'Create User'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedRole)} onClose={() => setSelectedRole(null)} title={`Permissions — ${selectedRole?.name || ''}`} maxWidth="max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto mb-4">
          {allPerms.map((p) => {
            const checked = rolePermIds.includes(p.id);
            return (
              <label key={p.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-sm cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setRolePermIds((prev) => checked ? prev.filter((x) => x !== p.id) : [...prev, p.id])}
                />
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-800">{p.code}</div>
                  <div className="text-xs text-slate-500">{p.name}</div>
                </div>
              </label>
            );
          })}
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={() => setSelectedRole(null)} className={btnSecondary}>Cancel</button>
          <button onClick={saveRolePerms} className={btnPrimary}>Save Permissions</button>
        </div>
      </Modal>

      <Modal open={Boolean(historyTarget)} onClose={() => setHistoryTarget(null)} title={`Asset History — ${historyTarget?.user?.firstName || ''} ${historyTarget?.user?.lastName || ''}`} maxWidth="max-w-2xl">
        {historyTarget && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Currently Assigned ({historyTarget.current?.length || 0})</h4>
              {(historyTarget.current || []).map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <span>{a.assetTag} — {a.name}</span>
                  <StatusBadge value={a.status} />
                </div>
              ))}
              {!historyTarget.current?.length && <p className="text-xs text-slate-400">No assets currently assigned.</p>}
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Assignment Log ({historyTarget.assignments?.length || 0})</h4>
              {(historyTarget.assignments || []).map((asg) => (
                <div key={asg.id} className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                  <div>
                    <div className="font-medium">{asg.Asset?.assetTag} — {asg.Asset?.name}</div>
                    <div className="text-xs text-slate-400">Assigned {new Date(asg.assignedAt).toLocaleDateString()}</div>
                  </div>
                  <StatusBadge value={asg.status} />
                </div>
              ))}
              {!historyTarget.assignments?.length && <p className="text-xs text-slate-400">No assignment history.</p>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
