import { Component, type ReactNode } from "react";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  error?: Error;
  stack?: string;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    this.setState({
      stack: error.stack
    });
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-6 text-zinc-100">
        <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-lg">
          <h1 className="text-2xl font-semibold">Algo deu errado ao carregar a tela</h1>
          <p className="mt-2 text-sm text-zinc-300">
            Verifique o console do navegador para detalhes. Você pode tentar recarregar a pagina.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <button
              className="rounded-md bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-900"
              onClick={() => window.location.reload()}
              type="button"
            >
              Recarregar
            </button>
          </div>
          <details className="mt-4 text-xs text-zinc-300">
            <summary className="cursor-pointer">Detalhes do erro</summary>
            <pre className="mt-2 whitespace-pre-wrap break-words rounded-md bg-zinc-950/60 p-3">
              {this.state.error?.message}
              {"\n"}
              {this.state.stack}
            </pre>
          </details>
        </div>
      </div>
    );
  }
}
