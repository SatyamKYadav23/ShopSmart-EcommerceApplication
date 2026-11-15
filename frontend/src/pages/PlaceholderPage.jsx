import React from 'react';
import { useParams, useLocation } from 'react-router-dom';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';

export default function PlaceholderPage({ title = 'Coming Soon', phase }) {
  const params = useParams();
  const location = useLocation();

  const hasParams = Object.keys(params).length > 0;
  const hasQuery = Boolean(location.search);

  return (
    <div className="py-12 flex-1 flex items-center justify-center">
      <Container>
        <Card className="max-w-xl mx-auto p-8 sm:p-12 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
            {title}
          </h1>
          {phase ? (
            <p className="text-sm font-medium text-indigo-600 mb-6">
              Coming in {phase}
            </p>
          ) : (
            <p className="text-sm text-slate-500 mb-6">Coming soon</p>
          )}

          <div className="bg-slate-50 rounded-xl p-4 text-left font-mono text-xs text-slate-600 border border-slate-200/80 space-y-2">
            <div>
              <span className="font-semibold text-slate-700">Route params: </span>
              {hasParams ? JSON.stringify(params) : '(none)'}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Query string: </span>
              {hasQuery ? location.search : '(none)'}
            </div>
          </div>
        </Card>
      </Container>
    </div>
  );
}
