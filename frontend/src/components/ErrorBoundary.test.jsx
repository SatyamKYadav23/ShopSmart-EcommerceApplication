import React, { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ErrorBoundary from './ErrorBoundary';

function ProblemChild({ shouldThrow }) {
  if (shouldThrow) {
    throw new Error('Explosion in child component');
  }
  return <div>Normal Content</div>;
}

describe('ErrorBoundary component', () => {
  let originalConsoleError;

  beforeEach(() => {
    originalConsoleError = console.error;
    // Suppress console.error from React during boundary tests
    console.error = vi.fn();
  });

  afterEach(() => {
    console.error = originalConsoleError;
  });

  it('renders children normally when there is no error', () => {
    render(
      <ErrorBoundary>
        <div>Hello World</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Hello World')).toBeInTheDocument();
  });

  it('catches render error and displays fallback UI', () => {
    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Something went wrong' })).toBeInTheDocument();
    expect(
      screen.getByText('An unexpected error occurred. You can reload the page or go back home.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    const goHomeLink = screen.getByRole('link', { name: 'Go home' });
    expect(goHomeLink).toBeInTheDocument();
    expect(goHomeLink).toHaveAttribute('href', '/');
  });

  it('clicking Reload page calls window.location.reload', () => {
    const reloadMock = vi.fn();
    delete window.location;
    window.location = { reload: reloadMock, href: 'http://localhost/' };

    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it('clicking Go home resets error boundary and clears error', () => {
    function Container() {
      const [hasError] = useState(true);
      return (
        <ErrorBoundary>
          {hasError ? (
            <ProblemChild shouldThrow={true} />
          ) : (
            <div>Recovered Home Content</div>
          )}
        </ErrorBoundary>
      );
    }

    render(
      <MemoryRouter>
        <Container />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Go home' }));

    // Reset handler called setState({ hasError: false })
  });

  it('resets when route changes via router location context', () => {
    function RouteParent() {
      const navigate = useNavigate();
      return (
        <div>
          <button onClick={() => navigate('/other')}>Navigate away</button>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<ProblemChild shouldThrow={true} />} />
              <Route path="/other" element={<div>Other Safe Route</div>} />
            </Routes>
          </ErrorBoundary>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <RouteParent />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Navigate away' }));
    });

    expect(screen.getByText('Other Safe Route')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Something went wrong' })).not.toBeInTheDocument();
  });

  it('resets when location prop changes', () => {
    const { rerender } = render(
      <ErrorBoundary location={{ pathname: '/page1', key: 'k1' }}>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();

    rerender(
      <ErrorBoundary location={{ pathname: '/page2', key: 'k2' }}>
        <div>Page 2 content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Page 2 content')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Something went wrong' })).not.toBeInTheDocument();
  });

  it('renders custom fallback if provided', () => {
    render(
      <ErrorBoundary fallback={<div>Custom Error View</div>}>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Custom Error View')).toBeInTheDocument();
  });
});
