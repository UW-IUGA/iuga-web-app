import { describe, expect, it } from "vitest";
import { altLinkAction, DEFAULT_LINK_ACTION, openableLink } from "./eventLink";

describe("altLinkAction", () => {
  it("falls back to More info without a link", () => {
    expect(altLinkAction(undefined)).toBe(DEFAULT_LINK_ACTION);
    expect(altLinkAction({ url: "" })).toBe("More info");
  });

  it("detects a platform from its host", () => {
    expect(altLinkAction({ url: "https://luma.com/iuga" })).toBe("RSVP on Luma");
    expect(altLinkAction({ url: "https://lu.ma/x" })).toBe("RSVP on Luma");
    expect(altLinkAction({ url: "https://www.eventbrite.com/e/1" })).toBe(
      "Register on Eventbrite",
    );
    expect(altLinkAction({ url: "https://partiful.com/e/abc" })).toBe(
      "RSVP on Partiful",
    );
    expect(altLinkAction({ url: "https://meetup.com/group/event" })).toBe(
      "RSVP on Meetup",
    );
  });

  it("recognises Google and Microsoft forms by host, and only Google Forms paths", () => {
    expect(altLinkAction({ url: "https://forms.gle/abc" })).toBe("Fill out the form");
    expect(
      altLinkAction({ url: "https://docs.google.com/forms/d/e/abc/viewform" }),
    ).toBe("Fill out the form");
    expect(
      altLinkAction({
        url: "https://forms.cloud.microsoft/pages/responsepage.aspx?id=abc",
      }),
    ).toBe("Fill out the form");
    expect(altLinkAction({ url: "https://docs.google.com/document/d/abc" })).toBe(
      DEFAULT_LINK_ACTION,
    );
  });

  it("does not mistake a lookalike host for a platform", () => {
    expect(altLinkAction({ url: "https://notluma.com/x" })).toBe(DEFAULT_LINK_ACTION);
    expect(altLinkAction({ url: "https://example.org/rsvp" })).toBe(DEFAULT_LINK_ACTION);
  });
});

describe("openableLink", () => {
  it("keeps a web link with its title", () => {
    expect(openableLink({ title: "Event link", url: "https://lu.ma/x" })).toEqual({
      title: "Event link",
      url: "https://lu.ma/x",
    });
    expect(openableLink({ url: "http://example.org" })).toEqual({ title: undefined, url: "http://example.org" });
  });

  it("drops a missing, unreadable or non-web link", () => {
    expect(openableLink(undefined)).toBeNull();
    expect(openableLink({})).toBeNull();
    expect(openableLink({ url: "not a url" })).toBeNull();
    expect(openableLink({ url: "javascript:alert(1)" })).toBeNull();
    expect(openableLink({ url: "data:text/html,hi" })).toBeNull();
  });

  it("keeps a web link whatever the scheme's case or surrounding spaces", () => {
    expect(openableLink({ url: "HTTPS://lu.ma/x" })).toEqual({ title: undefined, url: "HTTPS://lu.ma/x" });
    expect(openableLink({ url: "  https://lu.ma/x  " })).not.toBeNull();
  });

  it("drops a script link however it is written, and links that are not absolute web addresses", () => {
    for (const url of [
      "JavaScript:alert(1)",
      "  javascript:alert(1)",
      "java\tscript:alert(1)",
      "vbscript:msgbox(1)",
      "//evil.example/x",
      "/events/1",
      "",
      42,
    ]) {
      expect(openableLink({ title: "Event link", url })).toBeNull();
    }
  });

  it("keeps only the link's title and url", () => {
    expect(
      openableLink({ title: "Event link", url: "https://lu.ma/x", _id: "abc", note: "internal" }),
    ).toStrictEqual({ title: "Event link", url: "https://lu.ma/x" });
  });
});
