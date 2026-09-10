import React, { useState } from 'react';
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
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const AssetsView: React.FC = () => {
  const { assets, showToast, activeRole, currentUser } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  const companyAssetsList = [
    {
      id: 'ast-101',
      assetCode: 'AST-LPT-042',
      name: 'MacBook Pro 16" M3 Max (36GB RAM, 1TB)',
      category: 'Laptop',
      serialNumber: 'C02G90XYZ12',
      assignedTo: 'Aarav Sharma',
      employeeCode: 'EMP-2048',
      department: 'Product & Engineering',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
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
      assignedTo: 'Sneha Patel',
      employeeCode: 'EMP-1024',
      department: 'Human Resources',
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
      assignedTo: 'Rohan Mehra',
      employeeCode: 'EMP-3012',
      department: 'Engineering & Architecture',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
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
      assignedTo: 'Kamal David',
      employeeCode: 'EMP-4096',
      department: 'Design & Experience',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
      assignedDate: '20 Aug 2023',
      warrantyExpiry: '20 Aug 2026',
      status: 'In Use',
    },
    {
      id: 'ast-105',
      assetCode: 'AST-PHN-012',
      name: 'iPhone 15 Pro 256GB (UI/UX Test Device)',
      category: 'Mobile',
      serialNumber: 'F2LXYZ9910',
      assignedTo: 'Kamal David',
      employeeCode: 'EMP-4096',
      department: 'Design & Experience',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
      assignedDate: '10 Jun 2024',
      warrantyExpiry: '10 Jun 2026',
      status: 'In Use',
    },
  ];

  const filteredAssets = companyAssetsList.filter((ast) => {
    if (!isHRorAdmin) {
      if (ast.assignedTo !== currentUser.name && ast.employeeCode !== currentUser.employeeCode && ast.assignedTo !== 'Kamal David') {
        return false;
      }
    }
    const matchesSearch =
      ast.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ast.assetCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ast.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ast.assignedTo.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || ast.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. KPI Stats */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Company Assets"
            value="482 Devices"
            subtitle="₹1.84 Cr IT valuation"
            icon={Laptop}
            accentColor="brand"
          />
          <MetricCard
            title="Assigned to Staff"
            value="446 Active"
            subtitle="92.5% allocation rate"
            icon={CheckCircle}
            accentColor="purple"
          />
          <MetricCard
            title="Under Maintenance"
            value="14 Devices"
            subtitle="In service depot"
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Warranty Compliant"
            value="98.2%"
            subtitle="AppleCare+ & Dell ProSupport"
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
            subtitle="AppleCare+ Enterprise coverage"
            icon={ShieldCheck}
            accentColor="purple"
          />
          <MetricCard
            title="IT Security Clearance"
            value="SOC2 Compliant"
            subtitle="Encrypted with FileVault"
            icon={CheckCircle}
            accentColor="amber"
          />
          <MetricCard
            title="IT Help Desk"
            value="24/7 SLA"
            subtitle="Instant hardware swap support"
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
            </select>

            {isHRorAdmin && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => showToast('Opening Asset Registration Dialog')}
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
                <th className="pb-3 pl-2">Asset Name & Specifications</th>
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
                        <img src={ast.avatar} alt={ast.assignedTo} className="w-6 h-6 rounded-full object-cover" />
                        <div>
                          <p className="font-semibold text-primaryText leading-tight">{ast.assignedTo}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{ast.employeeCode}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5 font-mono text-secondaryText">{ast.assignedDate}</td>
                  <td className="py-3.5 font-mono text-[#65A30D] font-bold">{ast.warrantyExpiry}</td>
                  <td className="py-3.5">
                    <Badge variant="success" dot>
                      {ast.status.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-right pr-2">
                    <button
                      onClick={() => showToast(`Opening device details and IT support ticket for ${ast.assetCode}`)}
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
    </div>
  );
};
