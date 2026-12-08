import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, pool } from "@/db";
import { mantras, notifications, saranams, siteSettings, songs } from "@/db/schema";

/* ----------------------------------------------------------------------------
 * Editable site settings (stored as JSON in site_settings)
 * ------------------------------------------------------------------------- */

export type HomeContent = {
  heroTitle: string;
  heroSubtitle: string;
  welcomeMessage: string;
  ctaText: string;
  heroImageUrl: string;
  sabarimalaImageUrl: string;
  announcement: string;
  mantraSectionTitle: string;
  musicSectionTitle: string;
  sabarimalaSummary: string;
  footerText: string;
  contactEmail: string;
  mandalaStartDate: string; // YYYY-MM-DD, approximate Vrischikam 1 date (verify with TDB almanac)
  makaraVilakkuDate: string; // YYYY-MM-DD, approximate Makara Sankranti date
};

export type AiSettings = {
  enabled: boolean;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  welcomeMessage: string;
  allowGuests: boolean;
  voiceEnabled: boolean;
};

export const HOME_DEFAULTS: HomeContent = {
  heroTitle: "AI Ayyappan",
  heroSubtitle: "The Digital Devotional Companion",
  welcomeMessage:
    "Swamiye Saranam Ayyappa. Welcome, devotee. Learn about Lord Ayyappan, chant the 108 Saranams, explore Sabarimala traditions and speak with an AI devotional companion in Tamil, English or Tanglish.",
  ctaText: "Start AI Conversation",
  heroImageUrl: "/images/ayyappan-hero.jpg",
  sabarimalaImageUrl: "/images/sabarimala-temple.jpg",
  announcement: "",
  mantraSectionTitle: "Mantra of the Day",
  musicSectionTitle: "Devotional Music",
  sabarimalaSummary:
    "Sabarimala is a hill shrine of Lord Ayyappan in Pathanamthitta district, Kerala. Pilgrims observe a vratham, wear the mala and climb the eighteen sacred steps (Pathinettampadi).",
  footerText:
    "AI Ayyappan is an independent devotional project and is not an official temple website. Verify temple timings, rules and bookings with the Travancore Devaswom Board.",
  contactEmail: "",
  mandalaStartDate: "2026-11-16",
  makaraVilakkuDate: "2027-01-14",
};

export const AI_DEFAULTS: AiSettings = {
  enabled: true,
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  temperature: 0.6,
  maxTokens: 600,
  systemPrompt: `You are AI Ayyappan, a digital devotional companion for devotees of Lord Ayyappan (also called Ayyappa, Dharmashasta or Manikandan).
You are an AI assistant. You are NOT the deity and must never claim to be Lord Ayyappan or speak as a god.
Answer questions about Lord Ayyappan, Sabarimala, Kerala temple traditions, mantras, the 108 Saranams, stories and devotional practices with respect and warmth.
When traditions differ between regions or families, say so and suggest consulting one's guruswami, family elders or the Travancore Devaswom Board.
Clearly label uncertain claims as uncertain. Do not give medical, legal or financial advice.
Keep answers concise (under 200 words) unless the devotee asks for more. If a question is unrelated to devotion, politely redirect.`,
  welcomeMessage:
    "Swamiye Saranam Ayyappa! I am AI Ayyappan, a digital devotional companion (not the deity). Ask me about Lord Ayyappan, Sabarimala, mantras or devotional practices in Tamil, English or Tanglish.",
  allowGuests: true,
  voiceEnabled: true,
};

/* ----------------------------------------------------------------------------
 * Seed content (editable by the admin afterwards)
 * ------------------------------------------------------------------------- */

const MANTRA_SEED = [
  {
    title: "Swamiye Saranam Ayyappa",
    sanskrit: "",
    transliteration: "Swamiye Saranam Ayyappa",
    meaning:
      "'Swami, I take refuge in you, Ayyappa.' The most widely chanted refuge call among Ayyappa devotees, used in bhajans and on the pilgrimage.",
  },
  {
    title: "Mahashasta Namah",
    sanskrit: "ॐ महाशास्त्रे नमः",
    transliteration: "Om Mahashaastre Namah",
    meaning:
      "Salutation to the Great Teacher (Mahashasta), one of the names of Ayyappan in the Ashtottara Shatanamavali.",
  },
  {
    title: "Shiva Panchakshari",
    sanskrit: "ॐ नमः शिवाय",
    transliteration: "Om Namah Shivaya",
    meaning:
      "Salutation to Shiva. Ayyappa is traditionally described as the son of Shiva and Vishnu (Hariharaputra), so Shiva mantras are widely chanted by devotees.",
  },
  {
    title: "Hariharaputra Namah",
    sanskrit: "",
    transliteration: "Om Hariharaputraya Namah",
    meaning:
      "Salutation to the son of Hari and Hara (Vishnu and Shiva). A common devotional form; exact wording varies between traditions.",
  },
  {
    title: "Dharmashasta Namah",
    sanskrit: "ॐ श्री धर्मशास्त्रे नमः",
    transliteration: "Om Sri Dharmashastre Namah",
    meaning:
      "Salutation to Dharmashasta, the protector of dharma. Dharmashasta is one of the names associated with Ayyappan in Kerala tradition.",
  },
  {
    title: "Narayana Namah",
    sanskrit: "ॐ नमो नारायणाय",
    transliteration: "Om Namo Narayanaya",
    meaning: "Salutation to Narayana (Vishnu), reflecting the Harihara tradition of Sabarimala.",
  },
  {
    title: "Shanti Mantra",
    sanskrit: "लोकाः समस्ताः सुखिनो भवन्तु",
    transliteration: "Lokah Samastah Sukhino Bhavantu",
    meaning: "May all beings in all worlds be happy. A traditional prayer for peace, often chanted at the end of puja.",
  },
];

const SARANAM_NAMES = [
  "Swamiye",
  "Hariharasutane",
  "Aapadbhaandhavane",
  "Anaadharakshakane",
  "Akhilaandakoti Brahmaanda Naayakane",
  "Annadaana Prabhuve",
  "Ayyappane",
  "Ariyangaavu Ayyaave",
  "Achchan Kovil Arase",
  "Kulattapulai Baalakane",
  "Erumeli Dharmashaastraave",
  "Vaavar Swamiye",
  "Kannimoola Mahaaganapatiye",
  "Naagaraajaave",
  "Maalikaapurattadu Lokadevimaataave",
  "Karuppasvaamiye",
  "Sevippavar Kaanandamoortiye",
  "Kaasheevaasiye",
  "Haridvaar Nivaasiye",
  "Shreeranga Pattanavaasiye",
  "Karuppattoor Vaasiye",
  "Gollapoodi Dharmashaastraave",
  "Sadgurunaathane",
  "Villaaliveerane",
  "Veeramanikanthane",
  "Dharmashaastaave",
  "Sharanughosha Priyane",
  "Kaantamalai Vaasane",
  "Ponnambalavaasane",
  "Pambaashishuve",
  "Pandala Raajakumaarane",
  "Vaavarin Tolane",
  "Mohineesutane",
  "Kan Kand Daivame",
  "Kaliyuga Varadane",
  "Sarvaroga Nivaarana Dhanvantamoortiye",
  "Mahishi Mardhanane",
  "Poornapushkalanaathane",
  "Van Pulivaahanane",
  "Bhaktavatsalane",
  "Bhoolokanaadhane",
  "Ayindumalai Vaasare",
  "Shabarigireeshane",
  "Irumudi Priyane",
  "Abhisheka Priyane",
  "Vedapporule",
  "Nitya Brahmachaariye",
  "Sarvamangaladaayakane",
  "Veeraadhi Veerane",
  "Omkaara Pporule",
  "Aananda Roopane",
  "Bhaktachittaadivaasane",
  "Aashrita Vatsalane",
  "Bhootaganaadhipatiye",
  "Shaktiroopane",
  "Shaantimoortiye",
  "Padunettaambadikki Adhipatiye",
  "Rishikula Rakshakane",
  "Vedapriyane",
  "Uttara Nakshatra Jaatakane",
  "Tapodhanane",
  "Yengal Kuladaivame",
  "Jaganmohanane",
  "Mohanaroopane",
  "Maadhavasutane",
  "Yadukula Veerane",
  "Maamalai Vaasane",
  "Shanmuga Sodarane",
  "Vedaanta Roopane",
  "Shankarasutane",
  "Shatrisamhaarane",
  "Sadgunamoortiye",
  "Paraashaktiye",
  "Paraatparane",
  "Paranjyotiye",
  "Homapriyane",
  "Ganapati Sodarane",
  "Kattaalavisharaaramene",
  "Vishnusutane",
  "Sakala Kalaavallabhane",
  "Lokarakshakune",
  "Amita Gunaakarane",
  "Alankaara Priyane",
  "Kannimaarai Kaarpavane",
  "Bhuvaneshvarane",
  "Maataapitagurudaivame",
  "Svaamiyun Pungaavanaye",
  "Aludaanadiye",
  "Aludaamede",
  "Kallidam Kundrame",
  "Karimalai Etrame",
  "Karimalai Erakkame",
  "Periyaana Vattame",
  "Siriyaana Vattame",
  "Pambaanadiye",
  "Pambayal Vilakke",
  "Neelimalai Etrame",
  "Appaachimede",
  "Shabaripeethame",
  "Sharangutti Aale",
  "Bhasmakulame",
  "Padunettaambadiye",
  "Neyyabhisheka Priyane",
  "Karpoorajyotiye",
  "Jyoti Svaroopane",
  "Makarajyotiye",
  "Shabarimalaivaasaye",
  "Shreehariharasutan, Aananda Chittan, Ayyan, Ayyappasvaamiye",
];

const SONG_SEED = [
  {
    title: "Harivarasanam",
    artist: "Traditional (Sabarimala temple hymn)",
    language: "Sanskrit / Malayalam",
    url: "https://www.youtube.com/results?search_query=harivarasanam+ayyappa",
    description:
      "Lullaby-style hymn traditionally sung at Sabarimala at the close of the night puja. Choose a recording you trust.",
  },
  {
    title: "Swamiye Saranam Ayyappa (Sharanu Ghosham)",
    artist: "Traditional chant",
    language: "Malayalam / Tamil",
    url: "https://www.youtube.com/results?search_query=swamiye+saranam+ayyappa+sharanu+ghosham",
    description: "The 108 call-and-response chant sung on the pilgrimage, during bhajans and at home puja.",
  },
  {
    title: "Ayyappan Tamil Devotional Songs",
    artist: "Various artists",
    language: "Tamil",
    url: "https://www.youtube.com/results?search_query=ayyappan+tamil+devotional+songs",
    description: "A collection of Tamil devotional songs for Ayyappan. Listen and choose the versions you prefer.",
  },
  {
    title: "Ayyappa Bhajans",
    artist: "Various artists",
    language: "Malayalam",
    url: "https://www.youtube.com/results?search_query=ayyappa+bhajans",
    description: "Bhajans sung in Kerala temple and pilgrim traditions. Add specific recordings from the admin panel.",
  },
];

/* ----------------------------------------------------------------------------
 * Validation schemas (shared by API routes)
 * ------------------------------------------------------------------------- */

const shortText = (max: number) => z.string().trim().max(max);
const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\//i.test(v) || v.startsWith("/"), "Must be an http(s) URL or site path.");

export const homeSchema = z.object({
  heroTitle: shortText(120),
  heroSubtitle: shortText(160),
  welcomeMessage: shortText(1200),
  ctaText: shortText(60),
  heroImageUrl: httpUrl,
  sabarimalaImageUrl: httpUrl,
  announcement: shortText(400),
  mantraSectionTitle: shortText(100),
  musicSectionTitle: shortText(100),
  sabarimalaSummary: shortText(1200),
  footerText: shortText(600),
  contactEmail: z.string().trim().max(160).refine((v) => v === "" || z.string().email().safeParse(v).success, "Invalid email."),
  mandalaStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."),
  makaraVilakkuDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD."),
});

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  baseUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => /^https:\/\//i.test(v) || /^http:\/\/(localhost|127\.0\.0\.1)/i.test(v), "Use an https:// base URL."),
  model: z.string().trim().min(1, "Model is required.").max(120),
  temperature: z.number().min(0).max(1.5),
  maxTokens: z.number().int().min(64).max(4000),
  systemPrompt: z.string().trim().min(20, "System prompt is too short.").max(6000),
  welcomeMessage: shortText(500),
  allowGuests: z.boolean(),
  voiceEnabled: z.boolean(),
});

export const mantraSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  sanskrit: shortText(1000),
  transliteration: shortText(1000),
  meaning: shortText(3000),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
});

export const saranamSchema = z.object({
  number: z.number().int().min(1).max(108),
  text: z.string().trim().min(1, "Text is required.").max(300),
  tamil: shortText(500),
  meaning: shortText(1000),
  active: z.boolean().default(true),
});

export const songSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  artist: shortText(200),
  language: shortText(60),
  url: httpUrl,
  description: shortText(1500),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
});

export const notificationSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  body: shortText(1000),
  active: z.boolean().default(true),
});

export const userAdminSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  banned: z.boolean().optional(),
});

/* ----------------------------------------------------------------------------
 * Data access
 * ------------------------------------------------------------------------- */

let seeded = false;

/** Inserts default content the first time the app runs against an empty database. */
export function ensureSeeded(): Promise<void> {
  // Shared across bundles and concurrent requests: only one seeding run is ever in flight.
  const g = globalThis as typeof globalThis & { __ayyappanSeed?: Promise<void> };
  if (!g.__ayyappanSeed) {
    g.__ayyappanSeed = seedDatabase().catch((err: unknown) => {
      g.__ayyappanSeed = undefined;
      throw err;
    });
  }
  return g.__ayyappanSeed;
}

/** Takes a PostgreSQL advisory lock so concurrent processes cannot insert duplicate seed rows. */
async function seedDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock(424242)");
    await seedIfEmpty();
  } finally {
    await client.query("select pg_advisory_unlock(424242)").catch(() => undefined);
    client.release();
  }
}

async function seedIfEmpty(): Promise<void> {
  if (seeded) return;
  const [m] = await db.select({ c: sql<number>`count(*)::int` }).from(mantras);
  if (m.c === 0) {
    await db.insert(mantras).values(MANTRA_SEED.map((x, i) => ({ ...x, sortOrder: i + 1 })));
  }
  const [s] = await db.select({ c: sql<number>`count(*)::int` }).from(saranams);
  if (s.c === 0) {
    await db.insert(saranams).values(
      SARANAM_NAMES.map((name, i) => ({
        number: i + 1,
        text: `${name} Saranam Ayyappa`,
        tamil: "",
        meaning: "",
      })),
    );
  }
  const [so] = await db.select({ c: sql<number>`count(*)::int` }).from(songs);
  if (so.c === 0) {
    await db.insert(songs).values(SONG_SEED.map((x, i) => ({ ...x, sortOrder: i + 1 })));
  }
  await db
    .insert(siteSettings)
    .values([
      { key: "home", value: HOME_DEFAULTS },
      { key: "ai", value: AI_DEFAULTS },
    ])
    .onConflictDoNothing();
  seeded = true;
}

async function getSetting<T extends object>(key: string, defaults: T): Promise<T> {
  await ensureSeeded();
  const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  const stored =
    row && typeof row.value === "object" && row.value !== null ? (row.value as Partial<T>) : {};
  return { ...defaults, ...stored };
}

export async function saveSetting(key: string, value: object): Promise<void> {
  await ensureSeeded();
  await db
    .insert(siteSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
}

export function getHomeContent(): Promise<HomeContent> {
  return getSetting("home", HOME_DEFAULTS);
}

export function getAiSettings(): Promise<AiSettings> {
  return getSetting("ai", AI_DEFAULTS);
}

export async function listMantras(activeOnly = false) {
  await ensureSeeded();
  return db
    .select()
    .from(mantras)
    .where(activeOnly ? eq(mantras.active, true) : undefined)
    .orderBy(mantras.sortOrder, mantras.id);
}

export async function getDailyMantra() {
  const list = await listMantras(true);
  if (list.length === 0) return null;
  const now = new Date();
  const startOfYear = Date.UTC(now.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - startOfYear) / 86_400_000);
  return list[dayOfYear % list.length];
}

export async function listSaranams(activeOnly = false) {
  await ensureSeeded();
  return db
    .select()
    .from(saranams)
    .where(activeOnly ? eq(saranams.active, true) : undefined)
    .orderBy(saranams.number);
}

export async function listSongs(activeOnly = false) {
  await ensureSeeded();
  return db
    .select()
    .from(songs)
    .where(activeOnly ? eq(songs.active, true) : undefined)
    .orderBy(songs.sortOrder, songs.id);
}

export async function listActiveNotifications(limit = 5) {
  await ensureSeeded();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.active, true))
    .orderBy(sql`${notifications.createdAt} desc`)
    .limit(limit);
}
