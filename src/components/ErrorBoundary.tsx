import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-slate-200 bg-[#F2F6FF] p-8 text-center">
            <p className="text-xs tracking-[0.2em] uppercase text-[#2454D6] font-semibold mb-3">
              NAHID FASHION DESIGNER
            </p>
            <h1 className="font-serif text-2xl text-[#14294F] font-semibold mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              We could not complete that request cleanly. Please reload the page or return to the storefront.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-6 py-2.5 bg-[#2454D6] text-white text-sm font-medium hover:bg-[#1B42B0] transition-colors"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
