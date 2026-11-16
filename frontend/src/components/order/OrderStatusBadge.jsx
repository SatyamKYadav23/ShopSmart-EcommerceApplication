import React from 'react';
import { Clock, Truck, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import Badge from '../ui/Badge';

const STATUS_CONFIG = {
  PLACED: {
    label: 'Placed',
    variant: 'primary',
    Icon: Clock,
  },
  SHIPPED: {
    label: 'Shipped',
    variant: 'warning',
    Icon: Truck,
  },
  DELIVERED: {
    label: 'Delivered',
    variant: 'success',
    Icon: CheckCircle2,
  },
  CANCELLED: {
    label: 'Cancelled',
    variant: 'danger',
    Icon: XCircle,
  },
};

export default function OrderStatusBadge({ status, className = '', size = 'md' }) {
  const normalizedStatus = status?.toUpperCase();
  const config = STATUS_CONFIG[normalizedStatus] || {
    label: status || 'Unknown',
    variant: 'neutral',
    Icon: AlertCircle,
  };

  const { label, variant, Icon } = config;

  return (
    <Badge
      variant={variant}
      size={size}
      className={className}
      data-testid="order-status-badge"
      aria-label={`Order status: ${label}`}
    >
      <Icon className="w-3.5 h-3.5 mr-1 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
