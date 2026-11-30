import { AnimatePresence } from "framer-motion";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Navbar } from "./components/layout/Navbar";
import { ToastProvider } from "./context/ToastContext";
import { Web3Provider } from "./context/Web3Context";
import { ActivityPage } from "./pages/ActivityPage";
import { AdminDashboard } from "./pages/AdminDashboard";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { GuidePage } from "./pages/GuidePage";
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
        <Route path="/guide" element={<GuidePage />} />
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
          <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1">
              <AnimatedRoutes />
            </main>
            <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
              VoltVault · Nền tảng Cho thuê &amp; Ký gửi Thiết bị Công nghệ Web3 · ERC-721 / ERC-4907 / Escrow / Chainlink Oracle / AMM DEX
            </footer>
          </div>
        </Web3Provider>
      </ToastProvider>
    </BrowserRouter>
  );
}
