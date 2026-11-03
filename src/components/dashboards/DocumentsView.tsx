import React from 'react';
import { DocumentsManager } from '../documents/DocumentsManager';
import { useHRMS } from '../../context/HRMSContext';

export const DocumentsView: React.FC = () => {
  const { currentUser } = useHRMS();

  return (
    <div className="w-full space-y-6 pb-12">
      <DocumentsManager
        employeeId="me"
        employeeName={currentUser?.name || 'My Documents'}
        isHrView={false}
      />
    </div>
  );
};

export default DocumentsView;

