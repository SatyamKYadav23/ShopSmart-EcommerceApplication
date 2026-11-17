import React from 'react';
import Container from '../components/ui/Container';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import ProductCardSkeleton from '../components/ui/ProductCardSkeleton';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import useHomeRecommendations from '../hooks/useHomeRecommendations';
import useRefetchOnFocus from '../hooks/useRefetchOnFocus';
import Hero from '../components/home/Hero';
import CategoryTiles from '../components/home/CategoryTiles';
import GuestBanner from '../components/home/GuestBanner';
import ColdStartCard from '../components/home/ColdStartCard';
import RecommendationSection from '../components/home/RecommendationSection';
import ValueStrip from '../components/home/ValueStrip';

export default function Home() {
  useDocumentTitle('ShopSmart - Shopping that knows you');
  const { isAuthenticated } = useAuth();
  const {
    data,
    loading,
    error,
    reload,
    quietReload,
    lastLoadedAt,
    isRefreshing,
  } = useHomeRecommendations();

  // Quietly refetch recommendations on tab return or focus if stale (> 2 mins)
  useRefetchOnFocus(
    quietReload || reload,
    lastLoadedAt,
    120000,
    loading || isRefreshing
  );

  const sections = data?.sections || [];
  const hasAnyItems = sections.some(
    (sec) => Array.isArray(sec.items) && sec.items.length > 0
  );

  return (
    <div className="py-6 sm:py-8 flex-1">
      <Container className="space-y-8 sm:space-y-10">
        {/* 1. Hero */}
        <Hero />

        {/* 2. Category Tiles */}
        <CategoryTiles />

        {/* 3. GuestBanner or ColdStartCard */}
        {!isAuthenticated ? (
          <GuestBanner />
        ) : (
          !loading && data?.personalized === false && <ColdStartCard />
        )}

        {/* 4. Recommendation Sections */}
        {loading ? (
          <div
            data-testid="recommendations-loading"
            aria-busy="true"
            className="my-8 space-y-10"
          >
            {[1, 2].map((rowIndex) => (
              <div key={rowIndex} className="space-y-4">
                <div className="space-y-2">
                  <div className="h-7 w-48 bg-slate-200 rounded-lg animate-pulse" />
                  <div className="h-4 w-72 bg-slate-100 rounded-md animate-pulse" />
                </div>
                <div className="flex gap-4 overflow-x-hidden pt-1 pb-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="w-60 sm:w-64 md:w-72 shrink-0">
                      <ProductCardSkeleton />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <Card className="my-8">
            <ErrorState
              message="Failed to load recommendations. Please check your connection and try again."
              onRetry={reload}
            />
          </Card>
        ) : !hasAnyItems ? (
          <div className="my-8">
            <EmptyState
              title="Nothing to show yet"
              description="Browse our catalogue to discover exciting new products."
              action={
                <Button to="/products">Browse all products</Button>
              }
            />
          </div>
        ) : (
          sections.map((section, idx) => (
            <RecommendationSection
              key={section.key}
              section={section}
              isFirst={idx === 0}
            />
          ))
        )}

        {/* 5. Value Strip */}
        <ValueStrip />
      </Container>
    </div>
  );
}
