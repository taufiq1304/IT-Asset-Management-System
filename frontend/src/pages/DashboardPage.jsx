import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Laptop, ShieldAlert, Wrench, LifeBuoy, Users, DollarSign, Boxes, ArrowLeftRight, Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell,
} from 'recharts';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card, PageHeader, StatCard, StatusBadge, inputCls } from '../components/ui';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6', '#64748b'];

export default function DashboardPage() {
  const { user, roleName } = useAuth();
  const [data, setData] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (roleName !== 'EMPLOYEE') {
      api.get('/org/departments?limit=100').then((r) => setDepartments(r.data?.data || [])).catch(() => {});
    }
  }, [roleName]);

  useEffect(() => {
    setLoading(true);
    const qs = departmentId ? `?departmentId=${departmentId}` : '';
    api.get(`/dashboard${qs}`)
      .then((res) => {
        setData(res.data?.data);
        setError('');
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [departmentId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin mr-2 text-indigo-600" /> Loading dashboard...
      </div>
    );
  }
  if (error) return <div className="rounded-2xl bg-rose-50 p-6 text-rose-700">{error}</div>;
  if (!data) return null;

  if (data.view === 'EMPLOYEE') {
    const k = data.kpis;
    return (
      <div>
        <PageHeader
          title={`Welcome, ${user?.firstName}`}
          subtitle="Your assigned equipment, warranty coverage, and service requests"
          actions={<Link to="/tickets" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">New IT Request</Link>}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
          <StatCard label="Assigned Assets" value={k.assignedAssets} icon={Laptop} tone="indigo" />
          <StatCard label="Pending Ack" value={k.pendingAcknowledgement} icon={ArrowLeftRight} tone="amber" />
          <StatCard label="Open Tickets" value={k.openTickets} icon={LifeBuoy} tone="emerald" />
          <StatCard label="Warranty Alerts" value={k.expiringWarranties} icon={ShieldAlert} tone="rose" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="My Assigned Assets">
            <div className="divide-y divide-slate-100">
              {data.assignedAssets.map((asset) => (
                <Link key={asset.id} to={`/assets/${asset.id}`} className="flex items-center justify-between py-3 hover:bg-slate-50 rounded-lg px-2">
                  <div>
                    <div className="font-semibold text-slate-900">{asset.name}</div>
                    <div className="text-xs text-slate-500">{asset.assetTag} · {asset.AssetCategory?.name}</div>
                  </div>
                  <StatusBadge value={asset.status} />
                </Link>
              ))}
              {!data.assignedAssets.length && <p className="text-sm text-slate-400 py-6 text-center">No assets assigned to you yet.</p>}
            </div>
          </Card>

          <Card title="Recent Service Requests" actions={<Link to="/tickets" className="text-xs font-semibold text-indigo-600">View all</Link>}>
            <div className="divide-y divide-slate-100">
              {data.recentTickets.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{t.ticketNumber} · {t.category.replace(/_/g, ' ')}</div>
                    <div className="text-xs text-slate-500 truncate max-w-xs">{t.description}</div>
                  </div>
                  <StatusBadge value={t.status} />
                </div>
              ))}
              {!data.recentTickets.length && <p className="text-sm text-slate-400 py-6 text-center">No service requests submitted.</p>}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const k = data.kpis;

  return (
    <div>
      <PageHeader
        title={data.view === 'ADMIN' ? 'Enterprise Command Center' : 'Asset Operations Dashboard'}
        subtitle={`Signed in as ${user?.role?.name?.replace(/_/g, ' ')}`}
        actions={
          roleName !== 'DEPARTMENT_MANAGER' && (
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={`${inputCls} w-52`}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="Total Assets" value={k.totalAssets} hint={`${k.utilizationRate}% in active use`} icon={Laptop} tone="indigo" />
        <StatCard label="Expiring Warranties" value={k.expiringWarranties} hint={`${k.activeWarranties} active · ${k.openClaims} claims`} icon={ShieldAlert} tone="amber" />
        <StatCard label="Open Maintenance & Tickets" value={k.openMaintenance + k.openTickets} hint={`${k.openMaintenance} repairs · ${k.openTickets} tickets`} icon={Wrench} tone="rose" />
        {k.totalAssetValue !== undefined ? (
          <StatCard label="Asset Portfolio Value" value={`$${k.totalAssetValue.toLocaleString()}`} hint={`Repairs: $${(k.totalRepairCost || 0).toLocaleString()}`} icon={DollarSign} tone="emerald" />
        ) : (
          <StatCard label="Low Stock & Transfers" value={k.lowStockItems + k.pendingTransfers} hint={`${k.lowStockItems} low stock · ${k.pendingTransfers} transfers`} icon={Boxes} tone="emerald" />
        )}
      </div>

      {data.view === 'ADMIN' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
          <StatCard label="Total Users" value={k.totalUsers ?? 0} icon={Users} tone="slate" />
          <StatCard label="Departments & Locations" value={`${k.totalDepartments ?? 0} / ${k.totalLocations ?? 0}`} icon={Boxes} tone="indigo" />
          <StatCard label="Procurement Spend" value={`$${(k.totalProcurementSpend || 0).toLocaleString()}`} hint={`${k.pendingProcurement} open requests`} icon={DollarSign} tone="emerald" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 mb-6">
        <Card title="Assets by Lifecycle Status">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts?.assetsByStatus || []}>
                <XAxis dataKey="key" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Assets by Category">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts?.assetsByCategory || []}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={88}
                  label={({ category, count }) => `${category} (${count})`}
                >
                  {(data.charts?.assetsByCategory || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Warranty Alerts" actions={<Link to="/warranties" className="text-xs font-semibold text-indigo-600">Manage warranties</Link>}>
          <div className="divide-y divide-slate-100">
            {(data.warrantyAlerts || []).map((w) => (
              <div key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="font-medium text-slate-900">{w.warrantyNumber} · {w.Asset?.assetTag}</div>
                  <div className="text-xs text-slate-500">{w.Asset?.name} · Ends {w.endDate}</div>
                </div>
                <StatusBadge value={w.status} />
              </div>
            ))}
            {!data.warrantyAlerts?.length && <p className="text-sm text-slate-400 py-6 text-center">All warranties are healthy.</p>}
          </div>
        </Card>

        {data.recentAudits ? (
          <Card title="Recent Security & Audit Events" actions={<Link to="/audit-logs" className="text-xs font-semibold text-indigo-600">Full audit trail</Link>}>
            <div className="divide-y divide-slate-100">
              {data.recentAudits.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{a.action} · {a.entityType}</div>
                    <div className="text-xs text-slate-500">
                      {a.User ? `${a.User.firstName} ${a.User.lastName}` : 'System'} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{a.ipAddress || '—'}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card title="Recent Service Requests" actions={<Link to="/tickets" className="text-xs font-semibold text-indigo-600">View tickets</Link>}>
            <div className="divide-y divide-slate-100">
              {(data.recentTickets || []).map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{t.ticketNumber} · {t.category}</div>
                    <div className="text-xs text-slate-500">{t.requester?.firstName} {t.requester?.lastName}</div>
                  </div>
                  <StatusBadge value={t.status} />
                </div>
              ))}
              {!data.recentTickets?.length && <p className="text-sm text-slate-400 py-6 text-center">No tickets found.</p>}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
