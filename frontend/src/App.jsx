import HomePage from "./pages/Home";
import EventsPage from "./pages/Events";
import PastEventPage from "./pages/PastEvent";
import PastEventsArchivePage from "./pages/PastEventsArchive";
import ResourcesPage from "./pages/Resources";
import ElectionPage from "./pages/Elections";
import ElectionsFAQPage from "./pages/ElectionsFAQ";
import AboutPage from "./pages/About";
import GetInvolvedPage from "./pages/GetInvolved";
import StudentVoicePage from "./pages/StudentVoice";
import ShopPage from "./pages/Shop";
import ShopCheckoutPage from "./pages/ShopCheckout";
import MemberRolesPage from "./pages/MemberRoles";
import ShopOrdersPage from "./pages/ShopOrders";
import ShopPickupPage from "./pages/ShopPickup";
import ShopInsightsPage from "./pages/ShopInsights";
import ShopSchedulePage from "./pages/ShopSchedule";
import PrivacyPage from "./pages/Privacy";
import { ToastContainer, Bounce } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import AnalyticsTracker from "./components/AnalyticsTracker";
import Navbar from "./layouts/Navbar";
import { ShopCartProvider } from "./context/ShopCartContext";
import ShopMaintenanceBanner from "./components/ShopMaintenanceBanner";
import { resources } from "./assets/data/ResourcesData";
import { iugaCandidates } from "./assets/data/CandidateData";
import { electionFAQ } from "./assets/data/ElectionFAQData";
import { iugaTeams } from "./assets/data/AboutData";
import { useAuthContext } from "./context/AuthContext";
import SignInRequired from "./components/SignInRequired";
import Footer from "./layouts/Footer";
import { useTheme } from "./utils/theme";
import {
  ADMIN_ROOT_PATH,
  isAdminPath,
  visibleAdminSections,
} from "./adminSections";

// The page component for each admin path in ADMIN_SECTIONS. Routes come from that list.
const ADMIN_PAGES = {
  "/admin/members/roles": MemberRolesPage,
  "/admin/shop/orders": ShopOrdersPage,
  "/admin/shop/pickup": ShopPickupPage,
  "/admin/shop/insights": ShopInsightsPage,
  "/admin/shop/schedule": ShopSchedulePage,
};

function App() {
  const {
    signIn,
    signOut,
    isAuthenticated,
    can,
    authLoading,
    permissionsLoading,
  } = useAuthContext();
  const adminPages = visibleAdminSections(can).flatMap(
    (section) => section.items,
  );
  const adminFallback = <Navigate to={adminPages[0]?.path ?? "/"} replace />;
  const { pathname } = useLocation();
  const isAdminRoute = isAdminPath(pathname.toLowerCase());
  const checkingAdminAccess =
    isAdminRoute && (authLoading || permissionsLoading);
  const showPublicLayout = !isAdminRoute || checkingAdminAccess;
  const { theme } = useTheme();

  return (
    <div id="rootContainer">
      <ScrollToTop />
      <ToastContainer
        position="bottom-center"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={theme}
        transition={Bounce}
      />
      {showPublicLayout && <Navbar signIn={signIn} signOut={signOut} />}
      <ShopCartProvider>
        {showPublicLayout && <ShopMaintenanceBanner />}
        <Routes location={checkingAdminAccess ? "/" : undefined}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/past" element={<PastEventsArchivePage />} />
          <Route path="/events/past/:id" element={<PastEventPage />} />
          <Route
            path="/resources"
            element={<ResourcesPage resources={resources} />}
          />
          <Route
            path="/student-voice"
            element={
              <SignInRequired>
                <StudentVoicePage />
              </SignInRequired>
            }
          />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/shop/checkout/:holdId" element={<ShopCheckoutPage />} />
          <Route
            path={ADMIN_ROOT_PATH}
            element={
              !isAuthenticated || adminPages.length === 0 ? (
                <Navigate to="/" replace />
              ) : (
                <Outlet />
              )
            }
          >
            {adminPages.map(({ path }) => {
              const Page = ADMIN_PAGES[path];
              return <Route key={path} path={path} element={<Page />} />;
            })}
            <Route index element={adminFallback} />
            <Route path="*" element={adminFallback} />
          </Route>
          <Route
            path="/elections"
            element={<ElectionPage candidates={iugaCandidates} />}
          />
          <Route
            path="/electionfaq"
            element={<ElectionsFAQPage electionFAQ={electionFAQ} />}
          />
          <Route path="/about" element={<AboutPage teams={iugaTeams} />} />
          <Route path="/get-involved" element={<GetInvolvedPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Routes>
      </ShopCartProvider>
      {showPublicLayout && <Footer />}
      <AnalyticsTracker />
    </div>
  );
}

export default App;
