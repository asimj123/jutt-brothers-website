import React, { useEffect, useState } from 'react';
import { Save, KeyRound, Mail, Eye, EyeOff } from 'lucide-react';
import { apiRequest } from '../../utils/api';
import type { WebsiteSettings } from '../../types/fabric';
import { btn, inputCls, Card, Field, PageHeader, Spinner, Toggle, useAdminUi } from './adminUi';

export function SettingsPanel({ onChanged }: { onChanged?: (s: WebsiteSettings) => void }) {
  const { notify } = useAdminUi();
  const [form, setForm] = useState<WebsiteSettings | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiRequest<{ settings: WebsiteSettings; adminEmail: string }>('/api/admin/settings');
        setForm(data.settings);
        setAdminEmail(data.adminEmail);
      } catch (err: any) {
        setError(err?.message || 'Could not load settings.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-[#EEE9DF] p-16 flex justify-center text-[#B99A63]">
        <Spinner className="w-7 h-7" />
      </div>
    );
  }
  if (error || !form) return <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-sm text-red-700">{error}</div>;

  const set = (patch: Partial<WebsiteSettings>) => {
    setForm((f) => (f ? { ...f, ...patch } : f));
    setDirty(true);
  };
  const setBank = (patch: Partial<WebsiteSettings['bankDetails']>) => set({ bankDetails: { ...form.bankDetails, ...patch } });
  const setSocial = (patch: Partial<WebsiteSettings['socialLinks']>) => set({ socialLinks: { ...form.socialLinks, ...patch } });

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest<{ settings: WebsiteSettings }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(form) });
      setForm(data.settings);
      setDirty(false);
      notify('Store settings saved. The website now shows the new details.');
      onChanged?.(data.settings);
    } catch (err: any) {
      notify(err.message || 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Store Settings" description="Contact and payment details shown across the website, checkout and invoices." />

      <form onSubmit={save} className="space-y-5 pb-24">
        <Card title="Store & contact">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Store name">
              <input value={form.siteName} onChange={(e) => set({ siteName: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Tagline">
              <input value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Phone number">
              <input type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} placeholder="+92 300 0000000" />
            </Field>
            <Field label="WhatsApp number" hint="Used for the WhatsApp chat links.">
              <input type="tel" value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Customer service number">
              <input type="tel" value={form.customerService} onChange={(e) => set({ customerService: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Store email">
              <input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <textarea value={form.address} onChange={(e) => set({ address: e.target.value })} rows={2} className={inputCls} />
            </Field>
            <Field label="Business hours">
              <input value={form.businessHours} onChange={(e) => set({ businessHours: e.target.value })} className={inputCls} placeholder="Mon–Sat, 10am – 8pm" />
            </Field>
          </div>
        </Card>

        <Card title="Bank details" description="For your records only. Customers pay Cash on Delivery, so these are not shown at checkout.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Bank name">
              <input value={form.bankDetails.bankName} onChange={(e) => setBank({ bankName: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Account title">
              <input value={form.bankDetails.accountTitle} onChange={(e) => setBank({ accountTitle: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Account number">
              <input value={form.bankDetails.accountNumber} onChange={(e) => setBank({ accountNumber: e.target.value })} className={inputCls} />
            </Field>
            <Field label="IBAN">
              <input value={form.bankDetails.iban} onChange={(e) => setBank({ iban: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} />
            </Field>
            <Field label="Branch code">
              <input value={form.bankDetails.branchCode} onChange={(e) => setBank({ branchCode: e.target.value })} className={inputCls} />
            </Field>
          </div>
        </Card>

        <Card title="Delivery & announcement">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Free delivery above (Rs.)">
              <input type="number" min="0" value={form.freeDeliveryThreshold} onChange={(e) => set({ freeDeliveryThreshold: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Delivery charge below that (Rs.)">
              <input type="number" min="0" value={form.flatDeliveryCharge} onChange={(e) => set({ flatDeliveryCharge: Number(e.target.value) })} className={inputCls} />
            </Field>
            <Field label="Announcement bar text" className="sm:col-span-2">
              <input value={form.announcementText} onChange={(e) => set({ announcementText: e.target.value })} className={inputCls} />
            </Field>
            <Toggle checked={form.announcementEnabled} onChange={(v) => set({ announcementEnabled: v })} label="Show announcement bar" />
          </div>
        </Card>

        <Card title="Social links & policies">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['instagram', 'facebook', 'tiktok', 'youtube'] as const).map((k) => (
              <Field key={k} label={k[0].toUpperCase() + k.slice(1)}>
                <input type="url" value={form.socialLinks[k] || ''} onChange={(e) => setSocial({ [k]: e.target.value })} className={inputCls} placeholder="https://" />
              </Field>
            ))}
            <Field label="Return policy" className="sm:col-span-2">
              <textarea value={form.returnPolicy} onChange={(e) => set({ returnPolicy: e.target.value })} rows={3} className={inputCls} />
            </Field>
            <Field label="Shipping policy" className="sm:col-span-2">
              <textarea value={form.shippingPolicy} onChange={(e) => set({ shippingPolicy: e.target.value })} rows={3} className={inputCls} />
            </Field>
          </div>
        </Card>

        <div className="fixed bottom-0 right-0 left-0 lg:left-64 z-30 bg-white/95 backdrop-blur border-t border-[#EEE9DF] px-4 py-3 flex items-center justify-end gap-3">
          {dirty && <span className="text-xs text-[#8A6D3B] mr-auto sm:mr-0">You have unsaved changes</span>}
          <button type="submit" disabled={saving || !dirty} className={btn.primary}>
            {saving ? <Spinner /> : <Save className="w-4 h-4" />} Save settings
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pb-24">
        <ChangeEmailCard currentEmail={adminEmail} onChanged={setAdminEmail} />
        <ChangePasswordCard />
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} className={`${inputCls} pr-10`} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-2 p-1 text-[#8A8275]" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function ChangeEmailCard({ currentEmail, onChanged }: { currentEmail: string; onChanged: (e: string) => void }) {
  const { notify } = useAdminUi();
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your current password to confirm.');
    setBusy(true);
    try {
      const res = await apiRequest<{ email: string; message: string }>('/api/auth/owner/change-email', {
        method: 'POST',
        body: JSON.stringify({ newEmail: newEmail.trim(), currentPassword: password }),
      });
      onChanged(res.email);
      setNewEmail('');
      setPassword('');
      notify(res.message);
    } catch (err: any) {
      setError(err.message || 'Could not change the email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Admin login email" description={`Currently: ${currentEmail}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="New email">
          <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoComplete="email" className={inputCls} />
        </Field>
        <Field label="Current password">
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className={btn.primary}>
          {busy ? <Spinner /> : <Mail className="w-4 h-4" />} Update email
        </button>
      </form>
    </Card>
  );
}

function ChangePasswordCard() {
  const { notify } = useAdminUi();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rules = [
    { ok: next.length >= 8, label: 'At least 8 characters' },
    { ok: /[a-zA-Z]/.test(next) && /\d/.test(next), label: 'Letters and numbers' },
    { ok: next.length > 0 && next === confirm, label: 'Both new passwords match' },
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!current) return setError('Enter your current password.');
    if (!rules.every((r) => r.ok)) return setError('The new password does not meet the requirements.');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/owner/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: current, newPassword: next, confirmPassword: confirm }),
      });
      setCurrent('');
      setNext('');
      setConfirm('');
      notify(res.message);
    } catch (err: any) {
      setError(err.message || 'Could not change the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Admin password" description="Changing it signs out every other device.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Current password">
          <PasswordInput value={current} onChange={setCurrent} autoComplete="current-password" />
        </Field>
        <Field label="New password">
          <PasswordInput value={next} onChange={setNext} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password">
          <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </Field>
        <ul className="text-xs space-y-1">
          {rules.map((r) => (
            <li key={r.label} className={r.ok ? 'text-emerald-700' : 'text-[#8A8275]'}>
              {r.ok ? '✓' : '•'} {r.label}
            </li>
          ))}
        </ul>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className={btn.primary}>
          {busy ? <Spinner /> : <KeyRound className="w-4 h-4" />} Change password
        </button>
      </form>
    </Card>
  );
}
