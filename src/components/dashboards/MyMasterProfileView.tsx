import React from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { EmployeeMasterModal } from '../modals/EmployeeMasterModal';

export const MyMasterProfileView: React.FC = () => {
  const { currentUser, updateCurrentUserData, showToast } = useHRMS();

  return (
    <div className="w-full pb-10">
      <EmployeeMasterModal
        isOpen={true}
        embedded={true}
        employeeIdOrCode={currentUser.employeeCode || currentUser.id || 'me'}
        onSaved={(updated) => {
          showToast('✓ Master profile dossier updated and saved successfully.');
          if (updated.avatar && updated.avatar !== currentUser.avatar) {
            updateCurrentUserData({ avatar: updated.avatar });
          }
        }}
        isHrView={currentUser.role === 'super_admin' || currentUser.role === 'hr_manager'}
      />
    </div>
  );
};

export default MyMasterProfileView;
