/**
 * Devotional reference content. Each section carries a confidence label so
 * devotees can tell well-documented facts from traditions that vary.
 */

export type Confidence = "Well documented" | "Tradition" | "Varies by region" | "Uncertain - verify";

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  confidence: Confidence;
};

export type GuidePage = {
  title: string;
  intro: string;
  sections: GuideSection[];
};

export const STORIES: GuidePage = {
  title: "Ayyappan Stories",
  intro:
    "These are popular stories told in Kerala and Tamil devotional literature. Versions differ between families, temples and storytellers, so each one is labelled with how firmly it is established.",
  sections: [
    {
      heading: "The child on the banks of the Pampa",
      paragraphs: [
        "Lord Shiva and Mohini (the enchanting form of Lord Vishnu) are said to have had a child, who was found on the banks of the Pampa river by King Rajashekhara of Pandalam. The child wore a golden bell (mani) around the neck, and so he came to be called Manikandan.",
        "The King raised him in the Pandalam palace as his own son.",
      ],
      confidence: "Tradition",
    },
    {
      heading: "The demoness Mahishi and the divine mission",
      paragraphs: [
        "Mahishi, a demoness who had received a boon, troubled the worlds. The gods sought the help of the child Manikandan, who defeated Mahishi in the forest area now associated with Sabarimala. Mahishi, after her defeat, is remembered in some versions as transformed and liberated, and devotees associate the nearby shrine of Malikappuram with her story.",
      ],
      confidence: "Varies by region",
    },
    {
      heading: "Sabari's devotion",
      paragraphs: [
        "Sabari was an ascetic woman who waited for years to receive a sage's blessing. Many devotees link the name Sabarimala with her devotion, which is also remembered in the Ramayana. The exact connection between the two traditions is discussed by scholars and devotees in different ways.",
      ],
      confidence: "Varies by region",
    },
    {
      heading: "Vavar and the bond of friendship",
      paragraphs: [
        "Vavar (Vavar Swami) is a companion of Ayyappan in Kerala tradition, and his shrine at Erumeli is visited by pilgrims before the journey to Sabarimala. Devotees of all faiths have long shared this pilgrimage route, and the story is often told to emphasise harmony.",
      ],
      confidence: "Tradition",
    },
    {
      heading: "The Thiruvabharanam from Pandalam",
      paragraphs: [
        "The sacred ornaments (Thiruvabharanam) of Lord Ayyappan are kept at the Pandalam palace and carried in a procession to Sabarimala for the Makara Sankranti festival. This procession is a well-known part of the season, and the ornaments are associated with the King of Pandalam's family.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "The eighteen sacred steps",
      paragraphs: [
        "The Pathinettampadi (eighteen holy steps) lead to the sanctum at Sabarimala. Devotees often interpret the steps in different ways, such as the eighteen Puranas, the eighteen chapters of the Bhagavad Gita, or the eighteen days of the Mahabharata war. These are interpretations, not a single official explanation.",
      ],
      confidence: "Varies by region",
    },
  ],
};

export const SABARIMALA_GUIDE: GuidePage = {
  title: "Sabarimala Guide",
  intro:
    "A practical overview of the Sabarimala pilgrimage. Temple rules, timings and bookings are decided by the Travancore Devaswom Board and can change, so always confirm the latest details before travelling.",
  sections: [
    {
      heading: "Location and deity",
      paragraphs: [
        "Sabarimala is a hill shrine of Lord Ayyappan in the Periyar forest area of the Western Ghats, in Pathanamthitta district, Kerala. The temple is at an elevation of about 900 metres. The main deity is Lord Ayyappan, seated in the yogic posture.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "When the temple opens",
      paragraphs: [
        "The sanctum opens for the monthly Malayalam month puja (first five days of each month), for Vishu, Onam, and for the long Mandala-Makaravilakku season (mid-November to mid-January). Special opening dates are announced by the Travancore Devaswom Board.",
      ],
      bullets: [
        "Opening and closing times change through the season.",
        "Check the official TDB notices before you plan the journey.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "Preparing: vratham and mala",
      paragraphs: [
        "Pilgrims observe a vratham (vow) of usually 41 days, wear a black or blue mala (bead garland), and follow a simple discipline that includes daily prayer, a simple diet, and avoiding certain habits. The exact observances depend on the guruswami and family custom.",
      ],
      confidence: "Tradition",
    },
    {
      heading: "The irumudi",
      paragraphs: [
        "The irumudi is the two-compartment bag carried on the head by pilgrims making the trek. The offerings are traditionally placed in the bag before the journey. The exact contents and arrangement are followed differently across groups.",
      ],
      confidence: "Varies by region",
    },
    {
      heading: "Routes to the shrine",
      paragraphs: [
        "The traditional forest route begins at Erumeli and passes through Kalaketi and Azhutha to the Pamba river. From Pamba, pilgrims climb about 4 to 5 km to the sanctum at Sannidhanam. Many pilgrims also travel by the road route to Pamba, which is more common today.",
      ],
      bullets: [
        "Carry water, wear comfortable footwear and travel in groups where possible.",
        "Forest walks may be restricted during certain periods. Check local advisories.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "The eighteen sacred steps",
      paragraphs: [
        "Devotees climb the Pathinettampadi carrying the irumudi, usually with a call of 'Swamiye Saranam Ayyappa'. Entry to the steps and the sanctum is managed by staff and the temple authority, and crowd control rules apply.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "Entry rules and debate",
      paragraphs: [
        "Historically, the temple followed a tradition that restricted entry of women of menstruating age (roughly 10 to 50 years). The Supreme Court of India delivered a judgment in 2018 that allowed entry of women of all ages, and subsequent legal proceedings and public debate have continued. The current practice, rules and the views of devotees differ, so refer to the latest official orders and the Travancore Devaswom Board.",
      ],
      confidence: "Uncertain - verify",
    },
    {
      heading: "Etiquette and safety",
      paragraphs: [
        "Remove footwear before the sacred steps, maintain silence near the sanctum where asked, respect queue marshals, avoid plastic in the forest, and keep your identity documents and medical needs with you. Emergency help points are available on the route.",
      ],
      bullets: [
        "Follow directions from temple staff and police.",
        "Keep your health documents and emergency contacts handy.",
      ],
      confidence: "Well documented",
    },
  ],
};

export const MAKARA_VILAKKU: GuidePage = {
  title: "Makaravilakku Information",
  intro:
    "Makaravilakku is the festival associated with Makara Sankranti (around 14 January) at Sabarimala. The festival involves rituals, processions and the Makara Jyothi darshan. Accounts of the light differ, so this page separates the ritual facts from debated claims.",
  sections: [
    {
      heading: "What is Makaravilakku?",
      paragraphs: [
        "Makaravilakku marks the Makara Sankranti, when the sun enters the Makara (Capricorn) rashi in the solar calendar. It is the culmination of the Mandala-Makaravilakku season and is one of the most important festivals of the Sabarimala calendar.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "The Thiruvabharanam procession",
      paragraphs: [
        "The sacred ornaments of Lord Ayyappan are taken in procession from the Pandalam palace to Sabarimala. The procession travels over several days and arrives at the temple before the festival, where the ornaments are used in the deity's decoration for the Makara Sankranti puja.",
      ],
      confidence: "Well documented",
    },
    {
      heading: "The Makara Jyothi",
      paragraphs: [
        "Devotees gather to see a light (Makara Jyothi) in the sky at a distance from the temple, usually in the evening of Makara Sankranti. Many devotees consider it a divine sign. Some observers describe it as a natural phenomenon, while temple authorities have explained the ritual lamp lit at a traditional location. There is a debate on the nature of the light.",
      ],
      confidence: "Uncertain - verify",
    },
    {
      heading: "How to plan",
      paragraphs: [
        "Expect very large crowds and long waiting times around Makara Sankranti. Travel early, keep your documents, follow the traffic and crowd management instructions, and avoid carrying valuables.",
      ],
      bullets: [
        "Check the TDB notices for the exact festival dates and darshan timings.",
        "Plan accommodation and transport well in advance.",
        "Respect local safety advisories and any restrictions issued during the season.",
      ],
      confidence: "Well documented",
    },
  ],
};

export type MandalaDay = { day: number; date: Date; label: string };

/** Adds days to a YYYY-MM-DD date string and returns a Date (UTC midnight). */
function parseYmd(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

/** Builds the 41-day Mandala vratham calendar from the configured start date. */
export function mandalaSchedule(startYmd: string): {
  days: MandalaDay[];
  events: { label: string; date: Date; note: string }[];
} {
  const start = parseYmd(startYmd);
  const days: MandalaDay[] = [];
  for (let i = 0; i < 41; i++) {
    const date = new Date(start.getTime() + i * 86_400_000);
    const label =
      i === 0
        ? "Vratham begins"
        : i === 40
          ? "Mandala Pooja (approx.)"
          : i % 7 === 0
            ? `Week ${i / 7 + 1} of vratham`
            : "";
    days.push({ day: i + 1, date, label });
  }
  const end = new Date(start.getTime() + 40 * 86_400_000);
  return {
    days,
    events: [
      { label: "Vratham begins", date: start, note: "Start of the 41-day vow (approximate)." },
      {
        label: "Mandala Pooja",
        date: end,
        note: "Held around the 41st day. Confirm the exact date with the TDB almanac.",
      },
    ],
  };
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
