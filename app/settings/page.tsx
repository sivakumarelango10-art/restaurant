'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  Settings,
  Building,
  MapPin,
  Phone,
  Mail,
  DollarSign,
  Percent,
  FileText,
  Clock,
  Save,
  ShieldAlert,
} from 'lucide-react';

interface SettingsData {
  id: string;
  name: string;
  tagline?: string;
  address: string;
  phone: string;
  email: string;
  currency: string;
  taxRate: number;
  receiptFooter?: string;
  timeZone: string;
}

export default function SettingsPage() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<SettingsData>({
    id: 'default-settings',
    name: 'The Grand Bistro',
    tagline: 'Modern Dining & Lounge',
    address: '42 MG Road, Indiranagar, Bengaluru, Karnataka 560038',
    phone: '+91 98765 43210',
    email: 'contact@grandbistro.in',
    currency: '₹',
    taxRate: 5.0,
    receiptFooter: 'Thank you for dining with us! Please visit again.',
    timeZone: 'Asia/Kolkata',
  });

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.settings) {
            setFormData(data.settings);
          }
        }
      } catch {
        toastError('Failed to load settings');
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, [toastError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      toastError('Only administrators can update restaurant settings');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          taxRate: parseFloat(formData.taxRate.toString()),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to update settings');
        return;
      }

      success('Restaurant settings saved and applied to billing system!');
    } catch {
      toastError('Error saving configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Restaurant Settings">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Business Profile &amp; Financial Policy
          </h2>
          <p className="text-xs text-slate-500">
            Configure restaurant identity, tax computation rate, and receipt headers.
          </p>
        </div>

        {!isAdmin && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
            <ShieldAlert className="w-4 h-4" />
            <span>Read Only &bull; Admin Access Required</span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form (2 columns) */}
          <div className="lg:col-span-2 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <Building className="w-4 h-4 text-orange-500" />
                  <span>Restaurant Identity</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Appears on official bills, guest receipts, and portal banners.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Restaurant Name *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tagline / Subtitle
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.tagline || ''}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    placeholder="e.g. Fine Dining & Cocktail Bar"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="border-b border-slate-100 pb-4 pt-2">
                <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-orange-500" />
                  <span>Contact Information</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Guest support details printed on checkout slips.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    disabled={!isAdmin}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!isAdmin}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Physical Address *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isAdmin}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                />
              </div>

              <div className="border-b border-slate-100 pb-4 pt-2">
                <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-orange-500" />
                  <span>Tax &amp; Currency Policy</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Controls POS subtotal calculations and billing currency display.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Currency Symbol *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    placeholder="$ or € or ₹"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 font-mono disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Tax Rate (%) *
                  </label>
                  <div className="relative">
                    <Percent className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      required
                      disabled={!isAdmin}
                      value={formData.taxRate}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          taxRate: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 font-mono disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Time Zone
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={formData.timeZone}
                    onChange={(e) => setFormData({ ...formData, timeZone: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Receipt Footer Message
                </label>
                <textarea
                  rows={2}
                  disabled={!isAdmin}
                  value={formData.receiptFooter || ''}
                  onChange={(e) => setFormData({ ...formData, receiptFooter: e.target.value })}
                  placeholder="Thank you for dining with us! Please come again."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 disabled:bg-slate-50"
                />
              </div>

              {isAdmin && (
                <div className="pt-4 border-t border-slate-100 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Live Preview Card */}
          <div className="bg-slate-900 text-white p-6 rounded-3xl h-fit border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-orange-400 tracking-wider block mb-3">
              Live Receipt Header Preview
            </span>

            <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-center font-mono text-xs space-y-1">
              <p className="font-bold text-base text-white">{formData.name || 'Restaurant'}</p>
              {formData.tagline && <p className="text-[11px] text-orange-400">{formData.tagline}</p>}
              <p className="text-[10px] text-slate-400">{formData.address}</p>
              <p className="text-[10px] text-slate-400">Tel: {formData.phone}</p>
              <div className="py-2 border-y border-dashed border-slate-600/80 my-2">
                <div className="flex justify-between text-[11px]">
                  <span>Applied Sales Tax:</span>
                  <span className="font-bold text-white">{formData.taxRate}%</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span>Currency:</span>
                  <span className="font-bold text-white">{formData.currency}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 italic pt-1">
                &ldquo;{formData.receiptFooter || 'Thank you for dining with us!'}&rdquo;
              </p>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
