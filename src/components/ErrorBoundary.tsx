import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing your timetable.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database sync notice: ${parsed.error}`;
        }
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F5F3EE] dark:bg-[#090A0D] text-[#171614] dark:text-[#F3F1EC]">
          <div className="max-w-md w-full surface-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-editorial text-xl font-semibold">
              Unable to complete operation
            </h2>
            <p className="text-sm text-[#63605A] dark:text-[#9C9EA8] leading-relaxed break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-4 rounded-xl bg-[#D4AF6A] hover:bg-[#C39C54] text-[#090A0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              Reload Timetable
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
