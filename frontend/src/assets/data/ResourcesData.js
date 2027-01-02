/*
Purpose: Every resource on the Resources page, one record each. A record holds everything the page shows about it.

Expected Response Information:
- resources: a list of { rName, rDescription, rLink, rImage, rImageInset?, type, tags, offers?, summary }.
  - type: who runs it, one of resourceTypes in resourceTaxonomy.
  - tags: the record's other filter tags, each spelled as in resourceTaxonomy.
  - summary: one to three short bullets for the card, restating rDescription.
  - offers (clubs only, optional): what the club offers, from offerings in resourceTaxonomy, taken from the club's
    own site or posts.
*/
import uw_logo from "../logos/uw-logo.png";
import ischool_logo from "../logos/ischool-logo.png";
import canvas_logo from "../logos/canvas-logo.png";
import iqueeries_logo from "../logos/iqueeries-logo.png";
import winfo_logo from "../logos/winfo-logo.jpeg";
import binfo_logo from "../logos/binfo-logo.png";
import isaca_logo from "../logos/isaca-logo.png";
import imuslims_logo from "../logos/imuslims.webp";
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
import ijournal_logo from "../logos/ijournal.webp";
import pm_club_logo from "../logos/pm-club.webp";
import montlake_consulting_group_logo from "../logos/montlake-consulting-group.webp";
import uw_consulting_association_logo from "../logos/uw-consulting-association.webp";
import business_impact_group_logo from "../logos/business-impact-group.webp";
import information_consulting_group_logo from "../logos/information-consulting-group.webp";
import istartup_lab_logo from "../logos/istartup-lab.webp";
import swe_uw_logo from "../logos/swe-uw.webp";
import swecc_logo from "../logos/swecc.webp";
import web_impact_logo from "../logos/web-impact.webp";
import calma_logo from "../logos/calma.png";
import cip_logo from "../logos/cip.png";
import create_logo from "../logos/create.png";
import raise_logo from "../logos/raise.png";
import tascha_logo from "../logos/tascha.jpg";
import ace_lab_logo from "../logos/ace-lab.png";
import gamer_group_logo from "../logos/gamer-group.jpg";
import infoseeking_lab_logo from "../logos/infoseeking-lab.png";
import muse_logo from "../logos/muse.png";
import user_empowerment_lab_logo from "../logos/user-empowerment-lab.png";
import vsd_lab_logo from "../logos/vsd-lab.jpg";
import vsrs_logo from "../logos/vsrs.png";
import dub_group_logo from "../logos/dub-group.jpg";
import pit_un_logo from "../logos/pit-un.jpg";
import data_science_society_logo from "../logos/data-science-society.webp";
import interactive_intelligence_logo from "../logos/interactive-intelligence.webp";
import women_in_ux_logo from "../logos/women-in-ux.webp";
import ux_health_logo from "../logos/ux-health.webp";
import thinkcyber_logo from "../logos/thinkcyber.webp";
import batmans_kitchen_logo from "../logos/batmans-kitchen.webp";
import wicys_uw_logo from "../logos/wicys-uw.webp";

export const resources = [
  {
    "rName": "iSchool Student Services",
    "rDescription": "iSchool staff are here to help provide you with quality support throughout your iSchool experience as you explore, develop and pursue opportunities that align with your life and career goals. Advising hours and scheduling instructions are listed below for graduate admissions, academic and career advisors. Most programs host appointments online or in-person.",
    "rLink": "https://ischool.uw.edu/advising-support",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["Advising & Tutoring"],
    "summary": [
      "iSchool staff support you as you explore, develop, and pursue opportunities that align with your life and career goals",
      "Graduate admissions, academic, and career advisors, with advising hours and scheduling instructions",
      "Most programs host appointments online or in person",
    ],
  },
  {
    "rName": "iSchool Peer Advisors",
    "rDescription": "The Informatics Peer Advisor team meets with current INFO students and current UW students who are considering applying to the Informatics major.",
    "rLink": "https://ischool.uw.edu/advising-support/peer-advisors",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["Advising & Tutoring"],
    "summary": [
      "The Informatics Peer Advisor team meets with current INFO students",
      "Also meets with current UW students who are considering applying to the Informatics major",
    ],
  },
  {
    "rName": "UW CLUE Program",
    "rDescription": "CLUE is an academic support/tutoring program designed to help students succeed in their coursework at UW.",
    "rLink": "https://academicsupport.uw.edu/clue/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Advising & Tutoring"],
    "summary": [
      "Academic support and tutoring program",
      "Designed to help students succeed in their UW coursework",
    ],
  },
  {
    "rName": "iSchool Career Services (Canvas)",
    "rDescription": "The iSchool Career Services team is excited to help support you in meeting your professional development goals and navigating the job search process. Our team provides one-on-one advising, help with job search strategies and specific opportunities, resume and cover letter feedback, and interview advice and practice.",
    "rLink": "https://canvas.uw.edu/courses/1614908",
    "rImage": canvas_logo,
    "type": "iSchool",
    "tags": ["Jobs & Internships"],
    "summary": [
      "One-on-one advising for professional development goals and the job search",
      "Help with job search strategies and specific opportunities",
      "Resume and cover letter feedback, plus interview advice and practice",
    ],
  },
  {
    "rName": "iMentorship",
    "rDescription": "The mission of the iMentorship Program is to support students in the iSchool’s Bachelor of Science in Informatics and Master of Science in Information Management (MSIM) programs as they pursue their professional dreams by enabling each student to work closely, one-on-one, with an information professional who can provide insight, guidance and support, and can help the student jumpstart a professional network.",
    "rLink": "https://ischool.uw.edu/alumni/get-involved/imentorship",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["Jobs & Internships"],
    "summary": [
      "Work closely, one-on-one, with an information professional as you pursue your professional dreams",
      "They can provide insight, guidance, and support, and help you jumpstart a professional network",
      "For students in the BS in Informatics and Master of Science in Information Management (MSIM) programs",
    ],
  },
  {
    "rName": "Curricular Practical Training for F-1 Students",
    "rDescription": "Curricular Practical Training (CPT) is an opportunity for students on F-1 visas to learn practical skills related to their majors while studying at the University of Washington. CPT serves as a work authorization as students engage in different types of activities related to their major.",
    "rLink": "https://iss.washington.edu/f1-employment/off-campus-employment-f1/cpt/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Jobs & Internships"],
    "summary": [
      "Serves as work authorization for students on F-1 visas while studying at UW",
      "Learn practical skills related to your major through different types of activities",
    ],
  },
  {
    "rName": "Post Completion OPT for F-1 Students",
    "rDescription": "A Post-Completion OPT (Optional Practical Training) is a temporary work authorization provided to international students on F-1 visas in the United States.",
    "rLink": "https://iss.washington.edu/f1-employment/post-completion/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Jobs & Internships"],
    "summary": [
      "Temporary work authorization in the United States",
      "For international students on F-1 visas",
    ],
  },
  {
    "rName": "On-campus Employment for F-1 Students",
    "rDescription": "On-campus employment is a work option available to F-1 international students in the United States, allowing them to maintain their visa status while earning money and gaining work experience.",
    "rLink": "https://iss.washington.edu/f1-employment/on-campus/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Jobs & Internships"],
    "summary": [
      "On-campus work option for F-1 international students",
      "Earn money and gain work experience while maintaining your visa status",
    ],
  },
  {
    "rName": "Husky Health & Well-Being",
    "rDescription": "UW Seattle offers a wide range of health and wellness services, from exceptional medical care and counseling services to recreation classes, safety resources, peer health advocacy, trainings and more. Most services on this site are limited to currently enrolled UW Seattle students, while others are open to faculty, staff and the general public.",
    "rLink": "https://wellbeing.uw.edu/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Mental Health"],
    "summary": [
      "A wide range of health and wellness services at UW Seattle, including medical care and counseling",
      "Recreation classes, safety resources, peer health advocacy, trainings, and more",
      "Most services are limited to currently enrolled UW Seattle students, and some are open to faculty, staff, and the general public",
    ],
  },
  {
    "rName": "Leigh Eisele, LMHC, LCPC, NCC",
    "rDescription": "Clinical Mental Health Therapist and Liaison to the College of Built Environments and iSchool.",
    "rLink": "https://wellbeing.uw.edu/staff/leigh-eisele-lmhc-lcpc-ncc/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["Mental Health"],
    "summary": [
      "Clinical mental health therapist",
      "Liaison to the College of Built Environments and the iSchool",
    ],
  },
  {
    "rName": "iSchool Office of IDEAS",
    "rDescription": "At the iSchool, inclusion and connectedness are celebrated as essential components of academic excellence.",
    "rLink": "https://ischool.uw.edu/diversity",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["DEI"],
    "summary": [
      "Celebrates inclusion and connectedness at the iSchool as essential to academic excellence",
    ],
  },
  {
    "rName": "Diversity @ UW",
    "rDescription": "At the University of Washington, diversity, equity, inclusion and belonging are integral to excellence. We value and honor diverse identities, experiences, and perspectives, strive to create accessible, welcoming, and respectful learning environments, and promote access, opportunity, and justice for all.",
    "rLink": "https://www.washington.edu/diversity/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["DEI"],
    "summary": [
      "Diversity, equity, inclusion, and belonging as integral to excellence at UW",
      "Values and honors diverse identities, experiences, and perspectives",
      "Strives to create accessible, welcoming, and respectful learning environments and promotes access, opportunity, and justice for all",
    ],
  },
  {
    "rName": "Black in Informatics (Binfo)",
    "rDescription": "Black in Informatics is a community-driven organization dedicated to fostering the professional, academic, and personal development of Black students within the Informatics program. Its mission is to amplify the presence and successes of Black students in Informatics, guiding them throughout their journey at UW with resources, mentorship, and specialized learning experiences.",
    "rLink": "https://linktr.ee/binfouw",
    "rImage": binfo_logo,
    "type": "RSOs",
    "tags": ["iOrgs", "DEI"],
    "summary": [
      "Community-driven organization fostering the professional, academic, and personal development of Black students in Informatics",
      "Its mission is to amplify the presence and successes of Black students in Informatics",
      "Guides students through their UW journey with resources, mentorship, and specialized learning experiences",
    ],
  },
  {
    "rName": "iMuslims",
    "rDescription": "iMuslims is a student-led organization dedicated to providing Muslim students at the iSchool with resources and community that will allow them to thrive at UW and beyond. We empower students to be information and technology leaders by promoting connection, establishing networks, and building professional skills through event programming. All students are welcome at our events — you can keep up with our org by following us on Instagram @imuslims.uw.",
    "rLink": "https://www.instagram.com/imuslims.uw/",
    "rImage": imuslims_logo,
    "type": "RSOs",
    "tags": ["iOrgs", "DEI"],
    "summary": [
      "Student-led resources and community to help Muslim students at the iSchool thrive at UW and beyond",
      "Empowers students to be information and technology leaders through events that promote connection, establish networks, and build professional skills",
      "All students are welcome at events, and you can keep up with the org on Instagram @imuslims.uw",
    ],
  },
  {
    "rName": "iQueeries",
    "rDescription": "iQueeries provides a safe, positive, and nurturing space for LGBTQIA+ and supportive ally students in the Information School. It works to foster a strong, supportive queer community within the iSchool as well as UW at large, and to promote positive change and social justice within the field of information sciences. iQueeries is intersectional: all identities and experiences are welcome and encouraged to share their voices.",
    "rLink": "https://depts.washington.edu/ischoolq/",
    "rImage": iqueeries_logo,
    "type": "RSOs",
    "tags": ["iOrgs", "DEI"],
    "summary": [
      "Safe, positive, and nurturing space for LGBTQIA+ and supportive ally students in the iSchool",
      "Fosters a strong, supportive queer community in the iSchool and UW at large, and promotes positive change and social justice in the information sciences",
      "iQueeries is intersectional, and all identities and experiences are welcome and encouraged to share their voices",
    ],
  },
  {
    "rName": "ISACA",
    "rDescription": "ISACA aims to engage students who are interested in learning about information security and risk. This student group accomplishes this by hosting workshops and events that teach students about basic information security procedures and best practices.",
    "rLink": "https://www.instagram.com/isacauw/",
    "rImage": isaca_logo,
    "type": "RSOs",
    "tags": ["Cybersecurity"],
    "summary": [
      "For students interested in learning about information security and risk",
      "Workshops and events on basic information security procedures and best practices",
    ],
  },
  {
    "rName": "Women in Informatics (Winfo)",
    "rDescription": "Women in Informatics supports ways to empower women to thrive as producers of technology. Winfo is a supportive network of women in technology fields who provide students with mentorship, resources and support toward career development and academic pursuits.",
    "rLink": "https://ischool.uw.edu/diversity/resources/student-groups/winfo",
    "rImage": winfo_logo,
    "type": "RSOs",
    "tags": ["iOrgs", "DEI"],
    "offers": ["Hackathon", "Career panels"],
    "summary": [
      "Empowers women to thrive as producers of technology",
      "Supportive network of women in technology fields",
      "Mentorship, resources, and support for career development and academic pursuits",
    ],
  },
  {
    "rName": "DubHacks",
    "rDescription": "Student built. Community-driven. Future-focused. DubHacks is a tech and entrepreneurship non-profit in Seattle run by students at the University of Washington. We bring together students of all backgrounds to tackle the issues they are most passionate about.",
    "rLink": "https://dubhacks.co/",
    "rImage": dubhacks_logo,
    "type": "RSOs",
    "tags": ["Entrepreneurship", "Software Engineering"],
    "offers": ["Hackathon"],
    "summary": [
      "Student built, community-driven, and future-focused",
      "Tech and entrepreneurship nonprofit in Seattle run by UW students",
      "Brings together students of all backgrounds to tackle the issues they're most passionate about",
    ],
  },
  {
    "rName": "DubHacksNext",
    "rDescription": "Building Tomorrow's Founders. A 16-week program transforming exceptional UW students into funded startup founders through intensive mentorship, resources, and community at UW's Top Startup Incubator.",
    "rLink": "https://next.dubhacks.co/",
    "rImage": dubhacksnext_logo,
    "type": "RSOs",
    "tags": ["Entrepreneurship"],
    "offers": ["Projects"],
    "summary": [
      "Building tomorrow's founders",
      "16-week program turning exceptional UW students into funded startup founders",
      "Intensive mentorship, resources, and community at UW's top startup incubator",
    ],
  },
  {
    "rName": "Claude Builder Club @ UW",
    "rDescription": "Learn and build with AI. Backed by Claude.",
    "rLink": "https://linktr.ee/claudeatuofwa?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": claude_builder_club_logo,
    "type": "RSOs",
    "tags": ["Software Engineering", "DS/ML"],
    "offers": ["Hackathon"],
    "summary": [
      "Learn and build with AI",
      "Backed by Claude",
    ],
  },
  {
    "rName": "UX @ UW Club",
    "rDescription": "A community for students of all levels who want to grow their UX skills.",
    "rLink": "https://uxuw.framer.website/?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": ux_uw_logo,
    "type": "RSOs",
    "tags": ["UI/UX"],
    "offers": ["Career panels"],
    "summary": [
      "Community for students who want to grow their UX skills",
      "Open to students of all levels",
    ],
  },
  {
    "rName": "AWS Student Builder Group @ UW",
    "rDescription": "Helping Huskies explore, build & connect through cloud tech ☁️ Powered by AWS.",
    "rLink": "https://bio.site/awssbguw?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": aws_student_builder_group_logo,
    "type": "RSOs",
    "tags": ["Software Engineering"],
    "offers": ["Projects"],
    "summary": [
      "Helping Huskies explore, build, and connect through cloud tech",
      "Powered by AWS",
    ],
  },
  {
    "rName": "Product Space @ UW",
    "rDescription": "Cultivating tomorrow’s product leaders. Join a nationwide family of students in product today 💜",
    "rLink": "https://linktr.ee/uwproductspace_?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": product_space_logo,
    "rImageInset": true,
    "type": "RSOs",
    "tags": ["PM"],
    "offers": ["Projects", "Hackathon"],
    "summary": [
      "Cultivating tomorrow's product leaders",
      "Part of a nationwide family of students in product",
    ],
  },
  {
    "rName": "Figma @ UW",
    "rDescription": "Making design accessible for everyone ✨ Bringing Figma closer to UW 🐾💜",
    "rLink": "https://www.instagram.com/figmaatuw/",
    "rImage": figma_uw_logo,
    "type": "RSOs",
    "tags": ["UI/UX"],
    "offers": ["Hackathon"],
    "summary": [
      "Making design accessible for everyone",
      "Bringing Figma closer to UW",
    ],
  },
  {
    "rName": "Comet @ UW",
    "rDescription": "Browse at the speed of thought 🪐 Managed by Perplexity Campus Ambassadors :)",
    "rLink": "https://www.instagram.com/uwcomet/",
    "rImage": comet_logo,
    "type": "RSOs",
    "tags": ["DS/ML"],
    "summary": [
      "Browse at the speed of thought",
      "Managed by Perplexity Campus Ambassadors",
    ],
  },
  {
    "rName": "DubsTech",
    "rDescription": "UW's largest tech community. We host workshops, hackathons, and talks on design, data science, and software engineering.",
    "rLink": "https://linktr.ee/dubstech?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": dubstech_logo,
    "type": "RSOs",
    "tags": ["Software Engineering", "DS/ML", "UI/UX"],
    "offers": ["Hackathon"],
    "summary": [
      "UW's largest tech community",
      "Hosts workshops, hackathons, and talks",
      "Covers design, data science, and software engineering",
    ],
  },
  {
    "rName": "CSeed",
    "rDescription": "Inspiring engineering & design students at UW to build what they care about!",
    "rLink": "https://www.cseed.co/cseed-teams",
    "rImage": cseed_logo,
    "type": "RSOs",
    "tags": ["Entrepreneurship", "Software Engineering", "UI/UX"],
    "offers": ["Projects"],
    "summary": [
      "Inspiring engineering and design students at UW to build what they care about",
    ],
  },
  {
    "rName": "Husky Coding Project",
    "rDescription": "Your launchpad for tech teamwork @ the UW. Husky Coding Project is a student organization at University of Washington that aims to provide a space for students, regardless of major or background, to gain group project work experience within the tech field.",
    "rLink": "https://hcp-uw.com/",
    "rImage": husky_coding_project_logo,
    "type": "RSOs",
    "tags": ["Software Engineering"],
    "offers": ["Projects"],
    "summary": [
      "Your launchpad for tech teamwork at UW",
      "A space to gain group project work experience in the tech field",
      "Open to students regardless of major or background",
    ],
  },
  {
    "rName": "Technology Consulting Association @ UW",
    "rDescription": "The premier technology consultancy.",
    "rLink": "https://linktr.ee/tca_uw?utm_source=ig&utm_medium=social&utm_content=link_in_bio",
    "rImage": tca_logo,
    "type": "RSOs",
    "tags": ["Consulting"],
    "offers": ["Projects", "Career panels"],
    "summary": [
      "The premier technology consultancy",
    ],
  },
  {
    "rName": "iJournal",
    "rDescription": "iJournal is the UW Information School's student-run publication for thought pieces, research, opinions, and creative works about technology, information, and society.",
    "rLink": "https://www.ijournaluw.com/",
    "rImage": ijournal_logo,
    "type": "RSOs",
    "tags": ["iOrgs"],
    "summary": [
      "Student-run publication of the UW Information School",
      "Publishes student thought pieces, research, opinions, and creative works",
      "Takes submissions every quarter from undergraduates in any major",
    ],
  },
  {
    "rName": "Product Management Club @ UW",
    "rDescription": "Product Management Club @ UW is a workshop-style community that offers resources, mentorship, and opportunities to students interested in a career in product management. It helps members pursue associate product manager roles through networking events, interview preparation, and project workshops.",
    "rLink": "https://webimpactuw.github.io/pmclub-uw/",
    "rImage": pm_club_logo,
    "type": "RSOs",
    "tags": ["PM"],
    "offers": ["Projects", "Hackathon", "Career panels"],
    "summary": [
      "Workshop-style community for students interested in product management",
      "Resources and mentorship for pursuing associate product manager roles",
      "Networking events, interview preparation, and project workshops",
    ],
  },
  {
    "rName": "Montlake Consulting Group",
    "rDescription": "Montlake Consulting Group members consult on quarter-long strategy projects for Fortune 500 companies and startups, in teams of 4 to 5 consultants led by a student project manager. New members go through a quarter-long onboarding program that ends in a pitch deck competition.",
    "rLink": "https://montlakeconsulting.com/",
    "rImage": montlake_consulting_group_logo,
    "type": "RSOs",
    "tags": ["Consulting"],
    "offers": ["Projects", "Competition"],
    "summary": [
      "Quarter-long strategy projects for Fortune 500 companies and startups",
      "Teams of 4 to 5 consultants led by a student project manager",
      "New members train for a quarter, ending in a pitch deck competition",
    ],
  },
  {
    "rName": "UW Consulting Association (UWCA)",
    "rDescription": "UWCA helps members build consulting knowledge and professional skills through weekly meetings with speaker panels, firm events, and interview prep workshops. Its PIVOT program matches mentees in groups of 3 to 4 with an upperclass mentor for 7 weeks of workshops, and UWCA runs 3 to 5 client engagements every quarter.",
    "rLink": "https://www.uwconsulting.org/",
    "rImage": uw_consulting_association_logo,
    "type": "RSOs",
    "tags": ["Consulting"],
    "offers": ["Projects", "Competition", "Career panels"],
    "summary": [
      "Weekly meetings with speaker panels, firm events, and interview prep workshops",
      "PIVOT matches small groups with an upperclass mentor for 7 weeks of workshops",
      "3 to 5 client engagements every quarter",
    ],
  },
  {
    "rName": "Business Impact Group (BIG)",
    "rDescription": "Business Impact Group's student teams provide free consulting to small businesses, social impact organizations, and nonprofits, mainly on the west coast but also beyond it. Most new members begin in CORE, a quarter-long training series of weekly workshops.",
    "rLink": "https://www.uwbig.com/",
    "rImage": business_impact_group_logo,
    "type": "RSOs",
    "tags": ["Consulting"],
    "offers": ["Projects"],
    "summary": [
      "Free consulting for small businesses, social impact organizations, and nonprofits",
      "Clients mainly on the west coast, and some beyond it",
      "Most new members begin in CORE, a quarter of weekly training workshops",
    ],
  },
  {
    "rName": "Information Consulting Group (ICG)",
    "rDescription": "Information Consulting Group is a student-run RSO, affiliated with the iSchool, where Informatics and non-Informatics students deliver technology and strategy solutions to organizations. Its project teams do hands-on technical work, such as building websites, apps, and data tools, as well as strategy research. Members build skills across four tracks (data science and analytics, UI/UX design, software and technology, and cybersecurity), with workshops and networking to prepare for the consulting industry.",
    "rLink": "https://www.linkedin.com/company/washingtonicg",
    "rImage": information_consulting_group_logo,
    "type": "RSOs",
    "tags": ["Consulting", "Software Engineering", "DS/ML", "UI/UX"],
    "offers": ["Projects"],
    "summary": [
      "Student-run technology consulting RSO affiliated with the iSchool, open to every major",
      "Project teams build websites, apps, and data tools, and do strategy research",
      "Skill tracks in data science, UI/UX design, software, and cybersecurity",
    ],
  },
  {
    "rName": "iStartup Lab",
    "rDescription": "The iSchool's iStartup Lab helps students learn about entrepreneurship through courses and community events, meet other entrepreneurially minded iSchool students, and build new businesses and organizations. It offers micro grants to help iSchool startup teams with the upfront costs of launching, and its resources are open to students in every iSchool program.",
    "rLink": "https://startup.ischool.uw.edu/",
    "rImage": istartup_lab_logo,
    "type": "iSchool",
    "tags": ["Entrepreneurship", "Research"],
    "summary": [
      "Courses and community events about entrepreneurship",
      "Micro grants to help iSchool startup teams with upfront costs",
      "Open to students in every iSchool program",
    ],
  },
  {
    "rName": "Center for Advances in Libraries, Museums and Archives (CALMA)",
    "rDescription": "The Center for Advances in Libraries, Museums and Archives (CALMA) is an iSchool research center that studies systems of knowledge, their production, collection, and access. It connects researchers, educators, and professionals, with research on the well-being impact of libraries, archives, and museums, Indigenous sovereignty, and open and equitable access to information.",
    "rLink": "https://calma.ischool.uw.edu/",
    "rImage": calma_logo,
    "type": "iSchool",
    "tags": ["Research"],
    "summary": [
      "iSchool center studying how knowledge is produced, collected, and accessed",
      "Connects researchers, educators, and professionals in libraries, museums, and archives",
      "Research on well-being, Indigenous sovereignty, and open access to information",
    ],
  },
  {
    "rName": "Center for Digital Youth",
    "rDescription": "Researchers in the Center for Digital Youth explore how new and future technologies shape young people's lives, with the goal of digital experiences that support youth learning, well-being, and development. Its research covers areas such as teen well-being online, technology in early childhood, learning sciences and design, and AI and algorithmic literacy.",
    "rLink": "https://digitalyouth.uw.edu/",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["DS/ML", "UI/UX", "Research"],
    "summary": [
      "Studies the role of new technologies in young people's lives",
      "Aims for digital experiences that support youth learning, well-being, and development",
      "Research on teen well-being online, early childhood tech, design, and AI literacy",
    ],
  },
  {
    "rName": "Center for an Informed Public (CIP)",
    "rDescription": "The Center for an Informed Public (CIP) helps individuals, communities, and institutions navigate complex information environments, with interdisciplinary research and education on how misinformation and disinformation spread. Current UW students interested in working with the center can express interest through its online form.",
    "rLink": "https://www.cip.uw.edu/",
    "rImage": cip_logo,
    "type": "iSchool",
    "tags": ["Research"],
    "summary": [
      "Helps people and communities navigate complex information environments",
      "Research and education on how misinformation and disinformation spread",
      "UW students can express interest in working with the center",
    ],
  },
  {
    "rName": "Center for Research and Education on Accessible Technology and Experiences (CREATE)",
    "rDescription": "The Center for Research and Education on Accessible Technology and Experiences (CREATE) works to make technology accessible and to make the world accessible through technology, with research on areas such as AI and machine learning, device and desktop access, mobility, and physical computing. UW students interested in accessibility can become student members, who are eligible for minigrants to support accessibility research projects.",
    "rLink": "https://create.uw.edu/",
    "rImage": create_logo,
    "type": "iSchool",
    "tags": ["DS/ML", "UI/UX", "Research"],
    "summary": [
      "Works to make technology accessible, and the world accessible through technology",
      "Research on AI, device and desktop access, mobility, and physical computing",
      "Student members can get minigrants for accessibility research projects",
    ],
  },
  {
    "rName": "Institute for Neurodiversity and Employment",
    "rDescription": "The Institute for Neurodiversity and Employment works to create meaningful employment opportunities and career experiences for neurodivergent people, bringing together scholars and practitioners from many disciplines. Its research investigates effective employment practices, assistive technologies, and mental health and behavioral support for employment.",
    "rLink": "https://neurodiversity.uw.edu/",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["Research", "DEI"],
    "summary": [
      "Creates employment opportunities and career experiences for neurodivergent people",
      "Brings together scholars and practitioners from many disciplines",
      "Research on employment practices, assistive technology, and support for employment",
    ],
  },
  {
    "rName": "RAISE",
    "rDescription": "RAISE is a center at the UW Information School working toward AI that serves the public good, builds trust, and supports open innovation. Its research covers AI for the public sector and the sciences, how AI systems justify their claims, and small, open models that communities can adapt and govern, and students are welcome to join its community.",
    "rLink": "https://raise.uw.edu/",
    "rImage": raise_logo,
    "type": "iSchool",
    "tags": ["DS/ML", "Research"],
    "summary": [
      "Works toward AI that serves the public good and builds trust",
      "Research on AI for the public sector, how AI justifies claims, and open models",
      "Students can join its community and contact faculty whose work matches theirs",
    ],
  },
  {
    "rName": "Technology & Social Change Group (TASCHA)",
    "rDescription": "The Technology & Social Change Group (TASCHA) is a center for multidisciplinary research at the UW Information School that explores the role of digital technologies in building more open, inclusive, and equitable societies, with a particular focus on underrepresented and marginalized groups. Its projects include research on internet connectivity in public libraries and a gamified approach to building resilience to misinformation.",
    "rLink": "https://tascha.uw.edu/",
    "rImage": tascha_logo,
    "type": "iSchool",
    "tags": ["Research"],
    "summary": [
      "Studies how digital technology can build open, inclusive, and equitable societies",
      "Particular focus on underrepresented and marginalized groups",
      "Projects on public library internet access and misinformation resilience",
    ],
  },
  {
    "rName": "Accessible Computing Experiences Lab (ACE Lab)",
    "rDescription": "The Accessible Computing Experiences Lab (ACE Lab) brings together information scientists and computer scientists to do original research in human-computer interaction. Its mission is to create interactive technologies that improve people's access to and experience of computers and information, especially for people with disabilities, using approaches such as AI, sensing, user modeling, and design thinking. Undergraduates and master's students interested in an HCI research project can contact the lab, and should expect to take part for at least two quarters.",
    "rLink": "https://depts.washington.edu/acelab/",
    "rImage": ace_lab_logo,
    "rImageInset": true,
    "type": "iSchool",
    "tags": ["DS/ML", "UI/UX", "Research"],
    "summary": [
      "HCI research by information scientists and computer scientists",
      "Builds technology that improves access to computers, especially for people with disabilities",
      "Undergraduates and master's students can ask about joining a research project",
    ],
  },
  {
    "rName": "Code & Cognition Lab",
    "rDescription": "The Code & Cognition Lab studies the human aspects of programming, with students defining their own projects within the scope of its director's interests. Its current interests include programmable media that supports all learners' abilities and languages, and culturally responsive computing teaching, and UW undergraduate and master's students can join through the lab's Wordplay project, an accessible, multilingual educational programming language.",
    "rLink": "https://faculty.washington.edu/ajko/lab",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["Software Engineering", "Research"],
    "summary": [
      "Studies the human side of programming",
      "Research on accessible, multilingual programming and culturally responsive computing teaching",
      "UW undergrad and master's students can join through its Wordplay project",
    ],
  },
  {
    "rName": "Design and Social Justice Studio",
    "rDescription": "The Design and Social Justice Studio is an interdisciplinary research group that examines the ethical and political dimensions of emerging technologies. Grounded in a commitment to social justice, it explores how values shape design and research practices, with an emphasis on equity, access, and inclusion, in a collaborative, cross-disciplinary environment that values diverse perspectives.",
    "rLink": "https://faculty.washington.edu/nassimi/studio/",
    "rImage": ischool_logo,
    "type": "iSchool",
    "tags": ["UI/UX", "Research"],
    "summary": [
      "Studies the ethics and politics of emerging technologies",
      "Explores how values shape design and research, with a focus on equity",
      "Collaborative, cross-disciplinary research environment",
    ],
  },
  {
    "rName": "GAMER Group",
    "rDescription": "The GAMER Group explores new ideas and approaches for organizing and providing access to video games and interactive media, particularly from a user-centered perspective, including understanding user behavior related to games and using games for informal learning. Students can apply to volunteer on its research projects, and students looking for game-related Capstone projects can find opportunities with the group.",
    "rLink": "https://gamer.ischool.uw.edu/",
    "rImage": gamer_group_logo,
    "type": "iSchool",
    "tags": ["Research"],
    "summary": [
      "Research on organizing and providing access to video games and interactive media",
      "Studies user behavior around games and games for informal learning",
      "Students can apply to volunteer or find game-related Capstone projects",
    ],
  },
  {
    "rName": "InfoSeeking Lab",
    "rDescription": "The InfoSeeking Lab does research and education in information and data sciences, with a focus on information seeking, retrieval, behavior, and social media. Its current projects include auditing large language models and studying proactive and personalized agents, and students interested in joining as funded students or volunteers can contact the lab.",
    "rLink": "https://infoseeking.org/",
    "rImage": infoseeking_lab_logo,
    "rImageInset": true,
    "type": "iSchool",
    "tags": ["DS/ML", "Research"],
    "summary": [
      "Research in information and data sciences",
      "Focus on information seeking, retrieval, behavior, and social media",
      "Students can contact the lab about joining as funded students or volunteers",
    ],
  },
  {
    "rName": "MUSE Research Lab",
    "rDescription": "MUSE is an iSchool research lab that studies how and what people learn in museums, especially critical thinking, cognition, play, and social-emotional development. Its researchers also study the role of museums in psychological well-being, and emotions such as awe and empathy that shape both learning and well-being in museums.",
    "rLink": "https://sites.google.com/uw.edu/jjluke/research",
    "rImage": muse_logo,
    "type": "iSchool",
    "tags": ["Research"],
    "summary": [
      "Studies how and what people learn in museums",
      "Focus on critical thinking, cognition, play, and social-emotional development",
      "Research on museums and well-being, including awe and empathy",
    ],
  },
  {
    "rName": "User Empowerment Lab",
    "rDescription": "The User Empowerment Lab studies the ways popular technologies create distraction, compulsion, and outrage, and designs new systems, apps, and interactions to help people feel empowered rather than exploited. Its research areas include social media design, dark patterns, human-AI interaction, and technology and parenting, and current UW students can volunteer in the lab through its interest form.",
    "rLink": "https://www.userempowerment.org/",
    "rImage": user_empowerment_lab_logo,
    "type": "iSchool",
    "tags": ["DS/ML", "UI/UX", "Research"],
    "summary": [
      "Studies how popular technologies create distraction and compulsion",
      "Designs systems, apps, and interactions that empower users",
      "UW students can volunteer in the lab through its interest form",
    ],
  },
  {
    "rName": "Value Sensitive Design Lab (VSD Lab)",
    "rDescription": "The Value Sensitive Design Lab (VSD Lab) works on value sensitive design, an approach to designing technology that accounts for human values in a principled and systematic way throughout the design process. It connects the people who design systems and interfaces with the people who understand the values of the stakeholders affected by them, and designs toolkits and methods for this work.",
    "rLink": "https://vsdesign.org/",
    "rImage": vsd_lab_logo,
    "type": "iSchool",
    "tags": ["UI/UX", "Research"],
    "summary": [
      "Research on designing technology around human values",
      "Connects system designers with people who understand stakeholders' values",
      "Designs toolkits and methods for value sensitive design",
    ],
  },
  {
    "rName": "Visualization Studies Research Studio (VSRS)",
    "rDescription": "The Visualization Studies Research Studio (VSRS) is a collective of interdisciplinary faculty, students, community members, and researchers that uses qualitative and design methods to work with critical image-making as a form of inquiry and social interaction. Its projects support inclusive, ethical, and appropriate visualization practices, in areas such as picturing health for collaborative decision making and visual materials for participatory sciences.",
    "rLink": "https://vsrs.ischool.uw.edu/",
    "rImage": vsrs_logo,
    "rImageInset": true,
    "type": "iSchool",
    "tags": ["UI/UX", "Research"],
    "summary": [
      "Uses image-making as a form of inquiry and communication",
      "Supports inclusive, ethical, and appropriate visualization practices",
      "Projects on health decision making and participatory sciences",
    ],
  },
  {
    "rName": "DUB Group",
    "rDescription": "DUB, short for Design, Use, Build, is a grassroots alliance of faculty, students, researchers, and industry partners across UW who share ideas and collaborate on research in human-computer interaction and design. It holds a weekly lunch seminar and an annual Community Day, and students can get involved by coming to the seminar or joining its mailing lists and Slack, while undergraduates can also take part in its summer research activities.",
    "rLink": "https://dub.washington.edu/",
    "rImage": dub_group_logo,
    "rImageInset": true,
    "type": "UW",
    "tags": ["UI/UX", "Research"],
    "summary": [
      "Alliance of UW faculty, students, and industry partners in HCI and design",
      "Weekly lunch seminar and an annual Community Day",
      "Students can join the seminar, mailing lists, Slack, and summer undergrad research",
    ],
  },
  {
    "rName": "Public Interest Technology University Network (PIT-UN)",
    "rDescription": "The Public Interest Technology University Network (PIT-UN) is a collaboration among dozens of higher education institutions building the field of public interest technology, by growing a new generation of civic-minded technologists and digitally fluent policy leaders. UW's effort is led by the Information School, working with the School of Law, the Allen School, and the Evans School, and students interested in working with it can reach out through its online form.",
    "rLink": "https://pit-un.uw.edu/",
    "rImage": pit_un_logo,
    "type": "UW",
    "tags": ["Research"],
    "summary": [
      "Network of universities building the field of public interest technology",
      "Grows civic-minded technologists and digitally fluent policy leaders",
      "Students interested in working with the UW effort can reach out through its form",
    ],
  },
  {
    "rName": "Tech Policy Lab",
    "rDescription": "The Tech Policy Lab is an interdisciplinary collaboration at UW, founded by faculty from the Allen School, the Information School, and the School of Law, that aims to enhance technology policy through research, education, and thought leadership. It works to bridge the gap between technologists and policymakers, with research on areas such as adversarial machine learning and cybersecurity and bias in training data for language systems, and it has a mailing list to follow its work.",
    "rLink": "https://techpolicylab.uw.edu/",
    "rImage": uw_logo,
    "type": "UW",
    "tags": ["DS/ML", "Cybersecurity", "Research"],
    "summary": [
      "Works to improve technology policy through research, education, and thought leadership",
      "Bridges the gap between technologists and policymakers",
      "Research on areas such as AI, cybersecurity, and bias in training data",
    ],
  },
  {
    "rName": "Society of Women Engineers UW (SWE UW)",
    "rDescription": "SWE UW is a student organization that empowers women and nonbinary engineers to find success in their careers, with programs and events that help more than 500 students build their network. It welcomes both members and non-members, and has scholarships for students who can't pay for membership.",
    "rLink": "https://sweuw.org/",
    "rImage": swe_uw_logo,
    "type": "RSOs",
    "tags": ["Software Engineering", "DEI"],
    "offers": ["Career panels"],
    "summary": [
      "Supports women and nonbinary engineers in their careers",
      "Programs and events for more than 500 students",
      "Welcomes members and non-members, with membership scholarships",
    ],
  },
  {
    "rName": "Software Engineering Career Club (SWECC)",
    "rDescription": "SWECC is a student-led community that helps aspiring software engineers build the skills, experience, and connections to succeed in tech, through hands-on projects, mentorship, workshops, and a peer network. Its programs include mock interviews, mentorship from upperclassmen and alumni, and SWECC Labs, where students build open source projects together.",
    "rLink": "https://www.swecc.org/",
    "rImage": swecc_logo,
    "type": "RSOs",
    "tags": ["Software Engineering", "Jobs & Internships"],
    "offers": ["Projects"],
    "summary": [
      "Student-led community for aspiring software engineers",
      "Mock interviews and mentorship from upperclassmen and alumni",
      "SWECC Labs, where students build open source projects together",
    ],
  },
  {
    "rName": "Web Impact UW",
    "rDescription": "Web Impact is a UW RSO that teaches web design and development in weekly workshops for all skill levels. Its student teams build free websites for local communities and organizations in the Seattle area, prioritizing underserved communities.",
    "rLink": "https://webimpactuw.org/",
    "rImage": web_impact_logo,
    "type": "RSOs",
    "tags": ["Software Engineering", "UI/UX", "PM"],
    "offers": ["Projects"],
    "summary": [
      "Weekly web design and development workshops for all skill levels",
      "Student teams build free websites for Seattle-area organizations",
      "Projects prioritize underserved communities",
    ],
  },
  {
    "rName": "Data Science Society at UW",
    "rDescription": "The Data Science Society at UW makes data science accessible to students from all disciplines, and welcomes all UW students regardless of discipline or experience level. Members learn through hands-on workshops, mentorship, and team projects in data science and AI.",
    "rLink": "https://data-science-society-at-uw.github.io/club-website/",
    "rImage": data_science_society_logo,
    "type": "RSOs",
    "tags": ["DS/ML"],
    "offers": ["Projects", "Hackathon", "Career panels"],
    "summary": [
      "Makes data science accessible to students from all disciplines",
      "Open to all UW students at any experience level",
      "Hands-on workshops, mentorship, and team data science projects",
    ],
  },
  {
    "rName": "interactive intelligence (i2)",
    "rDescription": "interactive intelligence (i2) is UW's student-led NeuroAI education and research organization. Its Intro Course teaches the fundamentals of machine learning and neuroscience to students with no prior background, and its Research Room takes members through a research project over two quarters, from first question to final poster.",
    "rLink": "https://uw-i2.org/",
    "rImage": interactive_intelligence_logo,
    "type": "RSOs",
    "tags": ["DS/ML"],
    "offers": ["Projects"],
    "summary": [
      "Student-led NeuroAI education and research organization",
      "Intro course on machine learning and neuroscience, no background needed",
      "Research Room takes members from first question to final poster over two quarters",
    ],
  },
  {
    "rName": "Women in UX",
    "rDescription": "Women in UX is a community for women and gender-expansive designers that connects women at UW in user experience and related fields through community and career-building events. It hosts an annual conference, industry networking, and portfolio reviews, and is open to undergraduate and graduate students of any gender.",
    "rLink": "https://students.washington.edu/wiux/",
    "rImage": women_in_ux_logo,
    "type": "RSOs",
    "tags": ["UI/UX", "DEI"],
    "offers": ["Career panels"],
    "summary": [
      "Community for women and gender-expansive designers",
      "An annual conference, industry networking, and portfolio reviews",
      "Open to undergraduate and graduate students of any gender",
    ],
  },
  {
    "rName": "UX Health @ UW",
    "rDescription": "UX Health @ UW empowers students at the University of Washington to improve healthcare through research and design.",
    "rLink": "https://www.instagram.com/uxhealthuw/",
    "rImage": ux_health_logo,
    "type": "RSOs",
    "tags": ["UI/UX"],
    "offers": ["Projects"],
    "summary": [
      "Empowers UW students to improve healthcare through research and design",
    ],
  },
  {
    "rName": "ThinkCyber UW",
    "rDescription": "ThinkCyber UW is an inclusive, hands-on cybersecurity community for all backgrounds.",
    "rLink": "https://linktr.ee/thinkcyberuw",
    "rImage": thinkcyber_logo,
    "type": "RSOs",
    "tags": ["Cybersecurity"],
    "summary": [
      "Inclusive, hands-on cybersecurity community for all backgrounds",
    ],
  },
  {
    "rName": "Batman's Kitchen",
    "rDescription": "Batman's Kitchen is a cybersecurity club at UW Seattle, welcoming to every level of experience. It holds weekly talks, and its members train for and host competitions where teams solve security challenges.",
    "rLink": "https://www.batmans.kitchen/",
    "rImage": batmans_kitchen_logo,
    "type": "RSOs",
    "tags": ["Cybersecurity"],
    "offers": ["Competition"],
    "summary": [
      "Cybersecurity club at UW Seattle, open to every level of experience",
      "Weekly talks, plus competitions where teams solve security challenges",
    ],
  },
  {
    "rName": "WiCyS UW",
    "rDescription": "WiCyS UW is the University of Washington student chapter of Women in CyberSecurity, promoting women in cybersecurity through networking, career insights, and workshops.",
    "rLink": "https://www.instagram.com/wicys.uw/",
    "rImage": wicys_uw_logo,
    "type": "RSOs",
    "tags": ["Cybersecurity", "DEI"],
    "summary": [
      "UW student chapter of Women in CyberSecurity",
      "Networking, career insights, and workshops for women in cybersecurity",
    ],
  },
];
