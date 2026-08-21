import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";

// Lazy-load every route so only the landing page bundle loads on first visit.
const Landing       = lazy(() => import("./pages/Landing"));
const Dashboard     = lazy(() => import("./pages/Dashboard"));
const EmailDetector = lazy(() => import("./pages/EmailDetector"));
const DatasetManager = lazy(() => import("./pages/DatasetManager"));
const ModelTraining = lazy(() => import("./pages/ModelTraining"));
const History       = lazy(() => import("./pages/History"));
const Analytics     = lazy(() => import("./pages/Analytics"));
const Profile       = lazy(() => import("./pages/Profile"));
const NotFound      = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/detector" element={<EmailDetector />} />
              <Route path="/datasets" element={<DatasetManager />} />
              <Route path="/training" element={<ModelTraining />} />
              <Route path="/history" element={<History />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
