import React, { useRef, useState } from 'react';
import { Download, Printer, RefreshCw, AlertTriangle, FileText, CreditCard } from 'lucide-react';
import { BackendEmployee } from '../../services/api';
import { useIdCardQuery } from '../../hooks/useIdCardQuery';
import { IdCard } from './IdCard';
import { useHRMS } from '../../context/HRMSContext';

interface EmployeeIdCardTabViewProps {
  employee: BackendEmployee;
  onClose?: () => void;
}

export const EmployeeIdCardTabView: React.FC<EmployeeIdCardTabViewProps> = ({ employee }) => {
  const { showToast } = useHRMS();
  const frontCardRef = useRef<HTMLDivElement | null>(null);
  const backCardRef = useRef<HTMLDivElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const employeeId = employee.id || employee.employee_code;
  const { data, isLoading, isError, error, refetch } = useIdCardQuery(employeeId);

  const handleDownload = async (side: 'front' | 'back') => {
    const targetElement =
      side === 'front'
        ? frontCardRef.current || document.getElementById('cmk-id-card-front')
        : backCardRef.current || document.getElementById('cmk-id-card-back');

    if (!targetElement) {
      showToast('Error: Card element not ready for export');
      return;
    }

    try {
      setIsExporting(true);
      showToast(`Generating high-resolution ${side.toUpperCase()} card...`);

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(targetElement, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        logging: false,
      } as any);

      const image = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      const code = data?.employeeCode || employeeId;
      const filename = `CMK_ID_Card_${code}_${side.toUpperCase()}_92x130mm.png`;

      downloadLink.download = filename;
      downloadLink.href = image;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      showToast(`Downloaded ${filename} successfully!`);
    } catch {
      showToast('Export error: Unable to generate card image.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadBoth = async () => {
    await handleDownload('front');
    setTimeout(() => {
      handleDownload('back');
    }, 800);
  };

  const handlePrint = () => {
    window.print();
  };

  const formatMissingLabel = (f: string) => {
    switch (f) {
      case 'photo':
        return 'Profile Photo';
      case 'bloodGroup':
        return 'Blood Group';
      case 'dateOfBirth':
        return 'Date of Birth';
      case 'dateOfJoining':
        return 'Date of Joining';
      case 'emergencyContact':
        return 'Emergency Contact Details';
      case 'residentAddress':
        return 'Residential Address';
      default:
        return f;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#31849B]" />
            <h2 className="text-base font-bold text-neutral-900 dark:text-white">
              Official 2-Sided ID Card
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#31849B]/10 text-[#31849B]">
              Standard 92×130mm
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Personnel credential for {employee.name} (EMP-{employee.employee_code})
          </p>
        </div>

        {data && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownload('front')}
              disabled={isExporting}
              className="h-9 px-3.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#31849B]" />
              Front (PNG)
            </button>
            <button
              type="button"
              onClick={() => handleDownload('back')}
              disabled={isExporting}
              className="h-9 px-3.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#31849B]" />
              Back (PNG)
            </button>
            <button
              type="button"
              onClick={handleDownloadBoth}
              disabled={isExporting}
              className="h-9 px-3.5 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Both Sides
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="h-9 px-4 text-xs font-semibold rounded-lg bg-[#111214] text-white hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        )}
      </div>

      {isLoading && (
        <div className="py-20 flex flex-col items-center justify-center text-center">
          <RefreshCw className="w-8 h-8 text-[#31849B] animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Loading ID card data...
          </p>
        </div>
      )}

      {isError && (
        <div className="py-12 flex flex-col items-center justify-center text-center max-w-md mx-auto">
          <AlertTriangle className="w-10 h-10 text-amber-500 mb-3" />
          <h4 className="text-base font-bold text-slate-900 dark:text-white">Unable to load ID card</h4>
          <p className="text-xs text-slate-500 mt-1 mb-4">{error?.message}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#111214] text-white hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {data && (
        <div className="space-y-4">
          {data.missingFields && data.missingFields.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800 dark:text-amber-200 flex-1">
                <span className="font-bold">Profile Incomplete: </span>
                The following required card fields have no data:
                <span className="font-semibold text-amber-900 dark:text-amber-100 ml-1">
                  {data.missingFields.map(formatMissingLabel).join(', ')}
                </span>
                . Ask employee to complete profile.
              </div>
            </div>
          )}

          {data.notes && data.notes.length > 0 && (
            <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 text-[11px] text-sky-800 dark:text-sky-200 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Notice: {data.notes.join('; ')}</span>
            </div>
          )}

          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-800 flex justify-center">
            <IdCard
              data={data}
              frontRef={frontCardRef}
              backRef={backCardRef}
              allowToggleMode={true}
            />
          </div>
        </div>
      )}
    </div>
  );
};
