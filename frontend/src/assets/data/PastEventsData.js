import { groupType } from "./Enum";
import { team_2026 } from "./teams/2026";

// Every photo has two files in gallery/past-events, made by
// scripts/past-event-photo.sh: <name>.webp for the full-size viewer and
// <name>-small.webp for cards, thumbnails, and the blurred backdrop behind each photo.
const photoFiles = import.meta.glob("../gallery/past-events/*.webp", {
  eager: true,
  import: "default",
});

const photoFile = (fileName) => {
  const file = photoFiles[`../gallery/past-events/${fileName}.webp`];
  if (!file)
    throw new Error(
      `Missing past event photo: gallery/past-events/${fileName}.webp`,
    );
  return file;
};

const photo = (name, alt) => ({
  src: photoFile(name),
  thumbnail: photoFile(`${name}-small`),
  alt,
});

// The officer who hosted an event, taken from the roster of the year it ran,
// so their photo and title match the About page for that year.
const hostFrom = (team, name) => {
  const officer = team[groupType.OFFICERS].find((member) => member.name === name);
  if (!officer) throw new Error(`Past event host is not on that year's roster: ${name}`);
  return { name: officer.name, position: officer.position, picture: officer.picture };
};

// The date, time, and place of an event on one line, leaving out whichever are unknown.
export const pastEventDetails = (event) =>
  [event.when, event.time, event.location].filter(Boolean).join(" · ");

// Past events shown on the Events page and the homepage hero, newest first. Each
// event's first photo is its cover. `when` is required; `time` and `location` are
// optional and are shown with it. `host` is optional: the officer who ran it.
export const pastEvents = [
  {
    id: "portfolio-clinic",
    name: "IUGA Portfolio Clinic",
    when: "Thursday, November 5",
    time: "6:00–7:30 PM",
    location: "More Hall 220",
    host: hostFrom(team_2026, "Ellie Marsh"),
    summary:
      "A hands-on workshop on presenting yourself as a designer. Students worked through finding their design perspective, choosing which projects to show, the anatomy of a case study, and using a narrative arc to hook a reviewer, and left with a case study outline. Built for anyone getting into graphic design, UX/UI, product, or branding.",
    photos: [
      photo(
        "portfolio-workshop-0",
        "The presenter at the podium beside a slide titled What To Show",
      ),
      photo(
        "portfolio-workshop-2",
        "Students settling into curved rows of desks as the workshop begins",
      ),
      photo(
        "portfolio-workshop-3",
        "Students arriving and taking seats in a classroom with two projector screens",
      ),
      photo(
        "portfolio-workshop-7",
        "The whole classroom under blue screen light during the presentation",
      ),
    ],
  },
  {
    id: "capstone-alumni-panel",
    name: "Capstone Alumni Panel + Team Formation Night",
    when: "Tuesday, November 3",
    time: "5:30–7:00 PM",
    location: "ODE 141",
    summary:
      "Two parts in one night: a Q&A with UW alumni who have completed their capstone, sharing what they learned, then team formation for students still looking for a capstone group. Pizza, cookies, and drinks were on hand.",
    photos: [
      photo(
        "capstone-formation-night",
        "Students filling a room of round tables at Capstone Formation Night",
      ),
    ],
  },
  {
    id: "networking-with-accenture",
    name: "Networking with Accenture",
    when: "Monday, October 26",
    time: "5:30–6:30 PM",
    location: "HUB 334",
    summary:
      "A panel of Accenture employees from a range of tech backgrounds talked with students about the recruiting process and their own experiences at work.",
    photos: [
      photo(
        "accenture-panel",
        "Students standing and talking in a classroom at Networking with Accenture",
      ),
    ],
  },
  {
    id: "iuga-rso-fair",
    name: "IUGA RSO Fair",
    when: "Tuesday, October 6",
    time: "4:15–5:45 PM",
    location: "NAN 181",
    summary:
      "The IUGA RSO Fair brought together student organizations that support your extracurricular development at UW. Whether you were looking for professional growth, creative outlets, or just a welcoming community, there was a place for you.",
    photos: [
      photo(
        "fair-friends",
        "Three students smiling together in the middle of the fair",
      ),
      photo(
        "fair-iuga-table",
        "The IUGA table with a hand-lettered sign, tote bags, sweatshirts, and tees",
      ),
      photo(
        "fair-winfo-table",
        "Three students holding up stickers behind a table with laptops and flyers",
      ),
      photo(
        "fair-crowd",
        "A long line of students waiting at the tables along the far wall",
      ),
      photo(
        "fair-qr",
        "A student in a plaid shirt holding up a printed QR code and smiling",
      ),
      photo(
        "fair-merch",
        "Close-up of a tote bag, a gray sweatshirt with a dog at a laptop, and a green tee",
      ),
      photo(
        "fair-tables",
        "Students seated at a row of tables in front of large windows",
      ),
      photo("fair-busy", "Students walking between tables in a busy room"),
      photo(
        "fair-room",
        "Students gathered around tables on the far side of the room",
      ),
    ],
  },
  {
    id: "meet-iuga",
    name: "Meet IUGA",
    when: "September 2026",
    summary:
      "A social hosted by IUGA where students found out who we are and what we do for Informatics students",
    photos: [
      photo(
        "meetup-crowd",
        "Students standing and talking in groups at the front of a lecture hall",
      ),
      photo(
        "meetup-speaker",
        "A student speaking to rows of seated students, with open pizza boxes on the front desk",
      ),
      photo(
        "meetup-hall",
        "Students seated in the rows of a lecture hall, chatting before things begin",
      ),
      photo(
        "meetup-mingle",
        "Students gathered in conversation near the front desk of a lecture hall",
      ),
    ],
  },
];
