import React from 'react';
import { HRMSProvider, useHRMS } from './context/HRMSContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { LoginPage } from './components/auth/LoginPage';
import { AppRouter } from './routes/AppRouter';
import { ApplyLeaveModal } from './components/modals/ApplyLeaveModal';
import { RegularizeAttendanceModal } from './components/modals/RegularizeAttendanceModal';
import { ClaimExpenseModal } from './components/modals/ClaimExpenseModal';
import { CreateTaskModal } from './components/modals/CreateTaskModal';
import { PayslipModal } from './components/modals/PayslipModal';
import { CandidateProfileModal } from './components/modals/CandidateProfileModal';
import { AddEmployeeModal } from './components/modals/AddEmployeeModal';
import { CreateDepartmentModal } from './components/modals/CreateDepartmentModal';
import { EditCompensationModal } from './components/modals/EditCompensationModal';
import { EmployeeIdCardModal } from './components/modals/EmployeeIdCardModal';
import { UserProfileModal } from './components/modals/UserProfileModal';
import { CheckCircle2 } from 'lucide-react';

const MainContent: React.FC = () => {
  const { isAuthenticated, toastMessage } = useHRMS();

  // If user is not authenticated, show modern LoginPage
  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        {toastMessage && (
          <div
            className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-full shadow-2xl flex items-center gap-3 border border-slate-700 animate-in slide-in-from-bottom-5 duration-150 text-xs font-bold"
            style={{ backgroundColor: '#111214', color: '#FFFFFF' }}
          >
            <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
            </div>
            <p className="text-white font-medium">{toastMessage}</p>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas text-primaryText font-sans">
      {/* Left Navigation Sidebar */}
      <Sidebar />

      {/* Main App Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-background overflow-y-auto">
        <Header />
        <main className="p-4 sm:p-6 lg:p-8 flex-1 w-full mx-auto animate-in fade-in duration-200">
          <AppRouter />
        </main>
      </div>

      {/* Global Toast Notification */}
      {toastMessage && (
        <div
          className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-full shadow-2xl flex items-center gap-3 border border-slate-700 animate-in slide-in-from-bottom-5 duration-150 text-xs font-bold"
          style={{ backgroundColor: '#111214', color: '#FFFFFF' }}
        >
          <div className="w-5 h-5 rounded-full bg-[#A3E635] text-[#111214] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
          </div>
          <p className="text-white font-medium">{toastMessage}</p>
        </div>
      )}

      {/* Interactive Global Modals */}
      <ApplyLeaveModal />
      <RegularizeAttendanceModal />
      <ClaimExpenseModal />
      <CreateTaskModal />
      <PayslipModal />
      <CandidateProfileModal />
      <AddEmployeeModal />
      <CreateDepartmentModal />
      <EditCompensationModal />
      <EmployeeIdCardModal />
      <UserProfileModal />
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
