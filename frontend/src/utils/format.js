export function formatCurrency(value) {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '₹0';
  }
  const num = Number(value);
  const isWhole = num % 1 === 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(num);
  return `₹${formatted}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  const datePart = formatDate(iso);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date).toLowerCase();
  return `${datePart}, ${timePart}`;
}

export function truncate(text, n) {
  if (!text) return '';
  const str = String(text);
  if (str.length <= n) return str;
  return str.slice(0, n) + '...';
}

export function pluralize(n, singular, plural = singular + 's') {
  const count = Number(n) || 0;
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`;
}

export function initials(name) {
  if (!name || typeof name !== 'string' || !name.trim()) {
    return '?';
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export function paymentLabel(method) {
  if (method === 'COD') return 'Cash on Delivery';
  if (method === 'DUMMY_CARD') return 'Card (demo)';
  return method;
}

