'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import { useToast } from '@/context/ToastContext';
import { formatCurrency, formatDate, calculateOrderTotals } from '@/lib/utils';
import {
  ClipboardList,
  Plus,
  Search,
  Filter,
  Receipt,
  X,
  PlusCircle,
  MinusCircle,
  Clock,
  CheckCircle,
  Ban,
  ChefHat,
  BellRing,
  Utensils,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';

interface OrderItem {
  id?: string;
  menuItemId: string;
  itemName: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
}

interface Order {
  id: string;
  orderNumber: string;
  status: 'PENDING' | 'PREPARING' | 'SERVED' | 'COMPLETED' | 'CANCELLED';
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  notes?: string;
  createdAt: string;
  customer?: { id: string; name: string; phone: string };
  table?: { id: string; tableNumber: string };
  user?: { id: string; name: string };
  orderItems: OrderItem[];
  payments: { id: string; status: string; amount: number; method: string }[];
}

interface TableOption {
  id: string;
  tableNumber: string;
  status: string;
}

interface CustomerOption {
  id: string;
  name: string;
  phone: string;
}

interface MenuItemOption {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  category: { name: string };
}

function OrdersContent() {
  const searchParams = useSearchParams();
  const initialAction = searchParams.get('action');
  const initialTableId = searchParams.get('tableId');
  const initialSearch = searchParams.get('search') || '';

  const { success, error: toastError } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // New Order Creation Wizard Modal
  const [wizardOpen, setWizardOpen] = useState(initialAction === 'new');
  const [tables, setTables] = useState<TableOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemOption[]>([]);
  const [taxRate, setTaxRate] = useState(5.0);

  // Wizard Form State
  const [selectedTableId, setSelectedTableId] = useState<string>(initialTableId || '');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [selectedItems, setSelectedItems] = useState<{ [menuItemId: string]: number }>({});
  const [orderNotes, setOrderNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Order Details Modal
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [statusUpdateLoading, setStatusUpdateLoading] = useState(false);

  // Cancel Confirmation Modal
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (statusFilter && statusFilter !== 'ALL') q.set('status', statusFilter);
      if (startDate) q.set('startDate', startDate);
      if (endDate) q.set('endDate', endDate);
      q.set('page', page.toString());
      q.set('limit', '12');

      const res = await fetch(`/api/orders?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setOrders(data.orders);
          setTotalPages(data.pagination.totalPages || 1);
        }
      }
    } catch {
      toastError('Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, page, toastError]);

  const loadWizardDependencies = async () => {
    try {
      const [tableRes, custRes, menuRes, settingsRes] = await Promise.all([
        fetch('/api/tables'),
        fetch('/api/customers?limit=100'),
        fetch('/api/menu?availableOnly=true'),
        fetch('/api/settings'),
      ]);

      if (tableRes.ok) {
        const tData = await tableRes.json();
        if (tData.success) setTables(tData.tables);
      }
      if (custRes.ok) {
        const cData = await custRes.json();
        if (cData.success) setCustomers(cData.customers);
      }
      if (menuRes.ok) {
        const mData = await menuRes.json();
        if (mData.success) setMenuItems(mData.items);
      }
      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        if (sData.success) setTaxRate(sData.settings.taxRate || 5.0);
      }
    } catch {
      toastError('Failed to load menu dependencies');
    }
  };

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (wizardOpen) {
      loadWizardDependencies();
    }
  }, [wizardOpen]);

  // Real-time calculation of totals for new order wizard
  const wizardTotals = useMemo(() => {
    const itemsList = Object.entries(selectedItems)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const mItem = menuItems.find((m) => m.id === id);
        return {
          quantity: qty,
          unitPrice: mItem?.price || 0,
        };
      });

    return calculateOrderTotals(itemsList, taxRate);
  }, [selectedItems, menuItems, taxRate]);

  const handleItemQtyChange = (itemId: string, delta: number) => {
    setSelectedItems((prev) => {
      const current = prev[itemId] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { [itemId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    const orderItemsPayload = Object.entries(selectedItems)
      .filter(([, qty]) => qty > 0)
      .map(([menuItemId, quantity]) => ({
        menuItemId,
        quantity,
      }));

    if (orderItemsPayload.length === 0) {
      toastError('Please add at least one menu item to the order');
      return;
    }

    setSubmittingOrder(true);

    try {
      let finalCustomerId = selectedCustomerId || null;

      // If user filled in a quick new customer form
      if (showNewCustomerForm && newCustomerName.trim() && newCustomerPhone.trim()) {
        const custRes = await fetch('/api/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: newCustomerName.trim(),
            phone: newCustomerPhone.trim(),
          }),
        });
        const custData = await custRes.json();
        if (custRes.ok && custData.success) {
          finalCustomerId = custData.customer.id;
        } else if (custData.existingCustomer) {
          finalCustomerId = custData.existingCustomer.id;
        }
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableId: selectedTableId || null,
          customerId: finalCustomerId,
          notes: orderNotes,
          items: orderItemsPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to place order');
        return;
      }

      success(`Order ${data.order.orderNumber} placed successfully!`);
      setWizardOpen(false);
      setSelectedItems({});
      setOrderNotes('');
      setSelectedTableId('');
      setSelectedCustomerId('');
      setShowNewCustomerForm(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
      loadOrders();
    } catch {
      toastError('An unexpected error occurred while placing order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    setStatusUpdateLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to update order status');
        return;
      }

      success(`Order status updated to ${newStatus}`);
      if (detailOrder && detailOrder.id === orderId) {
        setDetailOrder(data.order);
      }
      loadOrders();
    } catch {
      toastError('Error updating status');
    } finally {
      setStatusUpdateLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelConfirmOrder) return;
    try {
      const res = await fetch(`/api/orders/${cancelConfirmOrder.id}/cancel`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to cancel order');
        return;
      }

      success(`Order ${cancelConfirmOrder.orderNumber} cancelled successfully`);
      setCancelConfirmOrder(null);
      if (detailOrder && detailOrder.id === cancelConfirmOrder.id) {
        setDetailOrder(null);
      }
      loadOrders();
    } catch {
      toastError('Error cancelling order');
    }
  };

  return (
    <DashboardLayout pageTitle="Order Management">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Active Dining &amp; Takeaway Orders</h2>
          <p className="text-xs text-slate-500">
            Real-time kitchen order ticketing, status workflows, and billing records.
          </p>
        </div>

        <button
          onClick={() => setWizardOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Order</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs mb-6 flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search order #, customer, table..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-hidden focus:border-orange-500 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PREPARING">Preparing</option>
              <option value="SERVED">Served</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Date range filters */}
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2 py-1 text-slate-700"
              title="Start Date"
            />
            <span>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2 py-1 text-slate-700"
              title="End Date"
            />
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : orders.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Order #</th>
                    <th className="py-3.5 px-4 font-semibold">Customer</th>
                    <th className="py-3.5 px-4 font-semibold">Table</th>
                    <th className="py-3.5 px-4 font-semibold">Items</th>
                    <th className="py-3.5 px-4 font-semibold">Total Amount</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold">Date &amp; Time</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => {
                    const totalQty = ord.orderItems.reduce((acc, i) => acc + i.quantity, 0);
                    const isPaid = ord.payments.some((p) => p.status === 'PAID');
                    return (
                      <tr key={ord.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-900 text-sm">
                          {ord.orderNumber}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 font-medium">
                          {ord.customer?.name || 'Walk-in Guest'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            {ord.table?.tableNumber || 'Takeaway'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-medium">
                          {totalQty} item{totalQty > 1 ? 's' : ''}
                        </td>
                        <td className="py-3.5 px-4 font-black text-slate-900 text-sm">
                          {formatCurrency(ord.totalAmount)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              ord.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : ord.status === 'PREPARING'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : ord.status === 'SERVED'
                                ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                : ord.status === 'CANCELLED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-400">{formatDate(ord.createdAt)}</td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setDetailOrder(ord)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                              Details
                            </button>

                            <Link
                              href={`/billing?orderId=${ord.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors"
                              title="Generate Final Bill"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Bill</span>
                            </Link>

                            {ord.status !== 'CANCELLED' && ord.status !== 'COMPLETED' && !isPaid && (
                              <button
                                onClick={() => setCancelConfirmOrder(ord)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                                title="Cancel Order"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-16 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No matching orders</p>
            <p className="text-xs text-slate-400 mt-1">
              Start by creating a new dining order from the button above.
            </p>
          </div>
        )}
      </div>

      {/* 10-Step Order Creation Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 lg:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 lg:p-8 shadow-2xl border border-slate-100 animate-in fade-in-50 zoom-in-95 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">New Restaurant Dining Order</h3>
                <p className="text-xs text-slate-500">
                  Select dining table, guest details, and add dishes to calculate order total.
                </p>
              </div>
              <button
                onClick={() => setWizardOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="mt-5 space-y-6">
              {/* Step 1 & 2: Table and Customer Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Step 1: Select Table */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                    Step 1: Dining Table
                  </label>
                  <select
                    value={selectedTableId}
                    onChange={(e) => setSelectedTableId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-medium focus:outline-hidden focus:border-orange-500"
                  >
                    <option value="">Takeaway / Counter Delivery</option>
                    {tables.map((t) => (
                      <option
                        key={t.id}
                        value={t.id}
                        disabled={t.status === 'OCCUPIED' && t.id !== initialTableId}
                      >
                        {t.tableNumber} ({t.status === 'AVAILABLE' ? 'Available' : t.status})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Selecting a table automatically reserves and marks it Occupied.
                  </p>
                </div>

                {/* Step 2: Customer */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Step 2: Customer
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewCustomerForm(!showNewCustomerForm)}
                      className="text-[11px] font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {showNewCustomerForm ? 'Pick Existing' : '+ Register New'}
                    </button>
                  </div>

                  {showNewCustomerForm ? (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Guest Name *"
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                      <input
                        type="tel"
                        placeholder="Phone Number *"
                        value={newCustomerPhone}
                        onChange={(e) => setNewCustomerPhone(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
                      />
                    </div>
                  ) : (
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-medium focus:outline-hidden focus:border-orange-500"
                    >
                      <option value="">Walk-in Guest (No record)</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone})
                        </option>
                      ))}
                    </select>
                  )}
                  <p className="text-[10px] text-slate-400 mt-1">
                    Connect orders to customers to track lifetime patron spending.
                  </p>
                </div>
              </div>

              {/* Step 3, 4, 5: Menu Catalog Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Steps 3-5: Add Menu Items &amp; Quantities
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto p-1">
                  {menuItems.map((item) => {
                    const qty = selectedItems[item.id] || 0;
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between ${
                          qty > 0
                            ? 'bg-orange-50/70 border-orange-300 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="truncate pr-2">
                          <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                          <p className="text-[11px] text-orange-600 font-bold">
                            {formatCurrency(item.price)} &bull;{' '}
                            <span className="text-slate-400 font-normal">{item.category.name}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {qty > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleItemQtyChange(item.id, -1)}
                                className="text-slate-500 hover:text-rose-600 transition-colors"
                              >
                                <MinusCircle className="w-5 h-5" />
                              </button>
                              <span className="w-6 text-center text-xs font-bold text-slate-900">
                                {qty}
                              </span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleItemQtyChange(item.id, 1)}
                            className="text-slate-500 hover:text-emerald-600 transition-colors"
                          >
                            <PlusCircle className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 6 & 7: Order Summary & Financial Calculation */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white">
                <label className="block text-xs font-bold uppercase tracking-wider text-orange-400 mb-2">
                  Steps 6-7: Live Order Summary &amp; Bill Breakdown
                </label>

                {Object.keys(selectedItems).length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    {Object.entries(selectedItems).map(([id, qty]) => {
                      const item = menuItems.find((m) => m.id === id);
                      if (!item) return null;
                      return (
                        <div key={id} className="flex justify-between text-slate-300">
                          <span>
                            {qty}x {item.name}
                          </span>
                          <span className="font-mono">
                            {formatCurrency(qty * item.price)}
                          </span>
                        </div>
                      );
                    })}

                    <div className="pt-3 mt-3 border-t border-slate-700/80 space-y-1">
                      <div className="flex justify-between text-slate-400">
                        <span>Subtotal:</span>
                        <span className="font-mono">{formatCurrency(wizardTotals.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Tax ({wizardTotals.taxRate}%):</span>
                        <span className="font-mono">{formatCurrency(wizardTotals.taxAmount)}</span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-white pt-1">
                        <span>Final Total:</span>
                        <span className="font-mono text-orange-400 font-black">
                          {formatCurrency(wizardTotals.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    Select menu items above to preview the bill.
                  </p>
                )}
              </div>

              {/* Order Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kitchen Notes / Dietary Requests
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="e.g. Extra spicy, dressing on the side..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOrder || Object.keys(selectedItems).length === 0}
                  className="px-5 py-2.5 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingOrder ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Steps 8-10: Confirm &amp; Place Order</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Details & Status Workflow Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in-50 zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{detailOrder.orderNumber}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      detailOrder.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-orange-50 text-orange-700'
                    }`}
                  >
                    {detailOrder.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{formatDate(detailOrder.createdAt)}</p>
              </div>
              <button
                onClick={() => setDetailOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Meta */}
              <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[10px] font-semibold uppercase">Customer</span>
                  <span className="font-bold text-slate-800">
                    {detailOrder.customer?.name || 'Walk-in'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-semibold uppercase">Table</span>
                  <span className="font-bold text-slate-800">
                    {detailOrder.table?.tableNumber || 'Takeaway'}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Ordered Items
                </h4>
                <div className="divide-y divide-slate-100 text-xs">
                  {detailOrder.orderItems.map((item, idx) => (
                    <div key={idx} className="py-2 flex justify-between items-center">
                      <div>
                        <p className="font-bold text-slate-800">
                          {item.quantity}x {item.itemName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          @ {formatCurrency(item.unitPrice)} each
                        </p>
                      </div>
                      <span className="font-mono font-bold text-slate-900">
                        {formatCurrency(item.totalPrice || item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financials */}
              <div className="pt-3 border-t border-slate-100 text-xs space-y-1">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span className="font-mono">{formatCurrency(detailOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Tax ({detailOrder.taxRate}%):</span>
                  <span className="font-mono">{formatCurrency(detailOrder.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                  <span>Grand Total:</span>
                  <span className="font-mono text-orange-600 font-black">
                    {formatCurrency(detailOrder.totalAmount)}
                  </span>
                </div>
              </div>

              {/* Status Workflow Controls */}
              {detailOrder.status !== 'CANCELLED' && (
                <div className="pt-3 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-700 block mb-2">
                    Update Order Status
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {(['PENDING', 'PREPARING', 'SERVED', 'COMPLETED'] as const).map((st) => (
                      <button
                        key={st}
                        disabled={statusUpdateLoading || detailOrder.status === st}
                        onClick={() => handleUpdateStatus(detailOrder.id, st)}
                        className={`py-1.5 px-2 rounded-xl text-[10px] font-bold uppercase transition-all ${
                          detailOrder.status === st
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* View Bill Action */}
              <div className="pt-2">
                <Link
                  href={`/billing?orderId=${detailOrder.id}`}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Open Official Invoice &amp; Bill</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation */}
      {cancelConfirmOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 text-center animate-in fade-in-50 zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Ban className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Cancel Order?</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Are you sure you want to cancel order {cancelConfirmOrder.orderNumber}? This will release
              its dining table and nullify billing records.
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => setCancelConfirmOrder(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                No, Keep Order
              </button>
              <button
                onClick={handleCancelOrder}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-all"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
