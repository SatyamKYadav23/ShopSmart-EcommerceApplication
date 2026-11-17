import React from 'react';
import { Truck, RotateCcw, ShieldCheck } from 'lucide-react';

export default function ValueStrip() {
  const items = [
    {
      icon: Truck,
      title: 'Free delivery on orders above ₹499',
      description: 'Quick dispatch directly to your doorstep',
    },
    {
      icon: RotateCcw,
      title: 'Easy cancellation before shipping',
      description: 'One-click cancellation with instant refund',
    },
    {
      icon: ShieldCheck,
      title: 'Secure checkout',
      description: 'Encrypted payments & 100% buyer protection',
    },
  ];

  return (
    <div className="my-12 py-8 border-y border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
      {items.map((item, index) => {
        const IconComponent = item.icon;
        return (
          <div key={index} className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 shadow-2xs">
              <IconComponent className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 text-sm sm:text-base">
                {item.title}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {item.description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
