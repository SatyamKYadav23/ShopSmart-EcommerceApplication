import React from 'react';
import { Sparkles } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';

export default function ColdStartCard() {
  return (
    <Card className="my-8 p-6 sm:p-8 bg-gradient-to-r from-indigo-50/70 via-violet-50/70 to-purple-50/70 border-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
      <div className="flex items-start gap-4">
        <div className="p-3 rounded-2xl bg-indigo-100 text-indigo-600 shrink-0 mt-0.5 sm:mt-0">
          <Sparkles className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Your personal picks are on the way
          </h2>
          <p className="text-sm text-slate-600 max-w-xl">
            Browse a few products and add things you like to your wishlist or cart. We will tailor this page to you.
          </p>
        </div>
      </div>

      <Button to="/products" className="shrink-0 w-full sm:w-auto">
        Start browsing
      </Button>
    </Card>
  );
}
