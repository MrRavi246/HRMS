import React, { useRef, useState } from 'react';
import {
  Download,
  Printer,
  RefreshCw,
  AlertTriangle,
  FileText,
  CreditCard,
  FileDown,
  Layout,
} from 'lucide-react';
import { BackendEmployee } from '../../services/api';
import { useIdCardQuery } from '../../hooks/useIdCardQuery';
import { IdCard } from './IdCard';
import { useHRMS } from '../../context/HRMSContext';
import {
  downloadTwoSidedCardPdf,
  downloadA4SheetPdf,
  downloadCardPng,
} from '../../utils/idCardExport';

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
        employeeCode: data?.employeeCode || employee.employee_code || employeeId,
        employeeName: data?.fullName || employee.name,
      });
      showToast(`Downloaded ${filename} successfully!`);
    } catch (err) {
      console.error('PDF export error:', err);
      showToast('PDF export error: Unable to generate PDF document.');
    } finally {
      setIsExporting(false);
    }
  };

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
        employeeCode: data?.employeeCode || employee.employee_code || employeeId,
        employeeName: data?.fullName || employee.name,
      });
      showToast(`Downloaded ${filename} successfully!`);
    } catch (err) {
      console.error('A4 PDF export error:', err);
      showToast('A4 PDF export error: Unable to generate A4 sheet.');
    } finally {
      setIsExporting(false);
    }
  };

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
        data?.employeeCode || employee.employee_code || employeeId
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#004882]" />
            <h2 className="text-base font-bold text-neutral-900 dark:text-white">
              Official 2-Sided ID Card
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#004882]/10 text-[#004882]">
              Standard 92×130mm
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Personnel credential for {employee.name} (EMP-{employee.employee_code})
          </p>
        </div>

        {data && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Download: Single 2-Sided PDF */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="h-9 px-4 text-xs font-semibold rounded-lg bg-[#004882] text-white hover:bg-[#003b6b] transition-colors inline-flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
              title="Download single PDF containing both Front (Page 1) and Back (Page 2) at exact 92x130mm"
            >
              <FileDown className="w-4 h-4 text-white" />
              Download PDF (Both Sides)
            </button>

            {/* A4 Printable Sheet with Cut Guides */}
            <button
              type="button"
              onClick={handleDownloadA4Pdf}
              disabled={isExporting}
              className="h-9 px-3.5 text-xs font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Download single A4 sheet with both Front and Back side-by-side with cut guidelines"
            >
              <Layout className="w-3.5 h-3.5 text-[#004882]" />
              A4 Sheet PDF
            </button>

            {/* High-res PNG Options */}
            <button
              type="button"
              onClick={() => handleDownloadPng('front')}
              disabled={isExporting}
              className="h-9 px-3 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Download Front side as 300 DPI PNG"
            >
              <Download className="w-3 h-3 text-slate-500" />
              Front (PNG)
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPng('back')}
              disabled={isExporting}
              className="h-9 px-3 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Download Back side as 300 DPI PNG"
            >
              <Download className="w-3 h-3 text-slate-500" />
              Back (PNG)
            </button>

            {/* Browser Print Dialog */}
            <button
              type="button"
              onClick={handlePrint}
              className="h-9 px-3 text-xs font-semibold rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors inline-flex items-center gap-1 cursor-pointer"
              title="Open browser system print dialog"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        )}
      </div>

      {/* Incomplete Data Banner if profile is missing critical ID card fields */}
      {data && data.missingFields && data.missingFields.length > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold">Notice: Profile details incomplete. </span>
            <span>
              The following fields are not recorded: {data.missingFields.map(formatMissingLabel).join(', ')}.
              Default placeholders are shown on the ID card.
            </span>
          </div>
        </div>
      )}

      {/* Main Preview Container */}
      <div className="bg-slate-50 dark:bg-neutral-950 p-6 sm:p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col items-center justify-center min-h-[580px]">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-20 text-neutral-500">
            <RefreshCw className="w-8 h-8 animate-spin text-[#004882] mb-3" />
            <p className="text-sm font-semibold">Generating verified ID credential...</p>
            <p className="text-xs text-neutral-400 mt-1">Fetching employee biometric and statutory data</p>
          </div>
        )}

        {isError && (
          <div className="flex flex-col items-center justify-center py-20 text-center max-w-md">
            <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              Failed to load ID card
            </h3>
            <p className="text-xs text-neutral-500 mt-1">
              {(error as any)?.response?.data?.message ||
                error?.message ||
                'Unable to retrieve employee ID card details.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#004882] text-white hover:bg-[#003b6b] transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {data && (
          <IdCard
            data={data}
            frontRef={frontCardRef}
            backRef={backCardRef}
            mode="both"
            allowToggleMode={true}
          />
        )}
      </div>

      {/* Card Specifications & Printing Guide Footnote */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-neutral-500 dark:text-neutral-400">
        <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-start gap-3">
          <CreditCard className="w-4 h-4 text-[#004882] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-neutral-800 dark:text-neutral-200">
              Standard CR-80 Dimension
            </div>
            <div className="mt-0.5 text-[11px] leading-relaxed">
              Standard size 92 mm × 130 mm (aspect ratio 0.709) matching company specifications.
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-start gap-3">
          <FileText className="w-4 h-4 text-[#004882] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-neutral-800 dark:text-neutral-200">
              Dual-Sided Vector PDF
            </div>
            <div className="mt-0.5 text-[11px] leading-relaxed">
              Page 1 contains Front; Page 2 contains Back. Ready for automated PVC card printer queue.
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-start gap-3">
          <Printer className="w-4 h-4 text-[#004882] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-neutral-800 dark:text-neutral-200">
              Print Scale Notice
            </div>
            <div className="mt-0.5 text-[11px] leading-relaxed">
              When printing, set paper size to 92×130mm (or use A4 Sheet option) with 100% scale.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
