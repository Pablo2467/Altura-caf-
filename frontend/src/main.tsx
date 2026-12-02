import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { BrowserRouter } from "react-router-dom";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "./i18n";
import "./index.css";

import App from "./App";

import { ApiError } from "./services/api";

import { initializeTheme } from "./stores/themeStore";

import { useAuthStore } from "./stores/authStore";

initializeTheme();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2000,

      refetchOnWindowFocus: true,

      retry: (count, err) =>
        count < 2 &&
        !(err instanceof ApiError && err.status >= 400 && err.status < 500),
    },
  },
});

useAuthStore.subscribe((state, previousState) => {
  if (
    state.token !== previousState.token ||
    state.user?.id !== previousState.user?.id ||
    state.user?.branchId !== previousState.user?.branchId ||
    state.user?.role !== previousState.user?.role ||
    state.user?.canManageAllBranches !==
      previousState.user?.canManageAllBranches
  ) {
    queryClient.clear();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
