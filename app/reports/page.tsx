'use client';

import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useToast } from '@/context/ToastContext';
import { formatCurrency } from '@/lib/utils';
import {
  BarChart3,
  Download,
  Printer,
  Calendar,
  Filter,
  DollarSign,
  ShoppingBag,
  Users,
  UtensilsCrossed,
  CreditCard,
} from 'lucide-react';

type ReportTab = 'sales' | 'orders' | 'customers' | 'popular-items' | 'payments';

interface SalesRow {
  date: string;
  paymentsCount: number;
  totalSales: number;
}

interface OrderRow {
  orderId: string;
  customer: string;
  table: string;
  itemsCount: number;
  subtotal: number;
  tax: number;
  total: number;
  status: string;
  date: string;
}

interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  ordersCount: number;
  totalSpending: number;
}

interface ItemRow {
  name: string;
  category: string;
  quantity: number;
  revenue: number;
}

interface PaymentRow {
  paymentNumber: string;
  orderNumber: string;
  customer: string;
  amount: number;
  method: string;
  status: string;
  transactionRef: string;
  date: string;
}

export default function ReportsPage() {
  const { toast, error: toastError } = useToast();

  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');

  // Report data states
  const [salesData, setSalesData] = useState<SalesRow[]>([]);
  const [ordersData, setOrdersData] = useState<OrderRow[]>([]);
  const [customersData, setCustomersData] = useState<CustomerRow[]>([]);
  const [itemsData, setItemsData] = useState<ItemRow[]>([]);
  const [paymentsData, setPaymentsData] = useState<PaymentRow[]>([]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (startDate) q.set('startDate', startDate);
      if (endDate) q.set('endDate', endDate);
      if (statusFilter && statusFilter !== 'ALL') q.set('status', statusFilter);
      if (methodFilter && methodFilter !== 'ALL') q.set('method', methodFilter);

      const res = await fetch(`/api/reports/${activeTab}?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          if (activeTab === 'sales') setSalesData(data.report);
          else if (activeTab === 'orders') setOrdersData(data.report);
          else if (activeTab === 'customers') setCustomersData(data.report);
          else if (activeTab === 'popular-items') setItemsData(data.report);
          else if (activeTab === 'payments') setPaymentsData(data.report);
        }
      }
    } catch {
      toastError('Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, [activeTab, startDate, endDate, statusFilter, methodFilter, toastError]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCSV = () => {
    const q = new URLSearchParams();
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);
    if (statusFilter && statusFilter !== 'ALL') q.set('status', statusFilter);
    if (methodFilter && methodFilter !== 'ALL') q.set('method', methodFilter);
    q.set('format', 'csv');

    toast(`Downloading ${activeTab} report CSV...`);
    window.location.href = `/api/reports/${activeTab}?${q.toString()}`;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <DashboardLayout pageTitle="Reports & Analytics">
      {/* Header Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Executive Business Reports</h2>
          <p className="text-xs text-slate-500">
            Real database audit records for revenue, orders, inventory demand, and customer loyalty.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition-all"
          >
            <Download className="w-4 h-4 text-orange-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Report Navigation Tabs (no-print) */}
      <div className="no-print flex items-center gap-2 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-xs mb-6 overflow-x-auto">
        {[
          { key: 'sales', label: 'Sales Report', icon: DollarSign },
          { key: 'orders', label: 'Order History', icon: ShoppingBag },
          { key: 'customers', label: 'Customer Spending', icon: Users },
          { key: 'popular-items', label: 'Popular Menu Items', icon: UtensilsCrossed },
          { key: 'payments', label: 'Payment Ledger', icon: CreditCard },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as ReportTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                isActive
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filters Row (no-print) */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs mb-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span>Date Range:</span>
        </div>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium"
        />
        <span className="text-xs text-slate-400">to</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 font-medium"
        />

        {activeTab === 'orders' && (
          <div className="flex items-center gap-1.5 ml-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 font-medium"
            >
              <option value="ALL">All Order Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PREPARING">Preparing</option>
              <option value="SERVED">Served</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="flex items-center gap-1.5 ml-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 font-medium"
            >
              <option value="ALL">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
        )}
      </div>

      {/* Report Tables */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden print-container">
        {loading ? (
          <div className="py-24 flex justify-center">
            <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* TAB 1: Sales Report */}
            {activeTab === 'sales' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Number of Payments</th>
                      <th className="py-3 px-4 text-right">Total Net Sales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {salesData.length > 0 ? (
                      salesData.map((row) => (
                        <tr key={row.date} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{row.date}</td>
                          <td className="py-3 px-4 text-slate-700">{row.paymentsCount} transactions</td>
                          <td className="py-3 px-4 text-right font-black text-slate-900 font-mono text-sm">
                            {formatCurrency(row.totalSales)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-12 text-center text-slate-400">
                          No sales recorded in the selected period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 2: Orders Report */}
            {activeTab === 'orders' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Table</th>
                      <th className="py-3 px-4">Items</th>
                      <th className="py-3 px-4">Subtotal</th>
                      <th className="py-3 px-4">Tax</th>
                      <th className="py-3 px-4">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {ordersData.length > 0 ? (
                      ordersData.map((row) => (
                        <tr key={row.orderId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{row.orderId}</td>
                          <td className="py-3 px-4 text-slate-700">{row.customer}</td>
                          <td className="py-3 px-4 text-slate-600">{row.table}</td>
                          <td className="py-3 px-4 text-slate-600">{row.itemsCount}</td>
                          <td className="py-3 px-4 font-mono text-slate-500">{formatCurrency(row.subtotal)}</td>
                          <td className="py-3 px-4 font-mono text-slate-500">{formatCurrency(row.tax)}</td>
                          <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                            {formatCurrency(row.total)}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400">{row.date}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          No orders found matching filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 3: Customer Spending Report */}
            {activeTab === 'customers' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Total Orders</th>
                      <th className="py-3 px-4 text-right">Lifetime Dining Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {customersData.length > 0 ? (
                      customersData.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{row.name}</td>
                          <td className="py-3 px-4 text-slate-600">{row.phone}</td>
                          <td className="py-3 px-4 text-slate-500">{row.email}</td>
                          <td className="py-3 px-4 text-slate-700">{row.ordersCount} orders</td>
                          <td className="py-3 px-4 text-right font-black text-slate-900 font-mono text-sm">
                            {formatCurrency(row.totalSpending)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-400">
                          No customer spending records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 4: Popular Items Report */}
            {activeTab === 'popular-items' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Menu Item</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Total Portions Sold</th>
                      <th className="py-3 px-4 text-right">Revenue Generated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {itemsData.length > 0 ? (
                      itemsData.map((row) => (
                        <tr key={row.name} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{row.name}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              {row.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 font-bold">{row.quantity} units</td>
                          <td className="py-3 px-4 text-right font-black text-emerald-600 font-mono text-sm">
                            {formatCurrency(row.revenue)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-slate-400">
                          No item sales records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 5: Payments Report */}
            {activeTab === 'payments' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="py-3 px-4">Payment #</th>
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {paymentsData.length > 0 ? (
                      paymentsData.map((row) => (
                        <tr key={row.paymentNumber} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{row.paymentNumber}</td>
                          <td className="py-3 px-4 text-slate-700">{row.orderNumber}</td>
                          <td className="py-3 px-4 text-slate-700">{row.customer}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 font-bold text-[10px] text-slate-800">
                              {row.method}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                            {row.transactionRef}
                          </td>
                          <td className="py-3 px-4 text-slate-400">{row.date}</td>
                          <td className="py-3 px-4 text-right font-black text-slate-900 font-mono text-sm">
                            {formatCurrency(row.amount)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400">
                          No payment transactions recorded for selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
