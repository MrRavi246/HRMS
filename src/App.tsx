import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import { useLocation } from 'react-router-dom';
import { HRMSProvider, useHRMS } from './context/HRMSContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AppRouter } from './routes/AppRouter';
import { CheckCircle2 } from 'lucide-react';

// Lazy-load LoginPage so unauthenticated visitors don't pay for dashboard code
const LoginPage = lazy(() =>
  import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);

// Lazy-load CommandPalette — only needed after Ctrl+K
const CommandPalette = lazy(() =>
  import('./components/common/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

// Hook to handle Ctrl+K / Cmd+K globally without mounting CommandPalette
function useCommandPaletteShortcut(onOpen: () => void) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isK = e.key?.toLowerCase() === 'k' || e.code === 'KeyK';
      if ((e.metaKey || e.ctrlKey) && isK) {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpen]);
}

// Lazy-load all global modals — they are never visible on first paint
const ApplyLeaveModal = lazy(() =>
  import('./components/modals/ApplyLeaveModal').then((m) => ({ default: m.ApplyLeaveModal }))
);
const ApplyPermissionModal = lazy(() =>
  import('./components/modals/ApplyPermissionModal').then((m) => ({ default: m.ApplyPermissionModal }))
);
const RegularizeAttendanceModal = lazy(() =>
  import('./components/modals/RegularizeAttendanceModal').then((m) => ({ default: m.RegularizeAttendanceModal }))
);
const ClaimExpenseModal = lazy(() =>
  import('./components/modals/ClaimExpenseModal').then((m) => ({ default: m.ClaimExpenseModal }))
);
const CreateTaskModal = lazy(() =>
  import('./components/modals/CreateTaskModal').then((m) => ({ default: m.CreateTaskModal }))
);
const TaskDetailModal = lazy(() =>
  import('./components/modals/TaskDetailModal').then((m) => ({ default: m.TaskDetailModal }))
);
const PayslipModal = lazy(() =>
  import('./components/modals/PayslipModal').then((m) => ({ default: m.PayslipModal }))
);
const CandidateProfileModal = lazy(() =>
  import('./components/modals/CandidateProfileModal').then((m) => ({ default: m.CandidateProfileModal }))
);
import { PageLoader } from './components/common/Loader';

const AddEmployeeModal = lazy(() =>
  import('./components/modals/AddEmployeeModal').then((m) => ({ default: m.AddEmployeeModal }))
);
const CreateDepartmentModal = lazy(() =>
  import('./components/modals/CreateDepartmentModal').then((m) => ({ default: m.CreateDepartmentModal }))
);
const EditCompensationModal = lazy(() =>
  import('./components/modals/EditCompensationModal').then((m) => ({ default: m.EditCompensationModal }))
);
const EmployeeIdCardModal = lazy(() =>
  import('./components/modals/EmployeeIdCardModal').then((m) => ({ default: m.EmployeeIdCardModal }))
);
const UserProfileModal = lazy(() =>
  import('./components/modals/UserProfileModal').then((m) => ({ default: m.UserProfileModal }))
);
const RejectLeaveModal = lazy(() =>
  import('./components/modals/RejectLeaveModal').then((m) => ({ default: m.RejectLeaveModal }))
);
const ExitEmployeeModal = lazy(() =>
  import('./components/modals/ExitEmployeeModal').then((m) => ({ default: m.ExitEmployeeModal }))
);

const MainContent: React.FC = () => {
  const { isAuthenticated, toastMessage, modalState } = useHRMS();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  const openCommandPalette = useCallback(() => setIsCommandPaletteOpen(true), []);
  useCommandPaletteShortcut(openCommandPalette);

  // Automatically scroll main viewport to top when route changes (e.g. employee-detail)
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname]);

  // If user is not authenticated, show modern LoginPage
  if (!isAuthenticated) {
    return (
      <Suspense fallback={<PageLoader text="Loading secure login..." />}>
        <LoginPage />
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-full shadow-glass flex items-center gap-3 border border-white/15 glass-dark animate-in slide-in-from-bottom-5 duration-200 text-xs font-bold specular-top">
            <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
            </div>
            <p className="text-white font-semibold">{toastMessage}</p>
          </div>
        )}
      </Suspense>
    );
  }

  // Determine which modals are currently active so we only mount them on demand
  const anyModalOpen =
    modalState.applyLeave ||
    modalState.applyPermission ||
    !!modalState.regularize ||
    modalState.claimExpense ||
    modalState.createTask ||
    !!modalState.taskDetail ||
    !!modalState.editTask ||
    !!modalState.viewPayslip ||
    !!modalState.candidateProfile ||
    modalState.addEmployee ||
    modalState.createDepartment ||
    !!modalState.editCompensation ||
    !!modalState.viewIdCard ||
    modalState.viewProfile ||
    !!modalState.resetPasswordEmployee ||
    !!modalState.rejectLeave ||
    !!modalState.exitEmployee;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-primaryText font-sans">
      {/* Left Navigation Sidebar (Desktop + Responsive Mobile Drawer) - PINNED */}
      <Sidebar
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {/* Main App Content Container */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-background">
        {/* Header - PINNED */}
        <Header
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />
        {/* Main Content - Independent Scrollable Area */}
        <main ref={mainRef} className="p-3.5 sm:p-6 lg:p-8 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] flex-1 w-full mx-auto overflow-y-auto animate-in fade-in duration-200">
          <AppRouter />
        </main>
      </div>

      {/* Global ⌘K / Ctrl+K Command Palette — lazy loaded */}
      {isCommandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            onOpen={() => setIsCommandPaletteOpen(true)}
          />
        </Suspense>
      )}

      {/* Global Toast Notification - Liquid Glass Capsule */}
      {toastMessage && (
        <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 px-5 py-3 rounded-full shadow-glass flex items-center justify-center sm:justify-start gap-3 border border-white/20 glass-dark animate-in slide-in-from-bottom-5 duration-200 text-xs font-bold specular-top max-w-md sm:max-w-sm mx-auto">
          <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
          </div>
          <p className="text-white font-semibold tracking-tight truncate">{toastMessage}</p>
        </div>
      )}

      {/* Interactive Global Modals — only mount when any modal is active */}
      {anyModalOpen && (
        <Suspense fallback={null}>
          {modalState.applyLeave && <ApplyLeaveModal />}
          {modalState.applyPermission && <ApplyPermissionModal />}
          {!!modalState.regularize && <RegularizeAttendanceModal />}
          {modalState.claimExpense && <ClaimExpenseModal />}
          {modalState.createTask && <CreateTaskModal />}
          {!!modalState.taskDetail && <TaskDetailModal />}
          {!!modalState.viewPayslip && <PayslipModal />}
          {!!modalState.candidateProfile && <CandidateProfileModal />}
          {modalState.addEmployee && <AddEmployeeModal />}
          {modalState.createDepartment && <CreateDepartmentModal />}
          {!!modalState.editCompensation && <EditCompensationModal />}
          {!!modalState.viewIdCard && <EmployeeIdCardModal />}
          {modalState.viewProfile && <UserProfileModal />}
          {!!modalState.rejectLeave && <RejectLeaveModal />}
          {!!modalState.exitEmployee && <ExitEmployeeModal />}
        </Suspense>
      )}
    </div>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <HRMSProvider>
        <MainContent />
      </HRMSProvider>
    </ThemeProvider>
  );
}

export default App;
