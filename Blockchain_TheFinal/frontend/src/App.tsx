import { AnimatePresence } from "framer-motion";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AmbientBackground } from "./components/layout/AmbientBackground";
import { Navbar } from "./components/layout/Navbar";
import { ToastProvider } from "./context/ToastContext";
import { Web3Provider } from "./context/Web3Context";
import { ActivityPage } from "./pages/ActivityPage";
import { AdminDashboard } from "./pages/AdminDashboard";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { HomePage } from "./pages/HomePage";
import { InspectorDashboard } from "./pages/InspectorDashboard";
import { LessorDashboard } from "./pages/LessorDashboard";
import { MarketplacePage } from "./pages/MarketplacePage";
import { RenterDashboard } from "./pages/RenterDashboard";
import { SwapFaucetPage } from "./pages/SwapFaucetPage";

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<HomePage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/device/:tokenId" element={<DeviceDetailPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/swap" element={<SwapFaucetPage />} />
        <Route path="/renter" element={<RenterDashboard />} />
        <Route path="/lessor" element={<LessorDashboard />} />
        <Route path="/inspector" element={<InspectorDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Web3Provider>
          <div className="relative min-h-screen flex flex-col">
            <AmbientBackground />
            <Navbar />
            <main className="flex-1">
              <AnimatedRoutes />
            </main>
            <footer className="border-t border-slate-200/70 bg-white/70 backdrop-blur-md py-6 text-center text-xs text-slate-400">
              © 2026 VoltVault.
            </footer>
          </div>
        </Web3Provider>
      </ToastProvider>
    </BrowserRouter>
  );
}
