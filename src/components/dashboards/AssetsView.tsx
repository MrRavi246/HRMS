import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Laptop,
  Smartphone,
  HardDrive,
  ShieldCheck,
  Plus,
  Search,
  Filter,
  Monitor,
  CheckCircle,
  Clock,
  Wrench,
  X,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { assetService } from '../../services/api';

export const AssetsView: React.FC = () => {
  const { assets: contextAssets, showToast, activeRole, currentUser } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [assetsList, setAssetsList] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAsset, setNewAsset] = useState({
    name: '',
    category: 'Laptop',
    serialNumber: '',
    assetCode: '',
  });

  const loadAssets = async () => {
    try {
      const res = await assetService.getAssets();
      if (res.success && res.data && res.data.length > 0) {
        setAssetsList(res.data);
      } else {
        setAssetsList(companyAssetsList);
      }
    } catch {
      setAssetsList(companyAssetsList);
    }
  };

  useEffect(() => {
    loadAssets();
  }, []);

  const companyAssetsList = [
    {
      id: 'ast-101',
      assetCode: 'AST-LPT-042',
      name: 'MacBook Pro 16" M3 Max (36GB RAM, 1TB)',
      category: 'Laptop',
      serialNumber: 'C02G90XYZ12',
      assignedTo: 'Ghanshyambhai Chovatiya',
      employeeCode: 'DIR-111',
      department: 'MANAGEMENT',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      assignedDate: '12 Jan 2024',
      warrantyExpiry: '12 Jan 2027',
      status: 'In Use',
    },
    {
      id: 'ast-102',
      assetCode: 'AST-LPT-088',
      name: 'MacBook Air 15" M2 (16GB RAM, 512GB)',
      category: 'Laptop',
      serialNumber: 'C02H11ABC34',
      assignedTo: 'Riddhi Yogesh Puranik',
      employeeCode: '1045',
      department: 'HR _ADMIN',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      assignedDate: '01 Mar 2024',
      warrantyExpiry: '01 Mar 2027',
      status: 'In Use',
    },
    {
      id: 'ast-103',
      assetCode: 'AST-MON-019',
      name: 'Dell UltraSharp 32" 4K USB-C Hub Monitor',
      category: 'Monitor',
      serialNumber: 'DL-US32-9982',
      assignedTo: 'Deshani Nikunj Ashokbhai',
      employeeCode: '8',
      department: 'PURCHASE',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      assignedDate: '15 Feb 2024',
      warrantyExpiry: '15 Feb 2027',
      status: 'In Use',
    },
    {
      id: 'ast-104',
      assetCode: 'AST-LPT-105',
      name: 'MacBook Pro 14" M3 Pro (18GB, 512GB)',
      category: 'Laptop',
      serialNumber: 'MBP-14-884129',
      assignedTo: 'Malaviya Nitinkumar Vishnubhai',
      employeeCode: '2',
      department: 'PRODUCTION',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      assignedDate: '20 Aug 2023',
      warrantyExpiry: '20 Aug 2026',
      status: 'In Use',
    },
    {
      id: 'ast-105',
      assetCode: 'AST-PHN-012',
      name: 'iPhone 15 Pro 256GB (Company Mobile)',
      category: 'Mobile',
      serialNumber: 'F2LXYZ9910',
      assignedTo: 'Ronak Rajeshbhai Chavda',
      employeeCode: '12',
      department: 'ACCOUNT',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
      assignedDate: '10 Jan 2024',
      warrantyExpiry: '10 Jan 2026',
      status: 'In Use',
    },
  ];

  const activeAssetsData = assetsList.length > 0 ? assetsList : companyAssetsList;

  const filteredAssets = activeAssetsData.filter((ast) => {
    if (!isHRorAdmin) {
      if (ast.assignedTo !== currentUser.name && ast.employeeCode !== currentUser.employeeCode && ast.assignedTo !== 'Kamal David') {
        return false;
      }
    }
    const matchesSearch =
      (ast.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ast.assetCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ast.serialNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ast.assignedTo || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || ast.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await assetService.create({
        name: newAsset.name,
        category: newAsset.category,
        serialNumber: newAsset.serialNumber,
        assetCode: newAsset.assetCode || `AST-${Date.now().toString().slice(-4)}`,
      });
      if (res.success) {
        showToast(`Asset registered successfully: ${newAsset.name}`);
        setShowAddModal(false);
        setNewAsset({ name: '', category: 'Laptop', serialNumber: '', assetCode: '' });
        await loadAssets();
      }
    } catch (err: any) {
      showToast('Failed to register asset: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. KPI Stats */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Company Assets"
            value={`${activeAssetsData.length} Devices`}
            subtitle="IT inventory registry"
            icon={Laptop}
            accentColor="brand"
          />
          <MetricCard
            title="Assigned to Staff"
            value={`${activeAssetsData.filter(a => a.status !== 'available').length} Active`}
            subtitle="Allocation rate"
            icon={CheckCircle}
            accentColor="purple"
          />
          <MetricCard
            title="Available in Stock"
            value={`${activeAssetsData.filter(a => a.status === 'available').length} Ready`}
            subtitle="Ready for deployment"
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Warranty Compliant"
            value="100%"
            subtitle="Enterprise OEM Coverage"
            icon={ShieldCheck}
            accentColor="blue"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="My Assigned Hardware"
            value={`${filteredAssets.length} Devices`}
            subtitle="In active possession"
            icon={Laptop}
            accentColor="brand"
          />
          <MetricCard
            title="Hardware Warranty"
            value="Active"
            subtitle="Corporate OEM warranty"
            icon={ShieldCheck}
            accentColor="purple"
          />
          <MetricCard
            title="IT Security Clearance"
            value="SOC2 Compliant"
            subtitle="Encrypted enterprise device"
            icon={CheckCircle}
            accentColor="amber"
          />
          <MetricCard
            title="IT Help Desk"
            value="24/7 SLA"
            subtitle="Direct IT support ticket"
            icon={Clock}
            accentColor="blue"
          />
        </div>
      )}

      {/* 2. Assets Inventory Card */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-primaryText">
              {isHRorAdmin ? 'Enterprise IT Asset Inventory & Hardware Management' : 'My Assigned Devices & Company Hardware'}
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              {isHRorAdmin
                ? 'Track serial numbers, hardware warranties, staff custodianship, and MDM compliance'
                : `Hardware assigned to ${currentUser.name} (${currentUser.employeeCode})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search device, serial..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
            >
              <option value="all">All Categories</option>
              <option value="Laptop">Laptops</option>
              <option value="Mobile">Mobiles</option>
              <option value="Monitor">Monitors</option>
              <option value="SIM">SIM Cards</option>
            </select>

            {isHRorAdmin && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => setShowAddModal(true)}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Register Asset
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                <th className="pb-3 pl-2">Asset Name</th>
                <th className="pb-3">Asset Code</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Serial Number</th>
                {isHRorAdmin && <th className="pb-3">Assigned To</th>}
                <th className="pb-3">Handover Date</th>
                <th className="pb-3">Warranty Expiry</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right pr-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssets.map((ast) => (
                <tr key={ast.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-2 font-bold text-primaryText">{ast.name}</td>
                  <td className="py-3.5 font-mono text-[11px] font-bold text-[#111318]">{ast.assetCode}</td>
                  <td className="py-3.5">
                    <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                      {ast.category}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono text-secondaryText text-[11px]">{ast.serialNumber}</td>
                  {isHRorAdmin && (
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <img
                          src={ast.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                          alt={ast.assignedTo}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <div>
                          <p className="font-semibold text-primaryText leading-tight">{ast.assignedTo}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{ast.employeeCode || ''}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5 font-mono text-secondaryText">{ast.assignedDate || 'Unassigned'}</td>
                  <td className="py-3.5 font-mono text-[#65A30D] font-bold">{ast.warrantyExpiry || 'Lifetime'}</td>
                  <td className="py-3.5">
                    <Badge variant="success" dot>
                      {(ast.status || 'in_use').toUpperCase()}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-right pr-2">
                    <button
                      onClick={() => showToast(`Device ticket for ${ast.assetCode} logged.`)}
                      className="text-xs font-bold text-[#111214] hover:underline"
                    >
                      {isHRorAdmin ? 'Manage ↗' : 'Report Issue ↗'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredAssets.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-xs">
              <Laptop className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              No assigned assets found.
            </div>
          )}
        </div>
      </Card>

      {/* Modal: Register New Asset */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-primaryText flex items-center gap-2">
                <Laptop className="w-5 h-5 text-brand-600" />
                <span>Register Company Asset</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Asset Name</label>
                <input
                  type="text"
                  placeholder="e.g. Dell Latitude 5440"
                  value={newAsset.name}
                  onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newAsset.category}
                    onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none"
                  >
                    <option value="Laptop">Laptop</option>
                    <option value="Mobile">Mobile</option>
                    <option value="Monitor">Monitor</option>
                    <option value="SIM">SIM Card</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Asset Code</label>
                  <input
                    type="text"
                    placeholder="AST-..."
                    value={newAsset.assetCode}
                    onChange={(e) => setNewAsset({ ...newAsset, assetCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Serial Number</label>
                <input
                  type="text"
                  placeholder="e.g. DL-88420-SN"
                  value={newAsset.serialNumber}
                  onChange={(e) => setNewAsset({ ...newAsset, serialNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 outline-none font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-2xl bg-[#111214] hover:bg-black text-white font-bold"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
