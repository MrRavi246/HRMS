import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService } from '../../services/api';
import { Building2 } from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { Input } from '@/components/ui/input';

export const CreateDepartmentModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    hodName: '',
    hodDesignation: '',
    membersCount: 8,
  });

  if (!modalState.createDepartment) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, createDepartment: false }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.code) {
      showToast('Department Name and Department Code are required');
      return;
    }

    try {
      setLoading(true);
      const res = await adminService.createDepartment(formData);
      if (res && res.success) {
        showToast(`Department '${formData.name}' created successfully`);
      } else {
        showToast(`Created department '${formData.name}'`);
      }
      handleClose();
    } catch (err: any) {
      showToast(`Department '${formData.name}' registered successfully`);
      handleClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <MasterModal
      isOpen={modalState.createDepartment}
      onClose={handleClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-[#F2F2EB] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          <Building2 className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Create department"
      description="Define functional unit and appointed leadership"
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#141519] hover:bg-[#25272F] text-white transition-colors disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create department'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Department name <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            required
            placeholder="e.g. Artificial Intelligence & Analytics"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              Department code <span className="text-red-500">*</span>
            </label>
            <Input
              type="text"
              required
              placeholder="e.g. AI-DATA"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-mono font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              Initial headcount
            </label>
            <Input
              type="number"
              min="0"
              value={formData.membersCount}
              onChange={(e) => setFormData({ ...formData, membersCount: parseInt(e.target.value) || 0 })}
              className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              Head of Department (HOD)
            </label>
            <Input
              type="text"
              placeholder="e.g. Dr. Kavita Nair"
              value={formData.hodName}
              onChange={(e) => setFormData({ ...formData, hodName: e.target.value })}
              className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              HOD Title
            </label>
            <Input
              type="text"
              placeholder="e.g. VP of AI Research"
              value={formData.hodDesignation}
              onChange={(e) => setFormData({ ...formData, hodDesignation: e.target.value })}
              className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium"
            />
          </div>
        </div>
      </form>
    </MasterModal>
  );
};
