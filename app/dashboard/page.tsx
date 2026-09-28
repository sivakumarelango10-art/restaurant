'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  DollarSign,
  TrendingUp,
  ShoppingBag,
  Clock,
  CheckCircle,
  Users,
  Grid,
  AlertCircle,
  RefreshCw,
  ArrowUpRight,
  Receipt,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface DashboardStats {
  totalRevenue: number;
  todayRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  servedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalCustomers: number;
  availableTables: number;
  occupiedTables: number;
  reservedTables: number;
  currency: string;
}

interface RecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  tableNumber: string;
  totalAmount: number;
  status: string;
  itemCount: number;
  isPaid: boolean;
  createdAt: string;
}

interface ChartData {
  salesChart: { date: string; revenue: number }[];
  orderStatusDistribution: { name: string; value: number; color: string }[];
  tableStatusDistribution: { name: string; value: number; color: string }[];
  popularItems: { name: string; quantity: number; revenue: number }[];
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d'>('7d');
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      setRefreshing(true);
      const [summaryRes, chartsRes] = await Promise.all([
        fetch('/api/dashboard/summary'),
        fetch(`/api/dashboard/charts?range=${dateRange}`),
      ]);

      if (summaryRes.ok) {
        const sData = await summaryRes.json();
        if (sData.success) {
          setStats(sData.stats);
          setRecentOrders(sData.recentOrders || []);
        }
      }

      if (chartsRes.ok) {
        const cData = await chartsRes.json();
        if (cData.success) {
          setCharts(cData);
        }
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const currency = stats?.currency || '$';

  return (
    <DashboardLayout pageTitle="Operations Dashboard">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Live Restaurant Overview
          </h2>
          <p className="text-xs text-slate-500">
            Real-time analytics, table utilization, and active orders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
            <button
              onClick={() => setDateRange('7d')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                dateRange === '7d'
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setDateRange('30d')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                dateRange === '30d'
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 30 Days
            </button>
          </div>

          <button
            onClick={() => fetchDashboardData()}
            disabled={refreshing}
            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors shadow-2xs"
            title="Refresh statistics"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-orange-500' : ''}`} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-96 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium text-slate-500">Calculating real-time statistics...</p>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Stat Cards Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {/* Card 1: Total Revenue */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Revenue
                </span>
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {formatCurrency(stats?.totalRevenue, currency)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-500" />
                All confirmed payments
              </p>
            </div>

            {/* Card 2: Today's Revenue */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Today&apos;s Revenue
                </span>
                <div className="p-2 rounded-xl bg-orange-50 text-orange-600">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {formatCurrency(stats?.todayRevenue, currency)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Processed today</p>
            </div>

            {/* Card 3: Total Orders */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Orders
                </span>
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {stats?.totalOrders || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {stats?.completedOrders || 0} completed
              </p>
            </div>

            {/* Card 4: Pending / Active Orders */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Pending Orders
                </span>
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {stats?.pendingOrders || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {(stats?.preparingOrders || 0) + (stats?.servedOrders || 0)} in kitchen/service
              </p>
            </div>

            {/* Card 5: Customers */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Customers
                </span>
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {stats?.totalCustomers || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Registered patrons</p>
            </div>

            {/* Card 6: Available Tables */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Available Tables
                </span>
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <Grid className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-600">
                {stats?.availableTables || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Ready for seating</p>
            </div>

            {/* Card 7: Occupied Tables */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Occupied Tables
                </span>
                <div className="p-2 rounded-xl bg-orange-50 text-orange-600">
                  <Grid className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-orange-600">
                {stats?.occupiedTables || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Guests currently dining</p>
            </div>

            {/* Card 8: Reserved Tables */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Reserved Tables
                </span>
                <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
                  <Grid className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-purple-600">
                {stats?.reservedTables || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Held reservations</p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            {/* Sales Trend Chart (Takes 2 columns) */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Revenue Trend</h3>
                  <p className="text-xs text-slate-400">Paid order receipts over time</p>
                </div>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Real Database Payments
                </span>
              </div>

              <div className="h-64 w-full">
                {charts && charts.salesChart.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts.salesChart}>
                      <defs>
                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f97316" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#f97316" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis
                        stroke="#94a3b8"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `${currency}${v}`}
                      />
                      <Tooltip
                        formatter={(val: number) => [formatCurrency(val, currency), 'Revenue']}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderRadius: '12px',
                          border: 'none',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#f97316"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#salesGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No sales data recorded in this period
                  </div>
                )}
              </div>
            </div>

            {/* Order Status Distribution Donut Chart */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Order Pipeline Status</h3>
                <p className="text-xs text-slate-400 mb-4">Current order workflow lifecycle</p>

                <div className="h-44 w-full flex items-center justify-center">
                  {charts && charts.orderStatusDistribution.some((s) => s.value > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={charts.orderStatusDistribution}
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {charts.orderStatusDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderRadius: '10px',
                            color: '#fff',
                            fontSize: '11px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-xs text-slate-400">No active orders yet</div>
                  )}
                </div>
              </div>

              {/* Legend */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-3 border-t border-slate-100">
                {charts?.orderStatusDistribution.map((item) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-[11px] text-slate-600 font-medium">
                      {item.name}: <strong className="text-slate-900">{item.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Lower Grid: Popular Items & Recent Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Selling Menu Items */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900">Popular Menu Items</h3>
                <Link
                  href="/menu"
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                >
                  View All <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {charts && charts.popularItems.length > 0 ? (
                <div className="space-y-3">
                  {charts.popularItems.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-600 font-bold text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{item.name}</p>
                          <p className="text-[11px] text-slate-400">{item.quantity} portions ordered</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-900">
                          {formatCurrency(item.revenue, currency)}
                        </p>
                        <p className="text-[10px] text-emerald-600 font-semibold">Total Revenue</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No order item records recorded yet.
                </div>
              )}
            </div>

            {/* Recent Orders Table (Takes 2 columns) */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Customer Orders</h3>
                  <p className="text-xs text-slate-400">Latest active and completed orders</p>
                </div>
                <Link
                  href="/orders"
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                >
                  Manage Orders <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {recentOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider">
                        <th className="pb-2 font-semibold">Order</th>
                        <th className="pb-2 font-semibold">Customer</th>
                        <th className="pb-2 font-semibold">Table</th>
                        <th className="pb-2 font-semibold">Date</th>
                        <th className="pb-2 font-semibold">Total</th>
                        <th className="pb-2 font-semibold">Status</th>
                        <th className="pb-2 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 font-bold text-slate-900">{ord.orderNumber}</td>
                          <td className="py-3 text-slate-700">{ord.customerName}</td>
                          <td className="py-3 text-slate-600">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 font-medium">
                              {ord.tableNumber}
                            </span>
                          </td>
                          <td className="py-3 text-slate-400">{formatDate(ord.createdAt)}</td>
                          <td className="py-3 font-bold text-slate-900">
                            {formatCurrency(ord.totalAmount, currency)}
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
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
                          <td className="py-3 text-right">
                            <Link
                              href={`/billing?orderId=${ord.id}`}
                              className="inline-flex items-center gap-1 p-1 px-2 rounded-lg bg-slate-100 hover:bg-orange-50 hover:text-orange-600 text-slate-600 transition-colors font-semibold text-[11px]"
                              title="View & Print Bill"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>Bill</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No orders have been placed yet.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
