import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Canon ErrorBoundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let formattedDetail = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message);
      if (parsed && parsed.operationType && parsed.error) {
        formattedDetail = `Operation "${parsed.operationType}" on "${parsed.path ?? 'unknown'}" failed: ${parsed.error}`;
      }
    } catch {
      // Plain error string
    }

    return (
      <div className="min-h-screen bg-[#0A0C10] text-[#E6EDF3] flex items-center justify-center p-6">
        <div className="max-w-lg w-full border border-[#232834] bg-[#11141B] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-3 text-red-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="text-base font-semibold text-[#E6EDF3]">
              Workspace Data Error
            </h2>
          </div>
          <p className="text-sm text-[#9BA3B0] leading-relaxed font-mono break-words">
            {formattedDetail}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reload Canon
          </button>
        </div>
      </div>
    );
  }
}
