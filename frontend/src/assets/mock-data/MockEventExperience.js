const publicGuests = [
  { name: "Avery Chen" },
  { name: "Jordan Reyes" },
  { name: "Priya Patel" },
  { name: "Sam Okafor" },
  { name: "Lena Park" },
  { name: "Emery Brooks" },
];

const previewGuest = { name: "Riley Morgan" };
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
