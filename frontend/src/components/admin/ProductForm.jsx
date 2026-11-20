import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Package, AlertCircle } from 'lucide-react';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import Badge from '../ui/Badge';
import Card from '../ui/Card';
import Modal from '../ui/Modal';
import RatingStars from '../ui/RatingStars';
import { formatDate } from '../../utils/format';

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function validateProductForm(values) {
  const errors = {};

  // Name: required, max 200
  const nameStr = values.name ? String(values.name).trim() : '';
  if (!nameStr) {
    errors.name = 'Name is required';
  } else if (nameStr.length > 200) {
    errors.name = 'Name must not exceed 200 characters';
  }

  // Brand: optional, max 80
  const brandStr = values.brand ? String(values.brand).trim() : '';
  if (brandStr && brandStr.length > 80) {
    errors.brand = 'Brand must not exceed 80 characters';
  }

  // Category: required
  const categoryStr = values.categoryId ? String(values.categoryId).trim() : '';
  if (!categoryStr) {
    errors.categoryId = 'Category is required';
  }

  // Price: required, number with ₹ prefix; at least 0, at most 2 decimals, at most 8 integer digits
  const priceStr = values.price !== undefined && values.price !== null ? String(values.price).trim() : '';
  if (!priceStr) {
    errors.price = 'Price is required';
  } else {
    const numPrice = Number(priceStr);
    if (isNaN(numPrice)) {
      errors.price = 'Price must be a valid number';
    } else if (numPrice < 0) {
      errors.price = 'Price must be non-negative';
    } else {
      const parts = priceStr.split('.');
      const intPart = parts[0].replace('-', '');
      const decPart = parts[1];
      if (intPart.length > 8) {
        errors.price = 'Price can have at most 8 integer digits';
      } else if (decPart && decPart.length > 2) {
        errors.price = 'Price can have at most 2 decimal places';
      }
    }
  }

  // Stock: required whole number >= 0
  const stockStr = values.stock !== undefined && values.stock !== null ? String(values.stock).trim() : '';
  if (!stockStr) {
    errors.stock = 'Stock is required';
  } else {
    const numStock = Number(stockStr);
    if (isNaN(numStock) || stockStr.includes('.') || !Number.isInteger(numStock)) {
      errors.stock = 'Stock must be a whole number';
    } else if (numStock < 0) {
      errors.stock = 'Stock must be non-negative';
    }
  }

  // Image URL: optional, max 500, must start with http:// or https://
  const imageStr = values.imageUrl ? String(values.imageUrl).trim() : '';
  if (imageStr) {
    if (imageStr.length > 500) {
      errors.imageUrl = 'Image URL must not exceed 500 characters';
    } else if (!/^https?:\/\//i.test(imageStr)) {
      errors.imageUrl = 'Image URL must start with http:// or https://';
    }
  }

  // Description: optional, max 5000
  const descStr = values.description ? String(values.description) : '';
  if (descStr.length > 5000) {
    errors.description = 'Description must not exceed 5000 characters';
  }

  return errors;
}

const FIELD_ORDER = [
  'name',
  'brand',
  'categoryId',
  'price',
  'stock',
  'imageUrl',
  'description',
];

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export const DEFAULT_INITIAL_VALUES = {
  name: '',
  brand: '',
  categoryId: '',
  price: '',
  stock: '',
  imageUrl: '',
  description: '',
};

export default function ProductForm({
  initialValues = DEFAULT_INITIAL_VALUES,
  onSubmit,
  isEdit = false,
  saving = false,
  apiFieldErrors = {},
  serverError = null,
  categories = [],
  productMeta = null,
  onDeactivate,
  onRestore,
  deactivating = false,
  restoring = false,
}) {
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [previewError, setPreviewError] = useState(false);
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);

  const prevInitialValuesRef = useRef(initialValues);

  // Sync values if initialValues changes (e.g. after edit fetch or discard)
  useEffect(() => {
    if (prevInitialValuesRef.current !== initialValues) {
      prevInitialValuesRef.current = initialValues;
      Promise.resolve().then(() => {
        setValues(initialValues);
        setTouched({});
        setPreviewError(false);
      });
    }
  }, [initialValues]);

  // Dirty state calculation
  const isDirty = useMemo(() => {
    return (
      (values.name ?? '').trim() !== (initialValues.name ?? '').trim() ||
      (values.brand ?? '').trim() !== (initialValues.brand ?? '').trim() ||
      String(values.categoryId ?? '') !== String(initialValues.categoryId ?? '') ||
      String(values.price ?? '').trim() !== String(initialValues.price ?? '').trim() ||
      String(values.stock ?? '').trim() !== String(initialValues.stock ?? '').trim() ||
      (values.imageUrl ?? '').trim() !== (initialValues.imageUrl ?? '').trim() ||
      (values.description ?? '').trim() !== (initialValues.description ?? '').trim()
    );
  }, [values, initialValues]);

  // beforeunload warning when isDirty is true
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  // Form field errors
  const clientErrors = useMemo(() => validateProductForm(values), [values]);

  const getFieldError = (field) => {
    if (touched[field]) {
      return clientErrors[field] || apiFieldErrors[field];
    }
    return apiFieldErrors[field];
  };

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val }));
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleDiscard = () => {
    setValues(initialValues);
    setTouched({});
    setPreviewError(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Mark all touched
    const allTouched = FIELD_ORDER.reduce((acc, f) => ({ ...acc, [f]: true }), {});
    setTouched(allTouched);

    const validation = validateProductForm(values);
    if (Object.keys(validation).length > 0) {
      // Focus first invalid field
      const firstInvalid = FIELD_ORDER.find((f) => validation[f]);
      if (firstInvalid) {
        document.getElementById(`product-${firstInvalid}`)?.focus();
      }
      return;
    }

    // Format clean payload: numbers as numbers, blank brand/image/description as null
    const payload = {
      name: values.name.trim(),
      description: values.description?.trim() ? values.description.trim() : null,
      price: Number(values.price),
      brand: values.brand?.trim() ? values.brand.trim() : null,
      categoryId: Number(values.categoryId),
      stock: parseInt(values.stock, 10),
      imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
    };

    onSubmit(payload);
  };

  const descLength = values.description ? values.description.length : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Form Fields */}
      <div className={isEdit ? 'lg:col-span-2' : 'lg:col-span-3'}>
        <Card className="p-6">
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Server Error Banner */}
            {serverError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="font-medium">{serverError}</div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Product Name */}
              <div className="sm:col-span-2">
                <Input
                  id="product-name"
                  label="Product Name"
                  required
                  placeholder="e.g. Wireless Noise Cancelling Headphones"
                  value={values.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  onBlur={() => handleBlur('name')}
                  error={getFieldError('name')}
                />
              </div>

              {/* Brand */}
              <div>
                <Input
                  id="product-brand"
                  label="Brand"
                  placeholder="e.g. Sony"
                  value={values.brand}
                  onChange={(e) => handleChange('brand', e.target.value)}
                  onBlur={() => handleBlur('brand')}
                  error={getFieldError('brand')}
                />
              </div>

              {/* Category */}
              <div>
                <Select
                  id="product-categoryId"
                  label="Category"
                  required
                  value={values.categoryId}
                  onChange={(e) => handleChange('categoryId', e.target.value)}
                  onBlur={() => handleBlur('categoryId')}
                  error={getFieldError('categoryId')}
                >
                  <option value="">Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Price */}
              <div>
                <Input
                  id="product-price"
                  label="Price"
                  required
                  placeholder="0.00"
                  leftIcon={
                    <span className="font-medium text-slate-500 text-sm">₹</span>
                  }
                  value={values.price}
                  onChange={(e) => handleChange('price', e.target.value)}
                  onBlur={() => handleBlur('price')}
                  error={getFieldError('price')}
                />
              </div>

              {/* Stock */}
              <div>
                <Input
                  id="product-stock"
                  label="Stock"
                  required
                  placeholder="0"
                  type="number"
                  min="0"
                  step="1"
                  value={values.stock}
                  onChange={(e) => handleChange('stock', e.target.value)}
                  onBlur={() => handleBlur('stock')}
                  error={getFieldError('stock')}
                />
              </div>

              {/* Image URL & Live Preview */}
              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {/* Live Image Preview */}
                  <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                    {values.imageUrl && !previewError ? (
                      <img
                        src={values.imageUrl}
                        alt="Product preview"
                        onError={() => setPreviewError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="flex flex-col items-center justify-center text-slate-400 p-2 text-center"
                        aria-hidden="true"
                      >
                        <Package className="w-6 h-6" />
                        <span className="text-[10px] text-slate-400 mt-1">
                          No preview
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 w-full">
                    <Input
                      id="product-imageUrl"
                      label="Image URL"
                      placeholder="https://example.com/image.jpg"
                      value={values.imageUrl}
                      onChange={(e) => {
                        setPreviewError(false);
                        handleChange('imageUrl', e.target.value);
                      }}
                      onBlur={() => handleBlur('imageUrl')}
                      error={getFieldError('imageUrl')}
                      hint="Must start with http:// or https://"
                    />
                  </div>
                </div>
              </div>

              {/* Description & Character Counter */}
              <div className="sm:col-span-2">
                <Textarea
                  id="product-description"
                  label="Description"
                  placeholder="Add details about product features, specs, and materials..."
                  rows={4}
                  value={values.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  onBlur={() => handleBlur('description')}
                  error={getFieldError('description')}
                />
                <div className="flex justify-end mt-1 text-xs text-slate-500">
                  <span
                    className={
                      descLength > 5000 ? 'text-red-600 font-semibold' : ''
                    }
                  >
                    {descLength} / 5000 characters
                  </span>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              {isEdit ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!isDirty || saving}
                    onClick={handleDiscard}
                  >
                    Discard changes
                  </Button>
                  <Button
                    type="submit"
                    disabled={!isDirty || saving}
                    loading={saving}
                  >
                    Save changes
                  </Button>
                </>
              ) : (
                <>
                  <Button to="/admin/products" variant="secondary">
                    Cancel
                  </Button>
                  <Button type="submit" loading={saving}>
                    Create product
                  </Button>
                </>
              )}
            </div>
          </form>
        </Card>
      </div>

      {/* Side Card in Edit Mode */}
      {isEdit && productMeta && (
        <div className="lg:col-span-1 space-y-4">
          <Card className="p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
              Product Overview
            </h2>

            <dl className="space-y-3.5 text-sm">
              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Product ID</dt>
                <dd className="font-semibold text-slate-900 font-mono">
                  #{productMeta.id}
                </dd>
              </div>

              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  {productMeta.active ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="neutral">Inactive</Badge>
                  )}
                </dd>
              </div>

              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Created</dt>
                <dd className="font-medium text-slate-700">
                  {formatDate(productMeta.createdAt) || '—'}
                </dd>
              </div>

              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Page Views</dt>
                <dd className="font-medium text-slate-700">
                  {productMeta.viewCount ?? 0}
                </dd>
              </div>

              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Units Sold</dt>
                <dd className="font-semibold text-slate-900">
                  {productMeta.purchaseCount ?? 0}
                </dd>
              </div>

              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Customer Rating</dt>
                <dd className="flex items-center gap-1.5">
                  <RatingStars rating={productMeta.avgRating || 0} size="sm" />
                  <span className="text-xs text-slate-500">
                    {productMeta.avgRating || 0} ({productMeta.ratingCount || 0})
                  </span>
                </dd>
              </div>
            </dl>

            <div className="pt-4 border-t border-slate-100">
              {productMeta.active ? (
                <Button
                  variant="ghost"
                  className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={() => setShowDeactivateModal(true)}
                  disabled={deactivating}
                >
                  Deactivate product
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  className="w-full text-indigo-600 hover:text-indigo-700"
                  onClick={onRestore}
                  loading={restoring}
                  disabled={restoring}
                >
                  Restore product
                </Button>
              )}
            </div>
          </Card>

          {/* Deactivate confirmation modal on Edit page */}
          <Modal
            open={showDeactivateModal}
            onClose={() => !deactivating && setShowDeactivateModal(false)}
            title="Deactivate product"
            footer={
              <div className="flex items-center justify-end gap-3">
                <Button
                  variant="secondary"
                  disabled={deactivating}
                  onClick={() => setShowDeactivateModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={deactivating}
                  onClick={async () => {
                    await onDeactivate?.();
                    setShowDeactivateModal(false);
                  }}
                >
                  Deactivate
                </Button>
              </div>
            }
          >
            <p className="text-slate-600 text-sm">
              Deactivate {productMeta.name}? Customers will no longer see this
              product and it will disappear from recommendations. You can
              restore it later.
            </p>
          </Modal>
        </div>
      )}
    </div>
  );
}
