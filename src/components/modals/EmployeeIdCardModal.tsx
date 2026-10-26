import React, { useRef, useState } from 'react';
import { CreditCard, Download, Printer, AlertTriangle, RefreshCw, FileText } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { useIdCardQuery } from '../../hooks/useIdCardQuery';
import { IdCard } from '../idcard/IdCard';

export const EmployeeIdCardModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const rawEmployee = modalState.viewIdCard;

  const frontCardRef = useRef<HTMLDivElement | null>(null);
  const backCardRef = useRef<HTMLDivElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Extract ID string
  const employeeId = rawEmployee
    ? typeof rawEmployee === 'string'
      ? rawEmployee
      : rawEmployee.id || rawEmployee.employee_code || rawEmployee.employeeCode
    : null;

  const { data, isLoading, isError, error, refetch } = useIdCardQuery(employeeId);

  if (!rawEmployee) return null;

  const handleClose = () => {
    setModalState((prev) => ({
      ...prev,
      viewIdCard: null,
    }));
  };

  // High-resolution PNG download via html2canvas (3x scale ensures razor-sharp 1044x1473 print quality)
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
        scale: 3, // 3x scale for crisp print resolution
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

  // Pretty label formatting for missing fields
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
    <MasterModal
      isOpen={!!rawEmployee}
      onClose={handleClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <CreditCard className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Employee ID Card"
      description={
        data
          ? `${data.fullName} • Code: ${data.employeeCode} • ${data.designation}`
          : 'Official Personnel Credential'
      }
      footerRight={
        <div className="flex items-center gap-2">
          {data && (
            <>
              <button
                type="button"
                onClick={() => handleDownload('front')}
                disabled={isExporting}
                className="h-9 px-3.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#31849B]" />
                Front (PNG)
              </button>
              <button
                type="button"
                onClick={() => handleDownload('back')}
                disabled={isExporting}
                className="h-9 px-3.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#31849B]" />
                Back (PNG)
              </button>
              <button
                type="button"
                onClick={handleDownloadBoth}
                disabled={isExporting}
                className="h-9 px-3.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                Both Sides
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="h-9 px-3.5 text-xs font-semibold rounded-[8px] bg-[#111214] text-white hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Print or Save as PDF at 92mm x 130mm card size"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="p-3 sm:p-5">
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <RefreshCw className="w-8 h-8 text-[#31849B] animate-spin mb-3" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Loading verified ID card data...
            </p>
            <p className="text-xs text-slate-400 mt-1">Fetching latest employee records from server</p>
          </div>
        )}

        {isError && (
          <div className="py-12 flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <AlertTriangle className="w-10 h-10 text-amber-500 mb-3" />
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Unable to load ID card
            </h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {error?.message || 'A network error or permission issue occurred while retrieving the card.'}
            </p>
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
            {/* Missing Fields Banner */}
            {data.missingFields && data.missingFields.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-800 dark:text-amber-200 flex-1">
                  <span className="font-bold">Profile Incomplete: </span>
                  The following required card fields have no data:
                  <span className="font-semibold text-amber-900 dark:text-amber-100 ml-1">
                    {data.missingFields.map(formatMissingLabel).join(', ')}
                  </span>
                  . Please ask the employee or HR to complete the profile in Employee Master.
                </div>
              </div>
            )}

            {/* Note banner if fallback address was used */}
            {data.notes && data.notes.length > 0 && (
              <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 text-[11px] text-sky-800 dark:text-sky-200 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Notice: {data.notes.join('; ')}</span>
              </div>
            )}

            {/* Card Render Component */}
            <div className="py-2">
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
    </MasterModal>
  );
};
