import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package } from 'lucide-react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useFetch from '../hooks/useFetch';
import { getOrders } from '../api/orders';
import { getErrorMessage } from '../utils/errors';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import Button from '../components/ui/Button';
import Pagination from '../components/ui/Pagination';
import OrderCard from '../components/order/OrderCard';

const PAGE_SIZE = 10;

export default function Orders() {
  useDocumentTitle('Your orders');
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const apiPage = page - 1;

  const { data, loading, error, reload } = useFetch(
    () => getOrders(apiPage, PAGE_SIZE),
    [apiPage]
  );

  const handlePageChange = (newApiPage) => {
    setSearchParams({ page: String(newApiPage + 1) });
  };

  const orders = data?.content || [];
  const totalPages = data?.totalPages || 0;

  return (
    <Container className="py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Your orders
        </h1>
        {data?.totalElements > 0 && (
          <p className="text-sm text-slate-500 font-medium">
            {data.totalElements} {data.totalElements === 1 ? 'order' : 'orders'} placed
          </p>
        )}
      </div>

      {loading && (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <Card
              key={n}
              className="p-5 sm:p-6 rounded-2xl border border-slate-100 space-y-4"
            >
              <div className="flex justify-between items-center">
                <div className="space-y-2">
                  <Skeleton className="h-6 w-32 rounded" />
                  <Skeleton className="h-4 w-44 rounded" />
                </div>
                <div className="space-y-2 text-right">
                  <Skeleton className="h-4 w-16 rounded ml-auto" />
                  <Skeleton className="h-6 w-24 rounded ml-auto" />
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <Skeleton className="h-4 w-24 rounded" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="py-12">
          <ErrorState message={getErrorMessage(error)} onRetry={reload} />
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="py-12">
          <EmptyState
            icon={<Package className="w-7 h-7 text-indigo-600" aria-hidden="true" />}
            title="No orders yet"
            description="Looks like you haven't placed any orders yet. Explore our products to get started."
            action={
              <Button to="/products" variant="primary">
                Start shopping
              </Button>
            }
          />
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-6">
          <div className="space-y-4">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>

          <Pagination
            page={data?.page ?? apiPage}
            totalPages={totalPages}
            onChange={handlePageChange}
          />
        </div>
      )}
    </Container>
  );
}
