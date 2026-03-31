/**
 * Project case-study data — Rachel Chen inspired layout.
 * Each entry maps to a slide in the home slider AND a /project/:slug detail page.
 */
const projects = [
  {
    index: 0,
    slug: "contour",
    name: "Contour",
    tagline: "Mapping the invisible edges of enterprise design systems",
    tags: ["Product Design", "Design Systems", "Prototyping"],
    img: "/images/slider/img1.jpg",
    year: "2025",
    client: "Contour Systems",
    role: "Lead Product Designer",
    skills: "Product Design\nDesign Systems\nPrototyping",
    duration: "8 months",
    team: "2 designers\n4 engineers",
    discovery: {
      title: "What would a unified design language look like across 6 product teams?",
      body: "The existing design system had grown organically over three years — 400+ components with no shared language between product, engineering, and brand. We conducted stakeholder interviews across 6 teams, ran a full component audit, and mapped every user journey to uncover where fragmentation caused the most friction. The insight was clear: teams weren't lacking components — they were lacking conviction in when to use them.",
    },
    delivery: {
      title: "Rebuilding from first principles with a token-driven architecture",
      body: "We rebuilt the system from first principles. A strict 8px spatial grid, a constrained type scale, and a token architecture that bridged Figma variables to code. Every component was stress-tested against real product screens before being promoted to the library. We shipped incrementally — foundations first, then primitives, then composed patterns — ensuring adoption followed understanding.",
      images: ["/images/slider/img1.jpg", "/images/slider/img2.jpg"],
    },
    outcome: {
      title: "A single source of truth across all product lines",
      stats: [
        { value: "72%", label: "Faster design-to-dev handoff" },
        { value: "400→86", label: "Components consolidated" },
        { value: "3×", label: "Adoption across product teams" },
        { value: "12 min", label: "Average design review" },
      ],
      body: "The new system became the single source of truth across all product lines. Design reviews shortened from 45 minutes to 12. Engineering reported a 72% reduction in UI-related tickets within the first quarter of full adoption.",
    },
    gallery: [
      "/images/slider/img1.jpg",
      "/images/slider/img2.jpg",
      "/images/slider/img6.jpg",
      "/images/slider/img7.jpg",
      "/images/slider/img8.jpg",
      "/images/slider/img9.jpg",
      "/images/slider/img10.jpg",
    ],
  },
  {
    index: 1,
    slug: "velum-drift",
    name: "Velum Drift",
    tagline: "A generative identity for spatial computing interfaces",
    tags: ["Creative Direction", "WebGL", "Motion", "Brand"],
    img: "/images/slider/img2.jpg",
    year: "2024",
    client: "Velum Labs",
    role: "Product Designer & Creative Director",
    skills: "Product Design\nCreative Direction\nWebGL / Shaders",
    duration: "5 months",
    team: "1 designer\n2 engineers\n1 motion designer",
    discovery: {
      title: "How do you create an identity that feels alive in spatial computing?",
      body: "Velum's spatial computing platform needed an identity that felt alive — something that could adapt to context, mood, and user intent. We explored how generative systems could replace static brand guidelines. Through prototyping with WebGL and shader experiments, we discovered that translucency and subtle motion created the sensation of depth without overwhelming the functional UI layer.",
    },
    delivery: {
      title: "A visual identity that breathes and responds to context",
      body: "The visual identity became a living system: a set of GLSL shaders that respond to user proximity, ambient light, and time of day. We designed a parametric logo that subtly morphs based on application state. The UI framework was built around the concept of 'veils' — semi-transparent layers that reveal content through depth rather than hard boundaries.",
      images: ["/images/slider/img2.jpg", "/images/slider/img3.jpg"],
    },
    outcome: {
      title: "An interface users described as breathing",
      stats: [
        { value: "Featured", label: "Apple Design Awards finalist" },
        { value: "4.8★", label: "App Store rating at launch" },
        { value: "12K", label: "Beta signups in first week" },
        { value: "60fps", label: "Shader performance target" },
      ],
      body: "The generative identity became a signature element — users described the interface as 'breathing.' The product was featured in Apple's spatial computing showcase and received recognition from Awwwards and FWA.",
    },
    gallery: [
      "/images/slider/img2.jpg",
      "/images/slider/img3.jpg",
      "/images/slider/img7.jpg",
      "/images/slider/img8.jpg",
      "/images/slider/img9.jpg",
      "/images/slider/img10.jpg",
      "/images/slider/img1.jpg",
    ],
  },
  {
    index: 2,
    slug: "quiet-exchange",
    name: "Quiet Exchange",
    tagline: "Redesigning trust for peer-to-peer financial tools",
    tags: ["Product Design", "User Research", "Fintech"],
    img: "/images/slider/img3.jpg",
    year: "2024",
    client: "Quiet Finance",
    role: "Senior Product Designer",
    skills: "Product Design\nUser Research\nPrototyping",
    duration: "6 months",
    team: "2 designers\n5 engineers",
    discovery: {
      title: "Why do 68% of users drop off at the confirmation screen?",
      body: "Trust in fintech is earned in milliseconds. We audited the entire transaction flow and found that 68% of drop-offs happened at the confirmation screen — users didn't feel safe. Through user interviews and heatmap analysis, we identified that information density and lack of visual hierarchy were the culprits. The redesign needed to feel as calm as a bank statement, but as clear as a receipt.",
    },
    delivery: {
      title: "Typography as the primary hierarchy tool",
      body: "We stripped the interface to its essence. A monochrome palette with a single accent color for actionable elements. Typography did all the heavy lifting — size and weight replaced color as the primary hierarchy tool. We introduced a 'breathing' confirmation screen: a slow, rhythmic animation that gave users a moment to review before committing. Every micro-interaction was designed to reinforce certainty.",
      images: ["/images/slider/img3.jpg", "/images/slider/img4.jpg"],
    },
    outcome: {
      title: "From utility to trusted companion",
      stats: [
        { value: "41%", label: "Decrease in drop-off rate" },
        { value: "2.3s", label: "Average confirmation time" },
        { value: "$2.4M", label: "Processed in first month" },
        { value: "60%", label: "Fewer support tickets" },
      ],
      body: "The redesign transformed Quiet Exchange from a utility into a trusted companion. Transaction completion rates increased by 41%, and the average support ticket volume for payment confusion dropped by 60%.",
    },
    gallery: [
      "/images/slider/img3.jpg",
      "/images/slider/img4.jpg",
      "/images/slider/img8.jpg",
      "/images/slider/img9.jpg",
      "/images/slider/img10.jpg",
      "/images/slider/img1.jpg",
      "/images/slider/img2.jpg",
    ],
  },
  {
    index: 3,
    slug: "earth-routine",
    name: "Earth Routine",
    tagline: "Turning daily habits into measurable climate action",
    tags: ["Product Design", "Data Viz", "User Research"],
    img: "/images/slider/img4.jpg",
    year: "2023",
    client: "Earth Collective",
    role: "Product Designer",
    skills: "Product Design\nData Visualization\nUser Research",
    duration: "7 months",
    team: "1 designer\n3 engineers\n1 data scientist",
    discovery: {
      title: "How do you make sustainability feel like a superpower, not a sacrifice?",
      body: "Climate apps suffered from guilt-driven design — showing users how much damage they were causing without offering agency. We conducted behavioral research with 200 participants and found that positive reinforcement and social proof were 3× more effective at driving habit change than negative framing. The design challenge became: how do you make sustainability feel like a superpower, not a sacrifice?",
    },
    delivery: {
      title: "Making sustainability feel effortless through micro-commitments",
      body: "We designed a habit-tracking system built around 'micro-commitments' — daily actions so small they felt effortless. A living data visualization showed collective impact in real-time, making individual actions feel meaningful. The interface used warm, earthy tones and generous whitespace to create a sense of calm. We collaborated closely with the data team to ensure every number was scientifically backed and honestly presented.",
      images: ["/images/slider/img4.jpg", "/images/slider/img5.jpg"],
    },
    outcome: {
      title: "The most-retained sustainability app in its category",
      stats: [
        { value: "89%", label: "30-day retention rate" },
        { value: "340K", label: "Daily active users" },
        { value: "12 tons", label: "CO₂ offset in first quarter" },
        { value: "App of the Day", label: "Apple feature" },
      ],
      body: "Earth Routine became the most-retained sustainability app in its category. Apple featured it as App of the Day, and it was cited in a UN report on consumer-facing climate tools.",
    },
    gallery: [
      "/images/slider/img4.jpg",
      "/images/slider/img5.jpg",
      "/images/slider/img9.jpg",
      "/images/slider/img10.jpg",
      "/images/slider/img1.jpg",
      "/images/slider/img2.jpg",
      "/images/slider/img3.jpg",
    ],
  },
  {
    index: 4,
    slug: "metal-echo",
    name: "Metal Echo",
    tagline: "An AI-powered audio analysis platform for industrial manufacturing",
    tags: ["Product Design", "Data Viz", "Engineering"],
    img: "/images/slider/img5.jpg",
    year: "2023",
    client: "Echo Industries",
    role: "Lead Product Designer",
    skills: "Product Design\nData Visualization\nUI Engineering",
    duration: "10 months",
    team: "2 designers\n6 engineers\n2 ML engineers",
    discovery: {
      title: "What if operators could see sound before they hear the failure?",
      body: "Factory floors are loud, chaotic, and unforgiving. The existing monitoring dashboards were designed by engineers for engineers — dense, technical, and impossible to act on quickly. We spent two weeks embedded in manufacturing facilities, observing operators in real conditions. The breakthrough insight: operators don't read dashboards — they listen. We needed to design an interface that augmented hearing, not replaced it.",
    },
    delivery: {
      title: "An interface that augments the human ear with visual acoustics",
      body: "We designed a 'sonic map' — a spatial interface where each machine is represented as a node, pulsing and shifting color based on its acoustic signature. Anomalies appear as visual ripples before they become audible to the human ear. The alert system was redesigned around urgency tiers: ambient awareness, attention required, and immediate action. We built a custom waveform visualization that operators described as 'beautiful enough to watch.'",
      images: ["/images/slider/img5.jpg", "/images/slider/img6.jpg"],
    },
    outcome: {
      title: "67% reduction in unplanned downtime",
      stats: [
        { value: "94%", label: "Anomaly detection accuracy" },
        { value: "6 min", label: "Average response time (was 23 min)" },
        { value: "$1.8M", label: "Annual savings per facility" },
        { value: "67%", label: "Less unplanned downtime" },
      ],
      body: "Metal Echo reduced unplanned downtime by 67% across three pilot facilities. The platform was acquired by a Fortune 500 industrial conglomerate within 18 months of launch.",
    },
    gallery: [
      "/images/slider/img5.jpg",
      "/images/slider/img6.jpg",
      "/images/slider/img10.jpg",
      "/images/slider/img1.jpg",
      "/images/slider/img2.jpg",
      "/images/slider/img3.jpg",
      "/images/slider/img4.jpg",
    ],
  },
];

export default projects;

export function getProjectBySlug(slug) {
  return projects.find((p) => p.slug === slug) || null;
}

export function getNextProject(currentSlug) {
  const idx = projects.findIndex((p) => p.slug === currentSlug);
  if (idx === -1) return projects[0];
  return projects[(idx + 1) % projects.length];
}
