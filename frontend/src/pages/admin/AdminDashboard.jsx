import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  ShoppingBag,
  Users,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import AdminPageHeader from '../../components/admin/AdminPageHeader';
import StatCard from '../../components/admin/StatCard';
import SalesChart from '../../components/admin/SalesChart';
import OrderStatusBreakdown from '../../components/admin/OrderStatusBreakdown';
import TopProductsList from '../../components/admin/TopProductsList';
import LowStockList from '../../components/admin/LowStockList';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import ErrorState from '../../components/ui/ErrorState';
import { getAdminStats } from '../../api/admin';
import { formatCurrency } from '../../utils/format';
import { getErrorMessage } from '../../utils/errors';
import cn from '../../utils/cn';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [metric, setMetric] = useState('revenue');
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    document.title = 'Admin - Dashboard';
  }, []);

  useEffect(() => {
    let active = true;

    getAdminStats()
      .then((stats) => {
        if (!active) return;
        setData(stats);
        setLastUpdated(new Date());
        setError(null);
        setLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err));
        setLoading(false);
        setRefreshing(false);
      });

    return () => {
      active = false;
    };
  }, [refreshToken]);

  const handleRefresh = () => {
    setRefreshing(true);
    setRefreshToken((prev) => prev + 1);
  };

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setRefreshToken((prev) => prev + 1);
  };

  const formattedTime = lastUpdated
    ? lastUpdated.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        description="Overview of your store performance, orders, and inventory."
        actions={
          <div className="flex items-center gap-3">
            {lastUpdated && (
              <span className="text-xs text-slate-500">
                Last updated: {formattedTime}
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              disabled={loading || refreshing}
              aria-label="Refresh dashboard data"
              className="gap-2"
            >
              <RefreshCw
                className={cn('w-4 h-4', (loading || refreshing) && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {error ? (
        <ErrorState
          title="Failed to load dashboard stats"
          message={error}
          onRetry={handleRetry}
        />
      ) : loading ? (
        <div className="space-y-8">
          {/* Skeletons for StatCards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard loading />
            <StatCard loading />
            <StatCard loading />
            <StatCard loading />
          </div>

          {/* Skeletons for Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 h-80">
              <Skeleton className="h-6 w-36 mb-4" />
              <Skeleton className="h-56 w-full" />
            </Card>
            <Card className="p-6 h-80">
              <Skeleton className="h-6 w-32 mb-4" />
              <Skeleton className="h-6 w-full mb-6" />
              <Skeleton className="h-40 w-full" />
            </Card>
          </div>

          {/* Skeletons for Lists */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 h-72">
              <Skeleton className="h-6 w-32 mb-4" />
              <Skeleton className="h-44 w-full" />
            </Card>
            <Card className="p-6 h-72">
              <Skeleton className="h-6 w-32 mb-4" />
              <Skeleton className="h-44 w-full" />
            </Card>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 4 StatCards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              label="Total Revenue"
              value={formatCurrency(data?.totalRevenue)}
              hint="Completed & active orders"
              icon={DollarSign}
              tone="success"
            />
            <StatCard
              label="Total Orders"
              value={data?.totalOrders ?? 0}
              hint="Across all order statuses"
              icon={ShoppingBag}
              tone="primary"
            />
            <StatCard
              label="Total Customers"
              value={data?.totalUsers ?? 0}
              hint="Registered accounts"
              icon={Users}
              tone="neutral"
            />
            <StatCard
              label="Low Stock Items"
              value={data?.lowStockCount ?? 0}
              hint={`at or below ${data?.lowStockThreshold ?? 5} units`}
              icon={AlertTriangle}
              tone={Number(data?.lowStockCount) > 0 ? 'warning' : 'neutral'}
            />
          </div>

          {/* SalesChart and OrderStatusBreakdown side by side from lg */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SalesChart
              data={data?.salesLast7Days || []}
              metric={metric}
              onMetricChange={setMetric}
            />
            <OrderStatusBreakdown counts={data?.ordersByStatus} />
          </div>

          {/* TopProductsList and LowStockList side by side from lg */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TopProductsList products={data?.topProducts || []} />
            <LowStockList products={data?.lowStockProducts || []} />
          </div>
        </div>
      )}
    </div>
  );
}
