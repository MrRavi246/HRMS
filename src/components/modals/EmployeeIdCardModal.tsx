import React from 'react';
import { CreditCard } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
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
    <MasterModal
      isOpen={!!employee}
      onClose={handleClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <CreditCard className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Employee ID Card Studio"
      description={`Official Credential for ${employee.name} • EMP-${employee.employee_code || employee.id}`}
      footerRight={
        <button
          type="button"
          onClick={handleClose}
          className="h-10 px-5 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
        >
          Close
        </button>
      }
    >
      <div className="p-1 sm:p-2">
        <IdCardStudio employee={employee} onClose={handleClose} isModal />
      </div>
    </MasterModal>
  );
};
