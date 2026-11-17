import React from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';

export default function GuestBanner() {
  return (
    <Card className="my-8 p-6 sm:p-8 bg-gradient-to-r from-indigo-50/80 via-purple-50/60 to-pink-50/80 border-indigo-100 flex flex-col sm:flex-row items-center justify-between gap-6">
      <div className="space-y-1 text-center sm:text-left">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Sign in for picks made for you
        </h2>
        <p className="text-sm text-slate-600">
          ShopSmart learns what you like as you browse.
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
        <Button
          to="/login"
          variant="secondary"
          className="flex-1 sm:flex-initial"
        >
          Log in
        </Button>
        <Button
          to="/register"
          className="flex-1 sm:flex-initial"
        >
          Create account
        </Button>
      </div>
    </Card>
  );
}
