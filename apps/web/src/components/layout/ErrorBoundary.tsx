import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/Card";

export interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "An unexpected rendering error occurred.",
    };
  }

  override componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Render fallback UI cleanly; structured telemetry can hook in here later.
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
        <Card className="w-full max-w-md border-danger-border">
          <CardHeader>
            <div className="flex items-center gap-2.5 text-danger-ink">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <CardTitle>Something went wrong</CardTitle>
            </div>
            <CardDescription>
              The Notifyeer console encountered an unexpected error while rendering this view.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              role="alert"
              className="rounded-md border border-danger-border bg-danger-surface px-3 py-2.5 font-mono text-xs text-danger-ink break-words"
            >
              {this.state.errorMessage ?? "Unexpected error"}
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="secondary" onClick={() => window.location.reload()}>
              Reload page
            </Button>
            <Button variant="primary" onClick={this.handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try again
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }
}
