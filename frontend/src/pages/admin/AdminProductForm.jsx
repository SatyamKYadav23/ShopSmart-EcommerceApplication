import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getAdminProduct, restoreProduct } from '../../api/admin';
import { createProduct, updateProduct, deactivateProduct } from '../../api/products';
import useCategories, { resetCategoryCache } from '../../hooks/useCategories';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';

import AdminPageHeader from '../../components/admin/AdminPageHeader';
import ProductForm, { DEFAULT_INITIAL_VALUES } from '../../components/admin/ProductForm';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import { useToast } from '../../components/ui/Toast';

export default function AdminProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { categories } = useCategories();

  const isEdit = Boolean(id);
  const numericId = isEdit ? Number(id) : null;
  const isInvalidId = isEdit && (isNaN(numericId) || !Number.isInteger(numericId) || numericId <= 0);

  // Document title
  useEffect(() => {
    document.title = isEdit ? 'Admin - Edit product' : 'Admin - New product';
  }, [isEdit]);

  // Edit mode loading state
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(isEdit && !isInvalidId);
  const [fetchError, setFetchError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  // Form submission and action states
  const [saving, setSaving] = useState(false);
  const [apiFieldErrors, setApiFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const [deactivating, setDeactivating] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Fetch product in edit mode
  useEffect(() => {
    if (!isEdit || isInvalidId) {
      Promise.resolve().then(() => {
        setLoading(false);
      });
      return;
    }

    let ignore = false;
    Promise.resolve().then(() => {
      if (!ignore) {
        setLoading(true);
        setFetchError(null);
      }
    });

    getAdminProduct(numericId)
      .then((data) => {
        if (!ignore) {
          setProduct(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setFetchError(err);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isEdit, numericId, isInvalidId, reloadCount]);

  // Initial values for the form
  const initialValues = useMemo(() => {
    if (product) {
      return {
        name: product.name || '',
        brand: product.brand || '',
        categoryId: String(product.categoryId || ''),
        price: String(product.price ?? ''),
        stock: String(product.stock ?? ''),
        imageUrl: product.imageUrl || '',
        description: product.description || '',
      };
    }
    return DEFAULT_INITIAL_VALUES;
  }, [product]);

  // Submit Handler
  const handleSubmit = async (payload) => {
    setSaving(true);
    setApiFieldErrors({});
    setServerError(null);

    try {
      if (isEdit) {
        const updated = await updateProduct(numericId, payload);
        toast.success('Product saved');
        resetCategoryCache();
        setProduct((prev) => ({ ...prev, ...updated }));
      } else {
        const created = await createProduct(payload);
        toast.success('Product created');
        resetCategoryCache();
        navigate(`/admin/products/${created.id}/edit`);
      }
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      if (Object.keys(fieldErrs).length > 0) {
        setApiFieldErrors(fieldErrs);
        const firstField = ['name', 'brand', 'categoryId', 'price', 'stock', 'imageUrl', 'description'].find(
          (f) => fieldErrs[f]
        );
        if (firstField) {
          document.getElementById(`product-${firstField}`)?.focus();
        }
      } else {
        setServerError(getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  // Deactivate handler (Edit mode)
  const handleDeactivate = async () => {
    if (!numericId || deactivating) return;
    setDeactivating(true);
    try {
      await deactivateProduct(numericId);
      toast.success('Product deactivated');
      setProduct((prev) => (prev ? { ...prev, active: false } : prev));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeactivating(false);
    }
  };

  // Restore handler (Edit mode)
  const handleRestore = async () => {
    if (!numericId || restoring) return;
    setRestoring(true);
    try {
      const restored = await restoreProduct(numericId);
      toast.success('Product restored');
      setProduct((prev) => (prev ? { ...prev, ...restored, active: true } : prev));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRestoring(false);
    }
  };

  // If edit mode has invalid non-numeric ID
  if (isInvalidId) {
    return (
      <div className="space-y-6">
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to products
        </Link>
        <Card className="p-8">
          <EmptyState
            title="Product not found"
            description="The requested product ID is invalid."
            action={
              <Button to="/admin/products" variant="secondary">
                Back to products
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  // If edit mode has 404 or other fetch error
  if (fetchError) {
    const is404 = fetchError.response?.status === 404;
    return (
      <div className="space-y-6">
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to products
        </Link>
        <Card className="p-8">
          {is404 ? (
            <EmptyState
              title="Product not found"
              description="The product you are trying to edit does not exist or has been removed."
              action={
                <Button to="/admin/products" variant="secondary">
                  Back to products
                </Button>
              }
            />
          ) : (
            <ErrorState
              message={getErrorMessage(fetchError)}
              onRetry={() => setReloadCount((c) => c + 1)}
            />
          )}
        </Card>
      </div>
    );
  }

  // Loading skeleton while fetching product in edit mode
  if (loading) {
    return (
      <div className="space-y-6">
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to products
        </Link>
        <AdminPageHeader
          title="Edit product"
          description="Update product details, pricing, and stock."
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card className="p-6 space-y-6">
              <Skeleton className="h-10 w-full rounded-xl" />
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
              <Skeleton className="h-28 w-full rounded-xl" />
            </Card>
          </div>
          <div className="lg:col-span-1">
            <Card className="p-6 space-y-4">
              <Skeleton className="h-6 w-32 rounded" />
              <Skeleton className="h-4 w-full rounded" />
              <Skeleton className="h-4 w-full rounded" />
              <Skeleton className="h-4 w-3/4 rounded" />
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 mb-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to products
        </Link>
        <AdminPageHeader
          title={isEdit ? 'Edit product' : 'New product'}
          description={
            isEdit
              ? 'Update product details, pricing, inventory, and visibility.'
              : 'Add a new product to your store catalog.'
          }
        />
      </div>

      <ProductForm
        initialValues={initialValues}
        onSubmit={handleSubmit}
        isEdit={isEdit}
        saving={saving}
        apiFieldErrors={apiFieldErrors}
        serverError={serverError}
        categories={categories}
        productMeta={product}
        onDeactivate={handleDeactivate}
        onRestore={handleRestore}
        deactivating={deactivating}
        restoring={restoring}
      />
    </div>
  );
}
