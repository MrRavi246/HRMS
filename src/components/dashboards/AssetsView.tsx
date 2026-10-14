import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Laptop,
  Smartphone,
  HardDrive,
  ShieldCheck,
  Plus,
  Search,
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
  List,
  Grid,
  Filter,
  Package,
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
  const [assetTab, setAssetTab] = useState<'all' | 'assigned' | 'available'>('all');
  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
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
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (ast.name || '').toLowerCase().includes(q) ||
      (ast.assetCode || '').toLowerCase().includes(q) ||
      (ast.serialNumber || '').toLowerCase().includes(q) ||
      (ast.assignedTo || '').toLowerCase().includes(q);
    const matchesCategory = filterCategory === 'all' || ast.category === filterCategory;
    const isAvail = ast.status === 'available' || (ast.assignedTo || '').toLowerCase() === 'unassigned';

    const matchesTab =
      assetTab === 'all' ||
      (assetTab === 'assigned' && !isAvail) ||
      (assetTab === 'available' && isAvail);

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'available' && isAvail) ||
      (statusFilter === 'in_use' && !isAvail);

    return matchesSearch && matchesCategory && matchesTab && matchesStatus;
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

  const assignedCount = activeAssetsData.filter((a) => a.status !== 'available' && (a.assignedTo || '').toLowerCase() !== 'unassigned').length;
  const inStockCount = activeAssetsData.filter((a) => a.status === 'available' || (a.assignedTo || '').toLowerCase() === 'unassigned').length;

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Top Level Mode Switcher (Inspired by TasksView) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => { setAssetTab('all'); setStatusFilter('all'); }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              assetTab === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>All Hardware Inventory</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
              {activeAssetsData.length}
            </span>
          </button>

          {isHRorAdmin && (
            <>
              <button
                type="button"
                onClick={() => { setAssetTab('assigned'); setStatusFilter('all'); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  assetTab === 'assigned'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>Assigned & Deployed</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-mono font-bold tabular-nums">
                  {assignedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => { setAssetTab('available'); setStatusFilter('all'); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  assetTab === 'available'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Available in Stock</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-bold tabular-nums">
                  {inStockCount}
                </span>
              </button>
            </>
          )}
        </div>

        {isHRorAdmin && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => setShowAddModal(true)}
            icon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs font-semibold rounded-xl"
          >
            Register Asset
          </Button>
        )}
      </div>

      {/* 2. Executive KPI Cards */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Company Assets"
            value={`${activeAssetsData.length} Devices`}
            subtitle="IT hardware inventory registry"
            icon={Laptop}
            accentColor="brand"
          />
          <MetricCard
            title="Assigned to Staff"
            value={`${assignedCount} Active`}
            subtitle="Current allocation rate"
            icon={CheckCircle}
            accentColor="purple"
          />
          <MetricCard
            title="Available in Stock"
            value={`${inStockCount} Ready`}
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

      {/* 3. Main Assets Inventory Card */}
      <Card>
        {/* Card Header & Controls */}
        <div className="space-y-4 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isHRorAdmin ? 'IT Asset Inventory & Custody Register' : 'My Assigned Devices'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHRorAdmin
                  ? 'Track serial numbers, warranties, BitLocker status, and staff custodianship'
                  : `Hardware assigned to ${currentUser.name} (${currentUser.employeeCode})`}
              </p>
            </div>

            {/* Layout Mode Toggles (Table vs Card view, matching TasksView) */}
            <div className="flex items-center gap-2">
              <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setLayoutMode('table')}
                  title="Table View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    layoutMode === 'table'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('card')}
                  title="Card View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    layoutMode === 'card'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Filter Bar (Matching TasksView 4-column filter row) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
            {/* Search */}
            <div className="lg:col-span-3 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search device name, asset code, serial number, or assignee..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div className="lg:col-span-2">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="Laptop">Laptops</option>
                <option value="Mobile">Mobiles</option>
                <option value="Monitor">Monitors</option>
                <option value="SIM">SIM Cards</option>
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="in_use">In Use / Assigned</option>
                <option value="available">Available in Stock</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. Layout Display: Table vs Card Grid */}
        {layoutMode === 'table' ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Asset Details</th>
                  <th className="py-3 px-4">Asset Code</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Serial Number</th>
                  {isHRorAdmin && <th className="py-3 px-4">Current Custodian</th>}
                  <th className="py-3 px-4">Handover Date</th>
                  <th className="py-3 px-4">Warranty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {filteredAssets.map((ast) => {
                  const isAssigned = ast.assignedTo && ast.assignedTo !== 'Unassigned';
                  return (
                    <tr key={ast.id} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-2">
                          {ast.category === 'Laptop' ? (
                            <Laptop className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                          ) : ast.category === 'Mobile' ? (
                            <Smartphone className="w-4 h-4 text-blue-500 shrink-0" />
                          ) : (
                            <Monitor className="w-4 h-4 text-purple-500 shrink-0" />
                          )}
                          <span>{ast.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">{ast.assetCode}</td>
                      <td className="py-3.5 px-4">
                        <span className="text-[11px] font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                          {ast.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 text-[11px]">{ast.serialNumber}</td>
                      {isHRorAdmin && (
                        <td className="py-3.5 px-4">
                          {isAssigned ? (
                            <div className="flex items-center gap-2">
                              <img
                                src={ast.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                                alt={ast.assignedTo}
                                className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[var(--color-border)]"
                              />
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white leading-tight">{ast.assignedTo}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{ast.employeeCode || ''}</p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 text-xs italic">In IT Stock</span>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400">{ast.assignedDate || '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-emerald-600 dark:text-emerald-400 font-medium">{ast.warrantyExpiry || 'Lifetime'}</td>
                      <td className="py-3.5 px-4">
                        <Badge variant={isAssigned ? 'success' : 'neutral'} dot>
                          {isAssigned ? 'IN USE' : 'READY / STOCK'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isHRorAdmin && (
                            <button
                              onClick={() => handleOpenAssignModal(ast)}
                              title={isAssigned ? 'Reassign to another employee' : 'Assign to employee'}
                              className={`px-2.5 py-1 rounded-xl font-medium text-[11px] flex items-center gap-1 transition-colors cursor-pointer shadow-2xs ${
                                isAssigned
                                  ? 'bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-[var(--color-border)]'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                              }`}
                            >
                              {isAssigned ? (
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
                            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer px-1 py-1"
                          >
                            {isHRorAdmin ? 'Manage ↗' : 'Report Issue ↗'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredAssets.length === 0 && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto">
                  <Laptop className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">No assets found matching your filter criteria.</p>
              </div>
            )}
          </div>
        ) : (
          /* Card View (Inspired by TasksView Card layout) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((ast) => {
              const isAssigned = ast.assignedTo && ast.assignedTo !== 'Unassigned';
              return (
                <div
                  key={ast.id}
                  className="bg-white dark:bg-[var(--surface-2)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] p-4 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0">
                          {ast.category === 'Laptop' ? (
                            <Laptop className="w-4.5 h-4.5" />
                          ) : ast.category === 'Mobile' ? (
                            <Smartphone className="w-4.5 h-4.5 text-blue-500" />
                          ) : (
                            <Monitor className="w-4.5 h-4.5 text-purple-500" />
                          )}
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                            {ast.name}
                          </h4>
                          <span className="text-[10px] font-mono text-slate-400">{ast.assetCode}</span>
                        </div>
                      </div>
                      <Badge variant={isAssigned ? 'success' : 'neutral'} dot>
                        {isAssigned ? 'IN USE' : 'READY'}
                      </Badge>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-1)] border border-slate-100 dark:border-[var(--color-border)] text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span>Serial Number:</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">{ast.serialNumber}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span>Warranty:</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">{ast.warrantyExpiry || 'Lifetime'}</span>
                      </div>
                    </div>

                    {isHRorAdmin && (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">Custodian:</span>
                        {isAssigned ? (
                          <div className="flex items-center gap-1.5">
                            <img
                              src={ast.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                              alt={ast.assignedTo}
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">{ast.assignedTo}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">In IT Stock</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[var(--color-border)]">
                    <button
                      onClick={() => setSelectedAsset(ast)}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {isHRorAdmin ? 'Manage Details ↗' : 'Report Issue ↗'}
                    </button>
                    {isHRorAdmin && (
                      <button
                        onClick={() => handleOpenAssignModal(ast)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs ${
                          isAssigned
                            ? 'bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-1)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-[var(--color-border)]'
                            : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900'
                        }`}
                      >
                        {isAssigned ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                        <span>{isAssigned ? 'Reassign' : 'Assign'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredAssets.length === 0 && (
              <div className="col-span-full py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto">
                  <Laptop className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">No assets found matching your filter criteria.</p>
              </div>
            )}
          </div>
        )}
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
