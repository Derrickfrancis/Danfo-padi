# Danfo Padi

Danfo Padi helps you get around Lagos by public transport. Tell it where you are and where you are
going, and it shows the danfo, korope and keke rides that connect them. For each option you get the
stops, the walking, the expected fare and the travel time, then step-by-step guidance on the way.

The app speaks English, Nigerian Pidgin, Yorùbá, Hausa and Igbo, and has a light and a dark theme.

Today it covers mainland Lagos (105 stops, 687 rides, with BRT and the Red Line train): Isolo, Oshodi,
Okota and Ejigbo, Ikeja, Ogba and Berger, Agege, Ifako-Ijaiye and the Lagos–Abeokuta Expressway to Kola,
Alimosho (Egbeda, Idimu, Ikotun, Igando, Iyana Ipaja, Ayobo), Kosofe (Ketu, Mile 12, Ogudu, Gbagada),
Ikorodu Road to Ikorodu, Shomolu and Bariga, Maryland and Ikorodu Road, Yaba and Ebute Metta, Mushin,
Surulere, Apapa, Ajegunle and Orile, Amuwo Odofin and Ojo (Mile 2 to Festac, Trade Fair, Iyana Iba, Alaba and
Okokomaiko). A search outside mainland Lagos finds no routes.

## What it does

- **Search:** type a stop or an address, pick a spot on the map, or tap the target icon to start
  from your current location. The app then tells you your closest bus stop.
- **Routes:** compares the ways to make the trip, with tabs for the best, cheapest and fastest.
- **Trip:** each ride with its fare, a map drawn along the roads, and how sure we are of each fare.
- **Navigation:** step-by-step guidance that follows your position as you travel.
- **Saved trips** and recent places, kept only on your phone.
- **Help:** a chat assistant (Google Gemini on its free plan, or Anthropic Claude) that answers questions about routes, fares and the app in the rider's language, using the app's own stop and fare data.
- **Suggestions:** riders can tell us about a stop or ride we don't have. Each one is reviewed before anything changes.
- **Fare reports:** riders can say what they actually paid. Reports are reviewed before they change
  anything.

### Where the fares come from

Each ride's fare is marked with its source:

- **Official:** BRT and Red Line train fares published by LAMATA, kept in
  `scripts/official-rides.json` with their sources and added by `npm run official-rides`. Only
  pairs of stops with a published fare are added (BRT fares from 2 March 2026; Red Line ₦350 for
  one stop, ₦500 within a zone, ₦1,000 Agbado to Oyingbo). The Blue Line is left out until LAMATA
  publishes its fare.
- **Survey:** collected on the road (72 rides).
- **Sample:** estimates, shown to riders as "Sample estimate, not yet verified". Most come from the
  fare rules in `src/lib/fare-rule.ts`, which follow road distance, rounded to ₦50, with ₦200 for a
  3 to 5 minute ride. A kilometre of expressway costs about half a kilometre of inner road:
  - **Expressway** (Oshodi to Mile 2, Mile 2 to Trade Fair, and Ikorodu Road from Ketu to Yaba): ₦300 for Iyana Isolo to Cele (4.6 km), ₦400-500 for Iyana
    Isolo to Mile 2 (11.5 km), ₦700-800 for Oshodi to Mile 2 (16.6 km).
  - **Inner roads** (Isolo, Ejigbo, Ikotun, and every keke): ₦400-500 for Ejigbo to Isolo market
    (5.5 km), ₦600-700 at 8 km (Isolo market ₦500-600 and College bus stop ₦700-800 to Ikotun).

  A ride or line in `scripts/rule-rides.json` marked `"road": "expressway"` uses the expressway rule. Where the ride one way was
  surveyed, the way back copies that fare. Boarding points along an existing route (such as NNPC
  Isolo on the Isolo market buses) copy that route's fares.
- **Rider reports:** approved fare reports, used to correct the fares above.

## Getting started

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values you need
npm run dev
```

Open <http://localhost:3000>.

The app runs with an empty `.env.local`: it uses OpenStreetMap and fare reports are switched off.

### Settings (`.env.local`)

| Name | Needed for | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_MAP_PROVIDER` | Google maps | Leave empty for OpenStreetMap, or set to `google`. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Google maps, address search, the data scripts | A browser key. Restrict it to your website and to the Maps JavaScript, Places (New), Geocoding and Routes APIs. |
| `NEXT_PUBLIC_SITE_URL` | Your own domain | Optional. Used in search-engine and link-preview tags. On Vercel the address is found automatically. |
| `GEMINI_API_KEY` | Help assistant (free) | From Google AI Studio (aistudio.google.com). Server only. |
| `GEMINI_MODEL` | Help assistant | Optional Gemini model; empty means Flash-Lite. |
| `ANTHROPIC_API_KEY` | Help assistant (paid) | From the Claude Console (platform.claude.com). Server only. With both keys set, Claude answers. |
| `HELP_AI_PROVIDER` | Help assistant | Optional: `google` or `anthropic` to choose when both keys are set. Leave every Help key empty to switch the chat off. |
| `SUPABASE_URL` | Fare reports | Your project address, like `https://abcdefghijklmnop.supabase.co`. |
| `SUPABASE_SECRET_KEY` | Fare reports | Starts with `sb_secret_`. Server only: never give it a `NEXT_PUBLIC_` name. |

Search engines may list the app. To hide it again, set `ALLOW_SEARCH_ENGINES` in `src/lib/site.ts` to `false` and update its test.

Never commit `.env.local`. Only `.env.example`, which holds no values, belongs in git.

### Setting up fare reports

1. Create a Supabase project.
2. Open its SQL editor and run `supabase/fare_reports.sql` once. It creates the table, turns on Row
   Level Security and blocks the public keys, so only the secret key can read or write.
3. Run `supabase/ride_suggestions.sql` too, for the suggestion form, then `supabase/auto_review.sql`
   for the automatic review and `supabase/trip_traces.sql` for trip sharing.
4. Put `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env.local` (and in Vercel) and restart the app.

### Automatic review

Every night, `.github/workflows/auto-review.yml` runs `npm run auto-review` on GitHub. It adds what
riders agree on: 12 different riders, from at least 3 networks, have to send the same thing. Google
Maps is used only to find where a place is.

- **Fares:** once 12 riders report about the same amount for a ride, its fare becomes the range they
  paid, shown as "Reported by several riders". Impossible amounts (below 0.4 or above 2.5 times the
  fare we show), and amounts far from what the other riders paid, are rejected.
- **Stops:** once 12 riders name the same place and it lies within 200 m of a line's road, it becomes
  a stop on that line.
- **Rides:** once 12 riders suggest the same ride by keke, danfo or korope, both places are in the
  area we cover and the drive is short enough for that vehicle, it is added both ways. Riders' fare
  is used if 12 of them gave about the same one; otherwise the fare rule's estimate is.
  BRT and "other" suggestions are left for `npm run suggestions`.
- **Shared trips:** riders who said yes to trip sharing send the list of our stops they passed
  during directions (never their position), with the vehicle and, if they like, the fare. Where two
  stops in a row have no ride between them in the app, the rider went a new way. Once 12 riders took
  the same new way by keke, danfo or korope, at riding speed, it is added as a line priced by the
  fare rule (or by riders' fare, when 12 agree and the whole trip was that way), so searches offer
  it, first when it is faster or cheaper. Each trip is deleted once used, and after 90 days at the
  latest. The rules are in `src/lib/trip-learning.ts`; the phone side is `src/lib/trip-trace.ts`.
- Anything not confirmed within 90 days is closed. The rules are in `src/lib/auto-review.ts`.

Riders are told apart by a random code kept on the phone and their network address, both saved only
in a scrambled form (`src/lib/rider-hash.ts`). The run checks the data and runs every test before it
publishes to `main`, which Vercel then deploys. To switch it on, add three repository secrets on
GitHub (Settings > Secrets and variables > Actions): `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and
`GOOGLE_MAPS_API_KEY` (the same Maps key as `.env.local`; naming it `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` works too). Run it by hand from the Actions tab, or
locally with `npm run auto-review -- --dry-run`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app for development. |
| `npm run build` / `npm start` | Builds the app for production and serves it. |
| `npm test` | Runs every test. Use this rather than calling vitest directly: it also works on Windows when the folder path starts with a lowercase drive letter. |
| `npm run lint` | Checks the code with ESLint. |
| `npm run check-data` | Checks the stops, routes and fares in `src/data` for mistakes. |
| `npm run reports` | Lists fare reports waiting for review. `npm run reports -- approve <code>` and `-- reject <code>` decide them; `-- approved` compares approved reports with the fares we show. |
| `npm run pin-stops -- "Bolade bus stop Oshodi"` | Looks a place up on Google and prints the best matches, so you can check a stop's pin. Changes nothing. |
| `npm run price-rides` | Adds the rides in `scripts/rule-rides.json`, priced by the fare rule. Never overwrites survey or reported fares. |
| `npm run osm-stops` | Downloads the named bus stops OpenStreetMap has around Isolo and lists the ones we don't have. `-- --all` lists every one; `-- --save` writes them to `scripts/osm-stops.json`. Changes nothing. |
| `npm run suggestions` | Lists riders' suggestions waiting for review. `-- approve <code>` / `-- reject <code>` decide them. Add the stop or ride to the data first. |
| `npm run auto-review` | Adds the fares, stops and rides riders agree on (see Automatic review). `-- --dry-run` only says what it would do; `-- --mark` records its decisions in the database and deletes used or old shared trips. |
| `npm run road-shapes` | Fetches the road shape of new rides for the map. Add `-- --all` to fetch every shape again after moving a pin. |

The data scripts use the Google key in your own `.env.local`. Riders' phones never call them.

## Adding a stop or a ride

1. Find the pin with `npm run pin-stops -- "<place name>"` and add the stop to
   `src/data/stops.json`.
2. With a surveyed fare, add the route, its stops and the ride both ways to `routes.json`,
   `route-stops.json` and `segments.json` with `"source": "survey"`. Without one, list the ride in
   `scripts/rule-rides.json` (a line with several stops goes under `corridors`) and run
   `npm run price-rides`. `npm run osm-stops` helps find stop positions; OpenStreetMap data is
   © OpenStreetMap contributors.
3. Run `npm run road-shapes`, then `npm run check-data` and `npm test`.

## Project layout

- `src/app`: pages (home, routes, trip, navigation, saved, privacy) and the API routes for search
  and fare reports.
- `src/components`: the screens and their parts.
- `src/lib`: route finding, fares, translations (`messages.ts`), maps and the fare-report checks.
  Most files have a test beside them.
- `src/data`: stops, routes, rides and road shapes.
- `scripts`: the data and review tools above.
- `supabase`: the database setup.

Built with Next.js, React, TypeScript, Tailwind CSS, Leaflet and the Google Maps APIs.
