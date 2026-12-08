import { getAiSettings } from "@/lib/data";

export type Language = "tamil" | "english" | "tanglish";
export type ChatTurn = { role: "user" | "assistant"; content: string };

export const LANGUAGES: Language[] = ["tamil", "english", "tanglish"];

const LANGUAGE_RULES: Record<Language, string> = {
  tamil: "Reply in Tamil script (தமிழ் எழுத்து). Keep Sanskrit mantra names in their usual form.",
  english: "Reply in clear, warm English.",
  tanglish:
    "Reply in Tanglish: Tamil language written with English letters (romanized), for example 'Sabarimala ku eppadi povathu?'. Do not use Tamil script.",
};

/**
 * Generates an assistant reply through any OpenAI-compatible chat API
 * (OpenAI, Groq free tier, OpenRouter, Together, local Ollama, etc.).
 * The API key is read only from server-side environment variables.
 * If no key is configured or the provider fails, a built-in offline knowledge
 * base answers so the chat keeps working.
 */
export async function generateReply(
  history: ChatTurn[],
  language: Language,
): Promise<{ reply: string; source: "ai" | "offline"; model: string | null }> {
  const settings = await getAiSettings();
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseUrl = (process.env.AI_BASE_URL || settings.baseUrl).replace(/\/+$/, "");
  const model = process.env.AI_MODEL || settings.model;
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";

  if (!settings.enabled || !apiKey) {
    return { reply: offlineReply(lastUser, language), source: "offline", model: null };
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: settings.temperature,
        max_tokens: settings.maxTokens,
        messages: [
          {
            role: "system",
            content: `${settings.systemPrompt}\n\nLanguage rule: ${LANGUAGE_RULES[language]}`,
          },
          ...history.slice(-12).map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`AI provider responded with status ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error("Empty AI response");
    return { reply, source: "ai", model };
  } catch (err) {
    console.error("[ai] provider error:", err instanceof Error ? err.message : err);
    return { reply: offlineReply(lastUser, language), source: "offline", model: null };
  }
}

type Topic = { keys: RegExp; answers: Record<Language, string> };

const TOPICS: Topic[] = [
  {
    keys: /makara|மகர|jyothi|jothi|ஜோதி|vilakku|விளக்கு/i,
    answers: {
      english:
        "Makaravilakku is observed on Makara Sankranti (around 14 January). Devotees gather in the Sabarimala and Ponnambalamedu area to have darshan of the Makara Jyothi. Some describe it as a natural phenomenon, while temple authorities have explained the lamp as a traditional ritual. Traditions and explanations vary, so keep it a matter of faith and check the official Travancore Devaswom Board statements.",
      tanglish:
        "Makaravilakku Makara Sankranti andru (sumar January 14) kondaadappadum. Bhakthargal Sabarimala, Ponnambalamedu pakkam irundhu Makara Jyothi darisanam pannuvaanga. Sila per idhu natural nigazhvu nu solvaanga; kovil nirvaagam ritual-aaga vilakkuvaanga. Idhu nambikkai sambandhapatta vishayam; Travancore Devaswom Board-oda official thagavalai parungal.",
      tamil:
        "மகரவிளக்கு மகர சங்கராந்தி அன்று (சுமார் ஜனவரி 14) கொண்டாடப்படுகிறது. பக்தர்கள் சபரிமலை, பொன்னம்பலமேடு பகுதியில் மகர ஜோதி தரிசனம் செய்கின்றனர். இதை இயற்கை நிகழ்வு என சிலர் கூறுவர்; கோவில் நிர்வாகம் இதை பாரம்பரிய சடங்காக விளக்குகிறது. இது நம்பிக்கை சார்ந்த விஷயம்; திருவிதாங்கூர் தேவஸ்வம் போர்டின் அதிகாரபூர்வ தகவலைப் பாருங்கள்.",
    },
  },
  {
    keys: /mandala|மண்டல|41|vratham|vrutham|விரதம்|வ்ரத/i,
    answers: {
      english:
        "The Mandala-Makaravilakku season is observed with a vow of about 41 days (mandala vratham), usually starting on the first day of the Malayalam month Vrischikam (mid-November). It includes daily prayers, simple living, abstinence as the guruswami directs, and wearing the mala. The Mandala Pooja falls around the 41st day (late December). Exact dates change each year, so please check the Travancore Devaswom Board almanac.",
      tanglish:
        "Mandala-Makaravilakku season-la bhakthargal sumar 41 naal vratham irupaanga. Idhu Vrischikam 1 (November mid) aarambichu, daily prayer, simple vaazhkai, mala anivadhu-nu irukkum. Mandala Pooja 41-aam naal (December end) nadakkum. Thethigal varudam varudam maarum; TDB almanac-ai paarunga.",
      tamil:
        "மண்டல-மகரவிளக்கு காலத்தில் பக்தர்கள் சுமார் 41 நாள் மண்டல விரதம் இருக்கின்றனர். இது மலையாள மாதமான வ்ருச்சிகம் முதல் நாளில் (நவம்பர் நடுப்பகுதி) தொடங்குகிறது. தினசரி பிரார்த்தனை, எளிய வாழ்க்கை, குருசுவாமியின் வழிகாட்டுதல்படி கட்டுப்பாடுகள், மாலை அணிதல் ஆகியவை அடங்கும். மண்டல பூஜை சுமார் 41-ஆம் நாளில் (டிசம்பர் இறுதி) நடைபெறும். தேதிகள் ஆண்டுதோறும் மாறும்; TDB நாட்காட்டியைப் பாருங்கள்.",
    },
  },
  {
    keys: /sabari|சபரி|pathinettam|பதினெட்டு|pampa|பம்பை/i,
    answers: {
      english:
        "Sabarimala is a hill shrine of Lord Ayyappan in Pathanamthitta district, Kerala, in the Western Ghats. The temple opens on set days (monthly puja, the Mandala-Makaravilakku season and other festivals). Pilgrims wear the mala, carry the irumudi, travel via Pamba and climb the eighteen sacred steps (Pathinettampadi). Check the Travancore Devaswom Board for current timings, rules and booking, because they are updated every season.",
      tanglish:
        "Sabarimala Kerala-vil Pathanamthitta district-la Western Ghats malai mela irukkum Ayyappan kovil. Kovil specific naatkalil (maatha pooja, Mandala-Makaravilakku season) thiranthirukkum. Bhakthargal mala anindhu, irumudi edhuthu, Pamba vazhiyaaga Pathinettampadi yeri pogiraargal. Timings, rules, booking-ku TDB information-ai paarunga; adhu varudhorum maarum.",
      tamil:
        "சபரிமலை கேரளாவின் பத்தனம்திட்டா மாவட்டத்தில், மேற்குத் தொடர்ச்சி மலையில் உள்ள ஐயப்பன் மலைக்கோவில். குறிப்பிட்ட நாட்களில் (மாதாந்திர பூஜை, மண்டல-மகரவிளக்கு காலம்) கோவில் திறக்கப்படும். பக்தர்கள் மாலை அணிந்து, இருமுடி ஏந்தி, பம்பை வழியாகச் சென்று பதினெட்டாம் படி ஏறுகின்றனர். தற்போதைய நேரம், விதிகள், முன்பதிவுக்கு திருவிதாங்கூர் தேவஸ்வம் போர்டு தகவலைப் பாருங்கள்.",
    },
  },
  {
    keys: /mantra|saranam|sharanam|சரணம்|மந்திர|mantram|chant|சொல்/i,
    answers: {
      english:
        "The most common practice is chanting 'Swamiye Saranam Ayyappa' (Swami, I take refuge in you, Ayyappa). The 108 Saranam (Sharanu Gosha) is recited as call and response. Traditions differ by region and family, so follow your guruswami or family custom. The full list is on the 108 Saranam page.",
      tanglish:
        "Romba common practice 'Swamiye Saranam Ayyappa' nu chant pannradhu. 108 Saranam (Sharanu Gosha) call-and-response-aa solvaanga. Oru oru prathesa, kudumbathukum practice maarum, so unga guruswami or kudumba vazhakkaththai follow pannunga. Full list 108 Saranam page-la irukku.",
      tamil:
        "'ஸ்வாமியே சரணம் ஐயப்பா' என்று சரணம் சொல்வது பக்தர்களிடையே மிகப் பொதுவான வழக்கம். 108 சரண கோஷத்தை அழைப்பு-பதில் முறையில் சொல்லலாம். பிராந்தியம் மற்றும் குடும்பத்திற்கு ஏற்ப வழக்கங்கள் மாறுபடும்; உங்கள் குருசுவாமி அல்லது குடும்ப வழக்கத்தைப் பின்பற்றுங்கள். முழு பட்டியல் 108 சரணம் பக்கத்தில் உள்ளது.",
    },
  },
  {
    keys: /ayyapp|ayyap|ஐயப்ப|அய்யப்ப|harihara|manikandan|மணிகண்டன்|who are|யார்/i,
    answers: {
      english:
        "Lord Ayyappan (also Ayyappa, Dharmashasta or Manikandan) is worshipped in Kerala tradition as the son of Shiva and Mohini (the feminine form of Vishnu), hence 'Hariharaputra'. Devotees revere him as a protector, guardian of dharma and a symbol of discipline and brahmacharya. Sabarimala is his most famous shrine. I am an AI devotional companion, not the deity himself.",
      tanglish:
        "Lord Ayyappan (Ayyappa, Dharmasastha, Manikandan-nu koopduvaanga) Shiva-Mohini kumaaran-nu Kerala tradition solludhu — Hariharaputra. Dharmathin kaappaalan, brahmacharya, ozhukkathin adaiyaalam. Sabarimala avarin pugazhpetra kovil. Naan oru AI devotional companion; naan deivam illai.",
      tamil:
        "ஐயப்பன் (ஐயப்பா, தர்மசாஸ்தா, மணிகண்டன்) கேரள மரபில் சிவன் மற்றும் மோகினி (விஷ்ணுவின் பெண் வடிவம்) ஆகியோரின் மகனாக வணங்கப்படுகிறார் — ஹரிஹரபுத்திரன். தர்மத்தின் காவலனாகவும், பிரம்மச்சரியம் மற்றும் ஒழுக்கத்தின் அடையாளமாகவும் பக்தர்கள் போற்றுகின்றனர். சபரிமலை அவரது புகழ்பெற்ற கோவில். நான் ஒரு AI பக்தி துணைவன்; நான் தெய்வம் அல்ல.",
    },
  },
];

const GREETING: Record<Language, string> = {
  english:
    "Swamiye Saranam Ayyappa! I am AI Ayyappan, a digital devotional companion. I can help with Lord Ayyappan, Sabarimala traditions, mantras, the 108 Saranam and devotional practices. The live AI model is not configured yet, so this answer comes from built-in notes. Ask about Makaravilakku, Mandala vratham, Sabarimala or mantras.",
  tanglish:
    "Swamiye Saranam Ayyappa! Naan AI Ayyappan, oru digital devotional companion. Lord Ayyappan, Sabarimala, mantras, 108 Saranam, pooja pazhakkangal pathi kelunga. Live AI model innum configure aagala, so idhu built-in notes-la irundhu varudhu.",
  tamil:
    "சுவாமியே சரணம் ஐயப்பா! நான் AI ஐயப்பன், ஒரு டிஜிட்டல் பக்தி துணைவன். ஐயப்பன், சபரிமலை, மந்திரங்கள், 108 சரணம், பூஜை வழக்கங்கள் பற்றி கேளுங்கள். நேரடி AI மாதிரி இன்னும் அமைக்கப்படவில்லை; இந்த பதில் உள்ளமைக்கப்பட்ட குறிப்புகளிலிருந்து வருகிறது.",
};

/** Keyword-based knowledge answers used when no live AI model is available. */
export function offlineReply(message: string, language: Language): string {
  const text = message.toLowerCase();
  const topic = TOPICS.find((t) => t.keys.test(text));
  if (topic) return topic.answers[language];
  return GREETING[language];
}
