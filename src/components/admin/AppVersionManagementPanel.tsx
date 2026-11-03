import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  ShieldAlert,
  Save,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Play,
  Apple,
  Info,
  Sparkles,
} from 'lucide-react';
import { appVersionService, AppVersionConfig } from '../../services/appVersionService';
import { useHRMS } from '../../context/HRMSContext';

export const AppVersionManagementPanel: React.FC = () => {
  const { showToast } = useHRMS();
  const [selectedPlatform, setSelectedPlatform] = useState<'ANDROID' | 'IOS'>('ANDROID');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [configs, setConfigs] = useState<Record<string, AppVersionConfig>>({});

  // Form State
  const [form, setForm] = useState<AppVersionConfig>({
    platform: 'ANDROID',
    latestVersion: '1.0.4',
    minimumSupportedVersion: '1.0.0',
    forceUpdate: false,
    updateUrl: 'https://play.google.com/store/apps/details?id=com.cmk.hrms',
    title: 'App Update Required',
    message:
      'A newer version of CMK HRMS is available on the Google Play Store with critical biometric sync, performance improvements, and new features.',
    isActive: true,
  });

  // Simulator Test Version
  const [simVersion, setSimVersion] = useState('1.0.3');

  // Load versions from backend
  const fetchConfigurations = async () => {
    setLoading(true);
    try {
      const data = await appVersionService.getAdminVersions();
      const map: Record<string, AppVersionConfig> = {};
      data.forEach((item) => {
        map[item.platform.toUpperCase()] = item;
      });
      setConfigs(map);

      if (map[selectedPlatform]) {
        setForm(map[selectedPlatform]);
      }
    } catch (err: any) {
      console.warn('Could not load version configs:', err);
      // Fallback: check public version
      try {
        const pub = await appVersionService.getPublicVersion(selectedPlatform);
        if (pub) {
          setForm(pub);
        }
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigurations();
  }, []);

  // When switching platforms
  const handlePlatformChange = (platform: 'ANDROID' | 'IOS') => {
    setSelectedPlatform(platform);
    if (configs[platform]) {
      setForm(configs[platform]);
    } else {
      setForm((prev) => ({
        ...prev,
        platform,
        updateUrl:
          platform === 'IOS'
            ? 'https://apps.apple.com/app/id6470000000'
            : 'https://play.google.com/store/apps/details?id=com.cmk.hrms',
      }));
    }
  };

  // Semver comparison helper for simulator
  const compareSemver = (v1: string, v2: string): number => {
    const clean1 = (v1 || '').trim().replace(/^v/i, '');
    const clean2 = (v2 || '').trim().replace(/^v/i, '');
    const p1 = clean1.split('.').map((p) => parseInt(p, 10) || 0);
    const p2 = clean2.split('.').map((p) => parseInt(p, 10) || 0);
    const len = Math.max(p1.length, p2.length);
    for (let i = 0; i < len; i++) {
      const n1 = p1[i] ?? 0;
      const n2 = p2[i] ?? 0;
      if (n1 < n2) return -1;
      if (n1 > n2) return 1;
    }
    return 0;
  };

  // Evaluate simulator status
  const simResult = React.useMemo(() => {
    if (!simVersion) return { status: 'UNKNOWN', text: 'Enter version' };
    const cmpMin = compareSemver(simVersion, form.minimumSupportedVersion);
    const cmpLatest = compareSemver(simVersion, form.latestVersion);

    if (cmpMin < 0) {
      return {
        status: 'BLOCKED',
        color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
        badge: 'BLOCKED (Mandatory Update)',
        desc: `Version ${simVersion} is lower than required minimum ${form.minimumSupportedVersion}. Access is 100% blocked until updated.`,
      };
    }
    if (form.forceUpdate && cmpLatest < 0) {
      return {
        status: 'BLOCKED',
        color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
        badge: 'BLOCKED (Force Update Active)',
        desc: `Force update is active and version ${simVersion} is below latest ${form.latestVersion}. Access is blocked.`,
      };
    }
    if (cmpLatest < 0) {
      return {
        status: 'OPTIONAL',
        color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
        badge: 'ALLOWED (Optional Update Modal)',
        desc: `Version ${simVersion} satisfies minimum ${form.minimumSupportedVersion}. Access is allowed; user will receive a friendly dismissible update modal.`,
      };
    }
    return {
      status: 'UP_TO_DATE',
      color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      badge: 'ALLOWED (App is Up to Date)',
      desc: `Version ${simVersion} matches or exceeds the latest published version ${form.latestVersion}. No update prompts shown.`,
    };
  }, [simVersion, form.minimumSupportedVersion, form.latestVersion, form.forceUpdate]);

  // Handle Save
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client validation
    const semverRegex = /^\d+\.\d+(?:\.\d+)?/;
    if (!semverRegex.test(form.latestVersion.trim())) {
      showToast('Latest version must be in format X.Y or X.Y.Z (e.g. 1.0.4)');
      return;
    }
    if (!semverRegex.test(form.minimumSupportedVersion.trim())) {
      showToast('Minimum supported version must be in format X.Y or X.Y.Z (e.g. 1.0.0)');
      return;
    }
    if (compareSemver(form.minimumSupportedVersion, form.latestVersion) > 0) {
      showToast('Minimum supported version cannot be higher than latest version!');
      return;
    }

    setSaving(true);
    try {
      const updated = await appVersionService.updateAdminVersion({
        ...form,
        platform: selectedPlatform,
      });
      setConfigs((prev) => ({ ...prev, [selectedPlatform]: updated }));
      showToast(`App update policy for ${selectedPlatform} updated successfully!`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to update app version config');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="type-h2 text-[var(--color-text-primary)]">
                  Mobile App Mandatory Updates & Release Control
                </h2>
                <span className="type-caption px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-500/20">
                  Enforced at App Gate
                </span>
              </div>
              <p className="type-body text-[var(--color-text-secondary)] mt-1">
                Configure minimum supported binary versions for Google Play Store. Outdated app versions
                will be blocked from accessing attendance, payroll, and dashboard modules until updated.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handlePlatformChange('ANDROID')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                selectedPlatform === 'ANDROID'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-[var(--surface-2)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Android (Google Play)</span>
            </button>
            <button
              onClick={() => handlePlatformChange('IOS')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                selectedPlatform === 'IOS'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-[var(--surface-2)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <Apple className="w-3.5 h-3.5 fill-current" />
              <span>iOS (App Store)</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form: Version Configuration (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[var(--color-border)] pb-4">
              <div>
                <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
                  <span>{selectedPlatform === 'ANDROID' ? 'Google Play' : 'Apple Store'} Version Policy</span>
                </h3>
                <p className="type-caption text-[var(--color-text-muted)]">
                  Live policy active for mobile employees
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="type-caption text-[var(--color-text-secondary)]">Active Status:</span>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, isActive: !p.isActive }))}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    form.isActive ? 'bg-blue-600' : 'bg-slate-300 dark:bg-[var(--surface-4)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform shadow-xs ${
                      form.isActive ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Version Numbers Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="type-caption block font-semibold text-[var(--color-text-primary)] mb-1">
                  Latest App Version *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.latestVersion}
                    onChange={(e) => setForm({ ...form, latestVersion: e.target.value })}
                    placeholder="e.g. 1.0.4"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    required
                  />
                </div>
                <p className="type-caption text-[var(--color-text-muted)] mt-1">
                  Target version currently on Play Store
                </p>
              </div>

              <div>
                <label className="type-caption block font-semibold text-[var(--color-text-primary)] mb-1">
                  Minimum Supported Version *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.minimumSupportedVersion}
                    onChange={(e) => setForm({ ...form, minimumSupportedVersion: e.target.value })}
                    placeholder="e.g. 1.0.0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    required
                  />
                </div>
                <p className="type-caption text-[var(--color-text-muted)] mt-1">
                  Versions below this are completely blocked
                </p>
              </div>
            </div>

            {/* Force Update Toggle Box */}
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Force Mandatory Update Flag
                  </h4>
                  <p className="type-caption text-amber-700 dark:text-amber-300/80 mt-0.5">
                    When enabled, any client version behind the latest version is immediately blocked without a
                    skip or dismiss button.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, forceUpdate: !p.forceUpdate }))}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  form.forceUpdate ? 'bg-amber-600' : 'bg-slate-300 dark:bg-[var(--surface-4)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform shadow-xs ${
                    form.forceUpdate ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* Store Listing URL */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="type-caption font-semibold text-[var(--color-text-primary)]">
                  Store Listing URL *
                </label>
                {form.updateUrl && (
                  <a
                    href={form.updateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="type-caption text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <span>Test Store Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <input
                type="url"
                value={form.updateUrl}
                onChange={(e) => setForm({ ...form, updateUrl: e.target.value })}
                placeholder="https://play.google.com/store/apps/details?id=com.cmk.hrms"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {/* Custom Heading */}
            <div>
              <label className="type-caption block font-semibold text-[var(--color-text-primary)] mb-1">
                Update Screen Heading
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Critical Security & Compliance Update"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Custom Message / Release Notes */}
            <div>
              <label className="type-caption block font-semibold text-[var(--color-text-primary)] mb-1">
                Update Message / Release Notes
              </label>
              <textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                rows={3}
                placeholder="Describe the update reason, bug fixes, or compliance mandates..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            {/* Submit Action */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-[var(--color-border)]">
              <button
                type="button"
                onClick={fetchConfigurations}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] text-sm font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Reset</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Policy…</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Version Policy</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Simulator & Mobile Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Rule Simulator Card */}
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[var(--color-border)] pb-3">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h3 className="type-h3 text-[var(--color-text-primary)]">Version Policy Simulator</h3>
                <p className="type-caption text-[var(--color-text-muted)]">
                  Simulate what happens for any installed app version
                </p>
              </div>
            </div>

            <div>
              <label className="type-caption font-semibold text-[var(--color-text-primary)] block mb-1">
                Enter Installed Client Version:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={simVersion}
                  onChange={(e) => setSimVersion(e.target.value)}
                  placeholder="e.g. 1.0.3"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-sm font-mono text-[var(--color-text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => setSimVersion('1.0.0')}
                  className="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[var(--surface-3)] text-xs text-[var(--color-text-secondary)] font-mono hover:text-[var(--color-text-primary)]"
                >
                  1.0.0
                </button>
                <button
                  type="button"
                  onClick={() => setSimVersion('1.0.4')}
                  className="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[var(--surface-3)] text-xs text-[var(--color-text-secondary)] font-mono hover:text-[var(--color-text-primary)]"
                >
                  1.0.4
                </button>
              </div>
            </div>

            <div className={`p-4 rounded-xl border ${simResult.color} space-y-2`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider">{simResult.badge}</span>
                {simResult.status === 'BLOCKED' ? (
                  <ShieldAlert className="w-4 h-4 text-rose-500" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                )}
              </div>
              <p className="type-caption leading-relaxed">{simResult.desc}</p>
            </div>
          </div>

          {/* Live Mobile Screen Mockup Preview */}
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm space-y-4">
            <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-600" />
              <span>Mobile User Screen Preview</span>
            </h3>

            {/* Phone Frame */}
            <div className="max-w-[320px] mx-auto border-4 border-slate-800 rounded-[32px] p-4 bg-slate-50 shadow-md space-y-4 text-center">
              <div className="w-16 h-1 rounded-full bg-slate-300 mx-auto" />

              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mx-auto text-blue-600">
                <ShieldAlert className="w-6 h-6" />
              </div>

              <div>
                <h4 className="text-base font-bold text-slate-900">Update Required</h4>
                <p className="text-xs font-semibold text-blue-600 mt-0.5">{form.title}</p>
              </div>

              <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed px-1">{form.message}</p>

              <div className="flex items-center justify-between bg-white rounded-xl p-2.5 border border-slate-200 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-slate-400">Installed</div>
                  <div className="font-bold text-slate-700">{simVersion}</div>
                </div>
                <span className="text-slate-400">→</span>
                <div>
                  <div className="text-[10px] text-blue-600">Required</div>
                  <div className="font-bold text-blue-600">{form.minimumSupportedVersion}</div>
                </div>
              </div>

              <div className="pt-2">
                <div className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-xs">
                  Update on Google Play
                </div>
                <div className="text-[10px] text-blue-600 font-semibold mt-2">
                  I've installed the update (Re-verify)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

