import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import capstoneNight from "../assets/gallery/past-events/capstone-formation-night.webp";
import fairFriends from "../assets/gallery/past-events/fair-friends-small.webp";
import accenturePanel from "../assets/gallery/past-events/accenture-panel-small.webp";
import HomeEvents from "../components/HomeEvents";
import HomeExplore from "../components/HomeExplore";
import HomeShopPromo from "../components/HomeShopPromo";
import { DISCORD_INVITE_URL } from "../utils/discordInvite";

// One academic, one social, and one career event, so the first screen shows the
// whole range of what IUGA runs rather than a single kind of event.
const HERO_PHOTOS = [
  {
    src: capstoneNight,
    alt: "Students filling a room of round tables at Capstone Formation Night",
    event: "Capstone Formation Night",
  },
  {
    src: fairFriends,
    alt: "Three students smiling together at the IUGA RSO Fair",
    event: "IUGA RSO Fair",
  },
  {
    src: accenturePanel,
    alt: "Students standing and talking in a classroom at Networking with Accenture",
    event: "Networking with Accenture",
  },
];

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
            The iSchool offers a lot (events, student organizations, labs,
            advising), and it's hard to know what's out there. We help you
            find it and keep up, whether you're already in the major or
            thinking about joining. Find your community, support, and a say in
            what happens next.
          </p>
          <div className="homeDiscord">
            <h2>
              <a
                className="homeDiscordLink"
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noreferrer"
              >
                <span className="homeDiscordJoin">Join</span> IUGA{" "}
                <span className="homeDiscordName">Discord</span>
                <img
                  className="homeDiscordIcon"
                  src="/assets/icons/discord-app-icon.svg"
                  alt=""
                />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </h2>
          </div>
        </div>
        <ul className="homeHeroPhotos" aria-label="Recent IUGA events">
          {HERO_PHOTOS.map((photo) => (
            <li key={photo.event}>
              <figure>
                <img src={photo.src} alt={photo.alt} />
                <figcaption>{photo.event}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </header>

      <HomeShopPromo />
      <HomeEvents />
      <HomeExplore />
    </main>
  );
}

export default HomePage;
