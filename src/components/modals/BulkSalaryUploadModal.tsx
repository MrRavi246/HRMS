import React, { useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, Download, RefreshCw } from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { useHRMS } from '../../context/HRMSContext';
import { employeeService } from '../../services/api';
import { cn } from '@/lib/utils';

interface BulkSalaryUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ParsedRow {
  employeeCode: string;
  employeeName?: string;
  employeeId?: string;
  grossSalary: number;
  basicSalary: number;
  hra: number;
  conveyance: number;
  specialAllowance: number;
  isValid: boolean;
  error?: string;
}

export const BulkSalaryUploadModal: React.FC<BulkSalaryUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { employees, showToast } = useHRMS();
  const [csvText, setCsvText] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const handleDownloadTemplate = () => {
    const sampleRows = [
      ['employeeCode', 'grossSalary', 'basicSalary', 'hra', 'conveyance', 'specialAllowance'],
      ...employees.slice(0, 5).map((e) => [
        e.employee_code || e.id,
        String(e.salaryStructure?.grossSalary || 35000),
        String(e.salaryStructure?.basicSalary || 17500),
        String(e.salaryStructure?.hra || 7000),
        String(e.salaryStructure?.conveyance || 1600),
        String(e.salaryStructure?.specialAllowance || 8900),
      ]),
    ];

    const csv = sampleRows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'cmk_salary_revision_template.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleParseCsv = (raw: string) => {
    setCsvText(raw);
    if (!raw.trim()) {
      setParsedRows([]);
      return;
    }

    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) {
      setParsedRows([]);
      return;
    }

    const rows: ParsedRow[] = [];
    const dataLines = lines.slice(1);

    dataLines.forEach((line) => {
      const parts = line.split(',').map((p) => p.replace(/"/g, '').trim());
      if (parts.length >= 2) {
        const code = parts[0];
        const gross = Number(parts[1]) || 0;
        const basic = Number(parts[2]) || Math.round(gross * 0.6);
        const hra = Number(parts[3]) || Math.round(gross * 0.4);
        const conveyance = Number(parts[4]) || 0;
        const special = Number(parts[5]) || 0;

        const matchedEmp = employees.find(
          (e) =>
            e.employee_code?.toLowerCase() === code.toLowerCase() ||
            e.id?.toLowerCase() === code.toLowerCase()
        );

        rows.push({
          employeeCode: code,
          employeeName: matchedEmp?.name || 'Unmatched Staff',
          employeeId: matchedEmp?.id,
          grossSalary: gross,
          basicSalary: basic,
          hra,
          conveyance,
          specialAllowance: special,
          isValid: Boolean(matchedEmp && gross > 0),
          error: !matchedEmp ? 'Employee code not found' : gross <= 0 ? 'Gross salary must be > 0' : undefined,
        });
      }
    });

    setParsedRows(rows);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        handleParseCsv(content);
      };
      reader.readAsText(file);
    }
  };

  const handleApplyRevisions = async () => {
    const validRows = parsedRows.filter((r) => r.isValid && r.employeeId);
    if (validRows.length === 0) {
      showToast('No valid employee records to update');
      return;
    }

    setIsProcessing(true);
    setProgress({ current: 0, total: validRows.length });

    let successCount = 0;
    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      try {
        await employeeService.updateCompensation(row.employeeId!, {
          grossSalary: row.grossSalary,
          basicSalary: row.basicSalary,
          hra: row.hra,
          conveyance: row.conveyance,
          specialAllowance: row.specialAllowance,
        });
        successCount++;
      } catch (err) {
        console.warn(`Failed to update ${row.employeeCode}:`, err);
      }
      setProgress({ current: i + 1, total: validRows.length });
    }

    setIsProcessing(false);
    showToast(`Successfully updated compensation for ${successCount} employees!`);
    onSuccess();
    onClose();
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <Upload className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Bulk CTC & Salary Revision Upload"
      description="Update salary packages and compensation across multiple employees simultaneously"
      footerLeft={
        <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          {parsedRows.length > 0 ? `${validCount} of ${parsedRows.length} rows valid` : 'Upload CSV to preview updates'}
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyRevisions}
            disabled={validCount === 0 || isProcessing}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-40 text-white transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <span>Apply {validCount} Revisions</span>
            )}
          </button>
        </>
      }
    >
      <div className="space-y-4.5 text-xs">
        {/* Template Info Card */}
        <div className="flex items-center justify-between p-3.5 rounded-[10px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33]">
          <div>
            <p className="text-xs font-bold text-[#18191E] dark:text-white">Standard CSV Structure</p>
            <p className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB] mt-0.5">
              Columns: employeeCode, grossSalary, basicSalary, hra, conveyance, specialAllowance
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="h-8 px-3 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-xs font-semibold text-[#18191E] dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Template</span>
          </button>
        </div>

        {/* Upload File Input */}
        <div>
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
            Upload CSV File
          </label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="w-full text-xs text-[#6E7079] file:mr-3 file:py-2 file:px-3.5 file:rounded-[8px] file:border file:border-[#E5E3DC] file:text-xs file:font-semibold file:bg-[#FAF9F5] file:text-[#18191E] hover:file:bg-[#ECEAE2] cursor-pointer"
          />
        </div>

        {/* Paste CSV Textarea */}
        <div>
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
            Or Paste CSV Content
          </label>
          <textarea
            rows={3}
            value={csvText}
            onChange={(e) => handleParseCsv(e.target.value)}
            placeholder="employeeCode,grossSalary,basicSalary,hra,conveyance,specialAllowance&#10;12,45000,22500,9000,1600,11900"
            className="w-full p-3 text-xs font-mono rounded-[8px] bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200 focus:outline-none focus:border-[#18191E] transition-colors"
          />
        </div>

        {/* Parsed Table */}
        {parsedRows.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#18191E] dark:text-white">
                Parsed Rows: {validCount} of {parsedRows.length} Valid
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F3ED] dark:bg-[#1A1C22] border-b border-[#E5E3DC] dark:border-[#282A33] text-[10px] font-bold text-[#6E7079] dark:text-[#9DA0AB] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Gross</th>
                    <th className="py-2.5 px-3">Basic</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E3DC] dark:divide-[#282A33] bg-white dark:bg-[#16171B]">
                  {parsedRows.map((r, i) => (
                    <tr key={i} className={r.isValid ? '' : 'bg-red-50/40 dark:bg-red-950/20'}>
                      <td className="py-2 px-3 font-bold text-[#18191E] dark:text-white">{r.employeeCode}</td>
                      <td className="py-2 px-3 text-[#4F525B] dark:text-zinc-300">{r.employeeName}</td>
                      <td className="py-2 px-3 font-mono">₹{r.grossSalary.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3 font-mono">₹{r.basicSalary.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3">
                        {r.isValid ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Valid
                          </span>
                        ) : (
                          <span className="text-red-700 dark:text-red-400 font-bold text-[11px] flex items-center gap-1" title={r.error}>
                            <AlertCircle className="w-3 h-3" /> {r.error}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isProcessing && (
          <div className="space-y-1.5 p-3 rounded-[8px] bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
            <div className="flex justify-between text-xs text-blue-900 dark:text-blue-300 font-bold">
              <span>Applying salary revisions...</span>
              <span>{progress.current} / {progress.total}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-blue-200 dark:bg-blue-950 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${(progress.current / (progress.total || 1)) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </MasterModal>
  );
};
