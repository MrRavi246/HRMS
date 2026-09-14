import React from 'react';
import { X, CreditCard } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { IdCardStudio } from '../idcard/IdCardStudio';

export const EmployeeIdCardModal: React.FC = () => {
  const { modalState, setModalState } = useHRMS();
  const employee = modalState.viewIdCard;

  if (!employee) return null;

  const handleClose = () => {
    setModalState((prev) => ({
      ...prev,
      viewIdCard: null,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#111214] text-[#A3E635] flex items-center justify-center shadow-xs">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#111318]">
                Employee ID Card (9:16 Aspect Ratio)
              </h3>
              <p className="text-xs text-slate-500">
                Official Credential for {employee.name} • EMP-{employee.employee_code}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body: ID Card Studio */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <IdCardStudio employee={employee} onClose={handleClose} isModal />
        </div>
      </div>
    </div>
  );
};
