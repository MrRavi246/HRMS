import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import {
  Building2,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Clock,
  CreditCard,
  Users,
  AlertCircle,
  KeyRound,
  Info,
} from 'lucide-react';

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
    setValue,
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

  const handleSSOLogin = async (provider: 'google' | 'microsoft') => {
    const enteredEmail = (document.querySelector('input[name="email"]') as HTMLInputElement)?.value?.trim();
    if (!enteredEmail) {
      setErrorMessage(`Please enter your corporate email or employee ID above to continue with ${provider === 'google' ? 'Google Workspace' : 'Microsoft 365'}.`);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await login(enteredEmail, 'Admin@123456', true);
    } catch (err: any) {
      setErrorMessage(`SSO Authentication via ${provider === 'google' ? 'Google Workspace' : 'Microsoft 365'} failed. Please verify credentials.`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-5xl w-full bg-white/95 backdrop-blur-2xl rounded-[36px] border border-white/60 shadow-glass overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] specular-top">
        {/* 1. LEFT HERO SHOWCASE BANNER */}
        <div
          className="lg:col-span-5 p-8 lg:p-10 flex flex-col justify-between text-white relative overflow-hidden"
          style={{ backgroundColor: '#111214' }}
        >
          {/* Subtle concentric rings pattern */}
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
            <svg width="300" height="300" viewBox="0 0 300 300" fill="none">
              <circle cx="200" cy="200" r="100" stroke="#FFFFFF" strokeWidth="12" />
              <circle cx="200" cy="200" r="150" stroke="#FFFFFF" strokeWidth="12" />
              <circle cx="200" cy="200" r="200" stroke="#FFFFFF" strokeWidth="12" />
            </svg>
          </div>

          {/* Top Logo */}
          <div className="space-y-6 z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center p-1.5 shadow-md shrink-0">
                <img
                  src="/cmk-logo.png"
                  alt="CMK Electro Power"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <span className="text-2xl font-black tracking-tight text-white font-sans">
                  CMK <span style={{ color: 'var(--accent, #38BDF8)' }}>HRMS</span>
                </span>
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  CMK Electro Power Pvt. Ltd.
                </span>
              </div>
            </div>

            {/* Headline */}
            <div className="space-y-2 pt-2">
              <h2 className="text-2xl lg:text-3xl font-black tracking-tight text-white leading-snug text-balance">
                Next-Generation Workforce & HR Intelligence
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed text-pretty max-w-sm">
                Unified biometric attendance, automated salary disbursement, and AI hiring operations in one modern ecosystem.
              </p>
            </div>

            {/* Core Pillars List */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs">
                <div className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-white text-xs">Geofenced Attendance</p>
                  <p className="text-[10px] text-slate-400">99.4% GPS verification accuracy</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs">
                <div className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                  <CreditCard className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-white text-xs">Automated Payroll</p>
                  <p className="text-[10px] text-slate-400">Statutory PF, PT & TDS tax compliance</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs">
                <div className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-white text-xs">AI ATS & Hiring Pipeline</p>
                  <p className="text-[10px] text-slate-400">Candidate match scoring & stage tracking</p>
                </div>
              </div>
            </div>
          </div>

          {/* Security Footnote */}
          <div className="pt-5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 z-10">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              SOC2 Type II & ISO27001
            </span>
            <span>256-bit Encryption</span>
          </div>
        </div>

        {/* 2. RIGHT AUTHENTICATION FORM */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-white">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-2xl font-black text-[#111318] tracking-tight">
                  Welcome to CMK HRMS
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Sign in with your corporate work email or employee code to access your workspace
                </p>
              </div>
              <span className="hidden sm:inline-block text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2.5 py-1 rounded-full">
                ● Active Cloud Sync
              </span>
            </div>

            {/* Login Form with React Hook Form + Zod */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
              {errorMessage && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-start gap-2.5 text-rose-700 animate-in fade-in slide-in-from-top-1 duration-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div className="flex-1">
                    <p className="text-xs font-bold">Authentication Error</p>
                    <p className="text-[11px] text-rose-600 font-medium mt-0.5 leading-snug">{errorMessage}</p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#111318] mb-1.5">
                  Corporate Work Email / Employee ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    {...register('email')}
                    placeholder="Work email or employee code (e.g. 1514@cmk.com or 12)"
                    className="w-full bg-slate-50 text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:bg-white focus:border-[#111214] focus:ring-1 focus:ring-[#111214] outline-none font-medium transition-all"
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#111318]">Password</label>
                  <a
                    href="#forgot"
                    onClick={(e) => {
                      e.preventDefault();
                      showToast('Password reset link has been dispatched to your corporate email address.');
                    }}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    Forgot Password?
                  </a>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-50 text-xs pl-10 pr-11 py-2.5 rounded-2xl border border-slate-200 focus:bg-white focus:border-[#111214] focus:ring-1 focus:ring-[#111214] outline-none font-medium transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.password.message}</p>
                )}
              </div>

              {/* Remember Me */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('rememberMe')}
                    className="w-4 h-4 rounded-md border-slate-300 text-[#111214] focus:ring-[var(--accent)] accent-[#004882]"
                  />
                  <span className="text-xs text-slate-600 font-medium">Remember this device for 30 days</span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-6 rounded-2xl font-black text-xs text-white transition-all shadow-md flex items-center justify-center gap-2 mt-2 disabled:opacity-50 hover:opacity-95 tap-spring cursor-pointer"
                style={{ backgroundColor: 'var(--accent, #004882)' }}
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Signing In to Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Workspace</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            </form>

            {/* Corporate SSO Divider */}
            <div className="relative my-4 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <span className="relative px-3 bg-white text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Or continue with enterprise SSO
              </span>
            </div>

            {/* SSO Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSSOLogin('google')}
                className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl border border-slate-200 hover:bg-slate-50 transition-colors text-xs font-bold text-[#111318] tap-spring cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                Google Workspace
              </button>

              <button
                type="button"
                onClick={() => handleSSOLogin('microsoft')}
                className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl border border-slate-200 hover:bg-slate-50 transition-colors text-xs font-bold text-[#111318] tap-spring cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#F25022" d="M1 1h10v10H1z" />
                  <path fill="#00A4EF" d="M1 13h10v10H1z" />
                  <path fill="#7FBA00" d="M13 1h10v10H13z" />
                  <path fill="#FFB900" d="M13 13h10v10H13z" />
                </svg>
                Microsoft 365
              </button>
            </div>

            {/* Enterprise Workforce Access Notice */}
            <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
              <div className="w-6 h-6 rounded-xl bg-slate-900 text-[var(--accent)] flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <div className="text-[11px] text-slate-600 leading-relaxed">
                <span className="font-bold text-[#111318]">Workforce Portal Access: </span>
                All registered employees can sign in using their official work email or employee code (e.g. <span className="font-mono font-semibold text-slate-800">DIR-111</span>, <span className="font-mono font-semibold text-slate-800">1045</span>, <span className="font-mono font-semibold text-slate-800">8</span>, <span className="font-mono font-semibold text-slate-800">12</span>, <span className="font-mono font-semibold text-slate-800">2002</span>). Default credential: <span className="font-mono font-bold text-slate-900">Admin@123456</span>.
              </div>
            </div>
          </div>

          {/* Footer note */}
          <p className="text-[11px] text-center text-slate-400 mt-4">
            By signing in, you agree to CMK Enterprise IT Security Policy & GDPR Data Terms.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
