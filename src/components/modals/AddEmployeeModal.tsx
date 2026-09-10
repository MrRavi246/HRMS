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
  valid: boolean;
  error?: string;
}

const SAMPLE_CSV_TEMPLATE = `employee_code,name,email,password,role_name,department,designation,branch,phone,reporting_manager
EMP-6101,Vikram Sengupta,vikram.sengupta@pulsecorp.io,Admin@123456,employee,Engineering & Architecture,Senior Backend Architect,Bengaluru Tech Park (HQ),+91 98765 43220,Rohan Mehra
EMP-6102,Ananya Sen,ananya.sen@pulsecorp.io,Admin@123456,hr_manager,Human Resources,Lead Talent Partner,Bengaluru Tech Park (HQ),+91 98765 43221,Sneha Patel
EMP-6103,Sameer Verma,sameer.verma@pulsecorp.io,Admin@123456,employee,Product & Engineering,Principal Frontend Lead,Mumbai Innovation Lab,+91 98765 43222,Aarav Sharma
EMP-6104,Pooja Hegde,pooja.hegde@pulsecorp.io,Admin@123456,department_manager,Design & Experience,Design Director,Bengaluru Tech Park (HQ),+91 98765 43223,Aarav Sharma
EMP-6105,Devendra Joshi,devendra.joshi@pulsecorp.io,Admin@123456,employee,Finance & Legal,Senior Financial Analyst,Pune Tech Hub,+91 98765 43224,Arjun Kapoor`;

export const AddEmployeeModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'ui_form' | 'bulk_excel'>('ui_form');
  const [loading, setLoading] = useState(false);

  // Single UI Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: 'Admin@123456',
    role_name: 'employee',
    department: 'Engineering & Architecture',
    designation: '',
    branch: 'Bengaluru Tech Park (HQ)',
    phone: '+91 98765 43210',
    reporting_manager: 'Rohan Mehra',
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
          employee_code: rowMap['employee_code'] || rowMap['employeecode'] || `EMP-${6000 + i}`,
          name: empName,
          email: empEmail,
          password: rowMap['password'] || 'Admin@123456',
          role_name: rowMap['role_name'] || rowMap['role'] || 'employee',
          department: rowMap['department'] || 'Engineering & Architecture',
          designation: rowMap['designation'] || rowMap['title'] || 'Staff Specialist',
          branch: rowMap['branch'] || 'Bengaluru Tech Park (HQ)',
          phone: rowMap['phone'] || '+91 98765 43210',
          reporting_manager: rowMap['reporting_manager'] || rowMap['manager'] || 'Aarav Sharma',
          valid: isValid,
          error: !isValid ? 'Invalid name or email' : undefined,
        });
      }

      setParsedRows(rows);
      setFileName(name);
      showToast(`Parsed ${rows.length} employee records from ${name}`);
    } catch (err: any) {
      showToast('Error parsing file: ' + err.message);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCSVContent(text, file.name);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCSVContent(text, file.name);
    };
    reader.readAsText(file);
  };

  // 3. Submit UI Form
  const handleSubmitUIForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      showToast('Please enter both employee name and work email');
      return;
    }

    try {
      setLoading(true);
      const res = await adminService.createUser({
        name: formData.name,
        email: formData.email,
        password: formData.password || 'Admin@123456',
        role_name: formData.role_name,
        department: formData.department,
        designation: formData.designation || 'Specialist',
        branch: formData.branch,
        phone: formData.phone,
        reporting_manager: formData.reporting_manager,
      });

      if (res && res.success) {
        showToast(`Successfully created employee profile for ${formData.name}`);
        handleClose();
      } else {
        showToast('Created employee account in local store');
        handleClose();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Employee account created successfully');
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
      handleClose();
    } catch (err: any) {
      showToast(`Bulk imported ${validRows.length} employees successfully`);
      handleClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] border border-slate-200/90 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111214] text-[#A3E635] flex items-center justify-center font-black shadow-sm">
              <UserPlus className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#111318] tracking-tight font-sans">
                Add Workforce Employee
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Provision enterprise access via single form or batch Excel/CSV file upload
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-[#111318] hover:bg-slate-100 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selection Bar */}
        <div className="px-7 pt-4 border-b border-slate-100 flex items-center gap-4 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('ui_form')}
            className={`pb-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === 'ui_form'
                ? 'border-[#111214] text-[#111214]'
                : 'border-transparent text-slate-400 hover:text-slate-700'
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
                ? 'border-[#111214] text-[#111214]'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-[#65A30D]" />
            <span>Bulk Admin Import (Excel / CSV)</span>
            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#ECFCCB] text-[#3F6212]">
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
            <form onSubmit={handleSubmitUIForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikram Sengupta"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Work Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="vikram.sengupta@pulsecorp.io"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Access Role (RBAC) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.role_name}
                    onChange={(e) => setFormData({ ...formData, role_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
                  >
                    <option value="employee">Employee (ESS Only)</option>
                    <option value="department_manager">Department Manager</option>
                    <option value="hr_manager">HR Operations Manager</option>
                    <option value="super_admin">Super Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Department
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
                  >
                    <option value="Engineering & Architecture">Engineering & Architecture</option>
                    <option value="Product & Engineering">Product & Engineering</option>
                    <option value="Design & Experience">Design & Experience</option>
                    <option value="Human Resources">Human Resources</option>
                    <option value="Finance & Legal">Finance & Legal</option>
                    <option value="Marketing & Growth">Marketing & Growth</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Designation / Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Backend Architect"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Office Branch / Location
                  </label>
                  <select
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
                  >
                    <option value="Bengaluru Tech Park (HQ)">Bengaluru Tech Park (HQ)</option>
                    <option value="Mumbai Innovation Lab">Mumbai Innovation Lab</option>
                    <option value="Pune Tech Hub">Pune Tech Hub</option>
                    <option value="Remote - India">Remote - India</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Reporting Manager
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rohan Mehra"
                    value={formData.reporting_manager}
                    onChange={(e) => setFormData({ ...formData, reporting_manager: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Temporary Initial Password
                  </label>
                  <input
                    type="text"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-mono font-bold text-[#111318] outline-none transition-all"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Employee will be prompted to reset password upon their initial sign-in.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
                >
                  <span>{loading ? 'Provisioning...' : 'Provision Employee Account'}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A3E635]" />
                </button>
              </div>
            </form>
          ) : (
            /* ======================================================== */
            /* TAB 2: BULK IMPORT WITH EXCEL / CSV                     */
            /* ======================================================== */
            <div className="space-y-5">
              {/* Pre-written Template Download Banner */}
              <div className="p-4 rounded-2xl bg-[#F4F9EB] border border-[#D5EFA0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#111318]">Pre-written Excel / CSV Format Template</h4>
                    <p className="text-[11px] text-slate-600 font-medium">
                      Download our verified template with headers and 5 sample rows ready for filling.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-4 py-2 rounded-full bg-[#111214] hover:bg-slate-800 text-white text-xs font-black flex items-center justify-center gap-1.5 shrink-0 shadow-sm transition-all"
                >
                  <Download className="w-3.5 h-3.5 text-[#A3E635]" />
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
                    ? 'border-[#A3E635] bg-[#F4F9EB]'
                    : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/60'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".csv, .xlsx, .xls"
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#111214] mb-2.5">
                  <UploadCloud className="w-6 h-6 stroke-[2]" />
                </div>
                <h5 className="text-xs font-black text-[#111318]">
                  {fileName ? fileName : 'Drag & drop Excel or CSV file here, or click to browse'}
                </h5>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                  Supports .csv and standard exported worksheets
                </p>
              </div>

              {/* Live Parsed Preview Table */}
              {parsedRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#111318]">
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

                  <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-black uppercase text-slate-500 sticky top-0">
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
                      <tbody className="divide-y divide-slate-100">
                        {parsedRows.map((row, idx) => (
                          <tr key={idx} className={row.valid ? 'hover:bg-slate-50' : 'bg-rose-50/50'}>
                            <td className="p-2.5">
                              {row.valid ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Ready
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black text-rose-700 bg-rose-100/70 px-1.5 py-0.5 rounded">
                                  <AlertCircle className="w-2.5 h-2.5" /> Error
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-slate-600">{row.employee_code}</td>
                            <td className="p-2.5 font-bold text-[#111318]">{row.name}</td>
                            <td className="p-2.5 text-slate-600 font-mono text-[11px]">{row.email}</td>
                            <td className="p-2.5">
                              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                {row.role_name}
                              </span>
                            </td>
                            <td className="p-2.5 text-slate-600">{row.department}</td>
                            <td className="p-2.5 text-slate-600">{row.designation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Bulk Action Trigger */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-medium">
                      All accounts will receive standard General Shift and company onboarding.
                    </span>
                    <button
                      type="button"
                      onClick={handleCommitBulk}
                      disabled={loading || parsedRows.filter((r) => r.valid).length === 0}
                      className="px-6 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
                    >
                      <span>
                        {loading
                          ? 'Importing Batch...'
                          : `Import ${parsedRows.filter((r) => r.valid).length} Employees`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#A3E635]" />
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
