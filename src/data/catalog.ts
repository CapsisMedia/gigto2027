export const CATEGORIES = [
  "Design",
  "Development",
  "Writing",
  "Video",
  "Marketing",
  "Audio",
  "Business",
  "AI",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Level = "New" | "Rising" | "Pro" | "Top Rated";
export type Experience = "Entry" | "Intermediate" | "Expert";

export type PackageTier = {
  name: "Basic" | "Standard" | "Premium";
  price: number;
  days: number;
  revisions: string;
  includes: string[];
};

export type Seller = {
  id: string;
  name: string;
  title: string;
  location: string;
  level: Level;
  rating: number;
  reviews: number;
  hourly: number;
  success: number;
  languages: string[];
  skills: string[];
  bio: string;
  available: boolean;
  since: string;
  response: string;
};

export type Gig = {
  id: string;
  sellerId: string;
  title: string;
  category: Category;
  blurb: string;
  about: string;
  tags: string[];
  rating: number;
  reviews: number;
  orders: number;
  packages: [PackageTier, PackageTier, PackageTier];
  /** Account id of the freelancer who published it. Absent on built-in sample gigs. */
  postedBy?: string;
};

export type Job = {
  id: string;
  title: string;
  client: string;
  category: Category;
  kind: "Fixed" | "Hourly";
  budgetLabel: string;
  budgetSort: number;
  posted: string;
  proposals: number;
  description: string;
  skills: string[];
  experience: Experience;
  duration: string;
  paymentVerified: boolean;
  milestones: boolean;
  /** Account id of the client who posted it. Absent on built-in sample briefs. */
  postedBy?: string;
};

export type Contest = {
  id: string;
  title: string;
  category: Category;
  prize: number;
  entries: number;
  daysLeft: number;
  brief: string;
  must: string[];
};

export type Review = {
  id: string;
  gigId: string;
  sellerId: string;
  author: string;
  country: string;
  rating: number;
  when: string;
  text: string;
  packageName: string;
};

export const ME: Seller = {
  id: "me",
  name: "You",
  title: "Independent specialist",
  location: "Your studio",
  level: "Rising",
  rating: 5,
  reviews: 0,
  hourly: 65,
  success: 100,
  languages: ["English"],
  skills: ["Whatever you offer"],
  bio: "This is you. Gigs you publish and briefs you post are listed for every account on this site.",
  available: true,
  since: "Today",
  response: "Now",
};

export const SELLERS: Seller[] = [
  {
    id: "s1",
    name: "Lena Ortiz",
    title: "Brand designer",
    location: "Lisbon",
    level: "Top Rated",
    rating: 4.9,
    reviews: 86,
    hourly: 85,
    success: 99,
    languages: ["English", "Portuguese"],
    skills: ["Identity", "Art direction", "Guidelines", "Typography"],
    bio: "Lena builds identities that still feel like the founder wrote them. She works in a small type-first studio and refuses logos that need a paragraph to explain.",
    available: true,
    since: "2019",
    response: "1 hour",
  },
  {
    id: "s2",
    name: "Marco Voss",
    title: "Product engineer",
    location: "Berlin",
    level: "Pro",
    rating: 4.8,
    reviews: 66,
    hourly: 70,
    success: 97,
    languages: ["English", "German"],
    skills: ["React", "TypeScript", "Landing pages", "APIs"],
    bio: "Marco ships interfaces that match the Figma and stay fast. He would rather cut a section than invent a dashboard nobody asked for.",
    available: true,
    since: "2018",
    response: "2 hours",
  },
  {
    id: "s3",
    name: "Amina Diallo",
    title: "Illustrator",
    location: "Dakar",
    level: "Rising",
    rating: 5,
    reviews: 22,
    hourly: 45,
    success: 100,
    languages: ["English", "French"],
    skills: ["Editorial", "Character", "Packaging", "Print"],
    bio: "Amina draws for magazines and food brands. Her pictures have weight and a little weather in them — never stock-smooth gradients.",
    available: true,
    since: "2023",
    response: "3 hours",
  },
  {
    id: "s4",
    name: "Kenji Sato",
    title: "Editor",
    location: "Osaka",
    level: "Pro",
    rating: 4.9,
    reviews: 71,
    hourly: 55,
    success: 98,
    languages: ["English", "Japanese"],
    skills: ["YouTube", "Captions", "Color", "Shorts"],
    bio: "Kenji cuts long interviews into episodes people finish. He captions properly, keeps the ums when they matter, and trims them when they don't.",
    available: false,
    since: "2020",
    response: "5 hours",
  },
  {
    id: "s5",
    name: "Priya Nair",
    title: "Writer",
    location: "Bengaluru",
    level: "Top Rated",
    rating: 5,
    reviews: 122,
    hourly: 40,
    success: 100,
    languages: ["English", "Hindi"],
    skills: ["Essays", "SEO", "Product copy", "Voice"],
    bio: "Priya writes like a person who has used the product. She will not stuff a keyword into a sentence that was already fine.",
    available: true,
    since: "2017",
    response: "30 min",
  },
  {
    id: "s6",
    name: "Sofia Almeida",
    title: "Content strategist",
    location: "São Paulo",
    level: "Pro",
    rating: 4.7,
    reviews: 40,
    hourly: 50,
    success: 96,
    languages: ["English", "Portuguese"],
    skills: ["Social systems", "Calendars", "Campaigns", "Analytics"],
    bio: "Sofia plans a month of posts before anyone opens a design tool. The grid is a consequence of the calendar, not the other way around.",
    available: true,
    since: "2021",
    response: "4 hours",
  },
  {
    id: "s7",
    name: "Elias Berg",
    title: "Sound designer",
    location: "Stockholm",
    level: "Rising",
    rating: 4.8,
    reviews: 15,
    hourly: 60,
    success: 95,
    languages: ["English", "Swedish"],
    skills: ["Sonic logos", "Mixing", "Foley", "Ads"],
    bio: "Elias makes the two-second sound a product plays when it succeeds. He sends three directions, not thirty.",
    available: true,
    since: "2022",
    response: "6 hours",
  },
  {
    id: "s8",
    name: "Noah Adler",
    title: "Story strategist",
    location: "New York",
    level: "Top Rated",
    rating: 4.9,
    reviews: 33,
    hourly: 120,
    success: 99,
    languages: ["English"],
    skills: ["Pitch decks", "Narrative", "Fundraising", "Workshops"],
    bio: "Noah has sat in the room the deck is for. He cuts slides until an investor can retell the company without them.",
    available: false,
    since: "2016",
    response: "1 day",
  },
  {
    id: "s9",
    name: "Hana Kim",
    title: "Interface engineer",
    location: "Seoul",
    level: "Pro",
    rating: 4.9,
    reviews: 27,
    hourly: 90,
    success: 98,
    languages: ["English", "Korean"],
    skills: ["React", "Design systems", "Dashboards", "Accessibility"],
    bio: "Hana turns messy product UI into a system other engineers can extend. She files the empty states, not just the happy path.",
    available: true,
    since: "2019",
    response: "2 hours",
  },
  {
    id: "s10",
    name: "Rafael Costa",
    title: "AI operator",
    location: "Mexico City",
    level: "Rising",
    rating: 4.8,
    reviews: 18,
    hourly: 65,
    success: 97,
    languages: ["English", "Spanish"],
    skills: ["Support workflows", "Prompt systems", "Eval", "Zapier"],
    bio: "Rafael wires models into inboxes so a person still presses send. He measures drafts that were used, not drafts that were generated.",
    available: true,
    since: "2024",
    response: "1 hour",
  },
];

const pkg = (
  name: PackageTier["name"],
  price: number,
  days: number,
  revisions: string,
  includes: string[],
): PackageTier => ({ name, price, days, revisions, includes });

export const GIGS: Gig[] = [
  {
    id: "g1",
    sellerId: "s1",
    title: "A quiet brand system for a new company",
    category: "Design",
    blurb: "Wordmark, symbol, color, and type — enough to look like you meant it.",
    about:
      "You get a system, not a folder of variations. I start from the name and the one sentence you want people to repeat, then draw until the mark works in one color on a receipt. Guidelines are short on purpose: logo use, type, color, and three things you should never do.",
    tags: ["logo", "identity", "guidelines", "brand"],
    rating: 4.9,
    reviews: 86,
    orders: 214,
    packages: [
      pkg("Basic", 180, 4, "2", ["Primary wordmark", "Two colorways", "PNG and SVG"]),
      pkg("Standard", 420, 7, "4", [
        "Wordmark and symbol",
        "Palette and type pairing",
        "Social avatar and cover",
        "One-page guidelines",
      ]),
      pkg("Premium", 980, 12, "Unlimited", [
        "Full identity suite",
        "Stationery and deck cover",
        "Guidelines PDF",
        "Two revision rounds with your team",
      ]),
    ],
  },
  {
    id: "g2",
    sellerId: "s2",
    title: "A landing page that explains the product",
    category: "Development",
    blurb: "One page, real copy structure, responsive, and ready to deploy.",
    about:
      "I design and build a single marketing page in React. Sections are only the ones your buyer needs: what it is, who it is for, proof, price, and a next step. You bring the rough copy. I will push back if a section is doing nothing.",
    tags: ["landing page", "react", "marketing site"],
    rating: 4.8,
    reviews: 54,
    orders: 121,
    packages: [
      pkg("Basic", 350, 5, "2", ["One responsive page", "Up to 5 sections", "Deployed preview"]),
      pkg("Standard", 680, 8, "3", [
        "Page plus a simple CMS-free blog index",
        "Form wired to your email",
        "Basic analytics snippet",
      ]),
      pkg("Premium", 1200, 12, "5", [
        "Marketing page and two subpages",
        "Component handoff notes",
        "Performance pass",
        "One week of small fixes",
      ]),
    ],
  },
  {
    id: "g3",
    sellerId: "s3",
    title: "Editorial illustrations for a launch",
    category: "Design",
    blurb: "A set of pictures with one hand, for a site, a deck, or a package.",
    about:
      "I draw a family of images — not one hero and a pile of unrelated icons. You get sketches first, then color. Final files are print-ready and web-cropped. Faces stay generic unless you have a reason to depict a real person.",
    tags: ["illustration", "editorial", "packaging"],
    rating: 5,
    reviews: 22,
    orders: 64,
    packages: [
      pkg("Basic", 95, 4, "2", ["One hero illustration", "Two crops", "PNG"]),
      pkg("Standard", 260, 8, "3", ["Four illustrations in one style", "Sketches included", "SVG or PNG"]),
      pkg("Premium", 540, 14, "4", [
        "Eight-piece set",
        "Packaging or site layout advice",
        "Source files",
      ]),
    ],
  },
  {
    id: "g4",
    sellerId: "s4",
    title: "YouTube episode, cut and captioned",
    category: "Video",
    blurb: "A talking-head or interview cut with captions people can actually read.",
    about:
      "Send the raw recording and the one thing the episode must leave behind. I cut for pace, color-match a simple grade, and caption with punctuation. Shorts are extra cuts from the same timeline, not a different video.",
    tags: ["youtube", "edit", "captions"],
    rating: 4.9,
    reviews: 71,
    orders: 188,
    packages: [
      pkg("Basic", 75, 3, "2", ["Up to 10 minutes finished", "Jump cuts and music bed", "SRT captions"]),
      pkg("Standard", 180, 5, "3", [
        "Up to 20 minutes",
        "B-roll inserts from what you send",
        "Thumbnail stills",
        "Two shorts",
      ]),
      pkg("Premium", 360, 7, "4", [
        "Up to 40 minutes",
        "Chapter markers",
        "End screen and titles",
        "Four shorts",
      ]),
    ],
  },
  {
    id: "g5",
    sellerId: "s5",
    title: "Four essays with a point of view",
    category: "Writing",
    blurb: "Search-aware articles that sound like your company, not a content mill.",
    about:
      "I interview you for thirty minutes, then write four pieces aimed at questions your buyers already type. Each essay has a thesis, sources, and a title that is not a trick. You can publish them as-is.",
    tags: ["seo", "blog", "essays"],
    rating: 5,
    reviews: 103,
    orders: 240,
    packages: [
      pkg("Basic", 60, 3, "1", ["One 800-word essay", "Title options", "Meta description"]),
      pkg("Standard", 220, 7, "2", ["Four essays", "Internal link suggestions", "One revision each"]),
      pkg("Premium", 480, 12, "3", [
        "Eight essays",
        "A topic map for the quarter",
        "Editor's notes on your existing posts",
      ]),
    ],
  },
  {
    id: "g6",
    sellerId: "s6",
    title: "A month of social, planned not sprayed",
    category: "Marketing",
    blurb: "Calendar, captions, and shot list. You still press publish.",
    about:
      "I build a four-week calendar around one campaign idea, not thirty unrelated tips. You get captions in your voice, a shot list your team can actually capture, and a note on what to ignore if the week goes sideways.",
    tags: ["social", "calendar", "instagram"],
    rating: 4.7,
    reviews: 40,
    orders: 97,
    packages: [
      pkg("Basic", 120, 4, "1", ["12 posts planned", "Captions", "Hashtag set that is short"]),
      pkg("Standard", 280, 6, "2", [
        "20 posts",
        "Stories prompts",
        "Shot list",
        "One review call",
      ]),
      pkg("Premium", 520, 10, "3", [
        "Full month plus a launch week",
        "Ad variants for the best three posts",
        "Simple results sheet",
      ]),
    ],
  },
  {
    id: "g7",
    sellerId: "s7",
    title: "A sonic logo and a thirty-second bed",
    category: "Audio",
    blurb: "The sound of the product turning on, plus music you can cut ads from.",
    about:
      "I write a sonic mark under three seconds and a bed that belongs to the same world. You get WAV and a lighter MP3, with and without the mark. I will not add a riser unless the product is actually launching.",
    tags: ["sound", "brand audio", "music"],
    rating: 4.8,
    reviews: 15,
    orders: 41,
    packages: [
      pkg("Basic", 150, 5, "2", ["Sonic logo", "Two directions", "WAV and MP3"]),
      pkg("Standard", 320, 8, "3", ["Sonic logo", "30-second bed", "Stems"]),
      pkg("Premium", 640, 12, "4", [
        "Logo, bed, and three cutdowns",
        "Alternate mix for mobile speakers",
        "Usage note",
      ]),
    ],
  },
  {
    id: "g8",
    sellerId: "s8",
    title: "A pitch deck that respects the room",
    category: "Business",
    blurb: "Narrative, slides, and the sentence you say when the projector fails.",
    about:
      "Send the messy version. I rebuild the story: problem, wedge, proof, ask. Slides are few. Speaker notes are full sentences, because that is what you will actually say. I do not decorate a bad sequence.",
    tags: ["pitch", "fundraising", "deck"],
    rating: 4.9,
    reviews: 33,
    orders: 76,
    packages: [
      pkg("Basic", 200, 4, "1", ["Story outline", "10-slide skeleton", "Title for the deck"]),
      pkg("Standard", 650, 8, "2", ["Designed 12–16 slides", "Speaker notes", "One working session"]),
      pkg("Premium", 1400, 14, "3", [
        "Deck plus a one-page leave-behind",
        "Two rehearsals",
        "Investor FAQ",
      ]),
    ],
  },
  {
    id: "g9",
    sellerId: "s9",
    title: "Your Figma, built as a React dashboard",
    category: "Development",
    blurb: "The screens you already designed, implemented with states and keyboard paths.",
    about:
      "I implement an agreed set of screens in React and TypeScript. Empty, loading, and error states are part of the job. I will flag interactions the design forgot before I invent them.",
    tags: ["react", "dashboard", "frontend"],
    rating: 4.9,
    reviews: 27,
    orders: 58,
    packages: [
      pkg("Basic", 650, 7, "2", ["Up to 4 screens", "Responsive layout", "README"]),
      pkg("Standard", 1400, 14, "3", [
        "Up to 8 screens",
        "Shared components",
        "Basic data fixtures",
      ]),
      pkg("Premium", 2600, 21, "4", [
        "Full flow including settings",
        "Accessibility pass",
        "Handoff call with your engineer",
      ]),
    ],
  },
  {
    id: "g10",
    sellerId: "s10",
    title: "An inbox workflow that drafts, never sends",
    category: "AI",
    blurb: "Support replies drafted from your docs, with a person still in charge.",
    about:
      "I set up a draft-only workflow for a shared inbox. The model reads your help docs and past replies you approve as examples. Nothing sends itself. You get a short eval sheet: ten real tickets, what the draft did, what you should fix in the docs.",
    tags: ["ai", "support", "automation"],
    rating: 4.8,
    reviews: 18,
    orders: 44,
    packages: [
      pkg("Basic", 280, 5, "2", ["Draft prompt from your docs", "10-ticket sample", "Do-not-do list"]),
      pkg("Standard", 620, 9, "3", [
        "Inbox tool of your choice wired for drafts",
        "Tone guide",
        "Eval sheet",
      ]),
      pkg("Premium", 1100, 14, "4", [
        "Macros for your five most common tickets",
        "Escalation rules",
        "Two weeks of tune-up",
      ]),
    ],
  },
  {
    id: "g11",
    sellerId: "s2",
    title: "A booking widget you can drop on any site",
    category: "Development",
    blurb: "Pick a service, pick a time, leave an email. No account wall.",
    about:
      "A small embeddable scheduler for clinics, studios, and shops that do not need a platform. Timezone is handled. You get the widget and a tiny admin list of upcoming bookings by email.",
    tags: ["booking", "widget", "javascript"],
    rating: 4.7,
    reviews: 12,
    orders: 39,
    packages: [
      pkg("Basic", 400, 6, "2", ["One service", "Email notification", "Embed script"]),
      pkg("Standard", 780, 10, "3", ["Up to five services", "Buffer times", "Cancel link"]),
      pkg("Premium", 1300, 14, "4", [
        "Staff calendars",
        "Reminder email",
        "Styled to your brand",
      ]),
    ],
  },
  {
    id: "g12",
    sellerId: "s5",
    title: "Product microcopy for a whole app",
    category: "Writing",
    blurb: "Buttons, empty states, errors, and the email people get when it works.",
    about:
      "I rewrite the words inside the product, screen by screen. Errors say what to do next. Empty states are useful. I will not make the delete button witty.",
    tags: ["ux writing", "microcopy", "product"],
    rating: 4.9,
    reviews: 19,
    orders: 51,
    packages: [
      pkg("Basic", 140, 4, "1", ["Up to 15 screens", "Button and error pass"]),
      pkg("Standard", 320, 7, "2", ["Up to 40 screens", "Empty states", "One onboarding flow"]),
      pkg("Premium", 700, 12, "3", [
        "Full app plus lifecycle emails",
        "Voice notes for the team",
        "Spreadsheet you can keep editing",
      ]),
    ],
  },
];

export const JOBS: Job[] = [
  {
    id: "j1",
    title: "Redesign onboarding for a small bank app",
    client: "Northline",
    category: "Design",
    kind: "Fixed",
    budgetLabel: "$4,000–$6,000",
    budgetSort: 4000,
    posted: "2 days ago",
    proposals: 11,
    description:
      "We have a four-step signup that loses people at the ID check. We want the flow redrawn, not a new brand. You will work from our current Figma and two recorded sessions. Deliverables are the revised flow, empty states, and a spec our engineer can build without a meeting about every pixel.",
    skills: ["Product design", "Figma", "Fintech"],
    experience: "Expert",
    duration: "3–4 weeks",
    paymentVerified: true,
    milestones: true,
  },
  {
    id: "j2",
    title: "Booking API for a neighborhood clinic",
    client: "Harbor Health",
    category: "Development",
    kind: "Hourly",
    budgetLabel: "$45–$70/hr",
    budgetSort: 45,
    posted: "5 hours ago",
    proposals: 7,
    description:
      "We need a small API: services, practitioners, slots, and a hold that expires. Reminders can be a webhook we already have. Please show something you shipped that deals with timezones and no-shows. We are not looking for a marketplace.",
    skills: ["Node", "Postgres", "API design"],
    experience: "Intermediate",
    duration: "1–2 months",
    paymentVerified: true,
    milestones: false,
  },
  {
    id: "j3",
    title: "Launch emails for a ceramic brand",
    client: "Kiln & Co",
    category: "Writing",
    kind: "Fixed",
    budgetLabel: "$800–$1,200",
    budgetSort: 800,
    posted: "Yesterday",
    proposals: 16,
    description:
      "Five emails: waitlist, launch morning, a story about the clay, a quiet reminder, and a last-call. Our customers are adults. No fake scarcity, no 'hey friend'. We will send you the product notes and three past emails we liked.",
    skills: ["Email", "Brand voice", "DTC"],
    experience: "Intermediate",
    duration: "2 weeks",
    paymentVerified: true,
    milestones: true,
  },
  {
    id: "j4",
    title: "Forty-five second film for a field notebook",
    client: "Fieldnote",
    category: "Video",
    kind: "Fixed",
    budgetLabel: "$2,500–$4,000",
    budgetSort: 2500,
    posted: "4 days ago",
    proposals: 9,
    description:
      "We have a day of footage: hands, paper, a train window, rain. Cut a 45-second film and a 15-second cutdown. No voiceover unless you can justify one line. Music must be licensable; we can pay for the track separately.",
    skills: ["Editing", "Color", "Commercial"],
    experience: "Expert",
    duration: "3 weeks",
    paymentVerified: false,
    milestones: true,
  },
  {
    id: "j5",
    title: "Part-time React Native for a market app",
    client: "Sunday Market",
    category: "Development",
    kind: "Hourly",
    budgetLabel: "$50–$80/hr",
    budgetSort: 50,
    posted: "3 days ago",
    proposals: 14,
    description:
      "Vendor app is in TestFlight. We need someone two days a week to finish offline lists, push for order-ready, and a bug where Android drops the photo. Our lead is in-house. You will not be asked to redesign the brand.",
    skills: ["React Native", "iOS", "Android"],
    experience: "Expert",
    duration: "2–3 months",
    paymentVerified: true,
    milestones: false,
  },
  {
    id: "j6",
    title: "A twelve-page brand voice guide",
    client: "Atelier North",
    category: "Business",
    kind: "Fixed",
    budgetLabel: "$1,500",
    budgetSort: 1500,
    posted: "6 days ago",
    proposals: 8,
    description:
      "We sound different in the shop, the site, and the Instagram, and only one of those is on purpose. Write a short guide our staff will read: examples, not adjectives. Include the words we are retiring.",
    skills: ["Voice", "Workshops", "Brand"],
    experience: "Intermediate",
    duration: "3 weeks",
    paymentVerified: true,
    milestones: true,
  },
  {
    id: "j7",
    title: "Move a magazine off a tired WordPress theme",
    client: "The Evening Edit",
    category: "Development",
    kind: "Fixed",
    budgetLabel: "$3,000–$5,000",
    budgetSort: 3000,
    posted: "1 week ago",
    proposals: 12,
    description:
      "Keep the archive. Replace the theme with something fast and readable: issue index, article, author. We write in Markdown already. Comments can die. Propose the stack; we care more about reading than about a logo animation.",
    skills: ["Web", "Content sites", "Performance"],
    experience: "Expert",
    duration: "1 month",
    paymentVerified: false,
    milestones: true,
  },
  {
    id: "j8",
    title: "Social for a running club, three months",
    client: "Loop Club",
    category: "Marketing",
    kind: "Hourly",
    budgetLabel: "$30–$45/hr",
    budgetSort: 30,
    posted: "8 hours ago",
    proposals: 21,
    description:
      "We host three runs a week and forget to tell anyone until the day before. Plan and write the posts. Our photographer is a member. You do not need to be fast; you need to be consistent. About six hours a week.",
    skills: ["Social", "Community", "Copy"],
    experience: "Entry",
    duration: "3 months",
    paymentVerified: true,
    milestones: false,
  },
];

export const CONTESTS: Contest[] = [
  {
    id: "c1",
    title: "A stamp-sized mark for a night bakery",
    category: "Design",
    prize: 700,
    entries: 24,
    daysLeft: 4,
    brief:
      "We bake after dark and sell out by nine in the morning. We need one symbol that works as a wax stamp and a favicon. No lettering. It should feel like rye, butter, and a lamp — not a cartoon loaf.",
    must: ["One-color", "Readable at 16px", "No words", "SVG plus a stamp mock"],
  },
  {
    id: "c2",
    title: "Storyboard a thirty-second repair film",
    category: "Video",
    prize: 1200,
    entries: 11,
    daysLeft: 6,
    brief:
      "Our shop fixes lamps, radios, and coats. Board a 30-second film that shows one object coming back to life. No celebrity hands. Six to ten frames with a line of action under each.",
    must: ["6–10 frames", "One object only", "No voiceover required", "End on the object, not a logo"],
  },
  {
    id: "c3",
    title: "Name a neighborhood repair club",
    category: "Writing",
    prize: 400,
    entries: 31,
    daysLeft: 2,
    brief:
      "Members bring broken things on Thursdays and learn to fix them. We need a name and a seven-word tagline. It should be sayable on the phone. Avoid 'hub', 'lab', and 'collective' unless you can defend them.",
    must: ["Name", "Tagline under seven words", "A sentence on why it travels", "Two backups"],
  },
];

export const REVIEWS: Review[] = [
  {
    id: "r1",
    gigId: "g1",
    sellerId: "s1",
    author: "June Park",
    country: "Canada",
    rating: 5,
    when: "October",
    text: "She threw out our first favorite, and the second one is the company. The guidelines are short enough that we use them.",
    packageName: "Standard",
  },
  {
    id: "r2",
    gigId: "g1",
    sellerId: "s1",
    author: "Owen Briggs",
    country: "UK",
    rating: 5,
    when: "August",
    text: "Wordmark works on a van and a receipt. That was the test and she treated it like one.",
    packageName: "Premium",
  },
  {
    id: "r3",
    gigId: "g2",
    sellerId: "s2",
    author: "Samira Haddad",
    country: "UAE",
    rating: 5,
    when: "November",
    text: "He deleted two sections I was attached to. The page finally says what the product does.",
    packageName: "Standard",
  },
  {
    id: "r4",
    gigId: "g4",
    sellerId: "s4",
    author: "Chris Bell",
    country: "USA",
    rating: 5,
    when: "September",
    text: "Captions are punctuated. The cut doesn't feel like a montage of jump-cuts. I hired him again the next week.",
    packageName: "Standard",
  },
  {
    id: "r5",
    gigId: "g5",
    sellerId: "s5",
    author: "Elena Vogt",
    country: "Germany",
    rating: 5,
    when: "November",
    text: "The essays have opinions. Two of them already rank for the questions our sales team gets.",
    packageName: "Standard",
  },
  {
    id: "r6",
    gigId: "g5",
    sellerId: "s5",
    author: "Malik Reed",
    country: "USA",
    rating: 5,
    when: "July",
    text: "She interviewed us once and did not ask us to 'hop on' again. Copy arrived ready.",
    packageName: "Premium",
  },
  {
    id: "r7",
    gigId: "g8",
    sellerId: "s8",
    author: "Ivy Chen",
    country: "Singapore",
    rating: 5,
    when: "October",
    text: "We walked in with 28 slides and left with 14. The partner retold it correctly afterward.",
    packageName: "Standard",
  },
  {
    id: "r8",
    gigId: "g9",
    sellerId: "s9",
    author: "Tomás Silva",
    country: "Brazil",
    rating: 5,
    when: "September",
    text: "Empty states were in the pull request, not a follow-up ticket. Rare.",
    packageName: "Premium",
  },
  {
    id: "r9",
    gigId: "g10",
    sellerId: "s10",
    author: "Nora Feldman",
    country: "USA",
    rating: 4,
    when: "November",
    text: "Drafts are useful about two thirds of the time, which he told us to expect. Nothing sends on its own.",
    packageName: "Standard",
  },
  {
    id: "r10",
    gigId: "g3",
    sellerId: "s3",
    author: "Helen Cho",
    country: "Korea",
    rating: 5,
    when: "August",
    text: "The four drawings feel related. Our printer did not have to 'fix' anything.",
    packageName: "Standard",
  },
  {
    id: "r11",
    gigId: "g6",
    sellerId: "s6",
    author: "Andre Costa",
    country: "Portugal",
    rating: 4,
    when: "October",
    text: "The calendar was the valuable part. We still shoot the photos ourselves, which she was clear about.",
    packageName: "Basic",
  },
  {
    id: "r12",
    gigId: "g12",
    sellerId: "s5",
    author: "Ruth Keller",
    country: "Austria",
    rating: 5,
    when: "June",
    text: "Error messages now tell you the next click. Support tickets about 'what does this mean' dropped.",
    packageName: "Standard",
  },
  {
    id: "r13",
    gigId: "g7",
    sellerId: "s7",
    author: "Pauline Meyer",
    country: "France",
    rating: 5,
    when: "May",
    text: "The mark is recognizable on a phone speaker. That was the brief and he hit it.",
    packageName: "Standard",
  },
  {
    id: "r14",
    gigId: "g11",
    sellerId: "s2",
    author: "Drew Okonkwo",
    country: "Nigeria",
    rating: 5,
    when: "April",
    text: "Patients book without making an account. Our front desk stopped retyping emails.",
    packageName: "Premium",
  },
];

export function getSeller(id: string): Seller {
  if (id === "me") return ME;
  const account = ACCOUNT_SELLERS.get(id);
  if (account) return account;
  return (
    SELLERS.find((s) => s.id === id) ?? {
      ...ME,
      id,
      name: "Former member",
      title: "Specialist",
    }
  );
}

export function minPrice(gig: Gig) {
  return Math.min(...gig.packages.map((p) => p.price));
}

export function minDays(gig: Gig) {
  return Math.min(...gig.packages.map((p) => p.days));
}

/** Profiles of real accounts that publish gigs (filled from the server). */
const ACCOUNT_SELLERS = new Map<string, Seller>();

export function registerSellers(list: Seller[]) {
  ACCOUNT_SELLERS.clear();
  for (const seller of list) ACCOUNT_SELLERS.set(seller.id, seller);
}

export function accountSeller(id: string): Seller | undefined {
  return ACCOUNT_SELLERS.get(id);
}

/** True for the built-in sample catalog (not a real account). */
export function isSampleGig(gig: Gig) {
  return !gig.postedBy && gig.sellerId !== "me";
}

export function isSampleJob(job: Job) {
  return !job.postedBy;
}

export function findGig(id: string, mine: Gig[]) {
  return mine.find((g) => g.id === id) ?? GIGS.find((g) => g.id === id);
}

export function findJob(id: string, mine: Job[]) {
  return mine.find((j) => j.id === id) ?? JOBS.find((j) => j.id === id);
}

export function reviewsForGig(id: string) {
  return REVIEWS.filter((r) => r.gigId === id);
}

export function reviewsForSeller(id: string) {
  return REVIEWS.filter((r) => r.sellerId === id);
}

export function gigsBySeller(id: string, mine: Gig[], market: Gig[] = []) {
  const source = id === "me" ? mine : [...market, ...GIGS];
  return source.filter((g) => g.sellerId === id);
}

export function money(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}
