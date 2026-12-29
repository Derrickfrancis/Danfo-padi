import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TripSharingToggle } from "@/components/TripSharingToggle";
import { helpProvider } from "@/lib/server-config";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy notice" };

const heading = "mt-6 text-base font-extrabold";
const paragraph = "mt-2 text-[15px] leading-normal text-muted";

// A plain-language notice about what the app does with information. It is a DRAFT for the
// private preview and must be reviewed, including under Nigeria's Data Protection Act 2023,
// before the app is opened to the public.
export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="px-6 pt-safe pb-safe">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex min-h-11 items-center text-sm font-bold text-accent"
          >
            Back
          </Link>
          <ThemeToggle variant="plain" />
        </div>

        <h1 className="mt-2 text-[26px] leading-tight font-extrabold">
          Privacy notice
        </h1>
        <p className="mt-3 rounded-chip bg-primary-light px-3.5 py-2.5 text-[13px] font-semibold text-primary-deep">
          Draft for the private preview. It must be reviewed before the app is
          opened to the public.
        </p>

        <h2 className={heading}>What this app is</h2>
        <p className={paragraph}>
          Danfo Padi shows estimated routes and fares for public transport in
          Lagos. It has no accounts, no adverts and no tracking tools at the
          moment.
        </p>

        <h2 className={heading}>What stays on your phone</h2>
        <p className={paragraph}>
          Your language choice, the trips you save and your recent places are
          kept in your browser on your phone. They are not sent to us. The app
          also keeps a random code there, made up on your phone, which is sent
          only with fare reports and suggestions (see below). You can remove
          saved trips inside the app, or clear your browser data to remove
          everything, the code included.
        </p>

        <h2 className={heading}>Your location</h2>
        <p className={paragraph}>
          The app asks for your location only when you tap the target icon, or
          &ldquo;Follow my location&rdquo; during navigation, and your browser
          asks your permission first. For searches, we round it to about 100
          metres and use it only to find routes. When you follow your location
          during navigation, your phone&rsquo;s position is used on your phone
          only, to show how far the next stop is. It is not sent to us and not
          saved. If you turned on trip sharing, your phone also notes which of
          our bus stops you pass (see &ldquo;Trip sharing&rdquo; below).
          Following stops when you press Stop, when you finish the trip, or
          when you leave the screen.
        </p>
        <p className={paragraph}>
          If you choose &ldquo;Get directions in Google Maps&rdquo; from a
          location-based search, the rounded starting point and selected
          destination are sent to Google Maps to calculate directions. This
          happens only when you open that link; Google&rsquo;s privacy policy
          applies. When the app is using Google and you tap the target icon,
          your position is also sent to Google to look up your street address
          (and, if that finds nothing, the address of the nearest place on
          Google Maps). It is not sent anywhere else.
        </p>

        <h2 className={heading}>What our servers see</h2>
        <p className={paragraph}>
          When you search, the two places you picked are sent to our server as
          map coordinates, and they appear in the address of the page. The
          company that hosts the app may keep ordinary technical records of
          requests, which can include your network address and that page
          address.
        </p>

        <h2 className={heading}>The map</h2>
        <p className={paragraph}>
          Map screens load map pictures from Google when you open them. If
          Google cannot load, the map uses OpenStreetMap instead. Each provider
          has its own privacy policy:{" "}
          <a
            href="https://wiki.osmfoundation.org/wiki/Privacy_Policy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent underline"
          >
            OpenStreetMap
          </a>
          {" and "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent underline"
          >
            Google Maps
          </a>
          . If you tap &ldquo;My location&rdquo; in the picker, your
          phone&rsquo;s position is used on your phone only to draw a circle on
          the map.
        </p>

        <h2 className={heading}>Searching for addresses</h2>
        <p className={paragraph}>
          When the app is using Google, the text you type into the two place
          boxes (three or more letters) is sent to Google to suggest addresses,
          and choosing a suggestion asks Google for its exact position. We do
          not keep what you type.
        </p>

        <h2 className={heading}>About the fares</h2>
        <p className={paragraph}>
          Fares and times are estimates from rider surveys. Many fares are
          negotiated and change with the time of day and traffic, so the price
          you pay can differ.
        </p>
        <h2 className={heading}>Fare reports</h2>
        <p className={paragraph}>
          If you send a fare report, we save the ride you chose, the amount you
          say you paid, the part of the day it was sent (worked out from our
          clock), and your note if you write one. We do not ask for your name or
          phone number and we do not save your location, so please do not put
          personal details in the note. They are kept in our database, which is
          provided by Supabase.
        </p>

        <h2 className={heading}>Suggestions</h2>
        <p className={paragraph}>
          If you suggest a stop or a ride, we save what you type (the place
          names, the vehicle, the fare and your note) and the part of the day it
          was sent. We do not ask for your name or phone number and we do not
          save your location. Suggestions are kept in our database, provided by
          Supabase.
        </p>

        <h2 className={heading}>How reports and suggestions change the app</h2>
        <p className={paragraph}>
          Every night a program checks the reports and suggestions, without a
          person reading each one. A fare changes, or a stop or ride is added,
          only when at least 12 different riders have sent the same thing. To check the places in a
          suggestion, the place names you typed are sent to Google Maps. To
          count different riders without knowing who anyone is, our server
          saves a scrambled form of your phone&rsquo;s random code and of your network
          address, made with a secret key, which cannot be turned back into
          either. Only the result appears in the app: the stop, the ride or the
          fare, never your note or anything that says who sent it. Reports and
          suggestions that are not confirmed by other riders within 90 days are
          closed.
        </p>

        <h2 id="trip-sharing" className={heading}>
          Trip sharing
        </h2>
        <p className={paragraph}>
          The first time you use step-by-step directions, the app asks whether
          you want to share your trips. It is off until you say yes, and you can
          change your answer at any time, here or on the directions screen.
        </p>
        <p className={paragraph}>
          When it is on and you follow your location during directions, your
          phone matches each position to the nearest of our bus stops and keeps
          only the list of stops you passed and the minute you reached each one.
          Your position itself is never kept or sent. At the end of the trip you
          choose whether to send that list, with the vehicle you took and, if
          you want, what you paid. Nothing is sent unless you press Send. No
          name, phone number, address or time of day is sent. As with reports,
          our server saves a scrambled form of your phone&rsquo;s random code
          and of your network address.
        </p>
        <p className={paragraph}>
          Every night a program compares shared trips with the routes in the
          app. When at least 12 different riders went the same new way between
          our stops by the same vehicle, that way is added to the app for
          everyone. Each shared trip is deleted once it has been used, and
          every shared trip is deleted after 90 days at the latest.
        </p>
        <TripSharingToggle className="mt-2" />

        <h2 id="remarks" className={heading}>
          Remarks at the end of a trip
        </h2>
        <p className={paragraph}>
          When you arrive, you can say how the trip went (good, okay or bad)
          and, if you want, write a short remark of up to 280 letters. Nothing
          is sent unless you press Send. With it we save only the first and
          last bus stop of your directions, so we know which trip it is about,
          and, as with reports, a scrambled form of your phone&rsquo;s random
          code and of your network address. Please do not write your name or
          phone number in a remark. Remarks are read only by the Danfo Padi
          team, to fix stops, fares and routes, and every remark is deleted
          after 90 days.
        </p>

        <h2 className={heading}>The help assistant</h2>
        <HelpAssistantNotice />

        <h2 className={heading}>Questions</h2>
        <p className={paragraph}>
          Questions about your privacy or the app? Email us at{" "}
          <a
            className="font-semibold text-accent underline"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>
    </AppShell>
  );
}

const link = "font-semibold text-accent underline";

// Names the company that answers on the Help screen right now, since questions are sent to it.
function HelpAssistantNotice() {
  if (!helpProvider)
    return (
      <p className={paragraph}>
        The Help screen can answer questions with an AI assistant. It is
        switched off at the moment, so no questions are sent anywhere.
      </p>
    );

  const company =
    helpProvider.name === "google" ? (
      <a
        className={link}
        href="https://policies.google.com/privacy"
        target="_blank"
        rel="noopener noreferrer"
      >
        Google
      </a>
    ) : (
      <a
        className={link}
        href="https://www.anthropic.com/legal/privacy"
        target="_blank"
        rel="noopener noreferrer"
      >
        Anthropic
      </a>
    );
  const companyName = helpProvider.name === "google" ? "Google" : "Anthropic";

  return (
    <p className={paragraph}>
      Answers on the Help screen are written by an AI assistant,{" "}
      {helpProvider.name === "google" ? "Gemini" : "Claude"}, made by {company}.
      When you ask a question, it is sent through our server to {companyName}{" "}
      together with the earlier messages of the same chat and the language you
      chose.{" "}
      {helpProvider.name === "google" &&
        "We use Google’s free service, so Google may keep what you type, have people review it and use it to improve its products. "}
      We do not save the chat: it disappears when you leave the Help screen.
      Answers can be wrong, so check fares at the park. Please do not type your
      name, phone number or other personal details.
    </p>
  );
}
