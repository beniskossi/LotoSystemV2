import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class LocalErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false
  };

  constructor(props: Props) {
    super(props);
  }

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Erreur de module interceptée :", error, errorInfo);
  }

  /**
   * FIX: render and setState calls now correctly identified via Component inheritance
   */
  public override render() {
    const { hasError } = this.state;
    const { children } = this.props;

    if (hasError) {
      return (
        <div className="p-6 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 rounded-xl border border-red-200 dark:border-red-800 text-center animate-fade-in">
          <p className="font-bold mb-2 text-sm">Une erreur est survenue dans ce module.</p>
          <button 
            onClick={() => this.setState({ hasError: false })} 
            className="px-4 py-1.5 bg-white dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-300 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 transition shadow-sm"
          >
            Réessayer
          </button>
        </div>
      );
    }
    return children;
  }
}
