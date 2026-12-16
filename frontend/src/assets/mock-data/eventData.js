/*
Purpose: A year of made-up events for local development, so the calendar can be checked when full.

- buildEventYear(now) returns events from four months back to eight months ahead of now.
- SAMPLE_EVENTS is what local development shows: MockUpcomingEvents.js plus this year.

The worst cases land in the next two weeks: crowded days (16 events, 4 at the same minute),
text that cannot wrap, multi-day, all-day and past-midnight events.
*/

import { addDays, set, startOfDay } from "date-fns";
import { mockUpcomingEvents } from "./MockUpcomingEvents";
import bowling from "../gallery/bowling.jpeg";
import gamenight from "../gallery/gamenight.jpg";
import groups from "../gallery/groups.jpg";
import panelists from "../gallery/panelists.jpg";

const DIETARY = { qId: "year-dietary", qString: "Any dietary restrictions?" };
const MAJOR = { qId: "year-major", qString: "Are you an Informatics major, intended major, or other?" };

const LONG_DESCRIPTION = [
    "Join us for an evening that covers a lot of ground. We'll start with short introductions, then break into small groups by interest so everyone gets time to talk.",
    "Bring questions about classes, internships, research, or anything else on your mind. Snacks are provided, and there will be vegetarian, vegan, and gluten-free options.",
    "If you can't stay for the whole event, drop in whenever works for you. Slides and notes will be shared afterward in the IUGA Discord for anyone who missed it.",
    "This event is open to all Informatics students, intended majors, and anyone curious about the program. No experience or preparation needed.",
].join(" ");

// Organizers are IUGA and the groups on the Resources page; the events are invented.
const t = (name, organizers, location, hours, rsvp, d, image) => ({ name, organizers, location, hours, rsvp, description: d, image });
const TEMPLATES = {
    Academic: [
        t("Course Registration Q&A", "IUGA x iSchool Peer Advisors", "MGH 420", 1, "off", "Peer advisors answer questions about next quarter's INFO courses, prerequisites, and planning a schedule that leaves room for a capstone."),
        t("Informatics Major Application Workshop", "iSchool Peer Advisors", "MGH 241", 1, "questions", "For intended majors applying this cycle. Walk through the application, the personal statement, and how to talk about projects you've done."),
        t("INFO 201 Study Session", "IUGA", "Odegaard Library 220", 2, "off", "Drop-in study time before the problem set is due. Upper-division students will be around to help with R and data wrangling.", groups),
        t("Research Opportunities Info Session", "iSchool Student Services", "Zoom (link sent after RSVP)", 1, "questions", "Hear from undergraduates doing research with iSchool faculty, and learn how to reach out to a lab."),
        t("Quarterly Town Hall", "IUGA", "MGH 120", 1, "on", "Tell IUGA what's working and what isn't in the Informatics program. Advisors and student representatives will be there to listen."),
        t("SQL Practice Night", "DubsTech", "TBD", 2, "off", "Work through practice queries in pairs, from SELECT basics to window functions. Laptops recommended."),
        t("Security Fundamentals Study Group", "ISACA", "MGH 058", 1.5, "on", "Review core security and audit concepts together, with practice questions for anyone considering a certification."),
        t("Intro to Building with Claude", "Claude Builder Club @ UW", "Kane 110", 1.5, "on", "A hands-on session on building small tools with an AI model's API. No prior experience needed; bring a laptop."),
        t("Cloud Basics Workshop", "AWS Student Builder Group @ UW", "MGH 231", 2, "questions", "Deploy a simple web app step by step and learn what each cloud service is doing along the way."),
        t("Tutoring Hours: Stats and Programming", "UW CLUE Program", "Mary Gates Hall Commons", 3, "off", "Evening drop-in tutoring for statistics and intro programming courses."),
    ],
    Social: [
        t("Game Night", "IUGA", "MGH 120", 3, "on", "Board games, card games, and snacks. Come for an hour or stay all night.", gamenight),
        t("Bowling Night", "IUGA", "HUB Games Area", 2, "questions", "Shoes and lanes are covered. Come meet other Informatics students.", bowling),
        t("Coffee Chat", "Women in Informatics (Winfo)", "Café on the Ave", 1, "off", "A low-key coffee hour to meet Winfo members and hear what the club is planning this quarter."),
        t("Boba Social", "Black in Informatics (Binfo)", "Red Square", 1.5, "off", "Grab boba and meet Binfo members. Everyone is welcome."),
        t("Iftar Gathering", "iMuslims", "HUB 145", 2, "questions", "Break the fast together with food and community. Open to everyone."),
        t("Queer in Tech Mixer", "iQueeries", "MGH 288", 2, "on", "Meet LGBTQ+ students and allies in Informatics over snacks and conversation."),
        t("Movie Night", "IUGA x Women in Informatics (Winfo)", "Kane 120", 2.5, "on", "A movie, popcorn, and a short discussion afterward."),
        t("Picnic on the Quad", "IUGA", "The Quad (rain location: MGH 120)", 2, "questions", "Food, lawn games, and good company. We'll move indoors if it rains."),
        t("Design Jam Social", "Figma @ UW", "MGH 271", 2, "off", "Casual design challenges in small teams, with prizes for the funniest prototypes."),
    ],
    Career: [
        t("Industry Panel: Breaking into Product Management", "Product Space @ UW", "HUB 334", 1.5, "questions", "Product managers share how they got their first role and what the job looks like day to day.", panelists),
        t("Resume & LinkedIn Workshop", "IUGA x iSchool Career Services", "MGH 241", 1, "on", "Bring a draft resume. Career advisors and upperclassmen will give one-on-one feedback."),
        t("Mock Interview Night", "Husky Coding Project", "MGH 420", 2, "questions", "Practice technical and behavioral interviews with peers who have been through internship recruiting."),
        t("Alumni Mixer", "IUGA x iMentorship", "HUB 332", 2, "link", "Meet Informatics alumni working across industry, government, and nonprofits."),
        t("Hackathon Info Session", "DubHacks", "Kane 220", 1, "off", "Everything about the upcoming hackathon: tracks, teams, travel, and how to apply."),
        t("First Hackathon Workshop", "DubHacksNext", "MGH 231", 1.5, "on", "Never been to a hackathon? Learn how to scope an idea, split work, and demo in two minutes."),
        t("UX Portfolio Review", "UX @ UW Club", "MGH 271", 2, "questions", "Get feedback on your case studies from designers and senior students."),
        t("Startup Founder Fireside Chat", "CSeed", "HUB 214", 1.5, "on", "Student founders talk about starting a company while in school and what they would do differently."),
        t("Consulting Case Workshop", "Technology Consulting Association @ UW", "MGH 254", 1.5, "questions", "Learn how to structure a tech consulting case, then practice with a partner."),
        t("Product Pitch Night", "Comet @ UW", "Kane 110", 2, "on", "Teams pitch product ideas to a panel of students and alumni. Come to pitch or to watch."),
        t("CPT and OPT Info Session for F-1 Students", "iSchool Student Services", "Online", 1, "off", "How internship work authorization works for F-1 students, with time for questions."),
    ],
};

const ALL_TEMPLATES = Object.entries(TEMPLATES).flatMap(([category, list]) =>
    list.map((template) => ({ ...template, category })),
);

// Sunday first.
const EVENTS_PER_WEEKDAY = [0, 2, 1, 2, 1, 1, 0];
const START_TIMES = ["12:00", "17:30", "19:00"];

// In days from today.
const BUSY_WEEK = { from: 14, to: 20 };
const BUSY_MONTH = { from: 30, to: 59 };

const CROWDED_DAYS = [0, 2, 7];

const at = (day, time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return set(day, { hours, minutes, seconds: 0, milliseconds: 0 });
};

const rsvpFields = (style) => ({
    rsvpEnabled: style === "on" || style === "questions",
    showParticipants: style === "on",
    participants: style === "on" ? 12 : 0,
    rsvpQuestions: style === "questions" ? [DIETARY, MAJOR] : [],
    ...(style === "link" && { eAltLink: { title: "Sign up on the alumni form", url: "https://example.com/iuga-sample-signup" } }),
});

const makeEvent = (id, day, time, template) => {
    const start = at(day, time);
    return {
        eId: `year-${id}`,
        eName: template.name,
        eStartDate: start.toISOString(),
        eEndDate: new Date(start.getTime() + template.hours * 60 * 60 * 1000).toISOString(),
        eLocation: template.location,
        eOrganizers: template.organizers,
        eDescription: template.description,
        eLabels: [template.category],
        ...(template.image && { eThumbnailPath: template.image }),
        ...rsvpFields(template.rsvp),
    };
};

const isBreak = (day) => {
    const month = day.getMonth();
    const date = day.getDate();
    const isWinterBreak = (month === 11 && date > 18) || (month === 0 && date < 4);
    const isSummer = month === 6 || month === 7;
    return isWinterBreak || isSummer;
};

const isBetween = (offset, { from, to }) => offset >= from && offset <= to;

const eventCount = (offset, day) => {
    if (isBreak(day)) return 0;
    const usual = EVENTS_PER_WEEKDAY[day.getDay()];
    const isBusy = isBetween(offset, BUSY_WEEK) || isBetween(offset, BUSY_MONTH);
    return isBusy && usual > 0 ? usual + 1 : usual;
};

const crowdedDay = (name, day, times) =>
    times.map((time, index) => makeEvent(`${name}-${index}`, day, time, ALL_TEMPLATES[index % ALL_TEMPLATES.length]));

const EIGHT_TIMES = ["10:30", "12:00", "13:30", "15:30", "17:00", "17:30", "18:00", "19:00"];
const FIFTEEN_TIMES = ["12:00", "12:00", "12:00", "09:00", "09:30", "10:00", "10:30", "11:00",
    "11:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30"];

const handPlacedEvents = (today) => {
    const day = (offset) => addDays(today, offset);
    const template = (name) => ALL_TEMPLATES.find((each) => each.name === name);
    return [
        ...crowdedDay("today", day(0), EIGHT_TIMES),
        ...crowdedDay("next-week", day(7), EIGHT_TIMES),
        ...crowdedDay("worst-day", day(2), FIFTEEN_TIMES),
        {
            ...makeEvent("unbreakable", day(2), "12:00", template("Mock Interview Night")),
            eName: "InformaticsCareerAndInternshipKickoffSessionForEveryoneInTheMajor",
            eLocation: "Mary Gates Hall, Room 420, enter through the north doors by the Quad and take the elevator to the fourth floor",
            eDescription: "A name with no spaces and a very long location, to check text wraps instead of overflowing its card.",
        },
        {
            ...makeEvent("long-text", day(3), "18:00", template("Game Night")),
            eName: "End-of-Quarter Informatics Community Celebration, Awards Night, and Open Mic with Free Food for Everyone",
            eOrganizers: "IUGA x Women in Informatics (Winfo) x Black in Informatics (Binfo) x iQueeries x iMuslims x UX @ UW Club x iSchool Student Services",
            eDescription: LONG_DESCRIPTION,
        },
        {
            ...makeEvent("short", day(4), "12:00", template("Boba Social")),
            eName: "Boba",
            eDescription: "Boba.",
        },
        {
            ...makeEvent("two-categories", day(5), "16:00", template("Research Opportunities Info Session")),
            eName: "Capstone Sponsor Meet & Greet",
            eDescription: "Meet organizations sponsoring next year's capstone projects and hear what kinds of problems they bring.",
            eLabels: ["Academic", "Career"],
        },
        {
            ...makeEvent("no-category", day(6), "13:00", template("Course Registration Q&A")),
            eName: "General Meeting (no category)",
            eLabels: [],
        },
        {
            ...makeEvent("multi-day", day(9), "09:00", template("First Hackathon Workshop")),
            eName: "Informatics Hackathon Weekend",
            eDescription: "A three-day hackathon for beginners and veterans alike. Meals provided; teams form on the first morning.",
            eEndDate: at(day(11), "17:00").toISOString(),
            eLocation: "MGH 2nd floor",
            eOrganizers: "IUGA x DubHacks x Women in Informatics (Winfo)",
        },
        {
            ...makeEvent("past-midnight", day(10), "21:00", template("Movie Night")),
            eName: "Late Movie Marathon",
            eDescription: "Three movies back to back. Leave whenever you like; the last one ends after midnight.",
            eEndDate: at(day(11), "01:30").toISOString(),
        },
        {
            ...makeEvent("all-day", day(12), "00:00", template("CPT and OPT Info Session for F-1 Students")),
            eName: "Virtual Career Fair (all day)",
            eDescription: "Drop into virtual employer booths any time during the day. Bring a resume link.",
            eEndDate: at(day(12), "23:59").toISOString(),
        },
        {
            ...makeEvent("past-multi-day", day(-20), "10:00", template("Resume & LinkedIn Workshop")),
            eName: "Resume Review Week",
            eDescription: "Drop off your resume any day this week and get written feedback within two days.",
            eEndDate: at(day(-16), "16:00").toISOString(),
        },
    ];
};

export const buildEventYear = (now = new Date()) => {
    const today = startOfDay(now);
    const events = handPlacedEvents(today);
    let next = 0;
    for (let offset = -120; offset <= 240; offset += 1) {
        if (CROWDED_DAYS.includes(offset)) continue;
        const day = addDays(today, offset);
        const count = eventCount(offset, day);
        for (let index = 0; index < count; index += 1) {
            const template = ALL_TEMPLATES[next % ALL_TEMPLATES.length];
            next += 1;
            events.push(makeEvent(`${offset}-${index}`, day, START_TIMES[index], template));
        }
    }
    return events;
};

export const SAMPLE_EVENTS = [...mockUpcomingEvents, ...buildEventYear()];
