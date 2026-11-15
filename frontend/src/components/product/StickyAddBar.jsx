import React, { useState, useEffect } from 'react';
import PriceTag from '../ui/PriceTag';
import Button from '../ui/Button';
import cn from '../../utils/cn';

export default function StickyAddBar({
  product,
  onAddToCart,
  isAdding = false,
  disabled = false,
  buttonText = 'Add to cart',
  targetRef,
  className = '',
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const target = targetRef?.current;
    if (!target) return;

    if (typeof window.IntersectionObserver !== 'function') {
      return;
    }

    const observer = new window.IntersectionObserver(
      ([entry]) => {
        // Sticky bar appears only while the main button is scrolled out of view
        setIsVisible(!entry.isIntersecting);
      },
      { threshold: 0 }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [targetRef]);

  if (!product || !isVisible) {
    return null;
  }

  return (
    <div
      data-testid="sticky-add-bar"
      className={cn(
        'md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 p-3 px-4 z-40 shadow-lg flex items-center justify-between gap-4 transition-transform duration-200',
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-xs text-slate-500 truncate max-w-[150px] sm:max-w-[200px]">
          {product.name}
        </p>
        <PriceTag value={product.price} size="md" />
      </div>

      <Button
        onClick={onAddToCart}
        disabled={disabled}
        loading={isAdding}
        className="shrink-0"
      >
        {buttonText}
      </Button>
    </div>
  );
}
