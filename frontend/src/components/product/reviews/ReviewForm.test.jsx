import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ReviewForm from './ReviewForm';

describe('ReviewForm component', () => {
  it('disables the submit button until a rating is chosen', () => {
    render(<ReviewForm onSubmit={vi.fn()} />);

    const submitBtn = screen.getByRole('button', { name: 'Submit review' });
    expect(submitBtn).toBeDisabled();

    // Select 4 stars
    const star4 = screen.getByRole('radio', { name: '4 out of 5 stars' });
    fireEvent.click(star4);

    expect(submitBtn).toBeEnabled();
  });

  it('updates the live character counter as comment text changes', () => {
    render(<ReviewForm onSubmit={vi.fn()} />);

    expect(screen.getByText('0 / 1000')).toBeInTheDocument();

    const textarea = screen.getByLabelText('Your review');
    fireEvent.change(textarea, { target: { value: 'Awesome earbuds!' } });

    expect(screen.getByText('16 / 1000')).toBeInTheDocument();
  });

  it('displays field errors from the API or validation', () => {
    render(
      <ReviewForm
        onSubmit={vi.fn()}
        fieldErrors={{
          rating: 'Rating is required',
          comment: 'Comment is too short',
        }}
      />
    );

    expect(screen.getByText('Rating is required')).toBeInTheDocument();
    expect(screen.getByText('Comment is too short')).toBeInTheDocument();
  });

  it('supports edit mode with initial values and a working Cancel button', () => {
    const handleCancel = vi.fn();
    render(
      <ReviewForm
        isEditing
        initialRating={5}
        initialComment="Initial review comment"
        onCancel={handleCancel}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText('Edit your review')).toBeInTheDocument();
    expect(screen.getByLabelText('Your review')).toHaveValue(
      'Initial review comment'
    );
    expect(screen.getByRole('button', { name: 'Update review' })).toBeEnabled();

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    expect(cancelBtn).toBeInTheDocument();
    fireEvent.click(cancelBtn);
    expect(handleCancel).toHaveBeenCalledTimes(1);
  });

  it('submits rating and trimmed comment when form is submitted', async () => {
    const handleSubmit = vi.fn().mockResolvedValue({});
    render(<ReviewForm onSubmit={handleSubmit} />);

    // Click 5 stars
    fireEvent.click(screen.getByRole('radio', { name: '5 out of 5 stars' }));

    // Type comment
    fireEvent.change(screen.getByLabelText('Your review'), {
      target: { value: '  Really loved this product!  ' },
    });

    // Click submit
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith({
        rating: 5,
        comment: 'Really loved this product!',
      });
    });
  });
});
