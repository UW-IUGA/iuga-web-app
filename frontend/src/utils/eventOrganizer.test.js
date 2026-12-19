import { describe, expect, it } from "vitest";
import winfoLogo from "../assets/logos/winfo-logo.jpeg";
import { eventOrganizers, organizerProfile } from "./eventOrganizer";

describe("organizerProfile", () => {
    it("knows IUGA", () => {
        expect(organizerProfile("iuga")).toEqual({ label: "IUGA", logo: "/iuga-logo.png", wordmark: true, href: "/about" });
    });

    it.each(["WINFO", "Winfo", "Women in Informatics", "Women in Informatics (Winfo)", "  women  in informatics "])(
        "matches %j to WINFO's Resources entry",
        (name) => {
            expect(organizerProfile(name)).toEqual({
                label: "WINFO",
                logo: winfoLogo,
                wordmark: false,
                href: "/resources#resource-winfo",
            });
        },
    );

    it("does not guess for an unknown organizer", () => {
        expect(organizerProfile("iStartup Lab")).toBeNull();
    });
});

describe("eventOrganizers", () => {
    it.each(["IUGA x WINFO", "IUGA X Winfo", "IUGA and WINFO", "IUGA & WINFO", "IUGA, WINFO", "IUGA + WINFO", "IUGA / WINFO", "IUGA × WINFO"])(
        "splits the co-hosts in %j",
        (text) => {
            expect(eventOrganizers(text).map(({ profile }) => profile?.label)).toEqual(["IUGA", "WINFO"]);
        },
    );

    it("keeps an unknown co-host as entered beside a known one", () => {
        expect(eventOrganizers("IUGA x iStartup Lab")).toEqual([
            expect.objectContaining({ name: "IUGA", profile: expect.objectContaining({ label: "IUGA" }) }),
            { name: "iStartup Lab", profile: null },
        ]);
    });

    it("does not split inside a name", () => {
        expect(eventOrganizers("Technology Consulting Association @ UW")).toEqual([
            expect.objectContaining({ profile: expect.objectContaining({ label: "TCA" }) }),
        ]);
        expect(eventOrganizers("Alexander Xavier")).toEqual([{ name: "Alexander Xavier", profile: null }]);
    });

    it("returns nothing for empty text", () => {
        expect(eventOrganizers("")).toEqual([]);
        expect(eventOrganizers("   ")).toEqual([]);
        expect(eventOrganizers(undefined)).toEqual([]);
    });
});

describe("organizations without a Resources card", () => {
    it("matches IUGA by its full name from the same data", () => {
        expect(organizerProfile("Informatics Undergraduate Association")).toEqual(organizerProfile("IUGA"));
    });
});
