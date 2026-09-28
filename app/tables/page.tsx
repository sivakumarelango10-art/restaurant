'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatCurrency } from '@/lib/utils';
import {
  Grid,
  Plus,
  Search,
  Filter,
  Users,
  Edit2,
  Trash2,
  X,
  PlusCircle,
  Receipt,
  AlertCircle,
} from 'lucide-react';

interface ActiveOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  customer?: { name: string; phone: string };
  orderItems: { itemName: string; quantity: number }[];
}

interface DiningTable {
  id: string;
  tableNumber: string;
  capacity: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
  orders: ActiveOrder[];
}

export default function TablesPage() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [formData, setFormData] = useState({
    tableNumber: '',
    capacity: '4',
    status: 'AVAILABLE' as 'AVAILABLE' | 'OCCUPIED' | 'RESERVED',
  });
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<DiningTable | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const loadTables = useCallback(async () => {
    try {
      setLoading(true);
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (statusFilter && statusFilter !== 'ALL') q.set('status', statusFilter);

      const res = await fetch(`/api/tables?${q.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setTables(data.tables);
        }
      }
    } catch {
      toastError('Failed to load tables');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toastError]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const handleOpenAdd = () => {
    setEditingTable(null);
    setFormData({ tableNumber: `Table ${tables.length + 1}`, capacity: '4', status: 'AVAILABLE' });
    setModalOpen(true);
  };

  const handleOpenEdit = (table: DiningTable) => {
    setEditingTable(table);
    setFormData({
      tableNumber: table.tableNumber,
      capacity: table.capacity.toString(),
      status: table.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const capNum = parseInt(formData.capacity, 10);
      if (isNaN(capNum) || capNum < 1) {
        toastError('Capacity must be at least 1 person');
        setSubmitting(false);
        return;
      }

      const payload = {
        tableNumber: formData.tableNumber.trim(),
        capacity: capNum,
        status: formData.status,
      };

      const url = editingTable ? `/api/tables/${editingTable.id}` : '/api/tables';
      const method = editingTable ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to save table');
        return;
      }

      success(editingTable ? 'Table updated' : 'Table created');
      setModalOpen(false);
      loadTables();
    } catch {
      toastError('Error saving dining table');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (table: DiningTable, newStatus: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED') => {
    try {
      const res = await fetch(`/api/tables/${table.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNumber: table.tableNumber,
          capacity: table.capacity,
          status: newStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to update table status');
        return;
      }

      setTables((prev) =>
        prev.map((t) => (t.id === table.id ? { ...t, status: newStatus } : t))
      );
      success(`${table.tableNumber} is now marked ${newStatus}`);
    } catch {
      toastError('Error updating status');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await fetch(`/api/tables/${deleteConfirm.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toastError(data.error || 'Failed to delete table');
        return;
      }

      success('Table deleted successfully');
      setDeleteConfirm(null);
      loadTables();
    } catch {
      toastError('Error deleting table');
    }
  };

  return (
    <DashboardLayout pageTitle="Dining Tables">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Floor Plan & Seating</h2>
          <p className="text-xs text-slate-500">
            Real-time table status tracking, active orders, and guest seating.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-md transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Dining Table</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs mb-6 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search table number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-hidden focus:border-orange-500 font-medium"
          >
            <option value="ALL">All Table Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="RESERVED">Reserved</option>
          </select>
        </div>
      </div>

      {/* Visual Table Grid */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tables.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {tables.map((table) => {
            const activeOrder = table.orders && table.orders.length > 0 ? table.orders[0] : null;
            return (
              <div
                key={table.id}
                className={`bg-white rounded-2xl border transition-all p-5 flex flex-col justify-between shadow-xs hover:shadow-md ${
                  table.status === 'AVAILABLE'
                    ? 'border-emerald-200/80 hover:border-emerald-400'
                    : table.status === 'OCCUPIED'
                    ? 'border-orange-200/80 hover:border-orange-400'
                    : 'border-purple-200/80 hover:border-purple-400'
                }`}
              >
                <div>
                  {/* Top card row */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full animate-pulse ${
                          table.status === 'AVAILABLE'
                            ? 'bg-emerald-500'
                            : table.status === 'OCCUPIED'
                            ? 'bg-orange-500'
                            : 'bg-purple-500'
                        }`}
                      />
                      <h3 className="font-bold text-slate-900 text-base">{table.tableNumber}</h3>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="flex items-center gap-1 text-[11px] text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                        <Users className="w-3 h-3 text-slate-400" />
                        {table.capacity} Seats
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => handleOpenEdit(table)}
                            className="p-1 text-slate-400 hover:text-orange-600 rounded-md transition-colors"
                            title="Edit Table"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(table)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                            title="Delete Table"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Status badge */}
                  <div className="mb-4">
                    <span
                      className={`inline-block text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full ${
                        table.status === 'AVAILABLE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : table.status === 'OCCUPIED'
                          ? 'bg-orange-50 text-orange-700 border border-orange-200'
                          : 'bg-purple-50 text-purple-700 border border-purple-200'
                      }`}
                    >
                      {table.status}
                    </span>
                  </div>

                  {/* Active Order Info Box */}
                  {activeOrder ? (
                    <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-100 mb-4">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900 mb-1">
                        <span>{activeOrder.orderNumber}</span>
                        <span className="text-orange-600">
                          {formatCurrency(activeOrder.totalAmount)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 font-medium truncate">
                        {activeOrder.customer?.name || 'Walk-in Guest'}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {activeOrder.orderItems.length} items ordered &bull; {activeOrder.status}
                      </p>
                    </div>
                  ) : (
                    <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-100 rounded-xl mb-4">
                      No active orders on this table
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                  {table.status === 'AVAILABLE' ? (
                    <Link
                      href={`/orders?action=new&tableId=${table.id}`}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Seat &amp; Order</span>
                    </Link>
                  ) : activeOrder ? (
                    <Link
                      href={`/billing?orderId=${activeOrder.id}`}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>View Current Bill</span>
                    </Link>
                  ) : null}

                  {/* Quick status dropdown */}
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-medium">Quick Status:</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleQuickStatusChange(table, 'AVAILABLE')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          table.status === 'AVAILABLE'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-emerald-100'
                        }`}
                      >
                        Free
                      </button>
                      <button
                        onClick={() => handleQuickStatusChange(table, 'OCCUPIED')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          table.status === 'OCCUPIED'
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-orange-100'
                        }`}
                      >
                        Occ
                      </button>
                      <button
                        onClick={() => handleQuickStatusChange(table, 'RESERVED')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          table.status === 'RESERVED'
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-purple-100'
                        }`}
                      >
                        Res
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
          <Grid className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No dining tables found</p>
          <p className="text-xs text-slate-400 mt-1">
            Add tables with their capacity to manage floor reservations.
          </p>
        </div>
      )}

      {/* Add / Edit Table Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingTable ? 'Edit Table' : 'Add Dining Table'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Table Number / Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.tableNumber}
                  onChange={(e) => setFormData({ ...formData, tableNumber: e.target.value })}
                  placeholder="e.g. Table 7 or Patio 2"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Seating Capacity (Guests) *
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as 'AVAILABLE' | 'OCCUPIED' | 'RESERVED',
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:border-orange-500"
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="OCCUPIED">Occupied</option>
                  <option value="RESERVED">Reserved</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-xl shadow-xs transition-all disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingTable ? 'Save Changes' : 'Create Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Table Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 text-center animate-in fade-in-50 zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete Dining Table?</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Are you sure you want to delete &quot;{deleteConfirm.tableNumber}&quot;? Tables with active
              orders cannot be deleted.
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-all"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
