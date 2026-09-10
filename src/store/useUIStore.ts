import { create } from 'zustand';

export interface UIState {
  activeTab: string;
  isSidebarOpen: boolean;
  toastMessage: string | null;

  // Modals
  isApplyLeaveOpen: boolean;
  isRegularizeOpen: boolean;
  isClaimExpenseOpen: boolean;
  isCreateTaskOpen: boolean;
  isPayslipOpen: boolean;
  isCandidateProfileOpen: boolean;
  selectedPayslipId: string | null;
  selectedCandidateId: string | null;

  // Actions
  setActiveTab: (tab: string) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  showToast: (msg: string) => void;

  openApplyLeave: () => void;
  closeApplyLeave: () => void;

  openRegularize: () => void;
  closeRegularize: () => void;

  openClaimExpense: () => void;
  closeClaimExpense: () => void;

  openCreateTask: () => void;
  closeCreateTask: () => void;

  openPayslip: (id?: string) => void;
  closePayslip: () => void;

  openCandidateProfile: (id?: string) => void;
  closeCandidateProfile: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'overview',
  isSidebarOpen: true,
  toastMessage: null,

  isApplyLeaveOpen: false,
  isRegularizeOpen: false,
  isClaimExpenseOpen: false,
  isCreateTaskOpen: false,
  isPayslipOpen: false,
  isCandidateProfileOpen: false,
  selectedPayslipId: null,
  selectedCandidateId: null,

  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSidebarOpen: (open) => set({ isSidebarOpen: open }),

  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      set({ toastMessage: null });
    }, 3500);
  },

  openApplyLeave: () => set({ isApplyLeaveOpen: true }),
  closeApplyLeave: () => set({ isApplyLeaveOpen: false }),

  openRegularize: () => set({ isRegularizeOpen: true }),
  closeRegularize: () => set({ isRegularizeOpen: false }),

  openClaimExpense: () => set({ isClaimExpenseOpen: true }),
  closeClaimExpense: () => set({ isClaimExpenseOpen: false }),

  openCreateTask: () => set({ isCreateTaskOpen: true }),
  closeCreateTask: () => set({ isCreateTaskOpen: false }),

  openPayslip: (id) => set({ isPayslipOpen: true, selectedPayslipId: id || null }),
  closePayslip: () => set({ isPayslipOpen: false, selectedPayslipId: null }),

  openCandidateProfile: (id) => set({ isCandidateProfileOpen: true, selectedCandidateId: id || null }),
  closeCandidateProfile: () => set({ isCandidateProfileOpen: false, selectedCandidateId: null }),
}));
