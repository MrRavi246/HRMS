import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { HRMSProvider, useHRMS } from './context/HRMSContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { LoginPage } from './components/auth/LoginPage';
import { AppRouter } from './routes/AppRouter';
import { CommandPalette } from './components/common/CommandPalette';
import { ApplyLeaveModal } from './components/modals/ApplyLeaveModal';
import { ApplyPermissionModal } from './components/modals/ApplyPermissionModal';
import { RegularizeAttendanceModal } from './components/modals/RegularizeAttendanceModal';
import { ClaimExpenseModal } from './components/modals/ClaimExpenseModal';
import { CreateTaskModal } from './components/modals/CreateTaskModal';
import { TaskDetailModal } from './components/modals/TaskDetailModal';
import { PayslipModal } from './components/modals/PayslipModal';
import { CandidateProfileModal } from './components/modals/CandidateProfileModal';
import { AddEmployeeModal } from './components/modals/AddEmployeeModal';
import { CreateDepartmentModal } from './components/modals/CreateDepartmentModal';
import { EditCompensationModal } from './components/modals/EditCompensationModal';
import { EmployeeIdCardModal } from './components/modals/EmployeeIdCardModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { RejectLeaveModal } from './components/modals/RejectLeaveModal';
import { ExitEmployeeModal } from './components/modals/ExitEmployeeModal';
import { CheckCircle2 } from 'lucide-react';

const MainContent: React.FC = () => {
  const { isAuthenticated, toastMessage } = useHRMS();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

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
      <>
        <LoginPage />
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-full shadow-glass flex items-center gap-3 border border-white/15 glass-dark animate-in slide-in-from-bottom-5 duration-200 text-xs font-bold specular-top">
            <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
            </div>
            <p className="text-white font-semibold">{toastMessage}</p>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-primaryText font-sans">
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
        <main ref={mainRef} className="p-4 sm:p-6 lg:p-8 flex-1 w-full mx-auto overflow-y-auto animate-in fade-in duration-200">
          <AppRouter />
        </main>
      </div>

      {/* Global ⌘K / Ctrl+K Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpen={() => setIsCommandPaletteOpen(true)}
      />

      {/* Global Toast Notification - Liquid Glass Capsule */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-full shadow-glass flex items-center gap-3 border border-white/20 glass-dark animate-in slide-in-from-bottom-5 duration-200 text-xs font-bold specular-top">
          <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
          </div>
          <p className="text-white font-semibold tracking-tight">{toastMessage}</p>
        </div>
      )}

      {/* Interactive Global Modals */}
      <ApplyLeaveModal />
      <ApplyPermissionModal />
      <RegularizeAttendanceModal />
      <ClaimExpenseModal />
      <CreateTaskModal />
      <TaskDetailModal />
      <PayslipModal />
      <CandidateProfileModal />
      <AddEmployeeModal />
      <CreateDepartmentModal />
      <EditCompensationModal />
      <EmployeeIdCardModal />
      <UserProfileModal />
      <RejectLeaveModal />
      <ExitEmployeeModal />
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
