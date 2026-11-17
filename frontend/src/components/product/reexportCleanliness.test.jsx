import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Deleted re-export cleanliness', () => {
  it('ensures deprecated re-export files under src/components/product are removed', () => {
    const deprecatedReviewForm = path.resolve(__dirname, 'ReviewForm.jsx');
    const deprecatedReviewList = path.resolve(__dirname, 'ReviewList.jsx');

    expect(fs.existsSync(deprecatedReviewForm)).toBe(false);
    expect(fs.existsSync(deprecatedReviewList)).toBe(false);
  });

  it('ensures canonical review components exist under src/components/product/reviews', () => {
    const canonicalReviewForm = path.resolve(__dirname, 'reviews/ReviewForm.jsx');
    const canonicalReviewList = path.resolve(__dirname, 'reviews/ReviewList.jsx');

    expect(fs.existsSync(canonicalReviewForm)).toBe(true);
    expect(fs.existsSync(canonicalReviewList)).toBe(true);
  });
});
