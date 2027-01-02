import { allTags, labelsOf, offerings, tagForCategory, tagGroups } from "./resourceTaxonomy";

const groupTags = (label) => tagGroups.find((group) => group.label === label).tags;

describe("resource tags", () => {
    test("sorts resources by who runs them and what they help with", () => {
        expect(groupTags("Category")).toEqual(["RSOs", "iSchool", "UW"]);
        expect(groupTags("Support")).toEqual(["Advising & Tutoring", "Jobs & Internships", "Mental Health", "DEI"]);
    });

    test("offers Research, then the eight club areas, under Focus", () => {
        expect(groupTags("Focus")).toEqual([
            "Research",
            "iOrgs", "PM", "Consulting", "Entrepreneurship", "Software Engineering", "DS/ML", "UI/UX", "Cybersecurity",
        ]);
        expect(tagGroups.map(({ label }) => label)).toEqual(["Category", "Support", "Focus"]);
    });

    // Every club is social, so these say nothing on Resources; Events keeps them.
    test("has no Social, Career or Community tag", () => {
        ["Social", "Career", "Community"].forEach((tag) => expect(allTags).not.toContain(tag));
    });

    test("opens each of the original page's categories as a tag", () => {
        expect(Object.values(tagForCategory)).toEqual([
            "Advising & Tutoring", "Jobs & Internships", "RSOs", "Mental Health", "DEI",
        ]);
        Object.values(tagForCategory).forEach((tag) => expect(allTags).toContain(tag));
    });

    test("names four things a club can offer, none of them a filter", () => {
        expect(offerings).toEqual(["Projects", "Hackathon", "Competition", "Career panels"]);
        offerings.forEach((offer) => expect(allTags).not.toContain(offer));
    });

    test("labels a resource with its type, then its tags", () => {
        expect(labelsOf({ type: "RSOs", tags: ["Projects"] })).toEqual(["RSOs", "Projects"]);
    });
});
