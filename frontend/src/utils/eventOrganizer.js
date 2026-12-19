import { resources, unlistedOrganizations } from "../assets/data/ResourcesData";

// Every organization an event can name, all in the resource format:
// rName, rShortName, rAliases, rImage, rImageWordmark, rDescription, and rLink or rPage.
const organizations = [...unlistedOrganizations, ...Object.values(resources).flat()];

const keyOf = (name) => name.trim().replace(/\s+/g, " ").toLowerCase();

export const resourceAnchorId = (resource) =>
    `resource-${keyOf(resource.rShortName ?? resource.rName).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;

const namesOf = ({ rName, rShortName, rAliases = [] }) => [rName, rShortName, ...rAliases].filter(Boolean);

// A listed organization links to its card on Resources; an unlisted one to its own page.
const profileOf = (organization) => ({
    label: organization.rShortName ?? organization.rName,
    logo: organization.rImage,
    wordmark: Boolean(organization.rImageWordmark),
    href: organization.rPage ?? `/resources#${resourceAnchorId(organization)}`,
});

// Matches one organizer's name to an organization by its whole name, short
// name, or alias. Unknown names match nothing rather than guess a logo.
export function organizerProfile(name) {
    if (!name) return null;
    const key = keyOf(name);
    const organization = organizations.find((entry) => namesOf(entry).some((known) => keyOf(known) === key));
    return organization ? profileOf(organization) : null;
}

// Co-hosts are written as "IUGA x WINFO", "IUGA and WINFO", "IUGA & WINFO" and
// the like. Each part keeps its own text, with a profile when it is known.
const COHOST_SEPARATOR = /\s+(?:x|×|and|&|\+|\/)\s+|\s*,\s*/i;

export function eventOrganizers(organizers) {
    if (!organizers?.trim()) return [];
    return organizers
        .split(COHOST_SEPARATOR)
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => ({ name, profile: organizerProfile(name) }));
}
