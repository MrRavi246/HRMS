import React, { useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, X, Download, RefreshCw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useHRMS } from '../../context/HRMSContext';
import { employeeService } from '../../services/api';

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
        const hra = Number(parts[3]) || Math.round(basic * 0.4);
        const conveyance = Number(parts[4]) || 1600;
        const special = Number(parts[5]) || Math.max(0, gross - basic - hra - conveyance);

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
    <Modal isOpen={isOpen} onClose={onClose} title="Bulk CTC & Salary Revision Upload">
      <div className="space-y-4">
        <p className="text-xs text-secondaryText">
          Upload or paste a CSV file to update salary packages across multiple employees simultaneously.
        </p>

        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <p className="text-xs font-bold text-primaryText">Standard CSV Structure</p>
            <p className="text-[11px] text-secondaryText">
              Columns: employeeCode, grossSalary, basicSalary, hra, conveyance, specialAllowance
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="gap-1.5 text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>Download Template</span>
          </Button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-primaryText mb-1.5">
            Upload CSV File
          </label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-primaryText mb-1.5">
            Or Paste CSV Content
          </label>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => handleParseCsv(e.target.value)}
            placeholder="employeeCode,grossSalary,basicSalary,hra,conveyance,specialAllowance&#10;12,45000,22500,9000,1600,11900"
            className="w-full p-2.5 text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
          />
        </div>

        {parsedRows.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-primaryText">
                Parsed Rows: {validCount} of {parsedRows.length} Valid
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-secondaryText uppercase">
                  <tr>
                    <th className="py-2 px-2.5">Code</th>
                    <th className="py-2 px-2.5">Name</th>
                    <th className="py-2 px-2.5">Gross</th>
                    <th className="py-2 px-2.5">Basic</th>
                    <th className="py-2 px-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.map((r, i) => (
                    <tr key={i} className={r.isValid ? '' : 'bg-rose-50/50'}>
                      <td className="py-1.5 px-2.5 font-bold">{r.employeeCode}</td>
                      <td className="py-1.5 px-2.5 text-secondaryText">{r.employeeName}</td>
                      <td className="py-1.5 px-2.5 font-mono">₹{r.grossSalary.toLocaleString('en-IN')}</td>
                      <td className="py-1.5 px-2.5 font-mono">₹{r.basicSalary.toLocaleString('en-IN')}</td>
                      <td className="py-1.5 px-2.5">
                        {r.isValid ? (
                          <span className="text-emerald-600 font-bold text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Valid
                          </span>
                        ) : (
                          <span className="text-rose-600 font-bold text-[11px] flex items-center gap-1" title={r.error}>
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
          <div className="space-y-1.5 p-3 rounded-xl bg-blue-50 border border-blue-200">
            <div className="flex justify-between text-xs text-blue-900 font-bold">
              <span>Applying salary revisions...</span>
              <span>{progress.current} / {progress.total}</span>
            </div>
            <div className="w-full h-2 rounded-full bg-blue-200 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${(progress.current / (progress.total || 1)) * 100}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            onClick={handleApplyRevisions}
            disabled={validCount === 0 || isProcessing}
            className="gap-1.5"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <span>Apply {validCount} Revisions</span>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
