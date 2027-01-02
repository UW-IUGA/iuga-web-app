import { readdirSync, statSync } from "node:fs";
import { resources } from "./ResourcesData";
import { allTags, clubAreas, offerings, resourceTypes, tagGroups } from "./resourceTaxonomy";

const typeTags = tagGroups.find((group) => group.label === "Category").tags;

describe("resource records", () => {
    test("gives every resource one to three summary bullets", () => {
        resources.forEach(({ rName, summary }) => {
            expect(summary.length, rName).toBeGreaterThanOrEqual(1);
            expect(summary.length, rName).toBeLessThanOrEqual(3);
        });
    });

    test("writes bullets without colons or semicolons", () => {
        resources
            .flatMap(({ summary }) => summary)
            .forEach((text) => expect(text).not.toMatch(/[:;]/));
    });

    // Names are shown, sorted, searched and matched by Start Here as written, so stray spaces would show up.
    test("writes names, descriptions and links without surrounding spaces", () => {
        resources.forEach(({ rName, rDescription, rLink }) => {
            [rName, rDescription, rLink].forEach((text) => expect(text, rName).toBe(text.trim()));
        });
    });

    test("files the career office, F-1 work resources and the career club under Jobs & Internships", () => {
        const jobs = resources.filter(({ tags }) => tags.includes("Jobs & Internships")).map(({ rName }) => rName);
        expect(jobs.sort()).toEqual([
            "Curricular Practical Training for F-1 Students",
            "On-campus Employment for F-1 Students",
            "Post Completion OPT for F-1 Students",
            "Software Engineering Career Club (SWECC)",
            "iMentorship",
            "iSchool Career Services (Canvas)",
        ]);
    });

    // An empty filter only ever leads to "No resources match".
    test("has at least one resource for every filter", () => {
        const empty = allTags.filter((tag) => !resources.some(({ type, tags }) => type === tag || tags.includes(tag)));
        expect(empty).toEqual([]);
    });

    // An iSchool or UW group can also sit in a focus (such as the iStartup Lab), so only clubs need one.
    test("files every club under at least one focus", () => {
        resources.filter(({ type }) => type === resourceTypes.CLUB).forEach(({ rName, tags }) => {
            expect(tags.some((tag) => clubAreas.includes(tag)), `${rName} has no focus`).toBe(true);
        });
    });

    // The iSchool student club list this page is built from, by area, plus the clubs the page already had (marked).
    // A club whose own description names more than one area is listed under each.
    test("lists every club on the club list under each of its focuses", () => {
        const clubsByArea = {
            iOrgs: [
                "Black in Informatics (Binfo)", "Women in Informatics (Winfo)", "iQueeries", "iMuslims", "iJournal",
            ],
            PM: ["Product Management Club @ UW", "Product Space @ UW", "Web Impact UW"],
            Consulting: [
                "Montlake Consulting Group", "UW Consulting Association (UWCA)",
                "Technology Consulting Association @ UW", "Business Impact Group (BIG)",
                "Information Consulting Group (ICG)",
            ],
            Entrepreneurship: ["DubHacks", "DubHacksNext", "iStartup Lab", "CSeed"],
            "Software Engineering": [
                "Husky Coding Project", "Society of Women Engineers UW (SWE UW)", "DubHacks", "CSeed", "DubsTech",
                "Software Engineering Career Club (SWECC)", "Web Impact UW",
                "Information Consulting Group (ICG)",
                "AWS Student Builder Group @ UW", "Claude Builder Club @ UW", // not on the club list
                // research centers, groups and partnerships
                "Code & Cognition Lab",
            ],
            "DS/ML": [
                "DubsTech", "Data Science Society at UW", "interactive intelligence (i2)",
                "Information Consulting Group (ICG)",
                "Claude Builder Club @ UW", "Comet @ UW", // not on the club list
                // research centers, groups and partnerships
                "Center for Digital Youth", "RAISE",
                "Center for Research and Education on Accessible Technology and Experiences (CREATE)",
                "Accessible Computing Experiences Lab (ACE Lab)", "InfoSeeking Lab", "User Empowerment Lab",
                "Tech Policy Lab",
            ],
            "UI/UX": [
                "UX @ UW Club", "Women in UX", "UX Health @ UW", "CSeed", "DubsTech", "Web Impact UW",
                "Information Consulting Group (ICG)",
                "Figma @ UW", // not on the club list
                // research centers, groups and partnerships
                "Center for Digital Youth",
                "Center for Research and Education on Accessible Technology and Experiences (CREATE)",
                "Accessible Computing Experiences Lab (ACE Lab)", "Design and Social Justice Studio",
                "User Empowerment Lab", "Value Sensitive Design Lab (VSD Lab)",
                "Visualization Studies Research Studio (VSRS)",
                "DUB Group",
            ],
            Cybersecurity: [
                "ThinkCyber UW", "Batman's Kitchen", "ISACA", "WiCyS UW",
                // research centers, groups and partnerships
                "Tech Policy Lab",
            ],
        };
        Object.entries(clubsByArea).forEach(([area, names]) => {
            const inArea = resources.filter(({ tags }) => tags.includes(area)).map(({ rName }) => rName);
            expect(inArea.sort(), area).toEqual([...names].sort());
        });
    });

    // Identity-based clubs also count as DEI support.
    test("files the identity-based clubs under DEI too", () => {
        const dei = resources.filter(({ type, tags }) => type === resourceTypes.CLUB && tags.includes("DEI"));
        expect(dei.map(({ rName }) => rName).sort()).toEqual([
            "Black in Informatics (Binfo)", "Society of Women Engineers UW (SWE UW)", "WiCyS UW", "Women in Informatics (Winfo)",
            "Women in UX", "iMuslims", "iQueeries",
        ].sort());
    });

    // From each club's own site or posts; a club with no offering found has none listed.
    test("lists offerings only on clubs, each spelled as in the taxonomy and listed once", () => {
        resources.filter(({ offers }) => offers).forEach(({ rName, type, offers }) => {
            expect(type, rName).toBe(resourceTypes.CLUB);
            offers.forEach((offer) => expect(offerings, `${rName} offers "${offer}"`).toContain(offer));
            expect(new Set(offers).size, rName).toBe(offers.length);
        });
    });

    // Reviewed against each club's own pages: MCG's training ends in a pitch deck competition, DSS advertises team
    // projects, and neither ICG nor i2 runs career panels.
    test("lists the reviewed offerings for MCG, ICG, i2 and the Data Science Society", () => {
        const offersOf = (name) => resources.find(({ rName }) => rName === name).offers;
        expect(offersOf("Montlake Consulting Group")).toEqual(["Projects", "Competition"]);
        expect(offersOf("Information Consulting Group (ICG)")).toEqual(["Projects"]);
        expect(offersOf("interactive intelligence (i2)")).toEqual(["Projects"]);
        expect(offersOf("Data Science Society at UW")).toEqual(["Projects", "Hackathon", "Career panels"]);
    });

    test("links every resource over https", () => {
        resources.filter(({ rLink }) => rLink).forEach(({ rName, rLink }) => expect(rLink, rName).toMatch(/^https:\/\//));
    });

    test("gives every club a logo", () => {
        resources
            .filter(({ type }) => type === resourceTypes.CLUB)
            .forEach(({ rName, rImage }) => expect(rImage, rName).toBeTruthy());
    });

    // Logos load on a page of 40+ cards, so each stays small.
    test("keeps WebP logos at 30 KB or less and every logo under 100 KB", () => {
        const dir = "src/assets/logos";
        readdirSync(dir).forEach((file) => {
            const size = statSync(`${dir}/${file}`).size;
            expect(size, file).toBeLessThanOrEqual(file.endsWith(".webp") ? 30 * 1024 : 100 * 1024);
        });
    });

    // A typo in a tag would otherwise drop the resource from that filter without any sign.
    test("spells every type and tag as the filters do", () => {
        resources.forEach(({ rName, type, tags }) => {
            expect(typeTags, `${rName} has type "${type}"`).toContain(type);
            tags.forEach((tag) => expect(allTags, `${rName} has tag "${tag}"`).toContain(tag));
        });
    });
});
