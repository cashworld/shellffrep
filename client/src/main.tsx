import React from 'react';
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { ErrorBoundary } from './components/ErrorBoundary';
import { pwaService } from './services/pwaService';

pwaService.init();

const rootElement = document.getElementById('root');

if (!rootElement) {
  console.error("Critical: Could not find root element to mount to");
  document.body.innerHTML = '<div style="color:red; padding: 20px;">Critical Error: Root element not found.</div>';
  throw new Error("Could not find root element to mount to");
}

console.log("Mounting Shellff App...");

try {
  const root = createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
} catch (e) {
  console.error("Failed to mount React app:", e);
  rootElement.innerHTML = `<div style="color:red; padding: 20px;">Failed to start application: ${(e as Error).message}</div>`;
}
