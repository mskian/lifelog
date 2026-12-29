import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { ToastHost } from "./components/Toast";
import { client } from "./lib/api";
import { App } from "./pages/AuthGate";
import "./styles/app.css";

class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="splash-shell">
        <div className="surface-card splash-card">
          <h2>Unable to display this page</h2>
          <p className="muted-copy">
            An unexpected rendering issue interrupted the view.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => location.reload()}
          >
            Reload LifeLog
          </button>
        </div>
      </main>
    ) : (
      this.props.children
    );
  }
}

createRoot(document.getElementById("root")!, {
  onCaughtError: () => {},
  onRecoverableError: () => {},
}).render(
  <QueryClientProvider client={client}>
    <ToastHost />
    <div className="app-viewport">
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </div>
  </QueryClientProvider>,
);
