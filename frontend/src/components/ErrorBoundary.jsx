import React, { Component } from 'react';
import { AlertTriangle } from 'lucide-react';
import { UNSAFE_LocationContext as LocationContext, Link } from 'react-router-dom';

function GoHomeLink({ onClick, className, children }) {
  const routerLocation = React.useContext(LocationContext);
  if (routerLocation) {
    return (
      <Link to="/" onClick={onClick} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href="/" onClick={onClick} className={className}>
      {children}
    </a>
  );
}

export default class ErrorBoundary extends Component {
  static contextType = LocationContext;

  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
    this.lastLocation = null;
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env?.DEV) {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
  }

  componentDidMount() {
    this.lastLocation = this.props.location || this.context?.location;
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', this.handleRouteReset);
    }
  }

  componentWillUnmount() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('popstate', this.handleRouteReset);
    }
  }

  handleRouteReset = () => {
    if (this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  };

  componentDidUpdate(prevProps) {
    if (this.state.hasError) {
      const prevLoc = prevProps.location || this.lastLocation;
      const currLoc = this.props.location || this.context?.location;

      const locationChanged =
        prevLoc &&
        currLoc &&
        (prevLoc.pathname !== currLoc.pathname ||
          prevLoc.key !== currLoc.key ||
          prevLoc.search !== currLoc.search);

      const resetKeyChanged =
        this.props.resetKey !== undefined &&
        this.props.resetKey !== prevProps.resetKey;

      if (locationChanged || resetKeyChanged) {
        // eslint-disable-next-line react/no-did-update-set-state
        this.setState({ hasError: false, error: null });
      }
    }
    this.lastLocation = this.props.location || this.context?.location;
  }

  handleReload = () => {
    if (typeof window !== 'undefined' && window.location) {
      window.location.reload();
    }
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return typeof this.props.fallback === 'function'
          ? this.props.fallback({
              error: this.state.error,
              reset: this.handleGoHome,
            })
          : this.props.fallback;
      }

      return (
        <div
          role="alert"
          className="min-h-[360px] flex items-center justify-center p-6 text-center"
        >
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-5">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-slate-900">
                Something went wrong
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                An unexpected error occurred. You can reload the page or go back home.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 transition-colors shadow-sm cursor-pointer"
              >
                Reload page
              </button>
              <GoHomeLink
                onClick={this.handleGoHome}
                className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 transition-colors shadow-sm"
              >
                Go home
              </GoHomeLink>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
