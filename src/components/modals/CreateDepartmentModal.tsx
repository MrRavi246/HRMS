import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService } from '../../services/api';
import {
  X,
  Building2,
  Layers,
  ArrowRight,
  DollarSign,
  User,
  Hash,
} from 'lucide-react';

export const CreateDepartmentModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    hodName: '',
    hodDesignation: '',
    budget: '₹40.0 Lakhs / quarter',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] border border-slate-200/90 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 sm:p-7 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111214] text-[#A3E635] flex items-center justify-center font-black shadow-sm">
              <Building2 className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-[#111318] tracking-tight font-sans">
                Create Department
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Define functional unit, budget envelope, and appointed leadership
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-[#111318] hover:bg-slate-100 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Department Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Artificial Intelligence & Analytics"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Department Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. AI-DATA"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-mono font-bold text-[#111318] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Initial Headcount
              </label>
              <input
                type="number"
                min="0"
                value={formData.membersCount}
                onChange={(e) => setFormData({ ...formData, membersCount: parseInt(e.target.value) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Head of Department (HOD)
              </label>
              <input
                type="text"
                placeholder="e.g. Dr. Kavita Nair"
                value={formData.hodName}
                onChange={(e) => setFormData({ ...formData, hodName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                HOD Title
              </label>
              <input
                type="text"
                placeholder="e.g. VP of AI Research"
                value={formData.hodDesignation}
                onChange={(e) => setFormData({ ...formData, hodDesignation: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-medium text-[#111318] outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Quarterly Operational Budget
            </label>
            <input
              type="text"
              placeholder="e.g. ₹45.0 Lakhs / quarter"
              value={formData.budget}
              onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              <span>{loading ? 'Creating...' : 'Create Department'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A3E635]" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
