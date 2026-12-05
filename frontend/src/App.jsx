import HomePage from "./pages/Home";
import EventsPage from "./pages/Events";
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
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import AnalyticsTracker from "./components/AnalyticsTracker";
import Navbar from "./layouts/Navbar";
import { ShopCartProvider } from "./context/ShopCartContext";
import ShopMaintenanceBanner from "./components/ShopMaintenanceBanner";
import FinalsPromoBar from "./components/FinalsPromoBar";
import { resources } from "./assets/data/ResourcesData";
import { iugaCandidates } from "./assets/data/CandidateData";
import { electionFAQ } from "./assets/data/ElectionFAQData";
import { iugaTeams } from "./assets/data/AboutData";
import { useAuthContext } from "./context/AuthContext";
import SignInRequired from "./components/SignInRequired";
import PageHeader from "./components/PageHeader";
import Footer from "./layouts/Footer";
import { useTheme } from "./utils/theme";
import {
  ADMIN_ROOT_PATH,
  ADMIN_SECTIONS,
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
  const { signIn, signOut, can, isAuthenticated, authLoading, permissionsLoading } =
    useAuthContext();
  const { pathname } = useLocation();
  // Admin pages bring their own admin bar instead of the public site navbar and footer.
  const showSiteChrome = !isAdminPath(pathname);
  const { theme } = useTheme();

  const adminLoading = authLoading || permissionsLoading;
  const adminSections = !adminLoading && isAuthenticated ? visibleAdminSections(can) : [];
  const adminHome = adminSections[0]?.items[0]?.path;

  function renderAdminPage(page) {
    if (adminLoading) return <p role="status">Checking access…</p>;
    return page ?? (
      <main className="baseContainer">
        <PageHeader title="Not authorized" intro="You don’t have access to this page.">
          <Link className="pill-button" to="/">Back to home</Link>
        </PageHeader>
      </main>
    );
  }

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
      {showSiteChrome && <Navbar signIn={signIn} signOut={signOut} />}
      <ShopCartProvider>
        {showSiteChrome && <FinalsPromoBar />}
        {showSiteChrome && <ShopMaintenanceBanner />}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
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
            path={`${ADMIN_ROOT_PATH}/*`}
            element={renderAdminPage(adminHome ? <Navigate to={adminHome} replace /> : null)}
          />
          {ADMIN_SECTIONS.flatMap((section) => section.items.map((item) => {
            const Page = ADMIN_PAGES[item.path];
            const allowed = adminSections.includes(section);
            return (
              <Route key={item.path} path={item.path} element={renderAdminPage(allowed ? <Page /> : null)} />
            );
          }))}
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
      {showSiteChrome && <Footer />}
      <AnalyticsTracker />
    </div>
  );
}

export default App;
