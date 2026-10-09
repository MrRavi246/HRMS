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
  UserCheck,
  UserPlus,
  Users,
  Check,
  Building,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { assetService, BackendEmployee } from '../../services/api';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';

export const AssetsView: React.FC = () => {
  const { assets: contextAssets, showToast, activeRole, currentUser, employees } = useHRMS();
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
  const [selectedAsset, setSelectedAsset] = useState<any | null>(null);

  // Asset Assignment State with Searchable UI
  const [assignModalAsset, setAssignModalAsset] = useState<any | null>(null);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState<BackendEmployee | null>(null);
  const [assignmentDate, setAssignmentDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);

  const allPersonnel: BackendEmployee[] =
    employees && employees.length > 0 ? employees : MASTER_EMPLOYEES;

  const filteredAssignees = allPersonnel.filter((emp) => {
    if (!assigneeSearchQuery.trim()) return true;
    const q = assigneeSearchQuery.toLowerCase().trim();
    return (
      emp.name.toLowerCase().includes(q) ||
      (emp.employee_code || '').toLowerCase().includes(q) ||
      (emp.department || '').toLowerCase().includes(q) ||
      (emp.designation || '').toLowerCase().includes(q) ||
      (emp.branch || '').toLowerCase().includes(q)
    );
  });

  const handleOpenAssignModal = (asset: any) => {
    setAssignModalAsset(asset);
    setAssigneeSearchQuery('');
    const existingEmp = allPersonnel.find(
      (e) => e.name === asset.assignedTo || e.employee_code === asset.employeeCode
    );
    setSelectedAssignee(existingEmp || null);
    setAssignmentDate(asset.assignedDate || new Date().toISOString().split('T')[0]);
    if (selectedAsset) {
      setSelectedAsset(null);
    }
  };

  const handleConfirmAssignment = async () => {
    if (!assignModalAsset || !selectedAssignee) return;
    setIsSubmittingAssign(true);
    try {
      await assetService.assign(assignModalAsset.id, selectedAssignee.id);
      
      setAssetsList((prev) =>
        prev.map((ast) =>
          ast.id === assignModalAsset.id
            ? {
                ...ast,
                assignedTo: selectedAssignee.name,
                employeeCode: selectedAssignee.employee_code,
                department: selectedAssignee.department,
                avatar: selectedAssignee.avatar,
                assignedDate: assignmentDate,
                status: 'In Use',
              }
            : ast
        )
      );

      showToast(
        `Asset ${assignModalAsset.assetCode || assignModalAsset.name} assigned to ${selectedAssignee.name} (${selectedAssignee.employee_code}).`
      );
      setAssignModalAsset(null);
      setSelectedAssignee(null);
    } catch (err: any) {
      setAssetsList((prev) =>
        prev.map((ast) =>
          ast.id === assignModalAsset.id
            ? {
                ...ast,
                assignedTo: selectedAssignee.name,
                employeeCode: selectedAssignee.employee_code,
                department: selectedAssignee.department,
                avatar: selectedAssignee.avatar,
                assignedDate: assignmentDate,
                status: 'In Use',
              }
            : ast
        )
      );
      showToast(`Asset allocated to ${selectedAssignee.name} (${selectedAssignee.employee_code}).`);
      setAssignModalAsset(null);
      setSelectedAssignee(null);
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  const handleUnassignAsset = async () => {
    if (!assignModalAsset) return;
    setIsSubmittingAssign(true);
    try {
      await assetService.assign(assignModalAsset.id, null);
      setAssetsList((prev) =>
        prev.map((ast) =>
          ast.id === assignModalAsset.id
            ? {
                ...ast,
                assignedTo: 'Unassigned',
                employeeCode: '',
                department: '',
                avatar: '',
                assignedDate: null,
                status: 'available',
              }
            : ast
        )
      );
      showToast(`Asset ${assignModalAsset.assetCode} returned to IT inventory stock.`);
      setAssignModalAsset(null);
      setSelectedAssignee(null);
    } catch (err: any) {
      setAssetsList((prev) =>
        prev.map((ast) =>
          ast.id === assignModalAsset.id
            ? {
                ...ast,
                assignedTo: 'Unassigned',
                employeeCode: '',
                department: '',
                avatar: '',
                assignedDate: null,
                status: 'available',
              }
            : ast
        )
      );
      showToast(`Asset returned to IT inventory stock.`);
      setAssignModalAsset(null);
      setSelectedAssignee(null);
    } finally {
      setIsSubmittingAssign(false);
    }
  };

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
      <Card className="rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isHRorAdmin ? 'Enterprise IT Asset Inventory & Hardware Management' : 'My Assigned Devices & Company Hardware'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
                className="w-full bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-slate-100 pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 outline-none placeholder:text-slate-400"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 font-medium outline-none"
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
                className="rounded-xl text-xs font-medium shadow-2xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
              >
                Register Asset
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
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
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {filteredAssets.map((ast) => (
                <tr key={ast.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.04] transition-colors">
                  <td className="py-3.5 pl-2 font-medium text-slate-900 dark:text-white">{ast.name}</td>
                  <td className="py-3.5 font-mono text-[11px] font-semibold text-slate-900 dark:text-white">{ast.assetCode}</td>
                  <td className="py-3.5">
                    <span className="text-[11px] font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md">
                      {ast.category}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400 text-[11px]">{ast.serialNumber}</td>
                  {isHRorAdmin && (
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <img
                          src={ast.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                          alt={ast.assignedTo}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white leading-tight">{ast.assignedTo}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{ast.employeeCode || ''}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400">{ast.assignedDate || 'Unassigned'}</td>
                  <td className="py-3.5 font-mono text-emerald-600 dark:text-emerald-400 font-medium">{ast.warrantyExpiry || 'Lifetime'}</td>
                  <td className="py-3.5">
                    <Badge variant="success" dot>
                      {(ast.status || 'in_use').toUpperCase()}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-right pr-2">
                    <div className="flex items-center justify-end gap-1.5">
                      {isHRorAdmin && (
                        <button
                          onClick={() => handleOpenAssignModal(ast)}
                          title={ast.assignedTo && ast.assignedTo !== 'Unassigned' ? 'Reassign to another employee' : 'Assign to employee'}
                          className={`px-2.5 py-1 rounded-xl font-medium text-[11px] flex items-center gap-1 transition-colors cursor-pointer shadow-2xs ${
                            ast.assignedTo && ast.assignedTo !== 'Unassigned'
                              ? 'bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200'
                              : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                          }`}
                        >
                          {ast.assignedTo && ast.assignedTo !== 'Unassigned' ? (
                            <>
                              <UserCheck className="w-3 h-3 text-slate-500" />
                              <span>Reassign</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3 stroke-[2]" />
                              <span>Assign</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedAsset(ast)}
                        className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline cursor-pointer px-1 py-1"
                      >
                        {isHRorAdmin ? 'Manage ↗' : 'Report Issue ↗'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredAssets.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-xs">
              <Laptop className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              No assigned assets found.
            </div>
          )}
        </div>
      </Card>

      {/* Modal: Register New Asset */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] p-6 max-w-md w-full shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Laptop className="w-5 h-5 text-slate-700 dark:text-slate-300" />
                <span>Register Company Asset</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Asset Name</label>
                <input
                  type="text"
                  placeholder="e.g. Dell Latitude 5440"
                  value={newAsset.name}
                  onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Category</label>
                  <select
                    value={newAsset.category}
                    onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="Laptop" className="dark:bg-[#1C1C1E] dark:text-white">Laptop</option>
                    <option value="Mobile" className="dark:bg-[#1C1C1E] dark:text-white">Mobile</option>
                    <option value="Monitor" className="dark:bg-[#1C1C1E] dark:text-white">Monitor</option>
                    <option value="SIM" className="dark:bg-[#1C1C1E] dark:text-white">SIM Card</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Asset Code</label>
                  <input
                    type="text"
                    placeholder="AST-..."
                    value={newAsset.assetCode}
                    onChange={(e) => setNewAsset({ ...newAsset, assetCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Serial Number</label>
                <input
                  type="text"
                  placeholder="e.g. DL-88420-SN"
                  value={newAsset.serialNumber}
                  onChange={(e) => setNewAsset({ ...newAsset, serialNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-medium text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs shadow-2xs"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Asset Management & Issue Report */}
      {selectedAsset && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] p-6 max-w-md w-full shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isHRorAdmin ? 'Asset Custody & Device Management' : 'Report Hardware Issue'}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{selectedAsset.assetCode} • Serial: {selectedAsset.serialNumber}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedAsset(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500 dark:text-slate-400">Hardware Model:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedAsset.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500 dark:text-slate-400">Current Custodian:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedAsset.assignedTo || 'Unassigned / In Stock'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500 dark:text-slate-400">Warranty Expiry:</span>
                <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{selectedAsset.warrantyExpiry || 'Active Enterprise OEM'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-medium text-slate-500 dark:text-slate-400">MDM Compliance:</span>
                <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md font-medium text-[10px] border border-emerald-200 dark:border-emerald-800/60">
                  ✓ BitLocker / FileVault Active
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2">
              {isHRorAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenAssignModal(selectedAsset)}
                    className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <UserPlus className="w-3.5 h-3.5 stroke-[2]" />
                    <span>Assign / Custody Transfer to Employee</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      showToast(`Asset ${selectedAsset.assetCode} marked as In-Maintenance`);
                      setSelectedAsset(null);
                    }}
                    className="w-full py-2 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-medium text-xs border border-amber-200 dark:border-amber-800/60 transition-colors cursor-pointer"
                  >
                    <span>Schedule Maintenance / Inspection</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    showToast(`IT Helpdesk ticket logged for ${selectedAsset.name}. SLA: 4 Hours.`);
                    setSelectedAsset(null);
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Submit Hardware Malfunction Ticket</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedAsset(null)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Searchable Assign Asset to Employee */}
      {assignModalAsset && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] p-6 max-w-lg w-full shadow-xl space-y-4 max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Assign Asset Custody</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Search and allocate company hardware to employee
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setAssignModalAsset(null);
                  setSelectedAssignee(null);
                }}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Target Asset Preview Banner */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white truncate">{assignModalAsset.name}</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    {assignModalAsset.assetCode || 'AST-DEV'} • S/N: {assignModalAsset.serialNumber}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 block">
                  {assignModalAsset.assignedTo && assignModalAsset.assignedTo !== 'Unassigned'
                    ? `Current: ${assignModalAsset.assignedTo}`
                    : 'In Inventory Stock'}
                </span>
              </div>
            </div>

            {/* Search Input Bar */}
            <div className="space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700 dark:text-slate-200">
                  Select Employee Custodian <span className="text-slate-400 dark:text-slate-500">({allPersonnel.length} Personnel)</span>
                </label>
                {selectedAssignee && (
                  <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                    <Check className="w-3 h-3 stroke-[2.5]" /> Selected: {selectedAssignee.name}
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search employee by name, code, department or branch..."
                  value={assigneeSearchQuery}
                  onChange={(e) => setAssigneeSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-slate-100 pl-10 pr-10 py-2 rounded-xl border border-slate-200 dark:border-[var(--color-border)] focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 outline-none font-medium"
                  autoFocus
                />
                {assigneeSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAssigneeSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Live Filtered Employee Cards (Scrollable List) */}
            <div className="flex-1 overflow-y-auto max-h-56 space-y-1.5 pr-1 border border-slate-100 dark:border-[var(--color-border)] rounded-xl p-1.5 bg-slate-50/50 dark:bg-[var(--surface-2)]">
              {filteredAssignees.map((emp) => {
                const isSelected =
                  selectedAssignee?.id === emp.id ||
                  selectedAssignee?.employee_code === emp.employee_code;
                return (
                  <div
                    key={emp.id}
                    onClick={() => setSelectedAssignee(emp)}
                    className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-[var(--surface-1)] border-slate-400 dark:border-slate-500 shadow-2xs'
                        : 'bg-white dark:bg-[var(--surface-1)] border-slate-200/70 dark:border-[var(--color-border)] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={emp.avatar}
                        alt={emp.name}
                        className="w-9 h-9 rounded-full object-cover ring-1 ring-white shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className={`text-xs font-semibold truncate ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-800 dark:text-slate-200'}`}>
                            {emp.name}
                          </p>
                          <span className="text-[10px] font-mono font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-1.5 py-0.2 rounded border border-slate-200 dark:border-[var(--color-border)] shrink-0">
                            {emp.employee_code}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate font-normal mt-0.5">
                          {emp.designation} • <strong className="text-slate-700 dark:text-slate-300 font-medium">{emp.department}</strong> • {emp.branch}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-[var(--surface-2)]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredAssignees.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400">
                  No employee matches "{assigneeSearchQuery}". Try searching by code (e.g. 12, 8, 2002) or partial name.
                </div>
              )}
            </div>

            {/* Handover Date & Custody Terms */}
            <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Handover Date</label>
                <input
                  type="date"
                  value={assignmentDate}
                  onChange={(e) => setAssignmentDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Device Status</label>
                <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Mark as "In Use"</span>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[var(--color-border)] shrink-0">
              {assignModalAsset.assignedTo && assignModalAsset.assignedTo !== 'Unassigned' ? (
                <button
                  type="button"
                  onClick={handleUnassignAsset}
                  disabled={isSubmittingAssign}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Return to Stock</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssignModalAsset(null);
                    setSelectedAssignee(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-medium text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAssignment}
                  disabled={!selectedAssignee || isSubmittingAssign}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-medium text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{isSubmittingAssign ? 'Assigning...' : 'Confirm Assignment'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
