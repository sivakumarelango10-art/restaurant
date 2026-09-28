'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  Receipt,
  Printer,
  CreditCard,
  Search,
  CheckCircle2,
  Clock,
  Flame,
  X,
  FileDown,
} from 'lucide-react';

interface BillData {
  billNumber: string;
  order: {
    id: string;
    orderNumber: string;
    createdAt: string;
    notes?: string;
    customer?: { name: string; phone: string; address?: string };
    table?: { tableNumber: string };
    user?: { name: string };
    orderItems: {
      id: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }[];
  };
  settings: {
    name: string;
    tagline?: string;
    address: string;
    phone: string;
    email: string;
    currency: string;
    taxRate: number;
    receiptFooter?: string;
  };
  financials: {
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    totalAmount: number;
    totalPaid: number;
    balanceDue: number;
    paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  };
}

interface OrderOption {
  id: string;
  orderNumber: string;
  totalAmount: number;
  customer?: { name: string };
  table?: { tableNumber: string };
}

function BillingContent() {
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get('orderId');

  const { success, error: toastError } = useToast();

  const [ordersList, setOrdersList] = useState<OrderOption[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialOrderId || '');
  const [bill, setBill] = useState<BillData | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick Payment Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'CARD' | 'UPI'>('CASH');
  const [payRef, setPayRef] = useState('');
  const [paying, setPaying] = useState(false);

  const loadOrdersList = async () => {
    try {
      const res = await fetch('/api/orders?limit=50');
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setOrdersList(data.orders);
          if (!selectedOrderId && data.orders.length > 0) {
            setSelectedOrderId(data.orders[0].id);
          }
        }
      }
    } catch {
      toastError('Failed to load orders list');
    }
  };

  const loadBill = useCallback(async (orderId: string) => {
    if (!orderId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/orders/${orderId}/bill`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setBill(data.bill);
          setPayAmount(data.bill.financials.balanceDue.toString());
        }
      }
    } catch {
      toastError('Failed to fetch bill calculations');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    loadOrdersList();
  }, []);

  useEffect(() => {
    if (selectedOrderId) {
      loadBill(selectedOrderId);
    }
  }, [selectedOrderId, loadBill]);

  const handlePrint = () => {
    window.print();
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bill) return;

    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      toastError('Please enter a valid payment amount');
      return;
    }

    setPaying(true);
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: bill.order.id,
          amount: amt,
          method: payMethod,
          status: 'PAID',
          transactionRef: payRef,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to record payment');
        return;
      }

      success(`Payment of ${formatCurrency(amt, bill.settings.currency)} recorded successfully!`);
      setPayModalOpen(false);
      setPayRef('');
      loadBill(bill.order.id);
    } catch {
      toastError('Error processing payment');
    } finally {
      setPaying(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Billing & Invoicing">
      {/* Header bar (no-print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Finalized Guest Invoices
          </h2>
          <p className="text-xs text-slate-500">
            Generate, print, and process payments for dining and takeaway orders.
          </p>
        </div>

        {bill && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition-all"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>Print Bill / PDF</span>
            </button>

            {bill.financials.balanceDue > 0 && (
              <button
                onClick={() => setPayModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
              >
                <CreditCard className="w-4 h-4" />
                <span>Record Payment</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Order selector bar (no-print) */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs mb-6 flex flex-col sm:flex-row items-center gap-4">
        <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Select Order:</label>
        <div className="relative w-full sm:w-96">
          <select
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-hidden focus:border-orange-500"
          >
            {ordersList.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} - {o.customer?.name || 'Walk-in'} ({o.table?.tableNumber || 'Takeaway'}) - {formatCurrency(o.totalAmount)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bill Presentation Area */}
      {loading ? (
        <div className="py-24 flex justify-center">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : bill ? (
        <div className="print-container max-w-2xl mx-auto bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-lg">
          {/* Bill Header */}
          <div className="text-center pb-6 border-b border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-orange-600 text-white flex items-center justify-center mx-auto mb-2 shadow-md">
              <Flame className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight">{bill.settings.name}</h3>
            {bill.settings.tagline && (
              <p className="text-xs text-orange-600 font-semibold">{bill.settings.tagline}</p>
            )}
            <p className="text-xs text-slate-500 mt-1">{bill.settings.address}</p>
            <p className="text-xs text-slate-500">
              Tel: {bill.settings.phone} &bull; Email: {bill.settings.email}
            </p>
          </div>

          {/* Bill Meta */}
          <div className="py-4 border-b border-slate-200 grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-400 font-semibold uppercase text-[10px]">Tax Invoice / Bill</p>
              <p className="font-bold text-slate-900 text-sm">{bill.billNumber}</p>
              <p className="text-slate-500 mt-1">
                Table:{' '}
                <strong className="text-slate-800">
                  {bill.order.table?.tableNumber || 'Takeaway / Delivery'}
                </strong>
              </p>
              {bill.order.user && (
                <p className="text-slate-400 text-[11px]">Server: {bill.order.user.name}</p>
              )}
            </div>

            <div className="text-right">
              <p className="text-slate-400 font-semibold uppercase text-[10px]">Date &amp; Time</p>
              <p className="font-bold text-slate-900">{formatDate(bill.order.createdAt)}</p>
              <p className="text-slate-500 mt-1">
                Guest:{' '}
                <strong className="text-slate-800">
                  {bill.order.customer?.name || 'Walk-in Guest'}
                </strong>
              </p>
              {bill.order.customer?.phone && (
                <p className="text-slate-400 text-[11px]">{bill.order.customer.phone}</p>
              )}
            </div>
          </div>

          {/* Itemized Table */}
          <div className="py-4">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase font-semibold text-[10px]">
                  <th className="py-2">Item Description</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {bill.order.orderItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 text-slate-800 font-bold">{item.itemName}</td>
                    <td className="py-2.5 text-center text-slate-600">{item.quantity}</td>
                    <td className="py-2.5 text-right font-mono text-slate-600">
                      {formatCurrency(item.unitPrice, bill.settings.currency)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(item.totalPrice, bill.settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Calculation Summary */}
          <div className="pt-4 border-t border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span className="font-mono font-bold">
                {formatCurrency(bill.financials.subtotal, bill.settings.currency)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Sales Tax ({bill.financials.taxRate}%):</span>
              <span className="font-mono font-bold">
                {formatCurrency(bill.financials.taxAmount, bill.settings.currency)}
              </span>
            </div>
            <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>Grand Total:</span>
              <span className="font-mono text-orange-600 text-lg">
                {formatCurrency(bill.financials.totalAmount, bill.settings.currency)}
              </span>
            </div>

            <div className="flex justify-between text-xs text-emerald-700 font-semibold pt-1">
              <span>Total Paid:</span>
              <span className="font-mono">
                {formatCurrency(bill.financials.totalPaid, bill.settings.currency)}
              </span>
            </div>

            <div className="flex justify-between text-xs text-slate-700 font-bold">
              <span>Balance Due:</span>
              <span className="font-mono text-rose-600">
                {formatCurrency(bill.financials.balanceDue, bill.settings.currency)}
              </span>
            </div>
          </div>

          {/* Payment Status Stamp */}
          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                Payment Status
              </span>
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  bill.financials.paymentStatus === 'PAID'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : bill.financials.paymentStatus === 'PARTIAL'
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {bill.financials.paymentStatus === 'PAID' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {bill.financials.paymentStatus !== 'PAID' && <Clock className="w-3.5 h-3.5" />}
                <span>{bill.financials.paymentStatus}</span>
              </span>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-slate-400 block">Thank you!</span>
              <span className="text-xs font-semibold text-slate-600">Please visit again</span>
            </div>
          </div>

          {/* Bill Footer Note */}
          {bill.settings.receiptFooter && (
            <p className="text-[11px] text-slate-400 text-center mt-6 pt-3 border-t border-slate-100 italic">
              {bill.settings.receiptFooter}
            </p>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-16 text-center">
          <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No active bill selected</p>
          <p className="text-xs text-slate-400 mt-1">
            Choose an order from the dropdown above to view and print the invoice.
          </p>
        </div>
      )}

      {/* Record Payment Modal */}
      {payModalOpen && bill && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Record Order Payment</h3>
              <button
                onClick={() => setPayModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4 mt-4">
              <div>
                <span className="text-xs text-slate-500 block">Balance Due</span>
                <span className="text-xl font-black text-rose-600 font-mono">
                  {formatCurrency(bill.financials.balanceDue, bill.settings.currency)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Amount ({bill.settings.currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={bill.financials.balanceDue}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['CASH', 'CARD', 'UPI'] as const).map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setPayMethod(m)}
                      className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                        payMethod === m
                          ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. UPI-9842719 or Card Auth 482"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-all disabled:opacity-50"
                >
                  {paying ? 'Processing...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}
