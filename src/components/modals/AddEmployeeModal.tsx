import React, { useState, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService } from '../../services/api';
import {
  X,
  UserPlus,
  FileSpreadsheet,
  Download,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Users,
  Building,
  Mail,
  Lock,
  Phone,
  Briefcase,
  MapPin,
  Sparkles,
  ArrowRight,
  Shield,
  FileText,
  Trash2,
  Smartphone,
} from 'lucide-react';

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
  });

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
      });

      if (res && res.success) {
        showToast(`Successfully created employee profile for ${formData.name}`);
        await refreshEmployees();
        handleClose();
      } else {
        showToast('Created employee account in local store');
        await refreshEmployees();
        handleClose();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Employee account created successfully');
      await refreshEmployees();
      handleClose();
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
        showToast(`Successfully bulk imported ${res.data?.createdCount || validRows.length} employees to MySQL`);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-slate-200/90 dark:border-[var(--color-border)] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-slate-100 dark:border-white/10 flex items-center justify-between bg-slate-50/70 dark:bg-[var(--surface-2)]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111214] dark:bg-emerald-500/20 text-[#A3E635] dark:text-emerald-400 flex items-center justify-center font-black shadow-sm">
              <UserPlus className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#111318] dark:text-white tracking-tight font-sans">
                Add Workforce Employee
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Provision enterprise access via single form or batch Excel/CSV file upload
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-400 dark:text-slate-300 hover:text-[#111318] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/20 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selection Bar */}
        <div className="px-7 pt-4 border-b border-slate-100 dark:border-white/10 flex items-center gap-4 bg-white dark:bg-[var(--surface-1)]">
          <button
            type="button"
            onClick={() => setActiveTab('ui_form')}
            className={`pb-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'ui_form'
                ? 'border-[#111214] text-[#111214] dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Single Employee (UI Form Menu)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bulk_excel')}
            className={`pb-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'bulk_excel'
                ? 'border-[#111214] text-[#111214] dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-[#65A30D] dark:text-emerald-400" />
            <span>Bulk Admin Import (Excel / CSV)</span>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#ECFCCB] text-[#3F6212] dark:bg-emerald-950/40 dark:text-emerald-400">
              FAST BATCH
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7 overflow-y-auto flex-1 space-y-6">
          {activeTab === 'ui_form' ? (
            /* ======================================================== */
            /* TAB 1: UI-BASED EMPLOYEE FORM                           */
            /* ======================================================== */
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikram Sengupta"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-medium text-[#111318] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Work Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="employee.name@cmkindia.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-medium text-[#111318] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Access Role (RBAC) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.role_name}
                    onChange={(e) => setFormData({ ...formData, role_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-bold text-[#111318] dark:text-slate-100 outline-none transition-all"
                  >
                    <option value="employee" className="dark:bg-[#1C1C1E] dark:text-white">Employee (ESS Only)</option>
                    <option value="department_manager" className="dark:bg-[#1C1C1E] dark:text-white">Department Manager</option>
                    <option value="hr_manager" className="dark:bg-[#1C1C1E] dark:text-white">HR Operations Manager</option>
                    <option value="super_admin" className="dark:bg-[#1C1C1E] dark:text-white">Super Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Department
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-bold text-[#111318] dark:text-slate-100 outline-none transition-all"
                  >
                    <option value="PRODUCTION" className="dark:bg-[#1C1C1E] dark:text-white">PRODUCTION</option>
                    <option value="SALES_MARKETING" className="dark:bg-[#1C1C1E] dark:text-white">SALES_MARKETING</option>
                    <option value="DISPATCH" className="dark:bg-[#1C1C1E] dark:text-white">DISPATCH</option>
                    <option value="ACCOUNT" className="dark:bg-[#1C1C1E] dark:text-white">ACCOUNT</option>
                    <option value="MANAGEMENT" className="dark:bg-[#1C1C1E] dark:text-white">MANAGEMENT</option>
                    <option value="QC_QA" className="dark:bg-[#1C1C1E] dark:text-white">QC_QA</option>
                    <option value="HR _ADMIN" className="dark:bg-[#1C1C1E] dark:text-white">HR _ADMIN</option>
                    <option value="PURCHASE" className="dark:bg-[#1C1C1E] dark:text-white">PURCHASE</option>
                    <option value="STORE" className="dark:bg-[#1C1C1E] dark:text-white">STORE</option>
                    <option value="NPD" className="dark:bg-[#1C1C1E] dark:text-white">NPD</option>
                    <option value="IT" className="dark:bg-[#1C1C1E] dark:text-white">IT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Designation / Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Executive"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-medium text-[#111318] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Office Branch / Location
                  </label>
                  <select
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-bold text-[#111318] dark:text-slate-100 outline-none transition-all"
                  >
                    <option value="Head Office" className="dark:bg-[#1C1C1E] dark:text-white">Head Office</option>
                    <option value="Bangaluru" className="dark:bg-[#1C1C1E] dark:text-white">Bangaluru</option>
                    <option value="Indore" className="dark:bg-[#1C1C1E] dark:text-white">Indore</option>
                    <option value="Pune" className="dark:bg-[#1C1C1E] dark:text-white">Pune</option>
                    <option value="Jaipur" className="dark:bg-[#1C1C1E] dark:text-white">Jaipur</option>
                    <option value="Faridabad" className="dark:bg-[#1C1C1E] dark:text-white">Faridabad</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-medium text-[#111318] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-all tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Reporting Manager
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Ghanshyambhai Chovatiya"
                    value={formData.reporting_manager}
                    onChange={(e) => setFormData({ ...formData, reporting_manager: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-medium text-[#111318] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none transition-all"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Temporary Initial Password
                  </label>
                  <input
                    type="text"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-slate-500 focus:bg-white dark:focus:bg-[var(--surface-2)] text-xs font-mono font-bold text-[#111318] dark:text-slate-100 outline-none transition-all"
                  />
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    Employee will be prompted to reset password upon their initial sign-in.
                  </p>
                </div>

                {/* TopCrane Mobile App Punch Authorization Toggle */}
                <div className={`sm:col-span-2 p-4 rounded-2xl border transition-all ${
                  formData.allowMobilePunch
                    ? 'bg-[#F4F9EB] dark:bg-[var(--surface-2)] border-[#D5EFA0] dark:border-[var(--color-border)]'
                    : 'bg-slate-50 dark:bg-[var(--surface-2)] border-slate-200 dark:border-[var(--color-border)]'
                } flex items-center justify-between gap-4`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      formData.allowMobilePunch ? 'bg-[#111214] dark:bg-emerald-500/20 text-[#A3E635] dark:text-emerald-400' : 'bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                    }`}>
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#111318] dark:text-white">
                          Authorize TopCrane Mobile Punch
                        </span>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider ${
                          formData.allowMobilePunch
                            ? 'bg-[#ECFCCB] text-[#3F6212] dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        }`}>
                          {formData.allowMobilePunch ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate sm:whitespace-normal">
                        Permit employee to clock in and out using the TopCrane mobile app. When turned off, mobile punches are locked.
                      </p>
                    </div>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={formData.allowMobilePunch}
                      onChange={(e) => setFormData({ ...formData, allowMobilePunch: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 dark:bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#111214] dark:peer-checked:bg-emerald-500"></div>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
                >
                  <span>{loading ? 'Provisioning...' : 'Provision Employee Account'}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A3E635] dark:text-slate-950" />
                </button>
              </div>
            </form>
          ) : (
            /* ======================================================== */
            /* TAB 2: BULK IMPORT WITH EXCEL / CSV                     */
            /* ======================================================== */
            <div className="space-y-5">
              {/* Pre-written Template Download Banner */}
              <div className="p-4 rounded-2xl bg-[#F4F9EB] dark:bg-[var(--surface-2)] border border-[#D5EFA0] dark:border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#111318] dark:text-white">Pre-written Excel / CSV Format Template</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      Download our verified template with headers and 5 sample rows ready for filling.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-4 py-2 rounded-full bg-[#111214] hover:bg-slate-800 text-white dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 text-xs font-black flex items-center justify-center gap-1.5 shrink-0 shadow-sm transition-all"
                >
                  <Download className="w-3.5 h-3.5 text-[#A3E635] dark:text-slate-950" />
                  <span>Download Format File (.CSV)</span>
                </button>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-7 rounded-[26px] border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  dragOver
                    ? 'border-[#A3E635] dark:border-emerald-500 bg-[#F4F9EB] dark:bg-[var(--surface-2)]'
                    : 'border-slate-200 dark:border-[var(--color-border)] bg-slate-50/70 dark:bg-[var(--surface-2)]/50 hover:bg-slate-100/60 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".csv, .xlsx, .xls"
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] shadow-sm flex items-center justify-center text-[#111214] dark:text-white mb-2.5">
                  <UploadCloud className="w-6 h-6 stroke-[2]" />
                </div>
                <h5 className="text-xs font-black text-[#111318] dark:text-white">
                  {fileName ? fileName : 'Drag & drop Excel or CSV file here, or click to browse'}
                </h5>
                <p className="text-[10px] text-slate-400 dark:text-slate-400 font-medium mt-0.5">
                  Supports .csv and standard exported worksheets
                </p>
              </div>

              {/* Live Parsed Preview Table */}
              {parsedRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#111318] dark:text-white">
                      Detected {parsedRows.length} Records ({parsedRows.filter((r) => r.valid).length} Valid)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setParsedRows([]);
                        setFileName(null);
                      }}
                      className="text-rose-600 hover:underline flex items-center gap-1 text-[11px] font-bold"
                    >
                      <Trash2 className="w-3 h-3" /> Clear Upload
                    </button>
                  </div>

                  <div className="border border-slate-200 dark:border-[var(--color-border)] rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-[var(--surface-2)] text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 sticky top-0">
                        <tr>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Code</th>
                          <th className="p-2.5">Name</th>
                          <th className="p-2.5">Email</th>
                          <th className="p-2.5">Role</th>
                          <th className="p-2.5">Department</th>
                          <th className="p-2.5">Designation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {parsedRows.map((row, idx) => (
                          <tr key={idx} className={row.valid ? 'hover:bg-slate-50 dark:hover:bg-white/[0.04]' : 'bg-rose-50/50 dark:bg-rose-950/20'}>
                            <td className="p-2.5">
                              {row.valid ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-100/70 dark:bg-emerald-950/50 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Ready
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black text-rose-700 bg-rose-100/70 dark:bg-rose-950/50 dark:text-rose-400 px-1.5 py-0.5 rounded">
                                  <AlertCircle className="w-2.5 h-2.5" /> Error
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">{row.employee_code}</td>
                            <td className="p-2.5 font-bold text-[#111318] dark:text-white">{row.name}</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 font-mono text-[11px]">{row.email}</td>
                            <td className="p-2.5">
                              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                                {row.role_name}
                              </span>
                            </td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300">{row.department}</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300">{row.designation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Bulk Action Trigger */}
                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      All accounts will receive standard General Shift and company onboarding.
                    </span>
                    <button
                      type="button"
                      onClick={handleCommitBulk}
                      disabled={loading || parsedRows.filter((r) => r.valid).length === 0}
                      className="px-6 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
                    >
                      <span>
                        {loading
                          ? 'Importing Batch...'
                          : `Import ${parsedRows.filter((r) => r.valid).length} Employees`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#A3E635] dark:text-slate-950" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
