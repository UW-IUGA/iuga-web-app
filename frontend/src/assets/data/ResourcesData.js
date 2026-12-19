import { resourceTags } from './Enum';
import uw_logo from "../logos/uw-logo.png";
import ischool_logo from "../logos/ischool-logo.png";
import canvas_logo from "../logos/canvas-logo.png";
import iqueeries_logo from "../logos/iqueeries-logo.png";
import winfo_logo from "../logos/winfo-logo.jpeg";
import binfo_logo from "../logos/binfo-logo.png";
import isaca_logo from "../logos/isaca-logo.png";
import imuslims_logo from "../logos/imuslims-logo.jpeg";
import aws_student_builder_group_logo from "../logos/aws-student-builder-group.jpg";
import claude_builder_club_logo from "../logos/claude-builder-club-uw.jpg";
import comet_logo from "../logos/comet-uw.jpg";
import cseed_logo from "../logos/cseed.jpg";
import dubhacks_logo from "../logos/dubhacks.jpg";
import dubhacksnext_logo from "../logos/dubhacksnext.jpg";
import dubstech_logo from "../logos/dubstech.jpg";
import figma_uw_logo from "../logos/figma-uw.jpg";
import husky_coding_project_logo from "../logos/husky-coding-project.png";
import tca_logo from "../logos/tca.jpg";
import ux_uw_logo from "../logos/ux-uw.jpg";
import product_space_logo from "../logos/product-space-logo-trimmed.webp";

export const resources = {
  [resourceTags.ACADEMIC]: [
    {
      "rName": "iSchool Student Services",
      "rDescription": "iSchool staff are here to help provide you with quality support throughout your iSchool experience as you explore, develop and pursue opportunities that align with your life and career goals. Advising hours and scheduling instructions are listed below for graduate admissions, academic and career advisors. Most programs host appointments online or in-person.",
      "rLink": "https://ischool.uw.edu/advising-support",
      "rImage": ischool_logo,
    },
    {
      "rName": "iSchool Peer Advisors",
      "rDescription": "The Informatics Peer Advisor team meets with current INFO students and current UW students who are considering applying to the Informatics major.",
      "rLink": "https://ischool.uw.edu/advising-support/peer-advisors",
      "rImage": ischool_logo,
    },
    {
      "rName": "UW CLUE Program",
      "rDescription": "CLUE is an academic support/tutoring program designed to help students succeed in their coursework at UW.",
      "rLink": "https://academicsupport.uw.edu/clue/",
      "rImage": uw_logo,
    },
  ],
  [resourceTags.CAREER]: [
    {
      "rName": "iSchool Career Services (Canvas)",
      "rDescription": "The iSchool Career Services team is excited to help support you in meeting your professional development goals and navigating the job search process. Our team provides one-on-one advising, help with job search strategies and specific opportunities, resume and cover letter feedback, and interview advice and practice.",
      "rLink": "https://canvas.uw.edu/courses/1614908",
      "rImage": canvas_logo,
    },
    {
      "rName": "iMentorship",
      "rDescription": "The mission of the iMentorship Program is to support students in the iSchool’s Bachelor of Science in Informatics and Master of Science in Information Management (MSIM) programs as they pursue their professional dreams by enabling each student to work closely, one-on-one, with an information professional who can provide insight, guidance and support, and can help the student jumpstart a professional network.",
      "rLink": "https://ischool.uw.edu/alumni/get-involved/imentorship",
      "rImage": ischool_logo,
    },
    {
      "rName": "Curricular Practical Training for F-1 Students",
      "rDescription": "Curricular Practical Training (CPT) is an opportunity for students on F-1 visas to learn practical skills related to their majors while studying at the University of Washington. CPT serves as a work authorization as students engage in different types of activities related to their major.",
      "rLink": "https://iss.washington.edu/f1-employment/off-campus-employment-f1/cpt/",
      "rImage": uw_logo,
    },
    {
      "rName": "Post Completion OPT for F-1 Students",
      "rDescription": "A Post-Completion OPT (Optional Practical Training) is a temporary work authorization provided to international students on F-1 visas in the United States.",
      "rLink": "https://iss.washington.edu/f1-employment/post-completion/",
      "rImage": uw_logo,
    },
    {
      "rName": "On-campus Employment for F-1 Students",
      "rDescription": "On-campus employment is a work option available to F-1 international students in the United States, allowing them to maintain their visa status while earning money and gaining work experience.",
      "rLink": "https://iss.washington.edu/f1-employment/on-campus/",
      "rImage": uw_logo,
    },
  ],
  [resourceTags.MENTAL_HEALTH]: [
    {
      "rName": "Husky Health & Well-Being",
      "rDescription": "UW Seattle offers a wide range of health and wellness services, from exceptional medical care and counseling services to recreation classes, safety resources, peer health advocacy, trainings and more. Most services on this site are limited to currently enrolled UW Seattle students, while others are open to faculty, staff and the general public.",
      "rLink": "https://wellbeing.uw.edu/",
      "rImage": uw_logo,
    },
    {
      "rName": "Leigh Eisele, LMHC, LCPC, NCC",
      "rDescription": "Clinical Mental Health Therapist and Liaison to the College of Built Environments and iSchool.",
      "rLink": "https://wellbeing.uw.edu/staff/leigh-eisele-lmhc-lcpc-ncc/",
      "rImage": uw_logo,
    },
  ],
  [resourceTags.DEI]: [
    {
      "rName": "iSchool Office of IDEAS ",
      "rDescription": "At the iSchool, inclusion and connectedness are celebrated as essential components of academic excellence.",
      "rLink": "https://ischool.uw.edu/diversity",
      "rImage": ischool_logo,
    },
    {
      "rName": "Diversity @ UW",
      "rDescription": "At the University of Washington, diversity, equity, inclusion and belonging are integral to excellence. We value and honor diverse identities, experiences, and perspectives, strive to create accessible, welcoming, and respectful learning environments, and promote access, opportunity, and justice for all.",
      "rLink": "https://www.washington.edu/diversity/",
      "rImage": uw_logo,
    },
  ],
  [resourceTags.COMMUNITY]: [
    {
      "rName": "Black in Informatics (Binfo)",
      "rShortName": "BINFO",
      "rAliases": ["Black in Informatics"],
      "rDescription": "Black in Informatics is a community-driven organization dedicated to fostering the professional, academic, and personal development of Black students within the Informatics program. Its mission is to amplify the presence and successes of Black students in Informatics, guiding them throughout their journey at UW with resources, mentorship, and specialized learning experiences.",
      "rLink": "https://linktr.ee/binfouw",
      "rImage": binfo_logo,
    },
    {
      "rName": "iMuslims",
      "rDescription": "iMuslims is a student-led organization dedicated to providing Muslim students at the iSchool with resources and community that will allow them to thrive at UW and beyond. We empower students to be information and technology leaders by promoting connection, establishing networks, and building professional skills through event programming. All students are welcome at our events — you can keep up with our org by following us on Instagram @imuslims.uw.",
      "rLink": "https://www.instagram.com/imuslims.uw/",
      "rImage": imuslims_logo,
    },
    {
      "rName": "iQueeries",
      "rDescription": "iQueeries provides a safe, positive, and nurturing space for LGBTQIA+ and supportive ally students in the Information School. It works to foster a strong, supportive queer community within the iSchool as well as UW at large, and to promote positive change and social justice within the field of information sciences. iQueeries is intersectional: all identities and experiences are welcome and encouraged to share their voices.",
      "rLink": "https://depts.washington.edu/ischoolq/",
      "rImage": iqueeries_logo,
    },
    {
      "rName": "ISACA",
      "rDescription": "ISACA aims to engage students who are interested in learning about information security and risk. This student group accomplishes this by hosting workshops and events that teach students about basic information security procedures and best practices.",
      "rLink": "https://www.instagram.com/isacauw/",
      "rImage": isaca_logo,
    },
    {
      "rName": "Women in Informatics (Winfo)",
      "rShortName": "WINFO",
      "rAliases": ["Women in Informatics"],
      "rDescription": "Women in Informatics supports ways to empower women to thrive as producers of technology. Winfo is a supportive network of women in technology fields who provide students with mentorship, resources and support toward career development and academic pursuits.",
      "rLink": "http://winfo.ischool.uw.edu/",
      "rImage": winfo_logo,
    },
    {
      "rName": "DubHacks",
      "rDescription": "Student built. Community-driven. Future-focused. DubHacks is a tech and entrepreneurship non-profit in Seattle run by students at the University of Washington. We bring together students of all backgrounds to tackle the issues they are most passionate about.",
      "rLink": "https://dubhacks.co/",
      "rImage": dubhacks_logo,
    },
    {
      "rName": "DubHacksNext",
      "rDescription": "Building Tomorrow's Founders. A 16-week program transforming exceptional UW students into funded startup founders through intensive mentorship, resources, and community at UW's Top Startup Incubator.",
      "rLink": "https://next.dubhacks.co/",
      "rImage": dubhacksnext_logo,
    },
    {
      "rName": "Claude Builder Club @ UW",
      "rDescription": "Learn and build with AI. Backed by Claude.",
      "rLink": "https://linktr.ee/claudeatuofwa?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": claude_builder_club_logo,
    },
    {
      "rName": "UX @ UW Club",
      "rDescription": "A community for students of all levels who want to grow their UX skills.",
      "rLink": "https://uxuw.framer.website/?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": ux_uw_logo,
    },
    {
      "rName": "AWS Student Builder Group @ UW",
      "rDescription": "Helping Huskies explore, build & connect through cloud tech ☁️ Powered by AWS.",
      "rLink": "https://bio.site/awssbguw?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": aws_student_builder_group_logo,
    },
    {
      "rName": "Product Space @ UW",
      "rDescription": "Cultivating tomorrow’s product leaders. Join a nationwide family of students in product today 💜",
      "rLink": "https://linktr.ee/uwproductspace_?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": product_space_logo,
      "rImageInset": true,
    },
    {
      "rName": "Figma @ UW",
      "rDescription": "Making design accessible for everyone ✨ Bringing Figma closer to UW 🐾💜",
      "rLink": "https://www.instagram.com/figmaatuw/",
      "rImage": figma_uw_logo,
    },
    {
      "rName": "Comet @ UW",
      "rDescription": "Browse at the speed of thought 🪐 Managed by Perplexity Campus Ambassadors :)",
      "rLink": "https://www.instagram.com/uwcomet/",
      "rImage": comet_logo,
    },
    {
      "rName": "DubsTech",
      "rDescription": "UW's largest tech community. We host workshops, hackathons, and talks on design, data science, and software engineering.",
      "rLink": "https://linktr.ee/dubstech?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": dubstech_logo,
    },
    {
      "rName": "CSeed",
      "rDescription": "Inspiring engineering & design students at UW to build what they care about!",
      "rLink": "https://www.cseed.co/cseed-teams",
      "rImage": cseed_logo,
    },
    {
      "rName": "Husky Coding Project",
      "rDescription": "Your launchpad for tech teamwork @ the UW. Husky Coding Project is a student organization at University of Washington that aims to provide a space for students, regardless of major or background, to gain group project work experience within the tech field.",
      "rLink": "https://hcp-uw.com/",
      "rImage": husky_coding_project_logo,
    },
    {
      "rName": "Technology Consulting Association @ UW",
      "rShortName": "TCA",
      "rAliases": ["Technology Consulting Association"],
      "rDescription": "The premier technology consultancy.",
      "rLink": "https://linktr.ee/tca_uw?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
      "rImage": tca_logo,
    },
  ],
}

// Organizations that host events but are not listed on the Resources page.
// Same fields as a resource; rPage is the site page their name links to.
// rImageWordmark marks a wide logo drawn in the page's text colour, shown
// as-is like the navbar logo rather than on a disc.
export const unlistedOrganizations = [
  {
    "rName": "Informatics Undergraduate Association",
    "rShortName": "IUGA",
    "rDescription": "The student association for Informatics undergraduates at the UW iSchool.",
    "rPage": "/about",
    "rImage": "/iuga-logo.png",
    "rImageWordmark": true,
  },
]
