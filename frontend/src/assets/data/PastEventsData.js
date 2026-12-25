import { groupType } from "./Enum";
import { team_2026 } from "./teams/2026";

// Every photo has two files in gallery/past-events, made by
// scripts/past-event-photo.sh: <name>.webp for the full-size viewer and
// <name>-small.webp for cards, thumbnails, and the hero collage.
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

// The officer who hosted an event, from the roster of the year it ran, so
// their title matches the About page for that year.
const hostFrom = (team, name) => {
  const officer = team[groupType.OFFICERS].find((member) => member.name === name);
  if (!officer) throw new Error(`Past event host is not on that year's roster: ${name}`);
  return { name: officer.name, position: officer.position };
};

// Recaps of past events. The Events page joins them with the published events
// that have ended (utils/pastEvents.js), so most events need no entry here: add
// one to give an event photos or a fuller story. The first photo is the cover.
//
// - eventId: the published event this recap belongs to. Its name, date, place,
//   and categories come from there; the ones here show if it cannot load.
// - monthOnly: only the month is known. start is then the first of that month.
// - organizers: co-hosts, written "IUGA x WINFO".
// - guests: optional. Organizations that took part without hosting.
// - host: optional. The officer who ran the event.
export const pastEvents = [
  {
    id: "gingerbread-house-competition",
    eventId: "6b14f7b7a98cb0825c98d263",
    name: "IUGA x WINFO Gingerbread House Decorating Competition",
    location: "SAV 168",
    start: new Date("2026-12-08T17:30:00-08:00"),
    end: new Date("2026-12-08T19:00:00-08:00"),
    organizers: "IUGA x WINFO",
    labels: ["Social"],
    summary:
      "A cozy evening of building and decorating gingerbread houses, co-hosted with WINFO, with snacks and refreshments. Teams competed for a prize, with an Instagram vote for the favorite house.",
    photos: [
      photo(
        "gingerbread-winners",
        "Four students holding prizes and a finished gingerbread house",
      ),
      photo(
        "gingerbread-prizes",
        "Two students holding up a LEGO orchid set and a Giant UNO box",
      ),
      photo(
        "gingerbread-snoopy",
        "Two students beside a gingerbread house with Snoopy written on its roof in icing",
      ),
      photo(
        "gingerbread-show-house",
        "A student holding up a finished gingerbread house in front of seated students",
      ),
      photo(
        "gingerbread-icing",
        "Two students smiling with icing on their hands behind an unfinished house",
      ),
      photo(
        "gingerbread-four-builders",
        "Four students smiling around a table of gingerbread pieces",
      ),
      photo(
        "gingerbread-kit-box",
        "Three students building a gingerbread house, one holding up the kit box",
      ),
      photo(
        "gingerbread-team-table",
        "Four students at a long table with a half-built gingerbread house",
      ),
      photo(
        "gingerbread-applause",
        "Students clapping around a table with a gingerbread house on it",
      ),
      photo(
        "gingerbread-judging",
        "Students watching as a finished gingerbread house is shown at the front of the room",
      ),
      photo(
        "gingerbread-full-room",
        "A student leaning over a table to work on a house in a busy classroom",
      ),
      photo(
        "gingerbread-piping-bag",
        "Two students posing with a bag of icing beside their unfinished house",
      ),
      photo(
        "gingerbread-close-up",
        "Two students pressing gingerbread pieces together",
      ),
      photo(
        "gingerbread-teamwork",
        "Two students assembling a gingerbread house with the kit box in front of them",
      ),
      photo(
        "gingerbread-assembling",
        "Students leaning in over a table to put a gingerbread house together",
      ),
    ],
  },
  {
    id: "portfolio-clinic",
    name: "IUGA Portfolio Clinic",
    location: "More Hall 220",
    start: new Date("2026-11-05T18:00:00-08:00"),
    end: new Date("2026-11-05T19:30:00-08:00"),
    organizers: "IUGA",
    labels: ["Career", "Academic"],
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
    location: "ODE 141",
    start: new Date("2026-11-03T17:30:00-08:00"),
    end: new Date("2026-11-03T19:00:00-08:00"),
    organizers: "IUGA",
    labels: ["Academic", "Social"],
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
    eventId: "6acee493cfa16b20fc23695f",
    name: "Networking with Accenture",
    location: "HUB 334",
    start: new Date("2026-10-26T17:30:00-07:00"),
    end: new Date("2026-10-26T18:30:00-07:00"),
    organizers: "IUGA",
    labels: ["Career"],
    guests: ["Accenture"],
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
    location: "NAN 181",
    start: new Date("2026-10-06T16:15:00-07:00"),
    end: new Date("2026-10-06T17:45:00-07:00"),
    organizers: "IUGA",
    labels: ["Social"],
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
    start: new Date("2026-09-01T00:00:00-07:00"),
    monthOnly: true,
    organizers: "IUGA",
    labels: ["Social"],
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

// The albums on the Events page, in the order they appear. The first is the
// large photo. Each shows its event's first photo and opens its page.
export const photoAlbums = [
  "gingerbread-house-competition",
  "portfolio-clinic",
  "capstone-alumni-panel",
  "networking-with-accenture",
  "iuga-rso-fair",
  "meet-iuga",
].map((id) => {
  const event = pastEvents.find((recap) => recap.id === id);
  if (!event) throw new Error(`Photo album has no past event: ${id}`);
  return event;
});
