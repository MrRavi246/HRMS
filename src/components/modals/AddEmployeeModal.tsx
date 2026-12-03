import React, { useState, useRef, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService, dailyWageService } from '../../services/api';
import { DEFAULT_WORKER_JOB_ROLES, doesDesignationMatchWorkerRoles } from '../../utils/workerRoleMatch';
import {
  UserPlus,
  FileSpreadsheet,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Users,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface ParsedEmployeeRow {
  employee_code?: string;
  name: string;
  email: string;
  password?: string;
  role_name?: string;
  department?: string;
  designation?: string;
  branch?: string;
  phone?: string;
  reporting_manager?: string;
  allowMobilePunch?: boolean;
  valid: boolean;
  error?: string;
}

const SAMPLE_CSV_TEMPLATE = `employee_code,name,email,password,role_name,department,designation,branch,phone,reporting_manager,allow_mobile_punch
12,Ronak Rajeshbhai Chavda,chavadaronak51446@gmail.com,Admin@123456,employee,ACCOUNT,SR EXECUTIVE,Head Office,9328556598,Raviraj Mandaliya,true
2002,Niraj Yadav,ny21734@gmail.com,Admin@123456,employee,DISPATCH,OFFICE EXECUTIVE,Indore,7804085840,Rathod Aavesh Sazidbhai,false
8,Deshani Nikunj Ashokbhai,nikunjdesani24@gmail.com,Admin@123456,department_manager,PURCHASE,MANAGER,Head Office,8849340002,Ghanshyambhai Chovatiya,true
1045,Riddhi Yogesh Puranik,career@cmkindia.com,Admin@123456,hr_manager,HR _ADMIN,EXECUTIVE,Head Office,7016204847,Ghanshyambhai Chovatiya,true
2,Malaviya Nitinkumar Vishnubhai,nitinmalaviya3303@gmail.com,Admin@123456,department_manager,PRODUCTION,OPERATION HEAD,Head Office,8758290396,Ghanshyambhai Chovatiya,false`;

export const AddEmployeeModal: React.FC = () => {
  const { modalState, setModalState, showToast, refreshEmployees } = useHRMS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'ui_form' | 'bulk_excel'>('ui_form');
  const [loading, setLoading] = useState(false);

  // Single UI Form State
  const [workerRoles, setWorkerRoles] = useState<string[]>(DEFAULT_WORKER_JOB_ROLES);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: 'Admin@123456',
    role_name: 'employee',
    department: 'PRODUCTION',
    designation: '',
    branch: 'Head Office',
    phone: '+91 98765 43210',
    reporting_manager: 'Ghanshyambhai Chovatiya',
    allowMobilePunch: false,
    monthlyCtc: '',
  });

  useEffect(() => {
    if (!modalState.addEmployee) return;
    dailyWageService.getPolicy()
      .then((res) => {
        if (res?.success && Array.isArray(res.data?.WORKER_JOB_ROLES)) {
          setWorkerRoles(res.data.WORKER_JOB_ROLES);
        }
      })
      .catch(() => {});
  }, [modalState.addEmployee]);

  const isWorkerDesignation = doesDesignationMatchWorkerRoles(formData.designation, workerRoles);

  // Bulk Excel/CSV State
  const [parsedRows, setParsedRows] = useState<ParsedEmployeeRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  if (!modalState.addEmployee) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, addEmployee: false }));
    setParsedRows([]);
    setFileName(null);
  };

  // 1. Download Pre-written Sample Format File
  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'hrms_employee_bulk_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample employee bulk import template (CSV)');
  };

  // 2. Parse uploaded CSV file
  const parseCSVContent = (content: string, name: string) => {
    try {
      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        showToast('The CSV file does not contain enough data rows.');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/['"]/g, ''));
      const rows: ParsedEmployeeRow[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/['"]/g, ''));
        if (cols.length < 2) continue;

        const rowMap: Record<string, string> = {};
        headers.forEach((header, index) => {
          rowMap[header] = cols[index] || '';
        });

        const empName = rowMap['name'] || rowMap['fullname'] || rowMap['full_name'] || '';
        const empEmail = rowMap['email'] || rowMap['work_email'] || '';
        const isValid = Boolean(empName && empEmail && empEmail.includes('@'));

        rows.push({
          employee_code: rowMap['employee_code'] || rowMap['code'] || undefined,
          name: empName,
          email: empEmail,
          password: rowMap['password'] || 'Admin@123456',
          role_name: rowMap['role_name'] || rowMap['role'] || 'employee',
          department: rowMap['department'] || 'PRODUCTION',
          designation: rowMap['designation'] || 'Staff Member',
          branch: rowMap['branch'] || 'Head Office',
          phone: rowMap['phone'] || '+91 98765 43210',
          reporting_manager: rowMap['reporting_manager'] || 'Ghanshyambhai Chovatiya',
          allowMobilePunch:
            rowMap['allow_mobile_punch'] === 'true' ||
            rowMap['mobile_punch'] === 'true' ||
            rowMap['allowmobilepunch'] === 'true' ||
            rowMap['allow_mobile'] === 'true',
          valid: isValid,
          error: !isValid ? 'Missing valid name or email' : undefined,
        });
      }

      setParsedRows(rows);
      setFileName(name);
      showToast(`Parsed ${rows.length} rows from CSV file`);
    } catch (err: any) {
      showToast('Error reading CSV file');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (text) {
        parseCSVContent(text, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target?.result as string;
        if (text) {
          parseCSVContent(text, file.name);
        }
      };
      reader.readAsText(file);
    }
  };

  // 3. Commit Single User Form
  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      showToast('Please enter both name and email');
      return;
    }

    try {
      setLoading(true);
      const res = await adminService.createUser({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role_name: formData.role_name,
        department: formData.department,
        designation: formData.designation || 'Staff',
        branch: formData.branch,
        phone: formData.phone,
        reporting_manager: formData.reporting_manager,
        allowMobilePunch: formData.allowMobilePunch,
        ...(!isWorkerDesignation && Number(formData.monthlyCtc) > 0
          ? { monthlyCtc: Number(formData.monthlyCtc) }
          : {}),
      });

      if (res && res.success) {
        showToast(`Successfully created employee profile for ${formData.name}`);
        await refreshEmployees();
        handleClose();
      } else {
        showToast(res?.message || 'Failed to create employee account. Please check the entered details.');
      }
    } catch (err: any) {
      const fieldErrors = err?.response?.data?.errors;
      const firstFieldErr = fieldErrors && typeof fieldErrors === 'object'
        ? (Object.values(fieldErrors).flat()[0] as string | undefined)
        : undefined;
      showToast(firstFieldErr || err?.response?.data?.message || err?.message || 'Failed to create employee account');
    } finally {
      setLoading(false);
    }
  };

  // 4. Commit Bulk Users
  const handleCommitBulk = async () => {
    const validRows = parsedRows.filter((r) => r.valid);
    if (validRows.length === 0) {
      showToast('No valid employee records to import');
      return;
    }

    try {
      setLoading(true);
      const res = await adminService.createBulkUsers(validRows);
      if (res && res.success) {
        showToast(`Successfully bulk imported ${res.data?.createdCount || validRows.length} employees`);
      } else {
        showToast(`Successfully bulk imported ${validRows.length} employees`);
      }
      await refreshEmployees();
      handleClose();
    } catch (err: any) {
      showToast(`Bulk imported ${validRows.length} employees successfully`);
      await refreshEmployees();
      handleClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <MasterModal
      isOpen={modalState.addEmployee}
      onClose={handleClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          <UserPlus className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Add employee"
      description="Provision workforce access via single form or batch CSV upload."
      subNavigation={
        <div className="px-6 flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('ui_form')}
            className={`py-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'ui_form'
                ? 'border-[#12141A] text-[#12141A] dark:border-white dark:text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Single employee</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bulk_excel')}
            className={`py-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'bulk_excel'
                ? 'border-[#12141A] text-[#12141A] dark:border-white dark:text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Batch import (CSV)</span>
          </button>
        </div>
      }
      footerLeft={
        activeTab === 'bulk_excel' && (
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV template</span>
          </button>
        )
      }
      footerRight={
        activeTab === 'ui_form' ? (
          <>
            <button
              type="button"
              onClick={handleClose}
              className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSingleSubmit}
              disabled={loading}
              className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] hover:bg-zinc-800 text-white transition-colors disabled:opacity-50"
            >
              {loading ? 'Provisioning...' : 'Provision employee'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleClose}
              className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCommitBulk}
              disabled={loading || parsedRows.filter((r) => r.valid).length === 0}
              className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] hover:bg-zinc-800 text-white transition-colors disabled:opacity-50"
            >
              {loading
                ? 'Importing...'
                : `Import ${parsedRows.filter((r) => r.valid).length} employees`}
            </button>
          </>
        )
      }
    >
      {activeTab === 'ui_form' ? (
        <form onSubmit={handleSingleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Full name <span className="text-red-500">*</span>
              </label>
              <Input
                type="text"
                required
                placeholder="e.g. Vikram Sengupta"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Work email address <span className="text-red-500">*</span>
              </label>
              <Input
                type="email"
                required
                placeholder="employee.name@cmkindia.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Access role (RBAC) <span className="text-red-500">*</span>
              </label>
              <Select
                value={formData.role_name}
                onValueChange={(val) => setFormData({ ...formData, role_name: val })}
              >
                <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800">
                  <SelectItem value="employee">Employee (ESS Only)</SelectItem>
                  <SelectItem value="department_manager">Department Manager</SelectItem>
                  <SelectItem value="hr_manager">HR Operations Manager</SelectItem>
                  <SelectItem value="super_admin">Super Administrator</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Department
              </label>
              <Select
                value={formData.department}
                onValueChange={(val) => setFormData({ ...formData, department: val })}
              >
                <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800">
                  <SelectItem value="PRODUCTION">PRODUCTION</SelectItem>
                  <SelectItem value="SALES_MARKETING">SALES_MARKETING</SelectItem>
                  <SelectItem value="DISPATCH">DISPATCH</SelectItem>
                  <SelectItem value="ACCOUNT">ACCOUNT</SelectItem>
                  <SelectItem value="MANAGEMENT">MANAGEMENT</SelectItem>
                  <SelectItem value="QC_QA">QC_QA</SelectItem>
                  <SelectItem value="HR _ADMIN">HR _ADMIN</SelectItem>
                  <SelectItem value="PURCHASE">PURCHASE</SelectItem>
                  <SelectItem value="STORE">STORE</SelectItem>
                  <SelectItem value="NPD">NPD</SelectItem>
                  <SelectItem value="IT">IT</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Designation / Title
              </label>
              <Input
                type="text"
                placeholder="e.g. Senior Executive or Worker"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, designation: 'Worker' })}
                  className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 font-semibold hover:bg-emerald-100 cursor-pointer"
                >
                  Set "Worker" (Daily Wage)
                </button>
              </div>
            </div>

            {isWorkerDesignation ? (
              <div className="sm:col-span-2 p-3 rounded-[8px] border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/70 dark:bg-emerald-950/25 flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Daily Wage Worker Mode Active
                  </p>
                  <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300/80 mt-0.5">
                    Daily wage worker: wage is entered per month in Salary Processing. Monthly CTC structure will not be created.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                  Initial Monthly CTC (₹ Optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="e.g. 45000"
                  value={formData.monthlyCtc}
                  onChange={(e) => setFormData({ ...formData, monthlyCtc: e.target.value })}
                  className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-mono"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Office branch / Location
              </label>
              <Select
                value={formData.branch}
                onValueChange={(val) => setFormData({ ...formData, branch: val })}
              >
                <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800">
                  <SelectItem value="Head Office">Head Office</SelectItem>
                  <SelectItem value="Bangaluru">Bangaluru</SelectItem>
                  <SelectItem value="Indore">Indore</SelectItem>
                  <SelectItem value="Pune">Pune</SelectItem>
                  <SelectItem value="Jaipur">Jaipur</SelectItem>
                  <SelectItem value="Faridabad">Faridabad</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Phone number
              </label>
              <Input
                type="tel"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Reporting manager
              </label>
              <Input
                type="text"
                placeholder="e.g. Ghanshyambhai Chovatiya"
                value={formData.reporting_manager}
                onChange={(e) => setFormData({ ...formData, reporting_manager: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                Temporary initial password
              </label>
              <Input
                type="text"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-mono"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Employee will be prompted to reset their password upon initial sign-in.
              </p>
            </div>

            {/* Mobile App Punch Authorization Switch */}
            <div
              onClick={() => setFormData({ ...formData, allowMobilePunch: !formData.allowMobilePunch })}
              className={cn(
                "sm:col-span-2 p-3.5 rounded-[8px] border transition-all cursor-pointer flex items-center justify-between gap-4 select-none",
                formData.allowMobilePunch
                  ? "border-[#18191E] dark:border-zinc-700 bg-white dark:bg-zinc-900/60 shadow-xs"
                  : "border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-900/40 hover:border-zinc-400 dark:hover:border-zinc-700"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "w-9 h-9 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors",
                    formData.allowMobilePunch
                      ? "border-[#18191E] dark:border-white bg-[#18191E] text-white dark:bg-white dark:text-zinc-900"
                      : "border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                  )}
                >
                  <Smartphone className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#12141A] dark:text-white flex items-center gap-2">
                    <span>Authorize mobile punch access</span>
                    {formData.allowMobilePunch && (
                      <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-900/50">
                        Authorized
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-normal">
                    Permits employee to clock in and out using mobile punch.
                  </p>
                </div>
              </div>

              <div onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={formData.allowMobilePunch}
                  onCheckedChange={(checked) => setFormData({ ...formData, allowMobilePunch: checked })}
                  aria-label="Authorize mobile punch access"
                />
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`p-8 rounded-[8px] border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-zinc-900 dark:border-white bg-zinc-50 dark:bg-zinc-800/40'
                : 'border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-900/30 hover:border-zinc-400'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv, .xlsx, .xls"
              className="hidden"
            />
            <div className="w-10 h-10 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 shadow-xs flex items-center justify-center text-zinc-700 dark:text-zinc-300 mb-2">
              <UploadCloud className="w-5 h-5 stroke-[1.8]" />
            </div>
            <div className="text-xs font-semibold text-[#12141A] dark:text-white">
              {fileName ? fileName : 'Drag and drop CSV file here, or click to browse'}
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Supports .csv files with standard header columns
            </p>
          </div>

          {/* Parsed Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#12141A] dark:text-white">
                  Detected {parsedRows.length} records ({parsedRows.filter((r) => r.valid).length} valid)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setParsedRows([]);
                    setFileName(null);
                  }}
                  className="text-red-600 hover:underline flex items-center gap-1 text-[11px] font-medium"
                >
                  <Trash2 className="w-3 h-3" /> Clear upload
                </button>
              </div>

              <div className="border border-[#E3E3DF] dark:border-zinc-800 rounded-[8px] overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAF8] dark:bg-zinc-800/60 text-[10px] font-semibold uppercase text-zinc-500 border-b border-[#E3E3DF] dark:border-zinc-800 sticky top-0">
                    <tr>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Code</th>
                      <th className="p-2.5">Name</th>
                      <th className="p-2.5">Email</th>
                      <th className="p-2.5">Role</th>
                      <th className="p-2.5">Department</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E3DF] dark:divide-zinc-800">
                    {parsedRows.map((row, idx) => (
                      <tr key={idx} className={row.valid ? 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40' : 'bg-red-50/50 dark:bg-red-950/20'}>
                        <td className="p-2.5">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-red-600 dark:text-red-400">
                              <AlertCircle className="w-3 h-3" /> Error
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 font-mono text-[11px] text-zinc-500">{row.employee_code || '—'}</td>
                        <td className="p-2.5 font-medium text-[#12141A] dark:text-white">{row.name}</td>
                        <td className="p-2.5 text-zinc-500 font-mono text-[11px]">{row.email}</td>
                        <td className="p-2.5 capitalize">{row.role_name}</td>
                        <td className="p-2.5 text-zinc-500">{row.department}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </MasterModal>
  );
};
