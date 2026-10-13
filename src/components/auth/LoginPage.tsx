import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import { AlertCircle, Mail, Lock } from 'lucide-react';

const loginFormSchema = z.object({
  email: z.string().min(1, 'Please enter your work email or employee code'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export const LoginPage: React.FC = () => {
  const { login, showToast } = useHRMS();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      await login(values.email, values.password, values.rememberMe);
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.message ||
        (err?.response?.data?.errors
          ? Object.values(err.response.data.errors).flat().join(' ')
          : null) ||
        err?.message ||
        'Authentication failed. Please verify credentials or backend connection.';
      setErrorMessage(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-h-screen overflow-hidden w-full bg-white dark:bg-zinc-950 flex flex-col lg:flex-row font-sans selection:bg-[#004882]/10 selection:text-[#004882]">
      {/* Left Illustration Panel (Visible on lg screens and up) */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center bg-slate-50/50 dark:bg-zinc-900/30">
        <div className="w-full h-auto flex items-center justify-center">
          <img
            src="/cmk-hrms-login-panel.svg"
            alt="CMK HRMS Attendance & Identity"
            className="w-full h-auto max-h-full object-cover rounded-3xl drop-shadow-sm select-none"
            draggable={false}
          />
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between px-6 sm:px-12 md:px-16 lg:px-12 xl:px-20 py-8 sm:py-10 min-h-screen">
        {/* Top spacer for layout balance */}
        <div className="hidden lg:block h-4" />

        {/* Center Content: Logo, Heading & Form */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-6">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img
              src="/cmk-logo.png"
              alt="CMK ELECTRO POWER PVT. LTD."
              className="h-16 sm:h-18 w-auto object-contain select-none"
              draggable={false}
            />
          </div>

          {/* Heading */}
          <div className="text-center mb-8">
            <h1 className="text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-white tracking-tight">
              Welcome back
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-zinc-400 mt-2 leading-relaxed">
              Sign in to CMK HRMS with your work email or employee code.
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 flex items-start gap-2.5 text-rose-700 dark:text-rose-400 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1 leading-snug">{errorMessage}</div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Work email or employee code */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                Work email or employee code
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  {...register('email')}
                  placeholder="e.g. 1514@cmk.com or 12"
                  className="w-full bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm pl-10 pr-3.5 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-zinc-800 focus:border-[#004882] focus:ring-2 focus:ring-[#004882]/10 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-zinc-500 font-normal"
                />
              </div>
              {errors.email && (
                <p className="text-[11px] text-rose-500 font-medium mt-1.5">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    showToast('Password reset link has been dispatched to your corporate email address.')
                  }
                  className="text-xs font-medium text-[#004882] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  placeholder=""
                  className="w-full bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm pl-10 pr-14 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-zinc-800 focus:border-[#004882] focus:ring-2 focus:ring-[#004882]/10 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-zinc-500 font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer select-none"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && (
                <p className="text-[11px] text-rose-500 font-medium mt-1.5">{errors.password.message}</p>
              )}
            </div>

            {/* Keep me signed in */}
            <div className="pt-0.5">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  {...register('rememberMe')}
                  className="w-4 h-4 rounded border-slate-300 dark:border-zinc-700 text-[#004882] focus:ring-[#004882] accent-[#004882] cursor-pointer"
                />
                <span className="text-xs sm:text-[13px] text-slate-700 dark:text-zinc-300 font-normal">
                  Keep me signed in for 30 days
                </span>
              </label>
            </div>

            {/* Sign in Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl font-medium text-sm text-white bg-[#004882] hover:bg-[#003c6e] active:bg-[#002f56] transition-all shadow-xs flex items-center justify-center gap-2 mt-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>

          {/* HR Reset Assistance */}
          <p className="text-xs text-slate-500 dark:text-zinc-400 text-center mt-6">
            Can&apos;t sign in? Ask your HR administrator to reset your access.
          </p>
        </div>

        {/* Footer */}
        <footer className="w-full pt-4">
          <div className="flex flex-wrap items-center justify-center lg:justify-between gap-x-4 gap-y-2 text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400">
            <span>CMK Electro Power Pvt. Ltd., an ISO 9001:2015 certified company</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  showToast('CMK Enterprise IT Security Policy: 256-bit AES encryption & ISO 27001 active.')
                }
                className="text-[#004882] dark:text-sky-400 hover:underline font-medium cursor-pointer"
              >
                IT security policy
              </button>
              <button
                type="button"
                onClick={() => showToast('CMK Data Governance: GDPR & Indian DPDP Act 2023 compliant.')}
                className="text-[#004882] dark:text-sky-400 hover:underline font-medium cursor-pointer"
              >
                Data terms
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default LoginPage;
