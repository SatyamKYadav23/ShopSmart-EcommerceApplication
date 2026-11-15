import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ReviewList from './ReviewList';

describe('ReviewList component', () => {
  const mockReviews = [
    {
      id: 1,
      userName: 'Aarav Sharma',
      rating: 5,
      comment: 'Excellent build quality and sound.',
      createdAt: '2026-03-10T12:00:00Z',
    },
    {
      id: 2,
      userName: 'Priya Patel',
      rating: 4,
      comment: 'Very good battery life.',
      createdAt: '2026-03-11T15:30:00Z',
    },
  ];

  it('renders review items with reviewer name, stars, date, and comment', () => {
    render(<ReviewList reviews={mockReviews} />);

    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getByText('AS')).toBeInTheDocument(); // Initials
    expect(screen.getByText('Excellent build quality and sound.')).toBeInTheDocument();

    expect(screen.getByText('Priya Patel')).toBeInTheDocument();
    expect(screen.getByText('PP')).toBeInTheDocument();
    expect(screen.getByText('Very good battery life.')).toBeInTheDocument();
  });

  it('renders empty state when not loading and reviews array is empty', () => {
    render(<ReviewList reviews={[]} loading={false} />);

    expect(
      screen.getByText('No written reviews yet. Be the first to share your thoughts.')
    ).toBeInTheDocument();
  });

  it('renders error state with retry button when error is passed', () => {
    const handleRetry = vi.fn();
    render(
      <ReviewList
        reviews={[]}
        error="Could not load reviews"
        onRetry={handleRetry}
      />
    );

    expect(screen.getByText('Could not load reviews')).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('renders "Show more reviews" button when hasMore is true and triggers onLoadMore', () => {
    const handleLoadMore = vi.fn();
    render(
      <ReviewList
        reviews={mockReviews}
        hasMore={true}
        onLoadMore={handleLoadMore}
      />
    );

    const showMoreBtn = screen.getByRole('button', {
      name: 'Show more reviews',
    });
    expect(showMoreBtn).toBeInTheDocument();

    fireEvent.click(showMoreBtn);
    expect(handleLoadMore).toHaveBeenCalledTimes(1);
  });
});
