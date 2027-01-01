import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import SearchOverlay from "./components/SearchOverlay";
import { InstallBanner } from "./components/InstallApp";
import ProtectedRoute from "./components/ProtectedRoute";
import HomePage from "./pages/LuxeHomePage";
import MoviesPage from "./pages/MoviesPage";
import SeriesPage from "./pages/SeriesPage";
import SportsPage from "./pages/SportsPage";
import LiveTVPage from "./pages/LiveTVPage";
import ExclusiveBroadcastPage from "./pages/ExclusiveBroadcastPage";
import WatchPage from "./pages/WatchPage";
import DetailPage from "./pages/DetailPage";
import PlansPage from "./pages/PlansPage";
import AuthPage from "./pages/AuthPage";
import AdminPage from "./pages/AdminPage";
import WatchlistPage from "./pages/WatchlistPage";
import AccountPage from "./pages/AccountPage";
import LegalPage from "./pages/LegalPage";
import SupportPage from "./pages/SupportPage";
import GetAppPage from "./pages/GetAppPage";
import NotFoundPage from "./pages/NotFoundPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="flex min-h-screen flex-col bg-midnight">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/movies" element={<MoviesPage />} />
              <Route path="/series" element={<SeriesPage />} />
              <Route path="/sports" element={<SportsPage />} />
              <Route path="/live-tv" element={<LiveTVPage />} />
              <Route path="/live-tv/exclusive" element={<ExclusiveBroadcastPage />} />
              <Route path="/watch/:kind/:id" element={<WatchPage />} />
              <Route path="/movie/:id" element={<DetailPage />} />
              <Route path="/series/:id" element={<DetailPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/watchlist" element={<ProtectedRoute><WatchlistPage /></ProtectedRoute>} />
              <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute roles={["SUPER_ADMIN", "CONTENT_MANAGER", "MODERATOR", "CUSTOMER_SUPPORT"]}><AdminPage /></ProtectedRoute>} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/app" element={<GetAppPage />} />
              <Route path="/legal/:slug" element={<LegalPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <Footer />
          <SearchOverlay />
          <InstallBanner />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
