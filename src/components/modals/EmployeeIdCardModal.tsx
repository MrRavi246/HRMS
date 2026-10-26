import React, { useRef, useState } from 'react';
import {
  CreditCard,
  Download,
  Printer,
  AlertTriangle,
  RefreshCw,
  FileDown,
  Layout,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { useIdCardQuery } from '../../hooks/useIdCardQuery';
import { IdCard } from '../idcard/IdCard';
import {
  downloadTwoSidedCardPdf,
  downloadA4SheetPdf,
  downloadCardPng,
} from '../../utils/idCardExport';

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

  const getCardElements = () => {
    const front =
      document.getElementById('cmk-id-card-front') ||
      document.getElementById('cmk-export-card-front') ||
      frontCardRef.current;
    const back =
      document.getElementById('cmk-id-card-back') ||
      document.getElementById('cmk-export-card-back') ||
      backCardRef.current;
    return { front, back };
  };

  // Single 2-page PDF download containing both Front and Back at exact 92x130mm
  const handleDownloadPdf = async () => {
    const { front, back } = getCardElements();
    if (!front || !back) {
      showToast('Error: Card elements not ready for export');
      return;
    }

    try {
      setIsExporting(true);
      showToast('Generating 2-sided printable ID card PDF (92×130mm)...');
      const filename = await downloadTwoSidedCardPdf(front, back, {
        employeeCode: data?.employeeCode || employeeId || 'Employee',
        employeeName: data?.fullName || 'Employee',
      });
      showToast(`Downloaded ${filename} successfully!`);
    } catch (err) {
      console.error('PDF export error:', err);
      showToast('PDF export error: Unable to generate PDF document.');
    } finally {
      setIsExporting(false);
    }
  };

  // A4 Printable Sheet with both Front and Back side-by-side with cut guidelines
  const handleDownloadA4Pdf = async () => {
    const { front, back } = getCardElements();
    if (!front || !back) {
      showToast('Error: Card elements not ready for export');
      return;
    }

    try {
      setIsExporting(true);
      showToast('Generating A4 printable ID card sheet with cut guides...');
      const filename = await downloadA4SheetPdf(front, back, {
        employeeCode: data?.employeeCode || employeeId || 'Employee',
        employeeName: data?.fullName || 'Employee',
      });
      showToast(`Downloaded ${filename} successfully!`);
    } catch (err) {
      console.error('A4 PDF export error:', err);
      showToast('A4 PDF export error: Unable to generate A4 sheet.');
    } finally {
      setIsExporting(false);
    }
  };

  // High-resolution PNG download via html2canvas (3x scale)
  const handleDownloadPng = async (side: 'front' | 'back') => {
    const { front, back } = getCardElements();
    const targetElement = side === 'front' ? front : back;
    if (!targetElement) {
      showToast(`Error: ${side.toUpperCase()} card element not ready`);
      return;
    }

    try {
      setIsExporting(true);
      showToast(`Generating high-resolution ${side.toUpperCase()} card...`);
      const filename = await downloadCardPng(
        targetElement,
        side,
        data?.employeeCode || employeeId || 'Employee'
      );
      showToast(`Downloaded ${filename} successfully!`);
    } catch (err) {
      console.error('Image export error:', err);
      showToast('Export error: Unable to generate card image.');
    } finally {
      setIsExporting(false);
    }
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
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              {/* Primary Download: Single 2-Sided PDF */}
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExporting}
                className="h-9 px-3.5 text-xs font-semibold rounded-[8px] bg-[#004882] text-white hover:bg-[#003b6b] transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                title="Download single PDF containing both Front (Page 1) and Back (Page 2) at exact 92x130mm"
              >
                <FileDown className="w-3.5 h-3.5 text-white" />
                Download PDF (Both Sides)
              </button>

              {/* A4 Sheet PDF */}
              <button
                type="button"
                onClick={handleDownloadA4Pdf}
                disabled={isExporting}
                className="h-9 px-3 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Download single A4 sheet containing both sides with cutting guides"
              >
                <Layout className="w-3.5 h-3.5 text-[#004882]" />
                A4 Sheet PDF
              </button>

              {/* Individual High-res PNGs */}
              <button
                type="button"
                onClick={() => handleDownloadPng('front')}
                disabled={isExporting}
                className="h-9 px-2.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3 h-3 text-slate-500" />
                Front (PNG)
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPng('back')}
                disabled={isExporting}
                className="h-9 px-2.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3 h-3 text-slate-500" />
                Back (PNG)
              </button>

              {/* Browser Print */}
              <button
                type="button"
                onClick={handlePrint}
                className="h-9 px-2.5 text-xs font-semibold rounded-[8px] border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1 cursor-pointer"
                title="Print or Save as PDF at 92mm x 130mm card size"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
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
            <RefreshCw className="w-8 h-8 text-[#004882] animate-spin mb-3" />
            <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
              Generating official ID credential...
            </p>
            <p className="text-xs text-neutral-500 mt-1">Retrieving employee biometric record</p>
          </div>
        )}

        {isError && (
          <div className="py-16 flex flex-col items-center justify-center text-center max-w-sm mx-auto">
            <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
            <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
              Unable to load ID Card
            </h4>
            <p className="text-xs text-neutral-500 mt-1">
              {(error as any)?.response?.data?.message ||
                error?.message ||
                'Record not found or access denied.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 px-3.5 py-1.5 text-xs font-semibold rounded-[8px] bg-[#004882] text-white hover:bg-[#003b6b]"
            >
              Retry
            </button>
          </div>
        )}

        {data && (
          <div className="space-y-4">
            {/* Missing Fields Banner */}
            {data.missingFields && data.missingFields.length > 0 && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Missing Details: </span>
                  <span>
                    {data.missingFields.map(formatMissingLabel).join(', ')}. Default values are
                    displayed.
                  </span>
                </div>
              </div>
            )}

            {/* Render 2-Sided ID Card Component */}
            <div className="flex justify-center py-2 overflow-x-auto">
              <IdCard
                data={data}
                frontRef={frontCardRef}
                backRef={backCardRef}
                mode="both"
                allowToggleMode={true}
              />
            </div>
          </div>
        )}
      </div>
    </MasterModal>
  );
};
