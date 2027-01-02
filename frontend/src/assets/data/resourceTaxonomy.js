/*
Purpose: The Resources page's filter tags and search words.

Expected Response Information:
- resourceTypes: who runs a resource, the value of each record's `type`.
- clubAreas: the areas the Focus filter offers, in the order it lists them.
- tagGroups and allTags: the filter tags, by group.
- matchingGroups: tagGroups as the filters combine them, with Research as its own group.
- offerings: what a club can offer, in the order cards list them; shown on cards and searched, not filtered.
- offersOf(resource): the resource's offerings in that order, or none.
- labelsOf(resource): a resource's type followed by its tags, as the filters and search see them.
- searchSynonyms: search-only alternate words.
- tagForCategory: the tag each of the original page's ?category= values opens, so older bookmarks and shared links
  keep their filter.
*/

import { resourceTags } from "./Enum";

const RESEARCH_TAG = "Research";

export const resourceTypes = {
    CLUB: "RSOs",
    ISCHOOL: "iSchool",
    UW: "UW",
};

// The areas the iSchool's student clubs focus on, in the order the Focus filter lists them. A club can sit in more
// than one.
export const clubAreas = [
    "iOrgs",
    "PM",
    "Consulting",
    "Entrepreneurship",
    "Software Engineering",
    "DS/ML",
    "UI/UX",
    "Cybersecurity",
];

// "Category" holds each record's type; the other groups hold its tags. Social, Career and Community are left
// out on purpose: every club is social, and those labels belong to Events.
export const tagGroups = [
    {
        id: "category",
        label: "Category",
        tags: Object.values(resourceTypes),
    },
    {
        id: "support",
        label: "Support",
        tags: ["Advising & Tutoring", "Jobs & Internships", "Mental Health", "DEI"],
    },
    {
        id: "focus",
        label: "Focus",
        tags: [RESEARCH_TAG, ...clubAreas],
    },
];

export const allTags = tagGroups.flatMap((group) => group.tags);

// Research narrows the other Focus picks instead of widening them, ex: Research and DS/ML would be data science
// research.
export const matchingGroups = [
    ...tagGroups.map((group) => ({ ...group, tags: group.tags.filter((tag) => tag !== RESEARCH_TAG) })),
    { id: "research", label: RESEARCH_TAG, tags: [RESEARCH_TAG] },
];

export const offerings = ["Projects", "Hackathon", "Competition", "Career panels"];

export const offersOf = (resource) => offerings.filter((offer) => resource.offers?.includes(offer));

export const labelsOf = (resource) => [resource.type, ...resource.tags];

// Search-only alternate words: typing a key also finds resources matching its values (plurals are handled
// automatically). These are never shown on the page.
export const searchSynonyms = {
    academic: ["advising", "tutoring"],
    advisor: ["advising"],
    job: ["career"],
    internship: ["career"],
    resume: ["career", "jobs"],
    career: ["jobs", "internships"],
    therapy: ["therapist", "counseling", "mental health"],
    therapist: ["counseling", "mental health"],
    counselor: ["counseling", "mental health"],
    wellness: ["well-being", "mental health"],
    tutor: ["tutoring"],
    advisor: ["advising"],
    advising: ["advisor"],
    advice: ["advising", "advisor"],
    coding: ["swe", "software engineering"],
    programming: ["coding", "swe", "software engineering"],
    software: ["swe"],
    developer: ["swe", "software engineering"],
    swe: ["software engineering"],
    ux: ["design"],
    ui: ["ux", "design"],
    design: ["ui/ux"],
    ai: ["ds/ml"],
    data: ["ds/ml"],
    machine: ["ds/ml"],
    product: ["pm"],
    security: ["cybersecurity"],
    cybersecurity: ["security"],
    cyber: ["security"],
    infosec: ["cybersecurity", "information security"],
    pm: ["product management"],
    consulting: ["consult"],
    startup: ["entrepreneurship"],
    lab: ["research"],
    founder: ["entrepreneurship"],
    community: ["rso"],
    social: ["rso"],
    diversity: ["dei"],
    club: ["rso"],
    org: ["rso"],
    organization: ["rso"],
    international: ["f-1"],
};

export const tagForCategory = {
    [resourceTags.ACADEMIC]: "Advising & Tutoring",
    [resourceTags.CAREER]: "Jobs & Internships",
    [resourceTags.COMMUNITY]: resourceTypes.CLUB,
    [resourceTags.MENTAL_HEALTH]: "Mental Health",
    [resourceTags.DEI]: "DEI",
};
