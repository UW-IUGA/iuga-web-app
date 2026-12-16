// Names the outside link an event sends people to, so its button says where it goes.
const isHost = (hostname, host) => hostname === host || hostname.endsWith(`.${host}`);

const PLATFORMS = [
  {
    action: "RSVP on Luma",
    matches: (url) => isHost(url.hostname, "luma.com") || isHost(url.hostname, "lu.ma"),
  },
  {
    action: "Register on Eventbrite",
    matches: (url) => isHost(url.hostname, "eventbrite.com"),
  },
  {
    action: "RSVP on Partiful",
    matches: (url) => isHost(url.hostname, "partiful.com"),
  },
  {
    action: "RSVP on Meetup",
    matches: (url) => isHost(url.hostname, "meetup.com"),
  },
  {
    action: "Fill out the form",
    matches: (url) =>
      isHost(url.hostname, "forms.gle") ||
      (isHost(url.hostname, "docs.google.com") && url.pathname.startsWith("/forms")),
  },
  {
    action: "Fill out the form",
    matches: (url) =>
      isHost(url.hostname, "forms.office.com") || isHost(url.hostname, "forms.cloud.microsoft"),
  },
];

export const DEFAULT_LINK_ACTION = "More info";

const parseUrl = (value) => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

// The link's own host decides the label; an unknown host gets a neutral one.
export function altLinkAction(altLink) {
  if (!altLink?.url) return DEFAULT_LINK_ACTION;
  const url = parseUrl(altLink.url);
  const detected = url && PLATFORMS.find((platform) => platform.matches(url));
  return detected ? detected.action : DEFAULT_LINK_ACTION;
}

// An event's link as the page may open it: only http and https, since stored links were not always checked.
export function openableLink(altLink) {
  const url = parseUrl(altLink?.url);
  if (url?.protocol !== "https:" && url?.protocol !== "http:") return null;
  return { title: altLink.title, url: altLink.url };
}
