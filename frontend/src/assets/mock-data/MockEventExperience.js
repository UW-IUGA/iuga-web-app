// Illustrated, fictional portraits. No remote images or real student data.
function previewAttendee(name, palette, hairstyle) {
  const [background, skin, hair, shirt] = palette;
  const hairstyles = [
    "M15 30c-5-16 5-23 18-23 14 0 22 10 17 24l-5-10c-8 4-18 4-24 1z",
    "M13 38C5 19 18 6 31 6c18-1 24 14 22 32l-7 5-3-19c-9 1-15-2-18-7l-5 26z",
    "M15 28c-5-1-5-8 0-11-1-6 4-9 9-8 5-6 13-7 17-2 7-1 11 5 9 10 5 4 2 11-2 13l-5-7-22 2z",
  ];
  const portrait = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <path fill="${background}" d="M0 0h64v64H0z"/>
    <path fill="${shirt}" d="M3 64c3-14 14-20 29-20s26 6 29 20z"/>
    <path fill="${skin}" d="M26 35h12v12a6 6 0 0 1-12 0z"/>
    <ellipse cx="32" cy="29" rx="15" ry="17" fill="${skin}"/>
    <path fill="${hair}" d="${hairstyles[hairstyle]}"/>
    <path d="M25 29h.1m13-.1h.1" stroke="#2b1d2a" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M29 37q3 3 6 0" fill="none" stroke="#673742" stroke-linecap="round"/>
  </svg>`;
  return { name, avatarUrl: `data:image/svg+xml,${encodeURIComponent(portrait)}` };
}

const publicGuests = [
  previewAttendee("Avery Chen", ["#cce8e1", "#edb797", "#2d2436", "#346e67"], 0),
  previewAttendee("Jordan Reyes", ["#fedacc", "#c8805d", "#301e24", "#b44e58"], 2),
  previewAttendee("Priya Patel", ["#e6d9ff", "#ce8a63", "#272135", "#744ca1"], 1),
  previewAttendee("Sam Okafor", ["#cce2fb", "#965731", "#252134", "#456594"], 2),
  previewAttendee("Lena Park", ["#f8d9ed", "#edb495", "#302431", "#8c4b7a"], 1),
  previewAttendee("Emery Brooks", ["#f8e4ad", "#e9a982", "#74412e", "#98681e"], 0),
];

const previewGuest = previewAttendee("Riley Morgan", ["#ccdfef", "#bc7b5c", "#402b36", "#346989"], 0);
const registrations = new Map();

function sample(id, name, days, organizer, location, label, description, options = {}) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + days);
  start.setUTCHours(22, 30, 0, 0);
  return {
    eId: `preview-${id}`,
    eName: name,
    eStartDate: start.toISOString(),
    eEndDate: new Date(start.getTime() + 75 * 60_000).toISOString(),
    eOrganizers: organizer,
    eLocation: location,
    eLabels: [label],
    eDescription: description,
    eEligibility: "Open to all UW students",
    rsvpEnabled: true,
    showParticipants: true,
    participants: 0,
    rsvpQuestions: [],
    publicAttendees: [],
    ...options,
  };
}

const examples = [
  sample("career-workshop", "Portfolio & Internship Lab", 1, "IUGA", "Mary Gates Hall · MGH 420", "Career",
    "Bring a project, portfolio, or résumé draft. We’ll turn one piece of work into a story you can tell in an interview. No finished portfolio needed.",
    { participants: 24, publicAttendees: publicGuests }),
  sample("technical-workshop", "Prototype Night: From Sketch to Screen", 2, "Design For America UW", "Sieg Hall · SIG 134", "Academic",
    "Build a tiny interactive prototype alongside other students. Bring a laptop if you have one. We’ll provide the prompts and pair you up.",
    { rsvpQuestions: [{ qId: "experience", qString: "What would you like to practice?" }] }),
  sample("campus-social", "Board Games & Hot Chocolate", 3, "IUGA × WINFO", "Husky Union Building · HUB 250", "Social",
    "Take a break and meet people from across campus. Drop in for a round or stay the whole time. All games are beginner-friendly.",
    { participants: 41, publicAttendees: [...publicGuests].reverse(), hasRSVPd: true }),
  sample("external-workshop", "Build a Better Research Question", 4, "UW Libraries", "Odegaard · Room 220", "Academic",
    "An introduction to finding a research topic and getting useful feedback. The organizer handles sign-up on its own site.",
    { rsvpEnabled: false, showParticipants: false, eAltLink: { url: "https://www.lib.washington.edu/", kind: "other" } }),
  sample("drop-in", "Coffee & Course Planning", 5, "IUGA", "Mary Gates Hall · Commons", "Social",
    "Drop in for coffee and talk through next quarter’s courses with other students. Stay for five minutes or the whole hour.",
    { rsvpEnabled: false, showParticipants: false }),
];

export function exampleAttendance(event) {
  const registration = registrations.get(event.eId) ?? {
    registered: Boolean(event.hasRSVPd),
    isPublic: false,
  };
  const attendees = event.publicAttendees ?? [];
  return {
    ...event,
    hasRSVPd: registration.registered,
    participants: event.showParticipants
      ? (event.participants ?? 0) + Number(registration.registered) - Number(Boolean(event.hasRSVPd))
      : null,
    publicAttendees: event.showParticipants && registration.registered && registration.isPublic
      ? [...attendees, previewGuest]
      : attendees,
  };
}

export function sampleEventExperiences() {
  return examples.map(exampleAttendance);
}

export function setPreviewRegistration(eId, registered, isPublic = false) {
  registrations.set(eId, { registered, isPublic });
}
