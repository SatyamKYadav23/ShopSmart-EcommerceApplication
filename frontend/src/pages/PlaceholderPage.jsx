import React from 'react';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';

export default function PlaceholderPage({ title = 'Coming soon' }) {
  return (
    <div className="min-h-screen bg-slate-50 py-12">
      <Container>
        <Card className="max-w-xl mx-auto p-8 sm:p-12 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
            {title}
          </h1>
          <p className="text-sm text-slate-500">Coming soon</p>
        </Card>
      </Container>
    </div>
  );
}
