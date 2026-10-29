import React, { useState, useEffect, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService, holidayService } from '../../services/api';
import { BranchItem, HolidayItem } from '../../types/hrms';
import { getDiffPayload } from '../../utils/partialUpdate';
import {
  Building2,
  Users,
  Calendar,
  FileSpreadsheet,
  Plus,
  Trash2,
  Search,
  Filter,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Clock,
  Sparkles,
  ArrowRight,
  Shield,
  Smartphone,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  X,
  Radio,
  Eye,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { BulkHolidayUploadModal } from '../modals/BulkHolidayUploadModal';

const SAMPLE_HOLIDAY_CSV = `date,name,type,description,branch
2026-01-26,Republic Day,National Holiday,Celebration of the Indian Constitution,All Branches
2026-03-03,Holi (Dhulandi),Gazetted Holiday,Festival of Colours,All Branches
2026-05-01,Maharashtra Day,Regional Holiday,State Foundation Day,Pune Operations Facility
2026-08-15,Independence Day,National Holiday,Independence Day Celebration,All Branches
2026-10-02,Gandhi Jayanti,National Holiday,Mahatma Gandhi Birthday,All Branches
2026-10-18,Navratri Maha Saptami,Regional Holiday,Gujarat Garba Festival,Head Office (Rajkot)
2026-10-20,Dussehra (Vijayadashami),Gazetted Holiday,Vijayadashami Festival,All Branches
2026-11-01,Kannada Rajyotsava,Regional Holiday,Karnataka Formation Day,Bangaluru Tech Center
2026-11-08,Diwali (Deepavali),National Holiday,Festival of Lights,All Branches
2026-12-05,Ahilyabai Holkar Jayanti,Regional Holiday,Commemoration of Rani Ahilyabai,Indore Regional Hub
2026-12-25,Christmas Day,Gazetted Holiday,Christmas Festival,All Branches`;

export const BranchManagementView: React.FC = () => {
  const { currentUser, activeRole, showToast, setSelectedEmployee, setActiveTab: setMainTab } = useHRMS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'branches' | 'workforce' | 'holidays'>('branches');
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Workforce Explorer state
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [branchEmployees, setBranchEmployees] = useState<any[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');

  // Holiday state
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [selectedHolidayBranch, setSelectedHolidayBranch] = useState<string>('all');
  const [loadingHolidays, setLoadingHolidays] = useState(false);

  // Add Branch Modal State
  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [newBranchData, setNewBranchData] = useState({
    code: '',
    name: '',
    city: '',
    state: '',
    address: '',
    timezone: 'Asia/Kolkata',
    geofenceLat: '',
    geofenceLng: '',
    geofenceRadius: '250',
    weeklyOff: 'Sunday',
  });
  const [isSubmittingBranch, setIsSubmittingBranch] = useState(false);

  // Edit Branch Modal State
  const [isEditBranchModalOpen, setIsEditBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [editBranchSnapshot, setEditBranchSnapshot] = useState<any>(null);
  const [isLoadingBranch, setIsLoadingBranch] = useState(false);
  const [editBranchData, setEditBranchData] = useState({
    code: '',
    name: '',
    city: '',
    state: '',
    address: '',
    timezone: 'Asia/Kolkata',
    geofenceLat: '',
    geofenceLng: '',
    geofenceRadius: '250',
    weeklyOff: 'Sunday',
  });
  const [isUpdatingBranch, setIsUpdatingBranch] = useState(false);

  // Add Single Holiday Modal State
  const [isAddHolidayModalOpen, setIsAddHolidayModalOpen] = useState(false);
  const [newHolidayData, setNewHolidayData] = useState({
    name: '',
    date: '',
    type: 'Gazetted Holiday',
    branchId: 'all',
    description: '',
  });
  const [isSubmittingHoliday, setIsSubmittingHoliday] = useState(false);

  // Bulk Excel/CSV Upload State
  const [isBulkHolidayModalOpen, setIsBulkHolidayModalOpen] = useState(false);
  const [parsedHolidayRows, setParsedHolidayRows] = useState<any[]>([]);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);
  const [uploadTargetBranchId, setUploadTargetBranchId] = useState<string>('all');
  const [isUploadingHolidays, setIsUploadingHolidays] = useState(false);

  // 1. Fetch Branches
  const fetchBranches = async () => {
    setLoading(true);
    try {
      const res = await adminService.getBranches();
      if (res.success && Array.isArray(res.data)) {
        setBranches(res.data);
      }
    } catch (err: any) {
      showToast('Error loading branches');
    } finally {
      setLoading(false);
    }
  };

  // 2. Fetch Holidays
  const fetchHolidays = async () => {
    setLoadingHolidays(true);
    try {
      const res = await holidayService.getHolidays({
        branchId: selectedHolidayBranch !== 'all' ? selectedHolidayBranch : undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setHolidays(res.data);
      }
    } catch (err: any) {
      showToast('Error loading holiday calendar');
    } finally {
      setLoadingHolidays(false);
    }
  };

  // 3. Fetch Branch Employees
  const fetchBranchEmployees = async (branchId: string) => {
    if (!branchId || branchId === 'all') {
      // Fetch for first branch if available
      if (branches.length > 0) {
        branchId = branches[0].id;
        setSelectedBranchId(branchId);
      } else {
        return;
      }
    }
    setLoadingEmployees(true);
    setBranchEmployees([]);
    try {
      const res = await adminService.getBranchEmployees(branchId);
      if (res.success && Array.isArray(res.data)) {
        setBranchEmployees(res.data);
        // Keep branch employeeCount synchronized in real-time
        setBranches((prev) =>
          prev.map((b) => (b.id === branchId ? { ...b, employeeCount: res.data.length } : b))
        );
      }
    } catch (err: any) {
      showToast('Error loading branch employees');
    } finally {
      setLoadingEmployees(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  useEffect(() => {
    if (activeTab === 'holidays') {
      fetchHolidays();
    }
  }, [activeTab, selectedHolidayBranch]);

  useEffect(() => {
    if (activeTab === 'workforce') {
      if (selectedBranchId !== 'all') {
        fetchBranchEmployees(selectedBranchId);
      } else if (branches.length > 0) {
        setSelectedBranchId(branches[0].id);
        fetchBranchEmployees(branches[0].id);
      }
    }
  }, [activeTab, selectedBranchId, branches.length]);

  // Handle Create Branch
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchData.code || !newBranchData.name) {
      showToast('Please specify branch code and name.');
      return;
    }

    try {
      setIsSubmittingBranch(true);
      const res = await adminService.createBranch({
        code: newBranchData.code.toUpperCase().trim(),
        name: newBranchData.name.trim(),
        city: newBranchData.city.trim() || undefined,
        state: newBranchData.state.trim() || undefined,
        address: newBranchData.address.trim() || undefined,
        timezone: newBranchData.timezone || 'Asia/Kolkata',
        geofenceLat: newBranchData.geofenceLat ? parseFloat(newBranchData.geofenceLat) : undefined,
        geofenceLng: newBranchData.geofenceLng ? parseFloat(newBranchData.geofenceLng) : undefined,
        geofenceRadius: newBranchData.geofenceRadius ? parseInt(newBranchData.geofenceRadius, 10) : 250,
        weeklyOff: newBranchData.weeklyOff || 'Sunday',
      });

      if (res.success) {
        showToast(`Created branch "${newBranchData.name}" with weekly off on ${newBranchData.weeklyOff}!`);
        setIsAddBranchModalOpen(false);
        setNewBranchData({
          code: '',
          name: '',
          city: '',
          state: '',
          address: '',
          timezone: 'Asia/Kolkata',
          geofenceLat: '',
          geofenceLng: '',
          geofenceRadius: '250',
          weeklyOff: 'Sunday',
        });
        await fetchBranches();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to create branch');
    } finally {
      setIsSubmittingBranch(false);
    }
  };

  // Open Edit Branch Modal with automatic fresh DB fetch
  const openEditBranchModal = async (branch: BranchItem) => {
    setIsEditBranchModalOpen(true);
    setEditingBranch(branch);
    setIsLoadingBranch(true);

    const populateFromBranch = (b: BranchItem) => {
      const data = {
        code: b.code || '',
        name: b.name || '',
        city: b.city || '',
        state: b.state || '',
        address: b.address || '',
        timezone: b.timezone || 'Asia/Kolkata',
        geofenceLat: b.geofenceLat !== undefined && b.geofenceLat !== null ? String(b.geofenceLat) : '',
        geofenceLng: b.geofenceLng !== undefined && b.geofenceLng !== null ? String(b.geofenceLng) : '',
        geofenceRadius: b.geofenceRadius ? String(b.geofenceRadius) : '250',
        weeklyOff: b.weeklyOff || 'Sunday',
      };
      setEditBranchData(data);
      setEditBranchSnapshot(data);
    };

    // Prepopulate with current state
    populateFromBranch(branch);

    // Fetch fresh database record
    try {
      const res = await adminService.getBranches();
      if (res.success && Array.isArray(res.data)) {
        setBranches(res.data);
        const fresh = res.data.find((item: BranchItem) => item.id === branch.id);
        if (fresh) {
          setEditingBranch(fresh);
          populateFromBranch(fresh);
        }
      }
    } catch (err: any) {
      console.warn('Could not refresh branch from DB:', err);
    } finally {
      setIsLoadingBranch(false);
    }
  };

  // Handle Quick / Inline Weekly Off Update for a Branch
  const handleUpdateBranchWeeklyOff = async (branch: BranchItem, newWeeklyOff: string) => {
    try {
      const res = await adminService.updateBranch(branch.id, {
        weeklyOff: newWeeklyOff,
      });
      if (res.success) {
        showToast(`Updated ${branch.name} weekly off to ${newWeeklyOff} (synced ${res.data?.syncedEmployeesCount ?? 'all'} staff)!`);
        await fetchBranches();
        if (selectedBranchId === branch.id) {
          await fetchBranchEmployees(branch.id);
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to update weekly off');
    }
  };

  // Handle Update Branch Form Submission (Partial Update)
  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;

    // Normalizing snapshots for diff
    const orig = editBranchSnapshot || {};
    const originalNormalized = {
      code: orig.code ? String(orig.code).toUpperCase().trim() : '',
      name: orig.name ? String(orig.name).trim() : '',
      city: orig.city ? String(orig.city).trim() : '',
      state: orig.state ? String(orig.state).trim() : '',
      address: orig.address ? String(orig.address).trim() : '',
      timezone: orig.timezone || 'Asia/Kolkata',
      geofenceLat: orig.geofenceLat ? parseFloat(orig.geofenceLat) : null,
      geofenceLng: orig.geofenceLng ? parseFloat(orig.geofenceLng) : null,
      geofenceRadius: orig.geofenceRadius ? parseInt(orig.geofenceRadius, 10) : 250,
      weeklyOff: orig.weeklyOff || 'Sunday',
    };

    const currentNormalized = {
      code: editBranchData.code ? String(editBranchData.code).toUpperCase().trim() : '',
      name: editBranchData.name ? String(editBranchData.name).trim() : '',
      city: editBranchData.city ? String(editBranchData.city).trim() : '',
      state: editBranchData.state ? String(editBranchData.state).trim() : '',
      address: editBranchData.address ? String(editBranchData.address).trim() : '',
      timezone: editBranchData.timezone || 'Asia/Kolkata',
      geofenceLat: editBranchData.geofenceLat ? parseFloat(editBranchData.geofenceLat) : null,
      geofenceLng: editBranchData.geofenceLng ? parseFloat(editBranchData.geofenceLng) : null,
      geofenceRadius: editBranchData.geofenceRadius ? parseInt(editBranchData.geofenceRadius, 10) : 250,
      weeklyOff: editBranchData.weeklyOff || 'Sunday',
    };

    const diff = getDiffPayload(originalNormalized, currentNormalized);

    if (Object.keys(diff).length === 0) {
      showToast('No modifications detected.');
      setIsEditBranchModalOpen(false);
      setEditingBranch(null);
      return;
    }

    try {
      setIsUpdatingBranch(true);
      const res = await adminService.updateBranch(editingBranch.id, diff);
      if (res.success) {
        showToast(`Saved branch "${currentNormalized.name || editingBranch.name}" (weekly off: ${currentNormalized.weeklyOff}, synced ${res.data?.syncedEmployeesCount ?? 'all'} staff)!`);
        setIsEditBranchModalOpen(false);
        setEditingBranch(null);
        setEditBranchSnapshot(null);
        await fetchBranches();
        if (selectedBranchId === editingBranch.id) {
          await fetchBranchEmployees(editingBranch.id);
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to update branch');
    } finally {
      setIsUpdatingBranch(false);
    }
  };

  // Handle Delete Branch
  const handleDeleteBranch = async (branch: BranchItem) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete branch "${branch.name}" (${branch.code})?\n\nEmployees assigned to this location will be set to Unassigned status, and branch-specific holidays will be removed.`
    );
    if (!confirmed) return;

    try {
      const res = await adminService.deleteBranch(branch.id);
      if (res.success) {
        showToast(`Deleted branch "${branch.name}"`);
        await fetchBranches();
        if (selectedBranchId === branch.id) {
          setSelectedBranchId('all');
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to delete branch');
    }
  };

  // Handle Create Single Holiday
  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayData.name || !newHolidayData.date) {
      showToast('Please specify holiday name and date.');
      return;
    }

    try {
      setIsSubmittingHoliday(true);
      const res = await holidayService.createHoliday({
        name: newHolidayData.name.trim(),
        date: newHolidayData.date,
        type: newHolidayData.type,
        branchId: newHolidayData.branchId === 'all' ? null : newHolidayData.branchId,
        description: newHolidayData.description.trim() || undefined,
      });

      if (res.success) {
        showToast(`Created holiday "${newHolidayData.name}"`);
        setIsAddHolidayModalOpen(false);
        setNewHolidayData({
          name: '',
          date: '',
          type: 'Gazetted Holiday',
          branchId: 'all',
          description: '',
        });
        await fetchHolidays();
        await fetchBranches();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to create holiday');
    } finally {
      setIsSubmittingHoliday(false);
    }
  };

  // Handle Delete Holiday
  const handleDeleteHoliday = async (holiday: HolidayItem) => {
    if (!window.confirm(`Delete holiday "${holiday.name}" (${holiday.date})?`)) return;
    try {
      const res = await holidayService.deleteHoliday(holiday.id);
      if (res.success) {
        showToast(`Deleted holiday "${holiday.name}"`);
        await fetchHolidays();
        await fetchBranches();
      }
    } catch (err: any) {
      showToast('Failed to delete holiday');
    }
  };

  // Download Sample Holiday Template
  const handleDownloadTemplate = async () => {
    try {
      const blob = await holidayService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'CMK_Branch_Holiday_Calendar_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Downloaded multi-campus Excel holiday template (.xlsx)');
    } catch {
      const blob = new Blob([SAMPLE_HOLIDAY_CSV], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'cmk_branch_holiday_calendar_template.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Downloaded sample branch holiday calendar template (CSV)');
    }
  };

  // Parse CSV File for Holidays
  const parseHolidayCSV = (content: string, name: string) => {
    try {
      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        showToast('The CSV file does not contain enough data rows.');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/['"]/g, ''));
      const rows: any[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/['"]/g, ''));
        if (cols.length < 2) continue;

        const rowMap: Record<string, string> = {};
        headers.forEach((header, index) => {
          rowMap[header] = cols[index] || '';
        });

        const hName = rowMap['name'] || rowMap['holiday_name'] || rowMap['title'] || '';
        const hDate = rowMap['date'] || rowMap['holiday_date'] || '';
        const hType = rowMap['type'] || rowMap['category'] || 'Gazetted Holiday';
        const hDesc = rowMap['description'] || rowMap['notes'] || '';
        const hBranch = rowMap['branch'] || rowMap['branch_name'] || rowMap['location'] || '';

        if (hName && hDate) {
          rows.push({
            name: hName,
            date: hDate,
            type: hType,
            description: hDesc,
            branch: hBranch,
          });
        }
      }

      setParsedHolidayRows(rows);
      setUploadFileName(name);
      showToast(`Parsed ${rows.length} holiday entries from CSV`);
    } catch (err: any) {
      showToast('Error reading holiday file');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (text) {
        parseHolidayCSV(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  // Commit Bulk Holidays
  const handleCommitBulkHolidays = async () => {
    if (parsedHolidayRows.length === 0) {
      showToast('No parsed holiday entries to save.');
      return;
    }

    try {
      setIsUploadingHolidays(true);
      const res = await holidayService.bulkImportHolidays(
        parsedHolidayRows,
        uploadTargetBranchId !== 'all' ? uploadTargetBranchId : undefined
      );

      if (res.success) {
        showToast(`Successfully uploaded ${res.data?.createdCount || parsedHolidayRows.length} branch holidays!`);
        setParsedHolidayRows([]);
        setUploadFileName(null);
        await fetchHolidays();
        await fetchBranches();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to bulk import holidays');
    } finally {
      setIsUploadingHolidays(false);
    }
  };

  // Filtered employees for workforce tab
  const filteredBranchEmployees = branchEmployees.filter((emp) => {
    if (!employeeSearch.trim()) return true;
    const q = employeeSearch.toLowerCase().trim();
    return (
      emp.name?.toLowerCase().includes(q) ||
      emp.employee_code?.toLowerCase().includes(q) ||
      emp.department?.toLowerCase().includes(q) ||
      emp.designation?.toLowerCase().includes(q)
    );
  });

  const selectedBranchObj = branches.find((b) => b.id === selectedBranchId);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Hero Card */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white p-6 rounded-2xl shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wider bg-white/10 text-slate-200 uppercase border border-white/20">
                Enterprise Multi-Campus
              </span>
              <span className="text-xs text-slate-400 font-medium">Operations & Regional Logistics</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Branch Network & Holiday Hub
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchBranches}
              className="border-slate-700 text-slate-200 hover:bg-slate-800 rounded-xl text-xs font-medium"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh Data
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsAddBranchModalOpen(true)}
              className="rounded-xl text-xs font-medium shadow-2xs bg-emerald-600 hover:bg-emerald-700 text-white"
              icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            >
              + Create Branch
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Metric Overview Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Hubs"
          value={`${branches.length} Locations`}
          subtitle="Multi-state campus footprint"
          icon={Building2}
          accentColor="brand"
        />
        <MetricCard
          title="Stationed Workforce"
          value={`${branches.reduce((acc, b) => acc + (b.employeeCount || 0), 0)} Employees`}
          subtitle="Allocated across all centers"
          icon={Users}
          accentColor="blue"
        />
        <MetricCard
          title="Geofenced Radius"
          value="100% Configured"
          subtitle="Biometric & mobile check-in"
          icon={MapPin}
          accentColor="purple"
        />
        <MetricCard
          title="Branch Holidays"
          value={`${holidays.length || branches.reduce((acc, b) => acc + (b.holidayCount || 0), 0)} Scheduled`}
          subtitle="National & regional calendar"
          icon={Calendar}
          accentColor="amber"
        />
      </div>

      {/* 3. Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl">
          <button
            onClick={() => setActiveTab('branches')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 ${
              activeTab === 'branches'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>All Enterprise Branches ({branches.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('workforce')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 ${
              activeTab === 'workforce'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Branch Workforce Explorer</span>
          </button>

          <button
            onClick={() => setActiveTab('holidays')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 ${
              activeTab === 'holidays'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Branch Holiday Calendar & Excel Upload</span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
              EXCEL
            </span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ALL ENTERPRISE BRANCHES                                           */}
      {/* ========================================================================= */}
      {activeTab === 'branches' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-5 border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between group"
              >
                <div>
                  {/* Top Bar with Badge & Menu */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded-md uppercase tracking-wider">
                        {branch.code}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 group-hover:text-brand-600 dark:group-hover:text-sky-400 transition-colors">
                        {branch.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {branch.city ? `${branch.city}, ` : ''}{branch.state || 'India'}
                      </p>
                    </div>

                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                      Active
                    </span>
                  </div>

                  {/* Physical Address */}
                  <div className="mt-3.5 p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="text-[11px] leading-relaxed line-clamp-2">
                        {branch.address || 'Standard enterprise operational campus'}
                      </span>
                    </div>
                    {branch.geofenceRadius && (
                      <div className="flex items-center gap-2 pt-1 border-t border-slate-200/50 dark:border-[var(--color-border)] text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                        <span>Geofence Radius: <strong>{branch.geofenceRadius}m</strong></span>
                        <span>•</span>
                        <span>Timezone: {branch.timezone || 'Asia/Kolkata'}</span>
                      </div>
                    )}
                  </div>

                  {/* Headcount & Holidays Stats */}
                  <div className="grid grid-cols-2 gap-2 mt-3 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide block">
                        Workforce
                      </span>
                      <strong className="text-sm font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                        {branch.employeeCount} Staff
                      </strong>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide block">
                        Holidays
                      </span>
                      <strong className="text-sm font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                        {branch.holidayCount || 0} Scheduled
                      </strong>
                    </div>
                  </div>

                  {/* Branch-Wide Configured Weekly Off */}
                  <div className="mt-3 p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 flex items-center justify-center font-bold shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-700 dark:text-sky-400 block">
                          Weekly Off
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-white">
                          Every {branch.weeklyOff || 'Sunday'}
                        </span>
                      </div>
                    </div>

                    <select
                      value={branch.weeklyOff || 'Sunday'}
                      onChange={(e) => handleUpdateBranchWeeklyOff(branch, e.target.value)}
                      className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300 outline-none cursor-pointer hover:border-sky-400 shadow-2xs"
                      title="Quick update weekly off day for all employees in this branch"
                    >
                      <option value="Sunday">Sunday</option>
                      <option value="Wednesday">Wednesday</option>
                      <option value="Monday">Monday</option>
                      <option value="Tuesday">Tuesday</option>
                      <option value="Thursday">Thursday</option>
                      <option value="Friday">Friday</option>
                      <option value="Saturday">Saturday</option>
                    </select>
                  </div>
                </div>

                {/* Card Action Bar */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setSelectedBranchId(branch.id);
                        setActiveTab('workforce');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-900 hover:text-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Workforce ({branch.employeeCount})</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedHolidayBranch(branch.id);
                        setActiveTab('holidays');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-900 hover:text-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Calendar</span>
                    </button>

                    <button
                      onClick={() => openEditBranchModal(branch)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-900 hover:text-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
                      title={`Edit branch ${branch.name}`}
                    >
                      <span>Edit</span>
                    </button>
                  </div>

                  <button
                    onClick={() => handleDeleteBranch(branch)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title={`Delete ${branch.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: BRANCH WORKFORCE EXPLORER                                         */}
      {/* ========================================================================= */}
      {activeTab === 'workforce' && (
        <Card className="dark:bg-[var(--surface-1)] dark:border-[var(--color-border)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100 dark:border-white/10">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Stationed Branch Workforce
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  {branchEmployees.length} Active Staff Stationed
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect active personnel currently deployed at {selectedBranchObj?.name || 'selected facility'}
              </p>
            </div>

            {/* Branch Switcher Select */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">Filter Location:</label>
              <select
                value={selectedBranchId}
                onChange={(e) => {
                  const newBranchId = e.target.value;
                  setSelectedBranchId(newBranchId);
                  fetchBranchEmployees(newBranchId);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id} className="dark:bg-[#1C1C1E] dark:text-white">
                    {b.name} ({b.code}) — {b.employeeCount} Staff
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Branch Weekly Off Banner */}
          {selectedBranchObj && (
            <div className="mb-4 p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-800/60 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 flex items-center justify-center font-bold shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-sky-950 dark:text-sky-200 block">
                    Configured Weekly Off: <span className="underline decoration-sky-400 font-bold">{selectedBranchObj.weeklyOff || 'Sunday'}</span>
                  </span>
                  <span className="text-[10px] text-sky-700/90 dark:text-sky-400">
                    Personnel assigned to {selectedBranchObj.name} observe {selectedBranchObj.weeklyOff || 'Sunday'} as their weekly off and are not marked absent.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Change Off-Day:</span>
                <select
                  value={selectedBranchObj.weeklyOff || 'Sunday'}
                  onChange={(e) => handleUpdateBranchWeeklyOff(selectedBranchObj, e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[var(--surface-2)] border border-sky-200 dark:border-sky-700 text-xs font-semibold text-sky-800 dark:text-sky-300 outline-none cursor-pointer shadow-2xs"
                  title="Update weekly off for this entire branch"
                >
                  <option value="Sunday">Sunday</option>
                  <option value="Wednesday">Wednesday</option>
                  <option value="Monday">Monday</option>
                  <option value="Tuesday">Tuesday</option>
                  <option value="Thursday">Thursday</option>
                  <option value="Friday">Friday</option>
                  <option value="Saturday">Saturday</option>
                </select>
              </div>
            </div>
          )}

          {/* Search Box */}
          <div className="mb-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff by name, employee code, department..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Table of Employees */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-white/10 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                  <th className="pb-3 pl-3">Employee</th>
                  <th className="pb-3">Department</th>
                  <th className="pb-3">Designation</th>
                  <th className="pb-3">Work Shift</th>
                  <th className="pb-3 text-center">Status</th>
                  <th className="pb-3 text-center">Weekly Off</th>
                  <th className="pb-3 text-center">Mobile Punch</th>
                  <th className="pb-3 text-right pr-3">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {filteredBranchEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.04] transition-colors">
                    <td className="py-3 pl-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={emp.avatar}
                          name={emp.name}
                          className="w-8 h-8 rounded-full shrink-0 ring-1 ring-slate-200 dark:ring-white/10"
                        />
                        <div>
                          <strong className="text-slate-900 dark:text-white font-medium block">{emp.name}</strong>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {emp.employee_code} • {emp.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 font-medium text-slate-700 dark:text-slate-200">{emp.department}</td>
                    <td className="py-3 font-medium text-slate-600 dark:text-slate-300">{emp.designation}</td>
                    <td className="py-3 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">{emp.shift}</td>
                    <td className="py-3 text-center">
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${
                          emp.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                            : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/60'
                        }`}
                      >
                        {emp.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 text-center">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60 inline-flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {emp.weeklyOff || selectedBranchObj?.weeklyOff || 'Sunday'}
                      </span>
                    </td>
                    <td className="py-3 text-center">
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 ${
                          emp.allowMobilePunch
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        }`}
                      >
                        <Smartphone className="w-2.5 h-2.5" />
                        {emp.allowMobilePunch ? 'Allowed' : 'Locked'}
                      </span>
                    </td>
                    <td className="py-3 text-right pr-3">
                      <button
                        onClick={() => {
                          setSelectedEmployee(emp);
                          setMainTab('employee_detail');
                        }}
                        className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white dark:hover:text-slate-900 font-medium text-xs transition-colors"
                      >
                        Inspect →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {loadingEmployees && (
              <div className="text-center py-12 text-slate-400 text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />
                <span>Loading stationed workforce roster...</span>
              </div>
            )}

            {filteredBranchEmployees.length === 0 && !loadingEmployees && (
              <div className="text-center py-12 text-slate-400 text-xs">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                No active employee records found in this branch location matching search criteria.
              </div>
            )}
          </div>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BRANCH HOLIDAY CALENDAR & EXCEL UPLOAD                            */}
      {/* ========================================================================= */}
      {activeTab === 'holidays' && (
        <div className="space-y-6">
          {/* Top Banner: Excel Bulk Upload and Template Download */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Branch Holiday Calendar Excel / CSV Bulk Uploader
                  </h3>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    Multi-Branch Ready
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl font-normal">
                  Upload an Excel or CSV schedule containing regional, gazetted, or company-wide holidays. The system automatically associates each date with the employee's respective branch.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="rounded-xl text-xs font-medium border-slate-200 text-slate-700 hover:bg-slate-100 bg-white dark:bg-transparent dark:border-[var(--color-border)] dark:text-slate-300 dark:hover:bg-[var(--surface-3)]"
                icon={<Download className="w-3.5 h-3.5" />}
              >
                Download Excel Template (.xlsx)
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsBulkHolidayModalOpen(true)}
                className="rounded-xl text-xs font-bold shadow-2xs bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                icon={<UploadCloud className="w-3.5 h-3.5" />}
              >
                Upload Holiday Excel (Diff & Review)
              </Button>
            </div>
          </div>

          {/* Parsed Rows Preview Banner (If File Loaded) */}
          {parsedHolidayRows.length > 0 && (
            <Card className="border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-white/10 mb-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Parsed {parsedHolidayRows.length} Holidays from "{uploadFileName}"</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Review parsed rows below before committing to the enterprise MySQL holiday database.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Fallback Branch:</label>
                    <select
                      value={uploadTargetBranchId}
                      onChange={(e) => setUploadTargetBranchId(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="all" className="dark:bg-[#1C1C1E] dark:text-white">Use Branch column from CSV / All Branches</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id} className="dark:bg-[#1C1C1E] dark:text-white">
                          Assign to: {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleCommitBulkHolidays}
                    disabled={isUploadingHolidays}
                    className="rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                    icon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    {isUploadingHolidays ? 'Importing...' : 'Commit to Database'}
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-white/10 text-slate-400 dark:text-slate-400 uppercase text-[10px] font-semibold">
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Holiday Name</th>
                      <th className="pb-2">Category</th>
                      <th className="pb-2">Target Branch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10 font-medium">
                    {parsedHolidayRows.map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.04]">
                        <td className="py-2 font-mono font-medium text-slate-700 dark:text-slate-200 tabular-nums">{r.date}</td>
                        <td className="py-2 font-medium text-slate-900 dark:text-white">{r.name}</td>
                        <td className="py-2 text-[11px] text-slate-500 dark:text-slate-400">{r.type || 'Gazetted'}</td>
                        <td className="py-2">
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                            {r.branch || 'All Branches'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Holiday Schedule Card */}
          <Card className="dark:bg-[var(--surface-1)] dark:border-[var(--color-border)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Enterprise Statutory Holiday Schedule</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Employees will automatically see holidays designated for their assigned branch campus
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Branch Filter Dropdown */}
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">Campus:</label>
                  <select
                    value={selectedHolidayBranch}
                    onChange={(e) => setSelectedHolidayBranch(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="all" className="dark:bg-[#1C1C1E] dark:text-white">All Campuses & National</option>
                    <option value="corporate" className="dark:bg-[#1C1C1E] dark:text-white">All Branches (Corporate / National Only)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id} className="dark:bg-[#1C1C1E] dark:text-white">
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddHolidayModalOpen(true)}
                  className="rounded-xl text-xs font-medium shadow-2xs bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                  icon={<Plus className="w-3.5 h-3.5" />}
                >
                  + Add Single Holiday
                </Button>
              </div>
            </div>

            {/* Holiday Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {holidays.map((h) => (
                <div
                  key={h.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-400 uppercase tracking-wider">
                        {h.type}
                      </span>
                      <button
                        onClick={() => handleDeleteHoliday(h)}
                        className="text-slate-300 dark:text-slate-500 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
                        title="Delete Holiday"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1 line-clamp-1">{h.name}</h4>
                    {h.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{h.description}</p>
                    )}

                    <div className="mt-2.5">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                        📍 {h.branchName || 'All Branches'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    <span>{h.date}</span>
                    <span className="text-[11px] font-sans font-medium text-emerald-600 dark:text-emerald-400">{h.dayOfWeek}</span>
                  </div>
                </div>
              ))}
            </div>

            {holidays.length === 0 && !loadingHolidays && (
              <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-xs">
                <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                No holidays recorded for this branch filter.
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE NEW BRANCH                                                  */}
      {/* ========================================================================= */}
      {isAddBranchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] shadow-xl w-full max-w-lg p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Create Enterprise Campus / Branch</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Provision a new physical workplace facility</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddBranchModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-400 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBranch} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SUR-RH"
                    value={newBranchData.code}
                    onChange={(e) => setNewBranchData({ ...newBranchData, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] uppercase font-mono font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Surat Regional Hub"
                    value={newBranchData.name}
                    onChange={(e) => setNewBranchData({ ...newBranchData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Surat"
                    value={newBranchData.city}
                    onChange={(e) => setNewBranchData({ ...newBranchData, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="e.g. Gujarat"
                    value={newBranchData.state}
                    onChange={(e) => setNewBranchData({ ...newBranchData, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Full Physical Address</label>
                <textarea
                  rows={2}
                  placeholder="Plot No., Industrial Area, City, Pin Code"
                  value={newBranchData.address}
                  onChange={(e) => setNewBranchData({ ...newBranchData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Weekly Off <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newBranchData.weeklyOff}
                    onChange={(e) => setNewBranchData({ ...newBranchData, weeklyOff: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-slate-500"
                  >
                    <option value="Sunday">Sunday (Standard Corporate)</option>
                    <option value="Wednesday">Wednesday (Plant & Factory)</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Timezone</label>
                  <input
                    type="text"
                    disabled
                    value={newBranchData.timezone}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Geofence Lat</label>
                  <input
                    type="text"
                    placeholder="21.1702"
                    value={newBranchData.geofenceLat}
                    onChange={(e) => setNewBranchData({ ...newBranchData, geofenceLat: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Geofence Lng</label>
                  <input
                    type="text"
                    placeholder="72.8311"
                    value={newBranchData.geofenceLng}
                    onChange={(e) => setNewBranchData({ ...newBranchData, geofenceLng: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Radius (Meters)</label>
                  <input
                    type="number"
                    placeholder="300"
                    value={newBranchData.geofenceRadius}
                    onChange={(e) => setNewBranchData({ ...newBranchData, geofenceRadius: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddBranchModalOpen(false)}
                  className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmittingBranch}
                  className="rounded-xl text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                >
                  {isSubmittingBranch ? 'Creating...' : 'Provision Branch'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT BRANCH & CONFIGURE WEEKLY OFF                                 */}
      {/* ========================================================================= */}
      {isEditBranchModalOpen && editingBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] shadow-xl w-full max-w-lg p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Branch & Weekoff Policy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Configure campus details and weekly off schedule</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsEditBranchModalOpen(false);
                  setEditingBranch(null);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-400 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateBranch} className="space-y-4 text-xs">
              {isLoadingBranch && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Fetching latest branch configuration from database...</span>
                </div>
              )}
              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-800/50 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
                <p className="text-[11px] text-sky-800 dark:text-sky-300 leading-relaxed">
                  Setting the branch weekly off updates all employees stationed at this branch so they are recognized as on weekly off and not marked absent on their off-day.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editBranchData.code}
                    onChange={(e) => setEditBranchData({ ...editBranchData, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] uppercase font-mono font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editBranchData.name}
                    onChange={(e) => setEditBranchData({ ...editBranchData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch Weekly Off <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editBranchData.weeklyOff}
                    onChange={(e) => setEditBranchData({ ...editBranchData, weeklyOff: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400"
                  >
                    <option value="Sunday">Sunday (Standard Corporate)</option>
                    <option value="Wednesday">Wednesday (Plant & Factory)</option>
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Timezone</label>
                  <input
                    type="text"
                    disabled
                    value={editBranchData.timezone}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">City</label>
                  <input
                    type="text"
                    value={editBranchData.city}
                    onChange={(e) => setEditBranchData({ ...editBranchData, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">State</label>
                  <input
                    type="text"
                    value={editBranchData.state}
                    onChange={(e) => setEditBranchData({ ...editBranchData, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Full Physical Address</label>
                <textarea
                  rows={2}
                  value={editBranchData.address}
                  onChange={(e) => setEditBranchData({ ...editBranchData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Geofence Lat</label>
                  <input
                    type="text"
                    value={editBranchData.geofenceLat}
                    onChange={(e) => setEditBranchData({ ...editBranchData, geofenceLat: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Geofence Lng</label>
                  <input
                    type="text"
                    value={editBranchData.geofenceLng}
                    onChange={(e) => setEditBranchData({ ...editBranchData, geofenceLng: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-mono text-[11px] text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Radius (Meters)</label>
                  <input
                    type="number"
                    value={editBranchData.geofenceRadius}
                    onChange={(e) => setEditBranchData({ ...editBranchData, geofenceRadius: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsEditBranchModalOpen(false);
                    setEditingBranch(null);
                  }}
                  className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isUpdatingBranch}
                  className="rounded-xl text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                >
                  {isUpdatingBranch ? 'Saving Changes...' : 'Save Branch'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CREATE SINGLE HOLIDAY                                              */}
      {/* ========================================================================= */}
      {isAddHolidayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/90 dark:border-[var(--color-border)] shadow-xl w-full max-w-lg p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Add Branch Holiday</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Record a gazetted, national, or regional holiday</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddHolidayModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-400 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateHoliday} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Holiday Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Navratri Maha Ashtami"
                  value={newHolidayData.name}
                  onChange={(e) => setNewHolidayData({ ...newHolidayData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newHolidayData.date}
                    onChange={(e) => setNewHolidayData({ ...newHolidayData, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-mono font-medium text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-[var(--surface-2)] focus:border-slate-400 dark:focus:border-slate-500 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Category / Type</label>
                  <select
                    value={newHolidayData.type}
                    onChange={(e) => setNewHolidayData({ ...newHolidayData, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="National Holiday" className="dark:bg-[#1C1C1E] dark:text-white">National Holiday</option>
                    <option value="Gazetted Holiday" className="dark:bg-[#1C1C1E] dark:text-white">Gazetted Holiday</option>
                    <option value="Regional Holiday" className="dark:bg-[#1C1C1E] dark:text-white">Regional Holiday</option>
                    <option value="Optional Holiday" className="dark:bg-[#1C1C1E] dark:text-white">Optional Holiday</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Assigned Campus / Location</label>
                <select
                  value={newHolidayData.branchId}
                  onChange={(e) => setNewHolidayData({ ...newHolidayData, branchId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-slate-500"
                >
                  <option value="all" className="dark:bg-[#1C1C1E] dark:text-white">All Branches (Corporate / National Holiday)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="dark:bg-[#1C1C1E] dark:text-white">
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Description / Notes</label>
                <input
                  type="text"
                  placeholder="Optional context about this statutory holiday"
                  value={newHolidayData.description}
                  onChange={(e) => setNewHolidayData({ ...newHolidayData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddHolidayModalOpen(false)}
                  className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={isSubmittingHoliday}
                  className="rounded-xl text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                >
                  {isSubmittingHoliday ? 'Saving...' : 'Save Holiday'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Holiday Upload Modal */}
      <BulkHolidayUploadModal
        isOpen={isBulkHolidayModalOpen}
        onClose={() => setIsBulkHolidayModalOpen(false)}
        branches={branches}
        onSuccess={async () => {
          await fetchHolidays();
          await fetchBranches();
          showToast('Branch holidays updated successfully!');
        }}
      />
    </div>
  );
};

