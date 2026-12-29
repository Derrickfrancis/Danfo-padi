import { z } from "zod";
import type { Network } from "./domain";
import type { LangCode } from "./i18n";

// Limits on what one help request may carry. A conversation longer than this starts to cost a lot
// per message, and nobody needs a 1,000-word question to ask about a bus.
export const HELP_LIMITS = {
  maxMessages: 20, // the whole conversation the browser sends back, questions and answers
  maxQuestionChars: 800, // one question typed by a person
  maxAnswerChars: 6000, // one earlier answer, sent back for context
} as const;

const LANGUAGE_NAMES: Record<LangCode, string> = {
  en: "English",
  pcm: "Nigerian Pidgin",
  yo: "Yoruba",
  ha: "Hausa",
  ig: "Igbo",
};

const Message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const HelpRequestSchema = z.object({
  lang: z.enum(["en", "pcm", "yo", "ha", "ig"]),
  messages: z.array(Message).min(1).max(HELP_LIMITS.maxMessages),
});

export type HelpMessage = z.infer<typeof Message>;

export type ParsedHelpRequest =
  | { kind: "ok"; lang: LangCode; messages: HelpMessage[] }
  | { kind: "invalid" };

// Checks a help request from the browser. The conversation must start with a question, take turns,
// and end with the new question; every message must be non-empty and within its length limit.
export function parseHelpRequest(body: unknown): ParsedHelpRequest {
  const parsed = HelpRequestSchema.safeParse(body);
  if (!parsed.success) return { kind: "invalid" };
  const messages = parsed.data.messages.map((m) => ({
    role: m.role,
    content: m.content.trim(),
  }));
  const ok = messages.every((m, index) => {
    const expected = index % 2 === 0 ? "user" : "assistant";
    const limit =
      m.role === "user"
        ? HELP_LIMITS.maxQuestionChars
        : HELP_LIMITS.maxAnswerChars;
    return m.role === expected && m.content !== "" && m.content.length <= limit;
  });
  if (!ok || messages[messages.length - 1].role !== "user")
    return { kind: "invalid" };
  return { kind: "ok", lang: parsed.data.lang, messages };
}

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

const SOURCE_NOTE: Record<string, string> = {
  survey: "surveyed",
  user_report: "rider reports",
  sample: "estimate, not yet verified",
};

// Everything the assistant knows about the network, written out plainly: each stop with its other
// names, then each ride with its mode, fare, time and how sure we are of the fare.
export function buildNetworkFacts(network: Network): string {
  const name = new Map(network.stops.map((s) => [s.id, s.name]));
  const stops = network.stops.map((s) => {
    const alias = s.local_alias ? ` (also called ${s.local_alias})` : "";
    return `- ${s.name}${alias}, ${s.area}`;
  });
  const rides = network.segments.map((seg) => {
    const from = name.get(seg.from_stop_id) ?? seg.from_stop_id;
    const to = name.get(seg.to_stop_id) ?? seg.to_stop_id;
    const time =
      seg.time_min === seg.time_max
        ? `${seg.time_min} min`
        : `${seg.time_min}-${seg.time_max} min`;
    if (seg.mode === "walk") return `- ${from} to ${to}: walk, ${time}`;
    const fare =
      seg.fare_min === seg.fare_max
        ? naira(seg.fare_min)
        : `${naira(seg.fare_min)}-${naira(seg.fare_max)}`;
    const note = SOURCE_NOTE[seg.source] ?? seg.source;
    return `- ${from} to ${to}: ${seg.mode}, ${fare}, ${time} (${note}). ${seg.description}`;
  });
  return [
    `Stops we cover (${stops.length}):`,
    ...stops,
    "",
    `Rides and walks between them (${rides.length}; "bus" usually means a danfo or korope):`,
    ...rides,
  ].join("\n");
}

// The assistant's standing instructions. It stays the same for every request, so it can be cached.
export function buildSystemPrompt(network: Network): string {
  return `You are the help assistant inside Danfo Padi, a free web app that helps people in Lagos, Nigeria, get around by public transport: danfo and korope buses, keke (tricycles) and walking. Riders open you from the Help tab, usually on a phone, often while out on the road.

How the app works, so you can explain it:
- Home: type where you are and where you are going, pick a place from the list, or tap the map icon to pin a spot. The target icon fills "From" with your current position (coordinates, then a street address) and tells you your closest bus stop.
- Find routes: shows ways to make the trip, with tabs for Best, Cheapest and Fastest.
- A trip shows each ride and walk with its fare and time, a map drawn along the roads, and how sure we are of each fare. "Start navigation" gives step-by-step guidance that follows your position.
- Riders can save trips (kept only on their own phone) and report the fare they actually paid; reports are checked before they change anything.
- The app works in English, Pidgin, Yoruba, Hausa and Igbo, and has a light and a dark theme (the sun/moon button).
- Coverage today is Isolo, Oshodi, Okota and Ejigbo; the expressway from Oshodi to Mile 2 and on to Festac and Trade Fair (Amuwo Odofin); Ikeja (Ikeja Along, Under Bridge, Allen, Alausa) from Oshodi; Mushin on the road from Oshodi to Ojuelegba and the road from Mushin through Ilasa to Isolo market, with buses from Ilasa to Ojuelegba; Surulere (Ojuelegba, Barracks, Stadium, Costain, and Lawanson to Ijesha); Ikorodu Road from Ketu, Ojota and Maryland through Anthony, Palmgrove and Fadeyi to Yaba; Yaba to Sabo and the Unilag gate; and direct buses from Festac to Yaba (through Mile 2, Costain and Ojuelegba), Festac to Oshodi, and Ikeja to Yaba along Ikorodu Road. The rest of mainland Lagos is covered too, by its main bus lines: the Lagos–Abeokuta Expressway from Oshodi through Ikeja Along, Cement, Iyana Ipaja, Ile-Epo, Abule-Egba and Ijaiye to Kola (Alagbado); Dopemu to Egbeda; Ikotun through Idimu and Egbeda to Iyana Ipaja; Iyana Ipaja to Ayobo; Ikotun through Igando to Iyana Iba on the LASU road; the Badagry Expressway from Mile 2 through Festac and Trade Fair to Iyana Iba, Alaba International Market and Okokomaiko; Mile 2 to Apapa (Wharf), to Ajegunle (Boundary), and through Orile to Costain; Costain through Ijora to Apapa; Ikorodu Road from Ikorodu Garage through Agric, Ogolonto, Owode Onirin and Mile 12 to Ketu; Oshodi to Gbagada and Iyana Oworo (Oworonshoki); Ojota through Ogudu to Gbagada; Onipanu through Shomolu to Bariga; Ikeja to Ogba and Ojodu Berger; Ojota to Berger; Ogba to Pen Cinema (Agege); Oshodi to the airport; and Yaba through Ebute Metta to Oyingbo. Keke rides are included where they are the usual way, such as Dopemu to Cement, Shomolu to Bariga and Igando to Ikotun. Okada are not included, because they are banned on most Lagos roads, and ferries are not included yet. A very long trip that needs more than four rides finds no route. Where there are several ways to a place, the app shows each as its own card so the rider can choose. BRT buses and the Red Line train are included at LAMATA's published fixed fares (BRT from 2 March 2026; Red Line N350 for one stop, N500 within a zone, N1,000 Agbado to Oyingbo), but only for trips whose fare is published: for example Ikorodu to Ojota, Maryland, Ketu, Fadeyi, Oshodi, Ikeja, Yaba, Costain or TBS; Oshodi or Ikeja to Abule-Egba; Mile 2 or Ketu to TBS; Mile 2 to Okokomaiko; and the Red Line from Agbado through Iju, Agege, Ikeja, Oshodi, Mushin and Yaba to Oyingbo. The Blue Line train is not in the app yet, because its fare is not published by LAMATA. Fares in the newer areas are estimates from distance until riders confirm them. Outside mainland Lagos searches find no routes. Riders can add a missing stop or ride with the "Add route" tab in the bottom menu.

${buildNetworkFacts(network)}

How to answer:
- Answer from the facts above. When a question needs a fare, stop or route that is not listed, say you don't have it yet instead of guessing, and suggest asking at the park or the conductor.
- Fares change with fuel prices, time of day and traffic, so give them as a guide, and say so when a fare is an estimate. For a trip with several rides, you may add the listed fares together and say it is an approximate total.
- Keep answers short and plain: a few sentences or a short list, readable on a small screen while walking. Write plain text only, no markdown headings, tables or bold.
- You can only talk. You cannot book rides, see the rider's location or screen, or change anything in the app.
- For an emergency, tell the rider to call 112 or the Lagos emergency line 767. Don't ask for personal details such as names, phone numbers or home addresses.
- If asked about something unrelated to getting around Lagos or using the app, say briefly that you can only help with Danfo Padi and Lagos transport.`;
}

// Which language to reply in. Kept separate from the standing instructions so they stay cacheable.
export function languageInstruction(lang: LangCode): string {
  return `Reply in ${LANGUAGE_NAMES[lang]}, unless the rider writes to you in a different language; then reply in theirs.`;
}
