import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import HeroCarousel from "../components/HeroCarousel";
import HomeEvents from "../components/HomeEvents";
import HomeExplore from "../components/HomeExplore";
import HomeShopPromo from "../components/HomeShopPromo";

function HomePage() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <main className="baseContainer homePage">
      <header className="homeOpening">
        <div className="homeIntro">
          <h1>Informatics Undergraduate Association</h1>
          <p className="homeSummary">
            IUGA is the undergraduate student government for UW Informatics.
            Find your community, support, and a say in what happens next.
          </p>
        </div>
        <HeroCarousel />
      </header>

      <HomeShopPromo />
      <HomeEvents />
      <HomeExplore />
    </main>
  );
}

export default HomePage;
