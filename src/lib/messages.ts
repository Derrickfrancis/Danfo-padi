import type { LangCode } from "./i18n";

// Every phrase the app shows riders, in each language we offer. A word in braces, such as {stop},
// is filled in when the phrase is used. TypeScript refuses to build if a language is missing a
// phrase, so a screen can never fall back to English by accident.
//
// REVIEW BEFORE LAUNCH: English and Pidgin are written for riders. The Yorùbá, Hausa and Igbo are
// careful working translations and should be checked by a native speaker of each.

const en = {
  // Shared
  "common.back": "Back",
  "common.backHome": "Back to home",
  "common.goBack": "Go back",
  "common.searchAgain": "Search again",
  "common.cancel": "Cancel",
  "common.tryAgain": "Try again",
  "common.minutes": "min",
  "common.est": " est.",

  // Bottom menu
  "nav.main": "Main",
  "nav.home": "Home",
  "nav.saved": "Saved",
  "nav.suggest": "Add route",

  // Theme button
  "theme.system": "System",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.label": "Colour theme: {current}. Tap to switch to {next}.",

  // Welcome
  "welcome.language": "Language",
  "welcome.state": "State",

  // Home
  "home.title": "Know which bus or keke to take",
  "home.from": "Where you Dey",
  "home.to": "Where you Dey go",
  "home.pickFromMap": "Pick where I am on the map",
  "home.useLocation": "Use my current location",
  "home.pickToMap": "Pick where I am going on the map",
  "home.hint.idle": "Tap the target icon to use your location",
  "home.hint.finding": "Finding where you dey...",
  "home.hint.denied":
    "We could not get your location. Type where you dey, or pick it on the map.",
  "home.hint.unsupported":
    "This phone cannot share its location. Type where you dey, or pick it on the map.",
  "home.hint.outside":
    "We only cover Lagos for now. Type where you dey, or pick it on the map.",
  "home.hint.pick": "Pick a place from the list to continue",
  "suggest.title":
    "Suggest a stop or ride",
  "suggest.subtitle":
    "Tell us what is missing",
  "suggest.link":
    "Know a stop or ride we're missing? Suggest it",
  "suggest.kindRide":
    "A ride",
  "suggest.kindStop":
    "A stop",
  "suggest.from":
    "Where it starts",
  "suggest.to":
    "Where it goes",
  "suggest.vehicle":
    "Vehicle",
  "suggest.vehicle.keke":
    "Keke",
  "suggest.vehicle.danfo":
    "Danfo",
  "suggest.vehicle.korope":
    "Korope",
  "suggest.vehicle.brt":
    "BRT",
  "suggest.vehicle.other":
    "Other",
  "suggest.fare":
    "Fare you paid in naira (optional)",
  "suggest.place":
    "Stop name and where it is",
  "suggest.placeHint":
    "For example: Ijesha bus stop, on the expressway by the bridge",
  "suggest.note":
    "Anything else? (optional)",
  "suggest.privacy":
    "Please don't include your name or phone number. A person checks every suggestion before anything changes.",
  "suggest.send":
    "Send suggestion",
  "suggest.sending":
    "Sending...",
  "suggest.sent":
    "Thank you! We will check it and add it if it is right.",
  "suggest.another":
    "Suggest another",
  "suggest.network":
    "Could not reach Danfo Padi. Check your connection and try again.",
  "suggest.rateLimited":
    "You have sent several suggestions. Please wait a few minutes.",
  "suggest.badRequest":
    "Please fill in the boxes, and keep each one short.",
  "suggest.switchedOff":
    "Suggestions are not switched on yet. Please try again later.",
  "suggest.serverError":
    "We could not save your suggestion. Please try again later.",
  "nav.help":
    "Help",
  "help.title":
    "Help",
  "help.subtitle":
    "Ask about routes, fares or the app",
  "help.open":
    "Open help",
  "help.intro":
    "Hi! Ask me how to get somewhere, what a ride costs, or how to use Danfo Padi.",
  "help.placeholder":
    "Type your question",
  "help.send":
    "Send",
  "help.thinking":
    "Typing...",
  "help.disclaimer":
    "Answers come from an AI assistant and can be wrong. Don't share personal details.",
  "help.try1":
    "How much is Iyana Isolo to Oshodi?",
  "help.try2":
    "How do I use my current location?",
  "help.try3":
    "Which areas do you cover?",
  "help.off":
    "The help assistant is not switched on yet.",
  "help.busy":
    "Too many questions for now. Please wait a few minutes and try again.",
  "help.invalid":
    "That question could not be sent. Try a shorter one.",
  "help.failed":
    "Sorry, something went wrong. Please try again.",
  "help.refused":
    "Sorry, I can't help with that. Ask me about getting around Lagos or using Danfo Padi.",
  "help.clear":
    "Start over",
  "help.full":
    "This conversation is full. Tap Start over to ask more.",
  "home.closestStop":
    "Closest bus stop: {stop}, about {distance} away",
  "home.pinned": "Pinned on the map",
  "home.findRoutes": "Find routes",
  "home.recent": "Recent places",
  "home.mapFrom": "Where are you starting from?",
  "home.mapTo": "Where are you going?",

  // Place box suggestions
  "place.network": "No connection. Check your data and try again.",
  "place.rateLimited": "Too many searches. Wait a moment and try again.",
  "place.badRequest": "That search was not understood. Try fewer letters.",
  "place.unavailable": "Suggestions are not available right now.",
  "place.looking": "Looking for places...",
  "place.noMatchAddress": "No match found. Try a landmark or a street name.",
  "place.noMatchStops": "No match yet. We only know a few stops so far.",
  "place.suggestions": "{label} suggestions",
  "place.stop": "Stop · {area}",
  "place.address": "Address",
  "place.addressAt": "Address · {where}",
  "place.addressOff": "Address search is not available right now.",
  "place.finding": "Finding that spot...",
  "place.addressProblem":
    "We could not use that address. Try another, or pick it on the map.",
  "place.count": "{n} suggestions available",

  // Map picker
  "picker.failed": "The map could not load. Go back and type the place instead.",
  "picker.fallback":
    "Google Maps could not load, so this picker is using OpenStreetMap.",
  "picker.finding": "Finding where your device thinks you are...",
  "picker.found":
    "Your device says you are inside the blue circle (about {m} m wide). Move the map so the pin is on your exact spot.",
  "picker.denied":
    "Location is blocked for this site. Allow it in your browser settings, or just move the map to your spot.",
  "picker.unavailable":
    "We could not get your location. Move the map to your spot instead.",
  "picker.outside":
    "Your device reports a position outside Lagos, so we ignored it. Move the map to your real spot.",
  "picker.myLocation": "My location",
  "picker.useSpot": "Use this spot",
  "pin.outside": "That spot is outside Lagos. Move the map back.",
  "pin.nearest": "Nearest stop: {stop}, about {distance} away.",
  "pin.tooFar":
    "That is too far to walk, so no routes start here yet. The purple dots are the stops we know.",

  // Messages
  "map.heading": "MAP",
  "map.unavailable": "The map is not available right now.",
  "map.show": "Show map",
  "map.region": "Map of the trip",
  "map.loading": "Loading the map...",
  "map.failKey": "The map service did not accept our key, so the map cannot load. The list below still shows the way.",
  "map.failNetwork": "We could not reach the map service. Check your connection and try again. The list below still shows the way.",
  "map.failOther": "The map could not load. The list below still shows the way.",
  "map.fallback": "Google Maps could not load, so this map is using OpenStreetMap.",
  "map.you": "The blue dot is you. The dashed line points to the next stop.",
  "map.note": "The line follows the roads between stops, but your bus or keke may take a different street. Showing the map contacts {provider}.",
  "map.privacy": "Privacy notice",
  "map.yourStart": "Your start",
  "map.yourDestination": "Your destination",

  "msg.tooMany.title": "Too many searches",
  "msg.tooMany.text": "Wait a moment, then try again.",
  "msg.badLink.title": "This link is not valid",
  "msg.badLink.text": "Go back and search again.",
  "msg.noRoutes.title": "No routes found yet",
  "msg.gone.title": "This trip is no longer available",
  "msg.gone.text":
    "Routes change as we add and check data. Go back and search again.",
  "msg.backToRoutes": "Back to routes",
  "coverage.none": "We do not have any stops yet.",
  "coverage.near": "The nearest stop to {place} is {stop}, about {distance} away.",
  "coverage.yourStart": "your start",
  "coverage.yourDestination": "your destination",
  "coverage.fewAreas": "We only cover a few areas so far.",
  "coverage.noLink":
    "We know stops near both places, but no ride connects them yet.",

  // Routes screen
  "routes.title": "{area} to {stop}",
  "routes.sort": "Sort routes",
  "routes.tab.best": "All routes",
  "routes.tab.cheapest": "Cheapest",
  "routes.tab.fastest": "Fastest",
  "routes.traffic": "Times are estimates and can change with traffic",
  "routes.loading": "Loading routes...",

  // Route card
  "card.bestMatch": "BEST MATCH",
  "card.cheapest": "CHEAPEST",
  "card.fastest": "FASTEST",
  "card.breakdown": "Fare breakdown",
  "card.start": "Start",
  "reason.only": "Only route found, with {transfers}",
  "reason.both": "Cheapest and fastest, with {transfers}",
  "reason.cheapest": "Cheapest, with {transfers}",
  "reason.fastest": "Fastest, with {transfers}",
  "reason.fewer": "Fewer transfers than the best match ({transfers})",
  "reason.balance": "A balance of cost and time, with {transfers}",
  "reason.other": "Another way, with {transfers}",
  "transfers.none": "no transfer",
  "transfers.one": "one transfer",
  "transfers.many": "{n} transfers",
  "confidence.sample": "Sample estimate, not yet verified",
  "confidence.low": "Based on one report",
  "confidence.medium": "Reported by several riders",
  "confidence.high": "Verified fare",
  "via.walk": "Walk",
  "via.direct": "Direct",
  "via.stop": "Via {stop}",
  "via.transfer": "With a transfer",
  "start.get": "First get to {stop}",
  "start.walk": "First get to {stop} (about {min} min walk)",
  "end.getOff": "Get off at {stop}",
  "end.getOffWalk": "Get off at {stop}, then walk about {min} min",
  "row.walkTo": "Walk to {stop} (about {min} min)",
  "row.walkFrom": "Walk from {stop} to your destination (about {min} min)",
  "row.ride": "{from} to {to}",
  "fare.none": "No fare",
  "fare.free": "Free",

  // Mode names and labels
  "mode.walk": "Walk",
  "mode.keke": "Keke",
  "mode.bus": "Bus",
  "mode.brt": "BRT",
  "mode.rail": "Train",
  "mode.ferry": "Ferry",
  "tag.walk": "WALK",
  "tag.done": "DONE",

  // Fare breakdown
  "trip.title": "Fare breakdown",
  "trip.loading": "Loading the fare breakdown...",
  "trip.start": "START",
  "trip.end": "END",
  "trip.parts": "What each part of the trip costs",
  "trip.total": "Total",
  "trip.travelTime":
    "Travel time {time}, including an estimated {low}–{high} minutes waiting for each vehicle.",
  "trip.negotiated":
    "Danfo and keke fares are often negotiated, so the price you pay can differ from this range.",
  "trip.startNavigation": "Start navigation",
  "save.save": "Save this trip",
  "save.saved": "Saved. Tap to remove",
  "save.failed":
    "This phone would not let us save the trip. Private browsing can cause this.",

  // Fare report
  "report.button": "Report a wrong fare",
  "report.intro":
    "Tell us what you really paid. We change a fare only when several riders report the same amount. We do not ask who you are or where you are.",
  "report.whichRide": "Which ride?",
  "report.shown": "We show {fare} for this ride.",
  "report.paid": "What did you pay? (naira)",
  "report.paidExample": "e.g. 500",
  "report.note": "Note (optional)",
  "report.noteExample": "e.g. Rush hour, it was raining",
  "report.noteCount":
    "{count}/{max}. Please do not write your name or phone number.",
  "report.badAmount": "Type the amount you paid in naira, for example 500.",
  "report.send": "Send report",
  "report.sending": "Sending...",
  "report.privacyBefore": "See our",
  "report.privacyLink": "privacy notice",
  "report.privacyAfter": "for what we keep.",
  "report.sentTitle": "Report sent",
  "report.sent":
    "Thank you. Your report was received. The fare changes once several riders report the same amount.",
  "report.network":
    "Could not reach Danfo Padi. Check your connection and try again.",
  "report.rateLimited":
    "You have sent several reports. Please wait a few minutes.",
  "report.badRequest":
    "That report could not be sent. Check the amount and try again.",
  "report.switchedOff":
    "Fare reports are not switched on yet. Please try again later.",
  "report.serverError": "We could not save your report. Please try again later.",

  // Navigation
  "navigation.title": "Navigation",
  "navigation.backToBreakdown": "Back to the fare breakdown",
  "navigation.loading": "Loading your trip...",
  "navigation.finished": "Finished",
  "navigation.step": "Step {n} of {total}",
  "navigation.progress": "Trip progress",
  "navigation.lookAt": "You look to be at {stop}.",
  "navigation.yesNext": "Yes, go to the next step",
  "navigation.next": "Next step",
  "navigation.yourLocation": "YOUR LOCATION",
  "navigation.followIntro":
    "Follow your location to see how far the next stop is, and to see yourself on the map. It stays on this phone and is never sent to us. Keep this screen open, because a web page cannot follow you in the background.",
  "navigation.follow": "Follow my location",
  "navigation.finding": "Finding where you are...",
  "navigation.stop": "Stop following",
  "navigation.following": "Following your location",
  "trip.askTitle": "Share your trips to improve routes?",
  "trip.askText": "While you follow directions, the app notes which bus stops you pass. At the end you choose whether to send that list, with your vehicle and fare. Your position, name and phone number are never sent. Trips are deleted after 90 days.",
  "trip.yes": "Yes, share",
  "trip.no": "No thanks",
  "trip.on": "Trip sharing is on.",
  "trip.off": "Trip sharing is off.",
  "trip.turnOn": "Turn on",
  "trip.turnOff": "Turn off",
  "trip.finishTitle": "Share this trip?",
  "trip.finishText": "You passed {n} bus stops. Tell us how you went, so other riders get better directions.",
  "trip.vehicle": "Which vehicle did you take?",
  "trip.vehicle.danfo": "Danfo",
  "trip.vehicle.korope": "Korope",
  "trip.vehicle.keke": "Keke",
  "trip.vehicle.brt": "BRT bus",
  "trip.vehicle.mixed": "More than one",
  "trip.vehicle.other": "Other",
  "trip.paid": "What did you pay in total? (optional)",
  "trip.send": "Send trip",
  "trip.sending": "Sending...",
  "trip.skip": "Don't send",
  "trip.sentTitle": "Thank you",
  "trip.sent": "Your trip was received. When 12 riders take the same new way, it is added for everyone.",
  "trip.rateLimited": "You have sent several trips. Please wait a few minutes.",
  "trip.badRequest": "That trip could not be sent. Please try again.",
  "trip.switchedOff": "Trip sharing is not switched on yet. Please try again later.",
  "trip.serverError": "We could not save your trip. Please try again later.",
  "trip.howItWorks": "How trip sharing works",
  "remark.thanksTitle": "Thank you, Padi!",
  "remark.thanksText": "You have arrived. Thank you for travelling with Danfo Padi. Safe journey!",
  "remark.title": "How was this trip?",
  "remark.good": "Good",
  "remark.okay": "Okay",
  "remark.bad": "Bad",
  "remark.comment": "Any remarks? (optional)",
  "remark.commentHint": "For example: the fare went up, the bus stop moved, or the road was blocked. Please don't write your name or phone number.",
  "remark.send": "Send remark",
  "remark.sending": "Sending...",
  "remark.skip": "No thanks",
  "remark.sent": "Thank you for your remark. It helps us make the app better for every rider.",
  "remark.rateLimited": "You have sent several remarks. Please wait a few minutes.",
  "remark.badRequest": "That remark could not be sent. Please try again.",
  "remark.switchedOff": "Remarks are not switched on yet. Please try again later.",
  "remark.serverError": "We could not save your remark. Please try again later.",
  "remark.howItWorks": "How remarks are used",
  "navigation.accuracy":
    "Accuracy about {m} m. It can be off between tall buildings.",
  "navigation.denied":
    "Location is blocked for this site. Allow it in your browser settings, then try again.",
  "navigation.unavailable":
    "We could not get your location. Check that location is switched on and you are outdoors, then try again.",
  "distance.at": "You look to be at {stop}",
  "distance.to": "About {distance} to {stop}",
  "step.walkTo": "Walk to {stop}",
  "step.walkFromHere": "It is about {m} m from where you are.",
  "step.about": "About {time}",
  "step.ride": "{mode} to {stop}",
  "step.board": "Board at {stop}.",
  "step.onBoard": "{time} on board",
  "step.waiting": "Waiting: about {low}–{high} min",
  "step.walkToDestination": "Walk to your destination",
  "step.fromStop": "From {stop}, it is about {m} m.",
  "step.yourDestination": "your destination",
  "step.nextStop": "the next stop",
  "step.arrived": "You have arrived",
  "step.arrivedDetail":
    "Fares and times can change, so what you pay may differ from this estimate.",
  "step.totalFare": "Total fare {fare}",
  "step.tripTime": "Trip time {time}",

  // Saved trips
  "saved.title": "Saved trips",
  "saved.subtitle": "Your routes in one place",
  "saved.loading": "Loading saved trips...",
  "saved.emptyTitle": "Save a trip from any route",
  "saved.emptyText":
    "Open a fare breakdown and tap “Save this trip”. Saved trips stay on this phone only.",
  "saved.remove": "Remove",
  "saved.removeLabel": "Remove saved trip: {title}, {via}",

} as const;

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const pcm: Messages = {
  "common.back": "Go back",
  "common.backHome": "Go back to home",
  "common.goBack": "Go back",
  "common.searchAgain": "Search again",
  "common.cancel": "Cancel am",
  "common.tryAgain": "Try am again",
  "common.minutes": "min",
  "common.est": " est.",

  "nav.main": "Main",
  "nav.home": "Home",
  "nav.saved": "Saved",
  "nav.suggest": "Add route",

  "theme.system": "Phone setting",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.label": "Colour: {current}. Press am to change am to {next}.",

  "welcome.language": "Language",
  "welcome.state": "State",

  "home.title": "Know which bus or keke you go enter",
  "home.from": "Where you dey",
  "home.to": "Where you dey go",
  "home.pickFromMap": "Pick where I dey for map",
  "home.useLocation": "Use where I dey now",
  "home.pickToMap": "Pick where I dey go for map",
  "home.hint.idle": "Press the target icon make we use where you dey",
  "home.hint.finding": "We dey find where you dey...",
  "home.hint.denied":
    "We no fit see where you dey. Type am, or pick am for map.",
  "home.hint.unsupported":
    "This phone no fit share where e dey. Type where you dey, or pick am for map.",
  "home.hint.outside":
    "Na only Lagos we dey cover for now. Type where you dey, or pick am for map.",
  "home.hint.pick": "Pick one place from the list make you continue",
  "suggest.title":
    "Tell us about bus stop or ride",
  "suggest.subtitle":
    "Tell us wetin we never get",
  "suggest.link":
    "You know bus stop or ride wey we never get? Tell us",
  "suggest.kindRide":
    "Ride",
  "suggest.kindStop":
    "Bus stop",
  "suggest.from":
    "Where e dey start",
  "suggest.to":
    "Where e dey go",
  "suggest.vehicle":
    "Motor",
  "suggest.vehicle.keke":
    "Keke",
  "suggest.vehicle.danfo":
    "Danfo",
  "suggest.vehicle.korope":
    "Korope",
  "suggest.vehicle.brt":
    "BRT",
  "suggest.vehicle.other":
    "Another one",
  "suggest.fare":
    "How much you pay for naira (if you like)",
  "suggest.place":
    "Bus stop name and where e dey",
  "suggest.placeHint":
    "Like: Ijesha bus stop, for expressway near the bridge",
  "suggest.note":
    "Anything else? (if you like)",
  "suggest.privacy":
    "Abeg no put your name or phone number. Person go check every one before anything change.",
  "suggest.send":
    "Send am",
  "suggest.sending":
    "E dey send...",
  "suggest.sent":
    "Thank you! We go check am, and add am if e correct.",
  "suggest.another":
    "Tell us another one",
  "suggest.network":
    "We no fit reach Danfo Padi. Check your network, then try again.",
  "suggest.rateLimited":
    "You don send plenty already. Abeg wait small.",
  "suggest.badRequest":
    "Abeg fill the boxes, and make each one short.",
  "suggest.switchedOff":
    "This one never start yet. Abeg try again later.",
  "suggest.serverError":
    "We no fit save am. Abeg try again later.",
  "nav.help":
    "Help",
  "help.title":
    "Help",
  "help.subtitle":
    "Ask about route, money for transport, or the app",
  "help.open":
    "Open help",
  "help.intro":
    "How far! Ask me how to reach anywhere, how much one ride go cost, or how to use Danfo Padi.",
  "help.placeholder":
    "Type your question",
  "help.send":
    "Send",
  "help.thinking":
    "E dey type...",
  "help.disclaimer":
    "Na AI assistant dey give these answers, and e fit make mistake. No share your personal details.",
  "help.try1":
    "How much from Iyana Isolo reach Oshodi?",
  "help.try2":
    "How I go take use where I dey now?",
  "help.try3":
    "Which areas una cover?",
  "help.off":
    "Help assistant never start yet.",
  "help.busy":
    "Question don too much for now. Abeg wait small, then try again.",
  "help.invalid":
    "We no fit send that question. Try make am short.",
  "help.failed":
    "Sorry, something no work. Abeg try again.",
  "help.refused":
    "Sorry, I no fit help with that one. Ask me about how to move around Lagos or how to use Danfo Padi.",
  "help.clear":
    "Start again",
  "help.full":
    "This chat don full. Press Start again make you ask more.",
  "home.closestStop":
    "Bus stop wey near you pass: {stop}, e be like {distance} from you",
  "home.pinned": "You pin am for map",
  "home.findRoutes": "Find road",
  "home.recent": "Places wey you check recently",
  "home.mapFrom": "Where you dey start from?",
  "home.mapTo": "Where you dey go?",

  "place.network": "Network no dey. Check your data and try again.",
  "place.rateLimited": "You don search too much. Wait small, then try again.",
  "place.badRequest": "We no understand that search. Type fewer letters.",
  "place.unavailable": "Suggestion no dey now.",
  "place.looking": "We dey find places...",
  "place.noMatchAddress": "We no see am. Try landmark or street name.",
  "place.noMatchStops": "We no see am yet. Na small stops we know for now.",
  "place.suggestions": "{label} suggestions",
  "place.stop": "Bus stop · {area}",
  "place.address": "Address",
  "place.addressAt": "Address · {where}",
  "place.addressOff": "Address search no dey work now.",
  "place.finding": "We dey find that place...",
  "place.addressProblem":
    "We no fit use that address. Try another one, or pick am for map.",
  "place.count": "{n} suggestions dey",

  "picker.failed": "Map no load. Go back and type the place.",
  "picker.fallback":
    "Google Maps no load, so we dey use OpenStreetMap for this map.",
  "picker.finding": "We dey find where your phone think say you dey...",
  "picker.found":
    "Your phone talk say you dey inside the blue circle (like {m} m wide). Move the map make the pin sit for your correct spot.",
  "picker.denied":
    "Location don block for this site. Allow am for your browser settings, or just move the map reach your spot.",
  "picker.unavailable":
    "We no fit see where you dey. Move the map reach your spot.",
  "picker.outside":
    "Your phone talk say you dey outside Lagos, so we ignore am. Move the map reach your real spot.",
  "picker.myLocation": "Where I dey",
  "picker.useSpot": "Use this spot",
  "pin.outside": "That spot dey outside Lagos. Move the map back.",
  "pin.nearest": "Bus stop wey near pass: {stop}, e be like {distance}.",
  "pin.tooFar":
    "E too far to waka, so no road start from here yet. The purple dots na the stops wey we know.",

  "map.heading": "MAP",
  "map.unavailable": "Map no dey now.",
  "map.show": "Show map",
  "map.region": "Map of the trip",
  "map.loading": "Map dey load...",
  "map.failKey": "Map service no gree our key, so map no fit load. The list for down still show the way.",
  "map.failNetwork": "We no fit reach map service. Check your network and try again. The list for down still show the way.",
  "map.failOther": "Map no load. The list for down still show the way.",
  "map.fallback": "Google Maps no load, so we dey use OpenStreetMap for this map.",
  "map.you": "The blue dot na you. The dash-dash line dey point to the next stop.",
  "map.note": "The line dey follow the road between the stops, but your bus or keke fit pass another street. To show the map go contact {provider}.",
  "map.privacy": "Privacy notice",
  "map.yourStart": "Where you start",
  "map.yourDestination": "Where you dey go",

  "msg.tooMany.title": "You don search too much",
  "msg.tooMany.text": "Wait small, then try again.",
  "msg.badLink.title": "This link no correct",
  "msg.badLink.text": "Go back and search again.",
  "msg.noRoutes.title": "We never see road yet",
  "msg.gone.title": "This trip no dey again",
  "msg.gone.text":
    "Roads dey change as we dey add and check data. Go back and search again.",
  "msg.backToRoutes": "Go back to the roads",
  "coverage.none": "We never get any bus stop yet.",
  "coverage.near": "Bus stop wey near {place} pass na {stop}, e be like {distance}.",
  "coverage.yourStart": "where you dey start",
  "coverage.yourDestination": "where you dey go",
  "coverage.fewAreas": "Na only small areas we dey cover for now.",
  "coverage.noLink":
    "We know stops near the two places, but no motor dey connect them yet.",

  "routes.title": "{area} go {stop}",
  "routes.sort": "Arrange the roads",
  "routes.tab.best": "All the roads",
  "routes.tab.cheapest": "E cheap pass",
  "routes.tab.fastest": "E fast pass",
  "routes.traffic": "Time na estimate, traffic fit change am",
  "routes.loading": "We dey load the roads...",

  "card.bestMatch": "E BEST PASS",
  "card.cheapest": "E CHEAP PASS",
  "card.fastest": "E FAST PASS",
  "card.breakdown": "How the money take be",
  "card.start": "Start",
  "reason.only": "Na only this road we see, {transfers}",
  "reason.both": "E cheap pass and e fast pass, {transfers}",
  "reason.cheapest": "E cheap pass, {transfers}",
  "reason.fastest": "E fast pass, {transfers}",
  "reason.fewer": "You no go change motor reach the best one ({transfers})",
  "reason.balance": "Money and time balance, {transfers}",
  "reason.other": "Another road wey you fit take, {transfers}",
  "transfers.none": "you no go change motor",
  "transfers.one": "you go change motor one time",
  "transfers.many": "you go change motor {n} times",
  "confidence.sample": "Na estimate, we never confirm am",
  "confidence.low": "Na one person report am",
  "confidence.medium": "Plenty passengers report am",
  "confidence.high": "We don confirm this money",
  "via.walk": "Waka",
  "via.direct": "Straight",
  "via.stop": "Pass {stop}",
  "via.transfer": "You go change motor",
  "start.get": "First reach {stop}",
  "start.walk": "First reach {stop} (like {min} min waka)",
  "end.getOff": "Come down for {stop}",
  "end.getOffWalk": "Come down for {stop}, then waka like {min} min",
  "row.walkTo": "Waka go {stop} (like {min} min)",
  "row.walkFrom": "Waka from {stop} reach where you dey go (like {min} min)",
  "row.ride": "{from} go {to}",
  "fare.none": "No money",
  "fare.free": "Free",

  "mode.walk": "Waka",
  "mode.keke": "Keke",
  "mode.bus": "Bus",
  "mode.brt": "BRT",
  "mode.rail": "Train",
  "mode.ferry": "Boat",
  "tag.walk": "WAKA",
  "tag.done": "DON REACH",

  "trip.title": "How the money take be",
  "trip.loading": "We dey load how the money take be...",
  "trip.start": "START",
  "trip.end": "END",
  "trip.parts": "How much each part of the trip cost",
  "trip.total": "Total",
  "trip.travelTime":
    "E go take {time}, plus like {low}–{high} minutes to wait for each motor.",
  "trip.negotiated":
    "Danfo and keke money na price-price, so wetin you pay fit different from this one.",
  "trip.startNavigation": "Start to dey go",
  "save.save": "Save this trip",
  "save.saved": "E don save. Press am to remove am",
  "save.failed":
    "This phone no gree make we save the trip. Private browsing fit cause am.",

  "report.button": "Report wrong money",
  "report.intro":
    "Tell us wetin you really pay. We go change money only when plenty people report the same amount. We no go ask who you be or where you dey.",
  "report.whichRide": "Which motor?",
  "report.shown": "We dey show {fare} for this motor.",
  "report.paid": "How much you pay? (naira)",
  "report.paidExample": "like 500",
  "report.note": "Note (if you want)",
  "report.noteExample": "like Rush hour, rain dey fall",
  "report.noteCount":
    "{count}/{max}. Abeg no write your name or phone number.",
  "report.badAmount": "Type the money wey you pay for naira, like 500.",
  "report.send": "Send report",
  "report.sending": "E dey go...",
  "report.privacyBefore": "Check our",
  "report.privacyLink": "privacy notice",
  "report.privacyAfter": "to see wetin we dey keep.",
  "report.sentTitle": "Report don go",
  "report.sent":
    "Thank you. We don collect your report. The money go change once plenty people report the same amount.",
  "report.network":
    "We no fit reach Danfo Padi. Check your network and try again.",
  "report.rateLimited": "You don send plenty reports. Abeg wait small.",
  "report.badRequest":
    "That report no fit go. Check the money and try again.",
  "report.switchedOff":
    "Money report never start yet. Abeg try again later.",
  "report.serverError": "We no fit save your report. Abeg try again later.",

  "navigation.title": "Direction",
  "navigation.backToBreakdown": "Go back to how the money take be",
  "navigation.loading": "We dey load your trip...",
  "navigation.finished": "E don finish",
  "navigation.step": "Step {n} of {total}",
  "navigation.progress": "How far the trip don go",
  "navigation.lookAt": "E be like say you don reach {stop}.",
  "navigation.yesNext": "Yes, go the next step",
  "navigation.next": "Next step",
  "navigation.yourLocation": "WHERE YOU DEY",
  "navigation.followIntro":
    "Make we follow where you dey so you go see how far the next stop remain, and see yourself for map. E go stay for this phone, we no go collect am. Leave this screen open, because web page no fit follow you for background.",
  "navigation.follow": "Follow where I dey",
  "navigation.finding": "We dey find where you dey...",
  "navigation.stop": "Stop to dey follow",
  "navigation.following": "We dey follow where you dey",
  "trip.askTitle": "Share your trips make routes better?",
  "trip.askText": "As you dey follow directions, the app go note the bus stops wey you pass. For the end, you go choose whether to send am, with the motor wey you enter and how much you pay. We no dey send where you dey, your name or your phone number. We dey delete trips after 90 days.",
  "trip.yes": "Yes, share am",
  "trip.no": "No, thank you",
  "trip.on": "Trip sharing dey on.",
  "trip.off": "Trip sharing dey off.",
  "trip.turnOn": "On am",
  "trip.turnOff": "Off am",
  "trip.finishTitle": "You wan share this trip?",
  "trip.finishText": "You pass {n} bus stops. Tell us how you take go, so other people go see better directions.",
  "trip.vehicle": "Which motor you enter?",
  "trip.vehicle.danfo": "Danfo",
  "trip.vehicle.korope": "Korope",
  "trip.vehicle.keke": "Keke",
  "trip.vehicle.brt": "BRT bus",
  "trip.vehicle.mixed": "Pass one motor",
  "trip.vehicle.other": "Another one",
  "trip.paid": "How much you pay for everything? (if you want)",
  "trip.send": "Send trip",
  "trip.sending": "E dey go...",
  "trip.skip": "No send am",
  "trip.sentTitle": "Thank you",
  "trip.sent": "We don receive your trip. When 12 people take the same new road, we go add am for everybody.",
  "trip.rateLimited": "You don send plenty trips. Abeg wait small.",
  "trip.badRequest": "We no fit send this trip. Abeg try again.",
  "trip.switchedOff": "Trip sharing never start yet. Abeg try again later.",
  "trip.serverError": "We no fit save your trip. Abeg try again later.",
  "trip.howItWorks": "How trip sharing dey work",
  "remark.thanksTitle": "Thank you, Padi!",
  "remark.thanksText": "You don reach. Thank you say you waka with Danfo Padi. Safe journey!",
  "remark.title": "How this trip take go?",
  "remark.good": "E good",
  "remark.okay": "E manage",
  "remark.bad": "E no good",
  "remark.comment": "Anything wey you wan talk? (no be must)",
  "remark.commentHint": "Like: fare don go up, bus stop don move, or road block. Abeg no write your name or phone number.",
  "remark.send": "Send am",
  "remark.sending": "E dey send...",
  "remark.skip": "No wahala",
  "remark.sent": "Thank you for wetin you talk. E go help us make the app better for everybody.",
  "remark.rateLimited": "You don send plenty already. Abeg wait small.",
  "remark.badRequest": "We no fit send am. Abeg try again.",
  "remark.switchedOff": "We never on am yet. Abeg try again later.",
  "remark.serverError": "We no fit save am. Abeg try again later.",
  "remark.howItWorks": "How we dey use wetin you talk",
  "navigation.accuracy":
    "E correct reach like {m} m. E fit miss small for where tall buildings dey.",
  "navigation.denied":
    "Location don block for this site. Allow am for your browser settings, then try again.",
  "navigation.unavailable":
    "We no fit see where you dey. Check say location dey on and you dey outside, then try again.",
  "distance.at": "E be like say you don reach {stop}",
  "distance.to": "E remain like {distance} to {stop}",
  "step.walkTo": "Waka go {stop}",
  "step.walkFromHere": "E be like {m} m from where you dey.",
  "step.about": "Like {time}",
  "step.ride": "{mode} go {stop}",
  "step.board": "Enter for {stop}.",
  "step.onBoard": "{time} inside motor",
  "step.waiting": "Waiting: like {low}–{high} min",
  "step.walkToDestination": "Waka reach where you dey go",
  "step.fromStop": "From {stop}, e be like {m} m.",
  "step.yourDestination": "where you dey go",
  "step.nextStop": "the next stop",
  "step.arrived": "You don reach!",
  "step.arrivedDetail":
    "Money and time fit change, so wetin you pay fit different from this estimate.",
  "step.totalFare": "Total money {fare}",
  "step.tripTime": "Trip time {time}",

  "saved.title": "Trips wey you save",
  "saved.subtitle": "All your roads for one place",
  "saved.loading": "We dey load the trips wey you save...",
  "saved.emptyTitle": "Save trip from any road",
  "saved.emptyText":
    "Open how the money take be and press “Save this trip”. Saved trips go stay for this phone only.",
  "saved.remove": "Remove",
  "saved.removeLabel": "Remove saved trip: {title}, {via}",

};

const yo: Messages = {
  "common.back": "Padà",
  "common.backHome": "Padà sí ojú-ìwé àkọ́kọ́",
  "common.goBack": "Padà",
  "common.searchAgain": "Wá a lẹ́ẹ̀kan sí i",
  "common.cancel": "Fagilé",
  "common.tryAgain": "Gbìyànjú lẹ́ẹ̀kan sí i",
  "common.minutes": "ìṣẹ́jú",
  "common.est": " (ìfojúdíwọ̀n)",

  "nav.main": "Àkọ́kọ́",
  "nav.home": "Ilé",
  "nav.saved": "Èyí tí a fipamọ́",
  "nav.suggest": "Fi ọ̀nà kún",

  "theme.system": "Ètò fóònù",
  "theme.light": "Ìmọ́lẹ̀",
  "theme.dark": "Òkùnkùn",
  "theme.label": "Àwọ̀: {current}. Tẹ̀ ẹ́ láti yí i padà sí {next}.",

  "welcome.language": "Èdè",
  "welcome.state": "Ìpínlẹ̀",

  "home.title": "Mọ ọkọ̀ bọ́ọ̀sì tàbí kẹ̀kẹ́ tí o máa wọ̀",
  "home.from": "Ibo lo wà?",
  "home.to": "Ibo lò ń lọ?",
  "home.pickFromMap": "Yan ibi tí mo wà lórí máàpù",
  "home.useLocation": "Lo ibi tí mo wà báyìí",
  "home.pickToMap": "Yan ibi tí mo ń lọ lórí máàpù",
  "home.hint.idle": "Tẹ àmì ìfojúsùn láti lo ibi tí o wà",
  "home.hint.finding": "À ń wá ibi tí o wà...",
  "home.hint.denied":
    "A kò rí ibi tí o wà. Kọ ibi tí o wà, tàbí yàn án lórí máàpù.",
  "home.hint.unsupported":
    "Fóònù yìí kò lè pín ibi tí ó wà. Kọ ibi tí o wà, tàbí yàn án lórí máàpù.",
  "home.hint.outside":
    "Èkó nìkan la ń bójú tó báyìí. Kọ ibi tí o wà, tàbí yàn án lórí máàpù.",
  "home.hint.pick": "Yan ibì kan nínú àkójọ láti tẹ̀síwájú",
  "suggest.title":
    "Dábàá ibùdókọ̀ tàbí ọkọ̀",
  "suggest.subtitle":
    "Sọ ohun tí kò sí fún wa",
  "suggest.link":
    "Ṣé o mọ ibùdókọ̀ tàbí ọkọ̀ tí a kò ní? Dábàá rẹ̀",
  "suggest.kindRide":
    "Ọkọ̀",
  "suggest.kindStop":
    "Ibùdókọ̀",
  "suggest.from":
    "Ibi tí ó ti bẹ̀rẹ̀",
  "suggest.to":
    "Ibi tí ó ń lọ",
  "suggest.vehicle":
    "Irú ọkọ̀",
  "suggest.vehicle.keke":
    "Kẹkẹ",
  "suggest.vehicle.danfo":
    "Dánfó",
  "suggest.vehicle.korope":
    "Kòrópé",
  "suggest.vehicle.brt":
    "BRT",
  "suggest.vehicle.other":
    "Òmíràn",
  "suggest.fare":
    "Owó tí o san ní náírà (tí o bá fẹ́)",
  "suggest.place":
    "Orúkọ ibùdókọ̀ àti ibi tí ó wà",
  "suggest.placeHint":
    "Bí àpẹẹrẹ: ibùdókọ̀ Ijesha, lójú ọ̀nà márosẹ̀ lẹ́gbẹ̀ẹ́ afárá",
  "suggest.note":
    "Ṣé ohun mìíràn wà? (tí o bá fẹ́)",
  "suggest.privacy":
    "Jọ̀wọ́ má fi orúkọ tàbí nọ́mbà fóònù rẹ sí i. Ènìyàn kan ń ṣàyẹ̀wò gbogbo àbá kí ohunkóhun tó yí padà.",
  "suggest.send":
    "Fi àbá ránṣẹ́",
  "suggest.sending":
    "Ó ń ránṣẹ́...",
  "suggest.sent":
    "A dúpẹ́! A ó ṣàyẹ̀wò rẹ̀, a ó sì fi kún un tí ó bá tọ̀nà.",
  "suggest.another":
    "Dábàá òmíràn",
  "suggest.network":
    "A kò lè dé Danfo Padi. Ṣàyẹ̀wò ìsopọ̀ rẹ kí o sì gbìyànjú lẹ́ẹ̀kan sí i.",
  "suggest.rateLimited":
    "O ti fi àbá púpọ̀ ránṣẹ́. Jọ̀wọ́ dúró ìṣẹ́jú díẹ̀.",
  "suggest.badRequest":
    "Jọ̀wọ́ kún àwọn àpótí náà, kí o sì jẹ́ kí ọ̀kọ̀ọ̀kan kúrú.",
  "suggest.switchedOff":
    "Àbá kò tíì bẹ̀rẹ̀ iṣẹ́. Jọ̀wọ́ gbìyànjú lẹ́yìn náà.",
  "suggest.serverError":
    "A kò lè fi àbá rẹ pamọ́. Jọ̀wọ́ gbìyànjú lẹ́yìn náà.",
  "nav.help":
    "Ìrànlọ́wọ́",
  "help.title":
    "Ìrànlọ́wọ́",
  "help.subtitle":
    "Béèrè nípa ọ̀nà, owó ọkọ̀, tàbí áàpù náà",
  "help.open":
    "Ṣí ìrànlọ́wọ́",
  "help.intro":
    "Ẹ n lẹ́! Bi mí bí o ṣe lè dé ibì kan, iye tí ọkọ̀ kan máa ná, tàbí bí o ṣe lè lo Danfo Padi.",
  "help.placeholder":
    "Kọ ìbéèrè rẹ",
  "help.send":
    "Fi ránṣẹ́",
  "help.thinking":
    "Ó ń kọ̀wé...",
  "help.disclaimer":
    "Olùrànlọ́wọ́ AI ló ń fún ọ ní ìdáhùn wọ̀nyí, ó sì lè ṣàṣìṣe. Má ṣe pín àlàyé ara ẹni rẹ.",
  "help.try1":
    "Èló ni láti Iyana Isolo dé Oshodi?",
  "help.try2":
    "Báwo ni mo ṣe lè lo ibi tí mo wà báyìí?",
  "help.try3":
    "Àwọn agbègbè wo lẹ ń bójú tó?",
  "help.off":
    "Olùrànlọ́wọ́ náà kò tíì bẹ̀rẹ̀ iṣẹ́.",
  "help.busy":
    "Ìbéèrè ti pọ̀ jù fún báyìí. Jọ̀wọ́ dúró ìṣẹ́jú díẹ̀ kí o tó gbìyànjú lẹ́ẹ̀kan sí i.",
  "help.invalid":
    "A kò lè fi ìbéèrè yẹn ránṣẹ́. Gbìyànjú èyí tó kúrú.",
  "help.failed":
    "Má bínú, nǹkan kan ò ṣiṣẹ́. Jọ̀wọ́ gbìyànjú lẹ́ẹ̀kan sí i.",
  "help.refused":
    "Má bínú, mi ò lè ràn ọ́ lọ́wọ́ lórí ìyẹn. Bi mí nípa ìrìnàjò ní Èkó tàbí lílo Danfo Padi.",
  "help.clear":
    "Bẹ̀rẹ̀ lákọ̀tun",
  "help.full":
    "Ìjíròrò yìí ti kún. Tẹ Bẹ̀rẹ̀ lákọ̀tun láti béèrè sí i.",
  "home.closestStop":
    "Ibùdókọ̀ tó sún mọ́ ọ jù: {stop}, ó jìnnà tó {distance}",
  "home.pinned": "A sàmì sí i lórí máàpù",
  "home.findRoutes": "Wá ọ̀nà",
  "home.recent": "Àwọn ibi tí o wá láìpẹ́",
  "home.mapFrom": "Ibo lo ti ń bẹ̀rẹ̀?",
  "home.mapTo": "Ibo lò ń lọ?",

  "place.network": "Kò sí ìsopọ̀. Ṣàyẹ̀wò dátà rẹ kí o gbìyànjú lẹ́ẹ̀kan sí i.",
  "place.rateLimited": "O ti wá jù. Dúró díẹ̀ kí o gbìyànjú lẹ́ẹ̀kan sí i.",
  "place.badRequest": "A kò lóye ìwádìí yẹn. Lo lẹ́tà díẹ̀.",
  "place.unavailable": "Àbá kò sí báyìí.",
  "place.looking": "À ń wá àwọn ibi...",
  "place.noMatchAddress": "A kò rí i. Gbìyànjú àmì-ìdánimọ̀ tàbí orúkọ òpópónà.",
  "place.noMatchStops": "A kò rí i síbẹ̀. Ibùdókọ̀ díẹ̀ la mọ̀ báyìí.",
  "place.suggestions": "Àbá fún {label}",
  "place.stop": "Ibùdókọ̀ · {area}",
  "place.address": "Àdírẹ́sì",
  "place.addressAt": "Àdírẹ́sì · {where}",
  "place.addressOff": "Ìwádìí àdírẹ́sì kò ṣiṣẹ́ báyìí.",
  "place.finding": "À ń wá ibẹ̀...",
  "place.addressProblem":
    "A kò lè lo àdírẹ́sì yẹn. Gbìyànjú òmíràn, tàbí yàn án lórí máàpù.",
  "place.count": "Àbá {n} wà",

  "picker.failed": "Máàpù kò ṣí. Padà kí o kọ orúkọ ibẹ̀ dípò.",
  "picker.fallback":
    "Google Maps kò ṣí, nítorí náà a ń lo OpenStreetMap fún máàpù yìí.",
  "picker.finding": "À ń wá ibi tí fóònù rẹ rò pé o wà...",
  "picker.found":
    "Fóònù rẹ sọ pé o wà nínú òbìrí aláwọ̀ búlúù (tó nǹkan bí {m} m). Gbé máàpù kí pinni wà ní ibi tí o wà gan-an.",
  "picker.denied":
    "A ti dí ibi-ìwà lọ́wọ́ fún ojú-òpó yìí. Gbà á láàyè nínú ètò aṣàwákiri rẹ, tàbí gbé máàpù lọ sí ibi tí o wà.",
  "picker.unavailable":
    "A kò rí ibi tí o wà. Gbé máàpù lọ sí ibi tí o wà dípò.",
  "picker.outside":
    "Fóònù rẹ sọ pé o wà lẹ́yìn Èkó, nítorí náà a kò lò ó. Gbé máàpù lọ sí ibi tí o wà gan-an.",
  "picker.myLocation": "Ibi tí mo wà",
  "picker.useSpot": "Lo ibí yìí",
  "pin.outside": "Ibí yẹn wà lẹ́yìn Èkó. Gbé máàpù padà.",
  "pin.nearest": "Ibùdókọ̀ tó súnmọ́ jù: {stop}, nǹkan bí {distance}.",
  "pin.tooFar":
    "Ó jìnnà jù láti rìn, nítorí náà kò sí ọ̀nà tó bẹ̀rẹ̀ níbí síbẹ̀. Àwọn àmì elésè àlùkò ni àwọn ibùdókọ̀ tí a mọ̀.",

  "map.heading": "MÁÀPÙ",
  "map.unavailable": "Máàpù kò sí báyìí.",
  "map.show": "Fi máàpù hàn",
  "map.region": "Máàpù ìrìn-àjò náà",
  "map.loading": "À ń ṣí máàpù...",
  "map.failKey": "Iṣẹ́ máàpù kò gba kọ́kọ́rọ́ wa, nítorí náà máàpù kò lè ṣí. Àkójọ ìsàlẹ̀ ṣì ń fi ọ̀nà hàn.",
  "map.failNetwork": "A kò lè dé iṣẹ́ máàpù. Ṣàyẹ̀wò ìsopọ̀ rẹ kí o gbìyànjú lẹ́ẹ̀kan sí i. Àkójọ ìsàlẹ̀ ṣì ń fi ọ̀nà hàn.",
  "map.failOther": "Máàpù kò ṣí. Àkójọ ìsàlẹ̀ ṣì ń fi ọ̀nà hàn.",
  "map.fallback": "Google Maps kò ṣí, nítorí náà a ń lo OpenStreetMap fún máàpù yìí.",
  "map.you": "Àmì búlúù ni ìwọ. Ìlà onífọ́nrán ń tọ́ka sí ibùdókọ̀ tó kàn.",
  "map.note": "Ìlà náà tẹ̀lé ọ̀nà láàrin àwọn ibùdókọ̀, ṣùgbọ́n bọ́ọ̀sì tàbí kẹ̀kẹ́ rẹ lè gba òpópónà míì. Fífi máàpù hàn máa kàn sí {provider}.",
  "map.privacy": "Ìkéde ìpamọ́",
  "map.yourStart": "Ibi tí o ti bẹ̀rẹ̀",
  "map.yourDestination": "Ibi tí o ń lọ",

  "msg.tooMany.title": "O ti wá jù",
  "msg.tooMany.text": "Dúró díẹ̀, lẹ́yìn náà gbìyànjú lẹ́ẹ̀kan sí i.",
  "msg.badLink.title": "Ìjápọ̀ yìí kò tọ̀nà",
  "msg.badLink.text": "Padà kí o wá a lẹ́ẹ̀kan sí i.",
  "msg.noRoutes.title": "A kò tíì rí ọ̀nà",
  "msg.gone.title": "Ìrìn-àjò yìí kò sí mọ́",
  "msg.gone.text":
    "Àwọn ọ̀nà ń yí padà bí a ṣe ń fi dátà kún un. Padà kí o wá a lẹ́ẹ̀kan sí i.",
  "msg.backToRoutes": "Padà sí àwọn ọ̀nà",
  "coverage.none": "A kò tíì ní ibùdókọ̀ kankan.",
  "coverage.near": "Ibùdókọ̀ tó súnmọ́ {place} jù ni {stop}, nǹkan bí {distance}.",
  "coverage.yourStart": "ibi tí o ti ń bẹ̀rẹ̀",
  "coverage.yourDestination": "ibi tí o ń lọ",
  "coverage.fewAreas": "Àgbègbè díẹ̀ la ń bójú tó báyìí.",
  "coverage.noLink":
    "A mọ àwọn ibùdókọ̀ nítòsí ibi méjèèjì, ṣùgbọ́n kò sí ọkọ̀ tó so wọ́n pọ̀ síbẹ̀.",

  "routes.title": "{area} sí {stop}",
  "routes.sort": "To àwọn ọ̀nà",
  "routes.tab.best": "Gbogbo ọ̀nà",
  "routes.tab.cheapest": "Èyí tó dínwó jù",
  "routes.tab.fastest": "Èyí tó yára jù",
  "routes.traffic": "Àkókò jẹ́ ìfojúdíwọ̀n, súnkẹrẹ-fàkẹrẹ lè yí i padà",
  "routes.loading": "À ń ṣí àwọn ọ̀nà...",

  "card.bestMatch": "Ó DÁRA JÙ",
  "card.cheapest": "Ó DÍNWÓ JÙ",
  "card.fastest": "Ó YÁRA JÙ",
  "card.breakdown": "Bí owó ṣe pín",
  "card.start": "Bẹ̀rẹ̀",
  "reason.only": "Ọ̀nà kan ṣoṣo tí a rí, {transfers}",
  "reason.both": "Ó dínwó jù, ó sì yára jù, {transfers}",
  "reason.cheapest": "Ó dínwó jù, {transfers}",
  "reason.fastest": "Ó yára jù, {transfers}",
  "reason.fewer": "Ìyípadà ọkọ̀ díẹ̀ ju èyí tó dára jù lọ ({transfers})",
  "reason.balance": "Owó àti àkókò dọ́gba, {transfers}",
  "reason.other": "Ọ̀nà mìíràn, {transfers}",
  "transfers.none": "láì yí ọkọ̀ padà",
  "transfers.one": "o máa yí ọkọ̀ padà lẹ́ẹ̀kan",
  "transfers.many": "o máa yí ọkọ̀ padà nígbà {n}",
  "confidence.sample": "Ìfojúdíwọ̀n ni, a kò tíì jẹ́rìí sí i",
  "confidence.low": "Ènìyàn kan ló jábọ̀ rẹ̀",
  "confidence.medium": "Ọ̀pọ̀ èrò ló jábọ̀ rẹ̀",
  "confidence.high": "A ti jẹ́rìí sí owó yìí",
  "via.walk": "Rìn",
  "via.direct": "Tààrà",
  "via.stop": "Gba {stop}",
  "via.transfer": "Pẹ̀lú ìyípadà ọkọ̀",
  "start.get": "Kọ́kọ́ dé {stop}",
  "start.walk": "Kọ́kọ́ dé {stop} (nǹkan bí ìṣẹ́jú {min} ìrìn)",
  "end.getOff": "Bọ́ sílẹ̀ ní {stop}",
  "end.getOffWalk": "Bọ́ sílẹ̀ ní {stop}, lẹ́yìn náà rìn nǹkan bí ìṣẹ́jú {min}",
  "row.walkTo": "Rìn lọ sí {stop} (nǹkan bí ìṣẹ́jú {min})",
  "row.walkFrom": "Rìn láti {stop} dé ibi tí o ń lọ (nǹkan bí ìṣẹ́jú {min})",
  "row.ride": "Láti {from} sí {to}",
  "fare.none": "Kò sí owó",
  "fare.free": "Ọ̀fẹ́",

  "mode.walk": "Rìn",
  "mode.keke": "Kẹ̀kẹ́",
  "mode.bus": "Bọ́ọ̀sì",
  "mode.brt": "BRT",
  "mode.rail": "Ọkọ̀ ojú-irin",
  "mode.ferry": "Ọkọ̀ ojú-omi",
  "tag.walk": "RÌN",
  "tag.done": "O DÉ",

  "trip.title": "Bí owó ṣe pín",
  "trip.loading": "À ń ṣí bí owó ṣe pín...",
  "trip.start": "ÌBẸ̀RẸ̀",
  "trip.end": "ÒPIN",
  "trip.parts": "Iye owó apá kọ̀ọ̀kan ìrìn-àjò náà",
  "trip.total": "Àpapọ̀",
  "trip.travelTime":
    "Àkókò ìrìn-àjò {time}, pẹ̀lú nǹkan bí ìṣẹ́jú {low}–{high} láti dúró de ọkọ̀ kọ̀ọ̀kan.",
  "trip.negotiated":
    "A máa ń ná owó dánfó àti kẹ̀kẹ́, nítorí náà owó tí o máa san lè yàtọ̀ sí èyí.",
  "trip.startNavigation": "Bẹ̀rẹ̀ ìrìn-àjò",
  "save.save": "Fi ìrìn-àjò yìí pamọ́",
  "save.saved": "A ti fi pamọ́. Tẹ̀ ẹ́ láti yọ ọ́",
  "save.failed":
    "Fóònù yìí kò jẹ́ ká fi ìrìn-àjò náà pamọ́. Ìwákiri ìkọ̀kọ̀ lè fa èyí.",

  "report.button": "Jábọ̀ owó tí kò tọ̀nà",
  "report.intro":
    "Sọ fún wa iye tí o san gan-an. A máa yí owó padà nígbà tí ọ̀pọ̀ èrò bá jábọ̀ iye kan náà nìkan. A kò ní béèrè ẹni tí o jẹ́ tàbí ibi tí o wà.",
  "report.whichRide": "Ọkọ̀ wo?",
  "report.shown": "A ń fi {fare} hàn fún ọkọ̀ yìí.",
  "report.paid": "Iye wo lo san? (náírà)",
  "report.paidExample": "àpẹẹrẹ 500",
  "report.note": "Àkíyèsí (tí o bá fẹ́)",
  "report.noteExample": "àpẹẹrẹ Àkókò súnkẹrẹ, òjò ń rọ̀",
  "report.noteCount":
    "{count}/{max}. Jọ̀wọ́ má ṣe kọ orúkọ tàbí nọ́ńbà fóònù rẹ.",
  "report.badAmount": "Kọ iye tí o san ní náírà, àpẹẹrẹ 500.",
  "report.send": "Fi ìjábọ̀ ránṣẹ́",
  "report.sending": "À ń fi ránṣẹ́...",
  "report.privacyBefore": "Wo",
  "report.privacyLink": "ìkéde ìpamọ́ wa",
  "report.privacyAfter": "fún ohun tí a ń tọ́jú.",
  "report.sentTitle": "A ti fi ìjábọ̀ ránṣẹ́",
  "report.sent":
    "A dúpẹ́. A ti gba ìjábọ̀ rẹ. Owó náà máa yí padà nígbà tí ọ̀pọ̀ èrò bá jábọ̀ iye kan náà.",
  "report.network":
    "A kò lè dé Danfo Padi. Ṣàyẹ̀wò ìsopọ̀ rẹ kí o gbìyànjú lẹ́ẹ̀kan sí i.",
  "report.rateLimited": "O ti fi ìjábọ̀ púpọ̀ ránṣẹ́. Jọ̀wọ́ dúró ìṣẹ́jú díẹ̀.",
  "report.badRequest":
    "A kò lè fi ìjábọ̀ yẹn ránṣẹ́. Ṣàyẹ̀wò iye owó náà kí o gbìyànjú lẹ́ẹ̀kan sí i.",
  "report.switchedOff":
    "Ìjábọ̀ owó kò tíì bẹ̀rẹ̀. Jọ̀wọ́ gbìyànjú nígbà míì.",
  "report.serverError": "A kò lè fi ìjábọ̀ rẹ pamọ́. Jọ̀wọ́ gbìyànjú nígbà míì.",

  "navigation.title": "Ìtọ́sọ́nà",
  "navigation.backToBreakdown": "Padà sí bí owó ṣe pín",
  "navigation.loading": "À ń ṣí ìrìn-àjò rẹ...",
  "navigation.finished": "Ó ti parí",
  "navigation.step": "Ìgbésẹ̀ {n} nínú {total}",
  "navigation.progress": "Ìlọsíwájú ìrìn-àjò",
  "navigation.lookAt": "Ó dà bí pé o ti dé {stop}.",
  "navigation.yesNext": "Bẹ́ẹ̀ ni, lọ sí ìgbésẹ̀ tó kàn",
  "navigation.next": "Ìgbésẹ̀ tó kàn",
  "navigation.yourLocation": "IBI TÍ O WÀ",
  "navigation.followIntro":
    "Jẹ́ ká tẹ̀lé ibi tí o wà kí o lè rí bí ibùdókọ̀ tó kàn ṣe jìnnà tó, kí o sì rí ara rẹ lórí máàpù. Ó máa wà lórí fóònù yìí nìkan, a kò ní gbà á. Fi ojú-ìwé yìí sílẹ̀ ní ṣíṣí, nítorí ojú-ìwé ayélujára kò lè tẹ̀lé ọ ní abẹ́lẹ̀.",
  "navigation.follow": "Tẹ̀lé ibi tí mo wà",
  "navigation.finding": "À ń wá ibi tí o wà...",
  "navigation.stop": "Dúró títẹ̀lé",
  "navigation.following": "À ń tẹ̀lé ibi tí o wà",
  "trip.askTitle": "Ṣé o fẹ́ pín àwọn ìrìn àjò rẹ láti mú ọ̀nà dára sí i?",
  "trip.askText": "Bí o ṣe ń tẹ̀lé ìtọ́sọ́nà, áàpù yóò kọ àwọn ibùdókọ̀ tí o kọjá sílẹ̀. Ní ìparí, ìwọ ni yóò pinnu bóyá o máa fi ránṣẹ́, pẹ̀lú ọkọ̀ tí o wọ̀ àti iye tí o san. A kì í fi ibi tí o wà, orúkọ rẹ tàbí nọ́ńbà fóònù rẹ ránṣẹ́. A máa ń pa ìrìn àjò rẹ́ lẹ́yìn ọjọ́ 90.",
  "trip.yes": "Bẹ́ẹ̀ ni, pín in",
  "trip.no": "Rárá, ẹ ṣé",
  "trip.on": "Pínpín ìrìn àjò wà ní títàn.",
  "trip.off": "Pínpín ìrìn àjò wà ní pípa.",
  "trip.turnOn": "Tàn án",
  "trip.turnOff": "Pa á",
  "trip.finishTitle": "Ṣé o fẹ́ pín ìrìn àjò yìí?",
  "trip.finishText": "O kọjá ibùdókọ̀ {n}. Sọ fún wa bí o ṣe lọ, kí àwọn èrò mìíràn lè rí ìtọ́sọ́nà tó dára jù.",
  "trip.vehicle": "Ọkọ̀ wo lo wọ̀?",
  "trip.vehicle.danfo": "Danfo",
  "trip.vehicle.korope": "Korope",
  "trip.vehicle.keke": "Kẹ̀kẹ́",
  "trip.vehicle.brt": "Bọ́ọ̀sì BRT",
  "trip.vehicle.mixed": "Ju ọkọ̀ kan lọ",
  "trip.vehicle.other": "Òmíràn",
  "trip.paid": "Iye wo lo san lápapọ̀? (kò pọn dandan)",
  "trip.send": "Fi ìrìn àjò ránṣẹ́",
  "trip.sending": "Ó ń lọ...",
  "trip.skip": "Má fi ránṣẹ́",
  "trip.sentTitle": "Ẹ ṣé",
  "trip.sent": "A ti gba ìrìn àjò rẹ. Tí èrò 12 bá gba ọ̀nà tuntun kan náà, a ó fi kún un fún gbogbo ènìyàn.",
  "trip.rateLimited": "O ti fi ìrìn àjò púpọ̀ ránṣẹ́. Jọ̀wọ́ dúró ìṣẹ́jú díẹ̀.",
  "trip.badRequest": "A kò lè fi ìrìn àjò yìí ránṣẹ́. Jọ̀wọ́ gbìyànjú lẹ́ẹ̀kan sí i.",
  "trip.switchedOff": "Pínpín ìrìn àjò kò tíì bẹ̀rẹ̀. Jọ̀wọ́ gbìyànjú nígbà míì.",
  "trip.serverError": "A kò lè fi ìrìn àjò rẹ pamọ́. Jọ̀wọ́ gbìyànjú nígbà míì.",
  "trip.howItWorks": "Bí pínpín ìrìn àjò ṣe ń ṣiṣẹ́",
  "remark.thanksTitle": "Ẹ ṣé o, Padi!",
  "remark.thanksText": "O ti dé. Ẹ ṣé tí o bá Danfo Padi rìn. Ìrìn àjò àlàáfíà!",
  "remark.title": "Báwo ni ìrìn àjò yìí ṣe rí?",
  "remark.good": "Ó dára",
  "remark.okay": "Kò burú",
  "remark.bad": "Kò dára",
  "remark.comment": "Ṣé o ní ọ̀rọ̀ kankan? (kò pọn dandan)",
  "remark.commentHint": "Fún àpẹẹrẹ: owó ọkọ̀ ti gòkè, ibùdókọ̀ ti yí padà, tàbí ọ̀nà ti dí. Jọ̀wọ́ má kọ orúkọ tàbí nọ́ńbà fóònù rẹ.",
  "remark.send": "Fi ránṣẹ́",
  "remark.sending": "Ó ń lọ...",
  "remark.skip": "Rárá o ṣé",
  "remark.sent": "Ẹ ṣé fún ọ̀rọ̀ rẹ. Yóò ràn wá lọ́wọ́ láti mú áàpù náà dára sí i fún gbogbo èrò.",
  "remark.rateLimited": "O ti fi ọ̀pọ̀ ránṣẹ́. Jọ̀wọ́ dúró fún ìṣẹ́jú díẹ̀.",
  "remark.badRequest": "A kò lè fi ọ̀rọ̀ náà ránṣẹ́. Jọ̀wọ́ gbìyànjú lẹ́ẹ̀kan sí i.",
  "remark.switchedOff": "A kò tíì ṣí èyí sílẹ̀. Jọ̀wọ́ gbìyànjú nígbà míì.",
  "remark.serverError": "A kò lè fi ọ̀rọ̀ rẹ pamọ́. Jọ̀wọ́ gbìyànjú nígbà míì.",
  "remark.howItWorks": "Bí a ṣe ń lo ọ̀rọ̀ yín",
  "navigation.accuracy":
    "Ó péye tó nǹkan bí {m} m. Ó lè yàtọ̀ díẹ̀ láàrin ilé gíga.",
  "navigation.denied":
    "A ti dí ibi-ìwà lọ́wọ́ fún ojú-òpó yìí. Gbà á láàyè nínú ètò aṣàwákiri rẹ, lẹ́yìn náà gbìyànjú lẹ́ẹ̀kan sí i.",
  "navigation.unavailable":
    "A kò rí ibi tí o wà. Rí i dájú pé ibi-ìwà wà ní títàn àti pé o wà níta, lẹ́yìn náà gbìyànjú lẹ́ẹ̀kan sí i.",
  "distance.at": "Ó dà bí pé o ti dé {stop}",
  "distance.to": "Nǹkan bí {distance} ló kù dé {stop}",
  "step.walkTo": "Rìn lọ sí {stop}",
  "step.walkFromHere": "Ó tó nǹkan bí {m} m sí ibi tí o wà.",
  "step.about": "Nǹkan bí {time}",
  "step.ride": "{mode} lọ sí {stop}",
  "step.board": "Wọ ọkọ̀ ní {stop}.",
  "step.onBoard": "{time} nínú ọkọ̀",
  "step.waiting": "Ìdúró: nǹkan bí ìṣẹ́jú {low}–{high}",
  "step.walkToDestination": "Rìn dé ibi tí o ń lọ",
  "step.fromStop": "Láti {stop}, ó tó nǹkan bí {m} m.",
  "step.yourDestination": "ibi tí o ń lọ",
  "step.nextStop": "ibùdókọ̀ tó kàn",
  "step.arrived": "O ti dé",
  "step.arrivedDetail":
    "Owó àti àkókò lè yí padà, nítorí náà ohun tí o san lè yàtọ̀ sí ìfojúdíwọ̀n yìí.",
  "step.totalFare": "Àpapọ̀ owó {fare}",
  "step.tripTime": "Àkókò ìrìn-àjò {time}",

  "saved.title": "Ìrìn-àjò tí a fipamọ́",
  "saved.subtitle": "Gbogbo ọ̀nà rẹ níbì kan",
  "saved.loading": "À ń ṣí ìrìn-àjò tí a fipamọ́...",
  "saved.emptyTitle": "Fi ìrìn-àjò pamọ́ láti ọ̀nà èyíkéyìí",
  "saved.emptyText":
    "Ṣí bí owó ṣe pín kí o tẹ “Fi ìrìn-àjò yìí pamọ́”. Ìrìn-àjò tí a fipamọ́ máa wà lórí fóònù yìí nìkan.",
  "saved.remove": "Yọ ọ́",
  "saved.removeLabel": "Yọ ìrìn-àjò tí a fipamọ́: {title}, {via}",

};

const ha: Messages = {
  "common.back": "Koma baya",
  "common.backHome": "Koma gida",
  "common.goBack": "Koma baya",
  "common.searchAgain": "Sake nema",
  "common.cancel": "Soke",
  "common.tryAgain": "Sake gwadawa",
  "common.minutes": "minti",
  "common.est": " (ƙiyasi)",

  "nav.main": "Babba",
  "nav.home": "Gida",
  "nav.saved": "Ajiyayyu",
  "nav.suggest": "Ƙara hanya",

  "theme.system": "Saitin waya",
  "theme.light": "Haske",
  "theme.dark": "Duhu",
  "theme.label": "Launi: {current}. Taɓa don canza shi zuwa {next}.",

  "welcome.language": "Harshe",
  "welcome.state": "Jiha",

  "home.title": "Ka san wace bas ko keke za ka hau",
  "home.from": "Ina kake?",
  "home.to": "Ina za ka?",
  "home.pickFromMap": "Zaɓi inda nake a taswira",
  "home.useLocation": "Yi amfani da inda nake yanzu",
  "home.pickToMap": "Zaɓi inda zan je a taswira",
  "home.hint.idle": "Taɓa alamar nufi don amfani da inda kake",
  "home.hint.finding": "Muna neman inda kake...",
  "home.hint.denied":
    "Ba mu iya gano inda kake ba. Rubuta inda kake, ko zaɓe shi a taswira.",
  "home.hint.unsupported":
    "Wannan waya ba ta iya raba inda take ba. Rubuta inda kake, ko zaɓe shi a taswira.",
  "home.hint.outside":
    "Legas kaɗai muke rufewa a yanzu. Rubuta inda kake, ko zaɓe shi a taswira.",
  "home.hint.pick": "Zaɓi wuri daga jerin don ci gaba",
  "suggest.title":
    "Ba da shawarar tasha ko hanyar mota",
  "suggest.subtitle":
    "Gaya mana abin da babu",
  "suggest.link":
    "Ka san tasha ko hanyar mota da ba mu da ita? Gaya mana",
  "suggest.kindRide":
    "Hanyar mota",
  "suggest.kindStop":
    "Tasha",
  "suggest.from":
    "Inda take farawa",
  "suggest.to":
    "Inda take zuwa",
  "suggest.vehicle":
    "Abin hawa",
  "suggest.vehicle.keke":
    "Keke",
  "suggest.vehicle.danfo":
    "Danfo",
  "suggest.vehicle.korope":
    "Korope",
  "suggest.vehicle.brt":
    "BRT",
  "suggest.vehicle.other":
    "Wani",
  "suggest.fare":
    "Kuɗin da ka biya a naira (idan ka so)",
  "suggest.place":
    "Sunan tasha da inda take",
  "suggest.placeHint":
    "Misali: tashar Ijesha, a kan babbar hanya kusa da gada",
  "suggest.note":
    "Akwai wani abu kuma? (idan ka so)",
  "suggest.privacy":
    "Don Allah kada ka saka sunanka ko lambar wayarka. Mutum yana duba kowace shawara kafin wani abu ya canza.",
  "suggest.send":
    "Aika shawara",
  "suggest.sending":
    "Ana aikawa...",
  "suggest.sent":
    "Na gode! Za mu duba ta, mu ƙara ta idan daidai ce.",
  "suggest.another":
    "Ba da wata shawara",
  "suggest.network":
    "Ba a iya isa Danfo Padi ba. Duba haɗin intanet ka sake gwadawa.",
  "suggest.rateLimited":
    "Ka aika shawarwari da yawa. Don Allah ka jira 'yan mintuna.",
  "suggest.badRequest":
    "Don Allah cike akwatunan, kuma kowanne ya zama gajere.",
  "suggest.switchedOff":
    "Ba a kunna shawarwari ba tukuna. Don Allah sake gwadawa daga baya.",
  "suggest.serverError":
    "Ba mu iya ajiye shawararka ba. Don Allah sake gwadawa daga baya.",
  "nav.help":
    "Taimako",
  "help.title":
    "Taimako",
  "help.subtitle":
    "Tambaya game da hanyoyi, kuɗin mota, ko manhajar",
  "help.open":
    "Buɗe taimako",
  "help.intro":
    "Sannu! Tambaye ni yadda za ka je wani wuri, nawa ne kuɗin hawa, ko yadda ake amfani da Danfo Padi.",
  "help.placeholder":
    "Rubuta tambayarka",
  "help.send":
    "Aika",
  "help.thinking":
    "Yana rubutu...",
  "help.disclaimer":
    "Mataimakin AI ne ke ba da waɗannan amsoshi, kuma zai iya yin kuskure. Kada ka bayyana bayananka na sirri.",
  "help.try1":
    "Nawa ne daga Iyana Isolo zuwa Oshodi?",
  "help.try2":
    "Ta yaya zan yi amfani da inda nake yanzu?",
  "help.try3":
    "Waɗanne yankuna kuke rufewa?",
  "help.off":
    "Ba a kunna mataimakin taimako ba tukuna.",
  "help.busy":
    "Tambayoyi sun yi yawa yanzu. Don Allah ka jira 'yan mintuna ka sake gwadawa.",
  "help.invalid":
    "Ba a iya aika wannan tambayar ba. Gwada gajeriya.",
  "help.failed":
    "Yi haƙuri, wani abu ya faru. Don Allah ka sake gwadawa.",
  "help.refused":
    "Yi haƙuri, ba zan iya taimakawa da wannan ba. Tambaye ni game da zirga-zirga a Legas ko amfani da Danfo Padi.",
  "help.clear":
    "Fara sabo",
  "help.full":
    "Wannan tattaunawar ta cika. Taɓa Fara sabo don ƙarin tambayoyi.",
  "home.closestStop":
    "Tashar mota mafi kusa: {stop}, nisan kusan {distance}",
  "home.pinned": "An yi alama a taswira",
  "home.findRoutes": "Nemi hanyoyi",
  "home.recent": "Wuraren da ka nema kwanan nan",
  "home.mapFrom": "Daga ina za ka fara?",
  "home.mapTo": "Ina za ka?",

  "place.network": "Babu haɗi. Duba data ɗinka ka sake gwadawa.",
  "place.rateLimited": "Ka yi nema da yawa. Jira kaɗan ka sake gwadawa.",
  "place.badRequest": "Ba mu fahimci wannan nema ba. Yi amfani da ƙananan haruffa.",
  "place.unavailable": "Shawarwari ba su samuwa yanzu.",
  "place.looking": "Muna neman wurare...",
  "place.noMatchAddress": "Ba mu samu ba. Gwada sanannen wuri ko sunan titi.",
  "place.noMatchStops": "Ba mu samu ba tukuna. Tashoshi kaɗan muka sani yanzu.",
  "place.suggestions": "Shawarwari don {label}",
  "place.stop": "Tasha · {area}",
  "place.address": "Adireshi",
  "place.addressAt": "Adireshi · {where}",
  "place.addressOff": "Neman adireshi ba ya aiki yanzu.",
  "place.finding": "Muna neman wurin...",
  "place.addressProblem":
    "Ba mu iya amfani da wannan adireshi ba. Gwada wani, ko zaɓe shi a taswira.",
  "place.count": "Akwai shawarwari {n}",

  "picker.failed": "Taswira ba ta buɗe ba. Koma ka rubuta sunan wurin.",
  "picker.fallback":
    "Google Maps bai buɗe ba, don haka muna amfani da OpenStreetMap.",
  "picker.finding": "Muna neman inda wayarka take tsammani kake...",
  "picker.found":
    "Wayarka ta ce kana cikin da'irar shuɗi (faɗinta kusan {m} m). Matsar da taswira don alamar ta zauna daidai inda kake.",
  "picker.denied":
    "An toshe wuri ga wannan shafi. Ba da izini a saitin burauzarka, ko ka matsar da taswira zuwa wurinka.",
  "picker.unavailable":
    "Ba mu iya gano inda kake ba. Matsar da taswira zuwa wurinka.",
  "picker.outside":
    "Wayarka ta ce kana wajen Legas, don haka mun ƙyale shi. Matsar da taswira zuwa ainihin wurinka.",
  "picker.myLocation": "Inda nake",
  "picker.useSpot": "Yi amfani da wannan wuri",
  "pin.outside": "Wannan wuri yana wajen Legas. Mayar da taswira.",
  "pin.nearest": "Tasha mafi kusa: {stop}, kusan {distance}.",
  "pin.tooFar":
    "Ya yi nisa da tafiya a ƙafa, don haka babu hanyar da ta fara daga nan tukuna. Ɗigon shunayya su ne tashoshin da muka sani.",

  "map.heading": "TASWIRA",
  "map.unavailable": "Taswira ba ta samuwa yanzu.",
  "map.show": "Nuna taswira",
  "map.region": "Taswirar tafiyar",
  "map.loading": "Ana buɗe taswira...",
  "map.failKey": "Sabis ɗin taswira bai karɓi maɓallinmu ba, don haka taswira ba za ta buɗe ba. Jerin da ke ƙasa yana nuna hanyar.",
  "map.failNetwork": "Ba mu iya kai wa sabis ɗin taswira ba. Duba haɗinka ka sake gwadawa. Jerin da ke ƙasa yana nuna hanyar.",
  "map.failOther": "Taswira ba ta buɗe ba. Jerin da ke ƙasa yana nuna hanyar.",
  "map.fallback": "Google Maps bai buɗe ba, don haka wannan taswira tana amfani da OpenStreetMap.",
  "map.you": "Ɗigon shuɗi kai ne. Layin karya-karya yana nuna tasha ta gaba.",
  "map.note": "Layin yana bin hanyoyi tsakanin tashoshi, amma bas ko keke naka zai iya bi wani titi. Nuna taswira yana tuntuɓar {provider}.",
  "map.privacy": "Sanarwar sirri",
  "map.yourStart": "Inda ka fara",
  "map.yourDestination": "Inda za ka",

  "msg.tooMany.title": "Ka yi nema da yawa",
  "msg.tooMany.text": "Jira kaɗan, sannan ka sake gwadawa.",
  "msg.badLink.title": "Wannan mahaɗi ba daidai ba ne",
  "msg.badLink.text": "Koma ka sake nema.",
  "msg.noRoutes.title": "Ba mu sami hanya ba tukuna",
  "msg.gone.title": "Wannan tafiya ba ta samuwa yanzu",
  "msg.gone.text":
    "Hanyoyi suna canzawa yayin da muke ƙara bayanai. Koma ka sake nema.",
  "msg.backToRoutes": "Koma ga hanyoyi",
  "coverage.none": "Ba mu da wata tasha tukuna.",
  "coverage.near": "Tasha mafi kusa da {place} ita ce {stop}, kusan {distance}.",
  "coverage.yourStart": "inda za ka fara",
  "coverage.yourDestination": "inda za ka",
  "coverage.fewAreas": "Wurare kaɗan muke rufewa a yanzu.",
  "coverage.noLink":
    "Mun san tashoshi kusa da wuraren biyu, amma babu motar da ta haɗa su tukuna.",

  "routes.title": "{area} zuwa {stop}",
  "routes.sort": "Jera hanyoyi",
  "routes.tab.best": "Duk hanyoyi",
  "routes.tab.cheapest": "Mafi araha",
  "routes.tab.fastest": "Mafi sauri",
  "routes.traffic": "Lokaci ƙiyasi ne, cunkoso zai iya canza shi",
  "routes.loading": "Muna buɗe hanyoyi...",

  "card.bestMatch": "MAFI DACEWA",
  "card.cheapest": "MAFI ARAHA",
  "card.fastest": "MAFI SAURI",
  "card.breakdown": "Bayanin kuɗin mota",
  "card.start": "Fara",
  "reason.only": "Hanya ɗaya kaɗai muka samu, {transfers}",
  "reason.both": "Mafi araha kuma mafi sauri, {transfers}",
  "reason.cheapest": "Mafi araha, {transfers}",
  "reason.fastest": "Mafi sauri, {transfers}",
  "reason.fewer": "Sauya mota ƙasa da mafi dacewa ({transfers})",
  "reason.balance": "Daidaito tsakanin kuɗi da lokaci, {transfers}",
  "reason.other": "Wata hanya, {transfers}",
  "transfers.none": "ba tare da sauya mota ba",
  "transfers.one": "za ka sauya mota sau ɗaya",
  "transfers.many": "za ka sauya mota sau {n}",
  "confidence.sample": "Ƙiyasi ne, ba a tabbatar ba tukuna",
  "confidence.low": "Mutum ɗaya ya kai rahoto",
  "confidence.medium": "Fasinjoji da yawa sun kai rahoto",
  "confidence.high": "An tabbatar da kuɗin",
  "via.walk": "Tafiya a ƙafa",
  "via.direct": "Kai tsaye",
  "via.stop": "Ta {stop}",
  "via.transfer": "Da sauya mota",
  "start.get": "Da farko je {stop}",
  "start.walk": "Da farko je {stop} (tafiyar kusan minti {min})",
  "end.getOff": "Sauka a {stop}",
  "end.getOffWalk": "Sauka a {stop}, sannan ka yi tafiyar kusan minti {min}",
  "row.walkTo": "Yi tafiya zuwa {stop} (kusan minti {min})",
  "row.walkFrom": "Yi tafiya daga {stop} zuwa inda za ka (kusan minti {min})",
  "row.ride": "Daga {from} zuwa {to}",
  "fare.none": "Babu kuɗi",
  "fare.free": "Kyauta",

  "mode.walk": "Tafiya",
  "mode.keke": "Keke",
  "mode.bus": "Bas",
  "mode.brt": "BRT",
  "mode.rail": "Jirgin ƙasa",
  "mode.ferry": "Jirgin ruwa",
  "tag.walk": "TAFIYA",
  "tag.done": "KA ISA",

  "trip.title": "Bayanin kuɗin mota",
  "trip.loading": "Muna buɗe bayanin kuɗin mota...",
  "trip.start": "FARAWA",
  "trip.end": "ƘARSHE",
  "trip.parts": "Kuɗin kowane ɓangare na tafiyar",
  "trip.total": "Jimla",
  "trip.travelTime":
    "Lokacin tafiya {time}, har da kusan minti {low}–{high} na jiran kowace mota.",
  "trip.negotiated":
    "Ana ciniki kan kuɗin danfo da keke, don haka abin da za ka biya zai iya bambanta.",
  "trip.startNavigation": "Fara tafiya",
  "save.save": "Ajiye wannan tafiya",
  "save.saved": "An ajiye. Taɓa don cirewa",
  "save.failed":
    "Wannan waya ba ta bari mu ajiye tafiyar ba. Binciken sirri zai iya jawo haka.",

  "report.button": "Kai rahoton kuɗin da ba daidai ba",
  "report.intro":
    "Gaya mana nawa ka biya da gaske. Muna canza kuɗi ne kawai idan fasinjoji da yawa sun ba da rahoton adadi ɗaya. Ba za mu tambayi ko kai wane ne ko inda kake ba.",
  "report.whichRide": "Wace mota?",
  "report.shown": "Muna nuna {fare} don wannan mota.",
  "report.paid": "Nawa ka biya? (naira)",
  "report.paidExample": "misali 500",
  "report.note": "Bayani (idan kana so)",
  "report.noteExample": "misali Lokacin cunkoso, ana ruwan sama",
  "report.noteCount":
    "{count}/{max}. Don Allah kada ka rubuta sunanka ko lambar wayarka.",
  "report.badAmount": "Rubuta kuɗin da ka biya a naira, misali 500.",
  "report.send": "Aika rahoto",
  "report.sending": "Ana aikawa...",
  "report.privacyBefore": "Duba",
  "report.privacyLink": "sanarwar sirrinmu",
  "report.privacyAfter": "don ganin abin da muke ajiyewa.",
  "report.sentTitle": "An aika rahoto",
  "report.sent":
    "Mun gode. Mun karɓi rahotonka. Kuɗin zai canza idan fasinjoji da yawa sun ba da rahoton adadi ɗaya.",
  "report.network":
    "Ba mu iya kai wa Danfo Padi ba. Duba haɗinka ka sake gwadawa.",
  "report.rateLimited": "Ka aika rahotanni da yawa. Don Allah jira 'yan mintuna.",
  "report.badRequest":
    "Ba a iya aika wannan rahoto ba. Duba kuɗin ka sake gwadawa.",
  "report.switchedOff":
    "Ba a kunna rahoton kuɗi ba tukuna. Don Allah sake gwadawa daga baya.",
  "report.serverError":
    "Ba mu iya ajiye rahotonka ba. Don Allah sake gwadawa daga baya.",

  "navigation.title": "Jagora",
  "navigation.backToBreakdown": "Koma ga bayanin kuɗin mota",
  "navigation.loading": "Muna buɗe tafiyarka...",
  "navigation.finished": "An gama",
  "navigation.step": "Mataki {n} cikin {total}",
  "navigation.progress": "Ci gaban tafiya",
  "navigation.lookAt": "Da alama ka isa {stop}.",
  "navigation.yesNext": "Eh, je mataki na gaba",
  "navigation.next": "Mataki na gaba",
  "navigation.yourLocation": "INDA KAKE",
  "navigation.followIntro":
    "Bari mu bi inda kake don ka ga nisan tasha ta gaba, ka kuma ga kanka a taswira. Zai tsaya a wannan waya kaɗai, ba za a aiko mana ba. Bar wannan shafi a buɗe, saboda shafin yanar gizo ba zai iya bin ka a ɓoye ba.",
  "navigation.follow": "Bi inda nake",
  "navigation.finding": "Muna neman inda kake...",
  "navigation.stop": "Daina bi",
  "navigation.following": "Muna bin inda kake",
  "trip.askTitle": "Ka raba tafiye-tafiyenka don inganta hanyoyi?",
  "trip.askText": "Yayin da kake bin kwatance, manhajar za ta lura da tashoshin motar da ka wuce. A ƙarshe, kai ne za ka zaɓi ko za ka aika, tare da abin hawan da ka shiga da kuɗin da ka biya. Ba ma aika inda kake, sunanka ko lambar wayarka. Muna goge tafiye-tafiye bayan kwana 90.",
  "trip.yes": "Eh, raba",
  "trip.no": "A'a, na gode",
  "trip.on": "Raba tafiya yana kunne.",
  "trip.off": "Raba tafiya a kashe yake.",
  "trip.turnOn": "Kunna",
  "trip.turnOff": "Kashe",
  "trip.finishTitle": "Ka raba wannan tafiya?",
  "trip.finishText": "Ka wuce tashoshin mota {n}. Faɗa mana yadda ka tafi, don sauran fasinjoji su sami kwatance mafi kyau.",
  "trip.vehicle": "Wane abin hawa ka shiga?",
  "trip.vehicle.danfo": "Danfo",
  "trip.vehicle.korope": "Korope",
  "trip.vehicle.keke": "Keke Napep",
  "trip.vehicle.brt": "Motar BRT",
  "trip.vehicle.mixed": "Fiye da ɗaya",
  "trip.vehicle.other": "Wani",
  "trip.paid": "Nawa ka biya gaba ɗaya? (ba dole ba)",
  "trip.send": "Aika tafiya",
  "trip.sending": "Ana aikawa...",
  "trip.skip": "Kada ka aika",
  "trip.sentTitle": "Na gode",
  "trip.sent": "Mun karɓi tafiyarka. Idan fasinjoji 12 suka bi sabuwar hanya ɗaya, za mu ƙara ta ga kowa.",
  "trip.rateLimited": "Ka aika tafiye-tafiye da yawa. Don Allah ka jira 'yan mintuna.",
  "trip.badRequest": "Ba a iya aika wannan tafiya ba. Don Allah ka sake gwadawa.",
  "trip.switchedOff": "Ba a kunna raba tafiya ba tukuna. Don Allah ka sake gwadawa daga baya.",
  "trip.serverError": "Ba mu iya ajiye tafiyarka ba. Don Allah ka sake gwadawa daga baya.",
  "trip.howItWorks": "Yadda raba tafiya ke aiki",
  "remark.thanksTitle": "Na gode, Padi!",
  "remark.thanksText": "Ka iso. Na gode da ka yi tafiya tare da Danfo Padi. Allah ya kiyaye hanya!",
  "remark.title": "Yaya wannan tafiyar ta kasance?",
  "remark.good": "Mai kyau",
  "remark.okay": "Ba laifi",
  "remark.bad": "Ba kyau",
  "remark.comment": "Kana da wani tsokaci? (ba dole ba)",
  "remark.commentHint": "Misali: kuɗin mota ya ƙaru, tashar mota ta canza wuri, ko an toshe hanya. Don Allah kada ka rubuta sunanka ko lambar wayarka.",
  "remark.send": "Aika",
  "remark.sending": "Ana aikawa...",
  "remark.skip": "A'a na gode",
  "remark.sent": "Na gode da tsokacinka. Zai taimaka mana mu inganta manhajar ga kowane fasinja.",
  "remark.rateLimited": "Ka aika da yawa. Don Allah ka jira 'yan mintuna.",
  "remark.badRequest": "Ba a iya aika tsokacin ba. Don Allah sake gwadawa.",
  "remark.switchedOff": "Ba a kunna wannan ba tukuna. Don Allah sake gwadawa daga baya.",
  "remark.serverError": "Ba mu iya ajiye tsokacinka ba. Don Allah sake gwadawa daga baya.",
  "remark.howItWorks": "Yadda ake amfani da tsokaci",
  "navigation.accuracy":
    "Daidaito kusan {m} m. Zai iya kuskure kaɗan tsakanin dogayen gine-gine.",
  "navigation.denied":
    "An toshe wuri ga wannan shafi. Ba da izini a saitin burauzarka, sannan ka sake gwadawa.",
  "navigation.unavailable":
    "Ba mu iya gano inda kake ba. Tabbatar an kunna wuri kuma kana waje, sannan ka sake gwadawa.",
  "distance.at": "Da alama ka isa {stop}",
  "distance.to": "Kusan {distance} zuwa {stop}",
  "step.walkTo": "Yi tafiya zuwa {stop}",
  "step.walkFromHere": "Kusan {m} m ne daga inda kake.",
  "step.about": "Kusan {time}",
  "step.ride": "{mode} zuwa {stop}",
  "step.board": "Hau mota a {stop}.",
  "step.onBoard": "{time} a cikin mota",
  "step.waiting": "Jira: kusan minti {low}–{high}",
  "step.walkToDestination": "Yi tafiya zuwa inda za ka",
  "step.fromStop": "Daga {stop}, kusan {m} m ne.",
  "step.yourDestination": "inda za ka",
  "step.nextStop": "tasha ta gaba",
  "step.arrived": "Ka isa",
  "step.arrivedDetail":
    "Kuɗi da lokaci za su iya canzawa, don haka abin da ka biya zai iya bambanta da wannan ƙiyasi.",
  "step.totalFare": "Jimlar kuɗi {fare}",
  "step.tripTime": "Lokacin tafiya {time}",

  "saved.title": "Tafiye-tafiyen da aka ajiye",
  "saved.subtitle": "Duk hanyoyinka a wuri ɗaya",
  "saved.loading": "Muna buɗe tafiye-tafiyen da aka ajiye...",
  "saved.emptyTitle": "Ajiye tafiya daga kowace hanya",
  "saved.emptyText":
    "Buɗe bayanin kuɗin mota ka taɓa “Ajiye wannan tafiya”. Tafiye-tafiyen da aka ajiye suna zama a wannan waya kaɗai.",
  "saved.remove": "Cire",
  "saved.removeLabel": "Cire tafiyar da aka ajiye: {title}, {via}",

};

const ig: Messages = {
  "common.back": "Laghachi",
  "common.backHome": "Laghachi n'ụlọ",
  "common.goBack": "Laghachi azụ",
  "common.searchAgain": "Chọọ ọzọ",
  "common.cancel": "Kagbuo",
  "common.tryAgain": "Nwaa ọzọ",
  "common.minutes": "nkeji",
  "common.est": " (atụmatụ)",

  "nav.main": "Isi",
  "nav.home": "Ụlọ",
  "nav.saved": "Ndị echekwara",
  "nav.suggest": "Tinye ụzọ",

  "theme.system": "Ntọala ekwentị",
  "theme.light": "Ìhè",
  "theme.dark": "Ọchịchịrị",
  "theme.label": "Agba: {current}. Pịa ka ịgbanwee ya gaa {next}.",

  "welcome.language": "Asụsụ",
  "welcome.state": "Steeti",

  "home.title": "Mara bọs ma ọ bụ keke ị ga-abanye",
  "home.from": "Ebee ka ị nọ?",
  "home.to": "Ebee ka ị na-aga?",
  "home.pickFromMap": "Họrọ ebe m nọ na map",
  "home.useLocation": "Jiri ebe m nọ ugbu a",
  "home.pickToMap": "Họrọ ebe m na-aga na map",
  "home.hint.idle": "Pịa akara ebumnuche ka ị jiri ebe ị nọ",
  "home.hint.finding": "Anyị na-achọ ebe ị nọ...",
  "home.hint.denied":
    "Anyị enweghị ike ịhụ ebe ị nọ. Dee ebe ị nọ, ma ọ bụ họrọ ya na map.",
  "home.hint.unsupported":
    "Ekwentị a enweghị ike ikesa ebe ọ nọ. Dee ebe ị nọ, ma ọ bụ họrọ ya na map.",
  "home.hint.outside":
    "Naanị Legọs ka anyị na-ekpuchi ugbu a. Dee ebe ị nọ, ma ọ bụ họrọ ya na map.",
  "home.hint.pick": "Họrọ otu ebe site na ndepụta ka ịga n'ihu",
  "suggest.title":
    "Tụọ aro ebe nkwụsị ma ọ bụ ụgbọ",
  "suggest.subtitle":
    "Gwa anyị ihe na-adịghị",
  "suggest.link":
    "Ị maara ebe nkwụsị ma ọ bụ ụgbọ anyị na-enweghị? Gwa anyị",
  "suggest.kindRide":
    "Ụgbọ",
  "suggest.kindStop":
    "Ebe nkwụsị",
  "suggest.from":
    "Ebe ọ na-amalite",
  "suggest.to":
    "Ebe ọ na-aga",
  "suggest.vehicle":
    "Ụdị ụgbọ",
  "suggest.vehicle.keke":
    "Keke",
  "suggest.vehicle.danfo":
    "Danfo",
  "suggest.vehicle.korope":
    "Korope",
  "suggest.vehicle.brt":
    "BRT",
  "suggest.vehicle.other":
    "Ọzọ",
  "suggest.fare":
    "Ego ị kwụrụ na naira (ọ bụrụ na ịchọrọ)",
  "suggest.place":
    "Aha ebe nkwụsị na ebe ọ dị",
  "suggest.placeHint":
    "Dịka: ebe nkwụsị Ijesha, n'okporo ụzọ awara awara dị nso n'àkwà mmiri",
  "suggest.note":
    "Ihe ọzọ ọ dị? (ọ bụrụ na ịchọrọ)",
  "suggest.privacy":
    "Biko etinyela aha gị ma ọ bụ nọmba ekwentị gị. Mmadụ na-elele aro ọ bụla tupu ihe ọ bụla agbanwee.",
  "suggest.send":
    "Zipu aro",
  "suggest.sending":
    "Ọ na-ezipu...",
  "suggest.sent":
    "Daalụ! Anyị ga-elele ya, tinye ya ma ọ bụrụ na ọ ziri ezi.",
  "suggest.another":
    "Tụọ aro ọzọ",
  "suggest.network":
    "Enweghị ike iru Danfo Padi. Lelee njikọ gị wee nwaa ọzọ.",
  "suggest.rateLimited":
    "Ị zipụla ọtụtụ aro. Biko chere nkeji ole na ole.",
  "suggest.badRequest":
    "Biko dejupụta igbe ndị ahụ, ma mee ka nke ọ bụla dị mkpụmkpụ.",
  "suggest.switchedOff":
    "Agbanyebeghị aro. Biko nwaa ọzọ ma emechaa.",
  "suggest.serverError":
    "Anyị enweghị ike ịchekwa aro gị. Biko nwaa ọzọ ma emechaa.",
  "nav.help":
    "Enyemaka",
  "help.title":
    "Enyemaka",
  "help.subtitle":
    "Jụọ maka ụzọ, ego ụgbọ, ma ọ bụ ngwa a",
  "help.open":
    "Mepee enyemaka",
  "help.intro":
    "Ndewo! Jụọ m otú ị ga-esi rute ebe ọ bụla, ego ole ụgbọ ga-ewe, ma ọ bụ otú e si eji Danfo Padi.",
  "help.placeholder":
    "Dee ajụjụ gị",
  "help.send":
    "Zipu",
  "help.thinking":
    "Ọ na-ede...",
  "help.disclaimer":
    "Onye enyemaka AI na-enye azịza ndị a, ọ nwekwara ike ime mmejọ. Ekesala ozi nzuzo gị.",
  "help.try1":
    "Ego ole si Iyana Isolo ruo Oshodi?",
  "help.try2":
    "Kedu ka m ga-esi jiri ebe m nọ ugbu a?",
  "help.try3":
    "Mpaghara ndị ole ka unu na-ekpuchi?",
  "help.off":
    "Agbanyebeghị onye enyemaka ahụ.",
  "help.busy":
    "Ajụjụ adịla ọtụtụ ugbu a. Biko chere nkeji ole na ole wee nwaa ọzọ.",
  "help.invalid":
    "Enweghị ike iziga ajụjụ ahụ. Nwaa nke dị mkpụmkpụ.",
  "help.failed":
    "Ndo, ihe adịghị mma mere. Biko nwaa ọzọ.",
  "help.refused":
    "Ndo, enweghị m ike inye aka na nke ahụ. Jụọ m maka njem na Legọs ma ọ bụ iji Danfo Padi.",
  "help.clear":
    "Malite ọzọ",
  "help.full":
    "Mkparịta ụka a ejupụtala. Pịa Malite ọzọ ka ịjụkwuo.",
  "home.closestStop":
    "Ebe nkwụsị ụgbọ ala kacha nso: {stop}, ihe dị ka {distance} site n'ebe ị nọ",
  "home.pinned": "Akara na map",
  "home.findRoutes": "Chọta ụzọ",
  "home.recent": "Ebe ị chọrọ n'oge na-adịbeghị anya",
  "home.mapFrom": "Ebee ka ị na-amalite?",
  "home.mapTo": "Ebee ka ị na-aga?",

  "place.network": "Enweghị njikọ. Lelee data gị ma nwaa ọzọ.",
  "place.rateLimited": "Ị chọọla nke ukwuu. Chere ntakịrị ma nwaa ọzọ.",
  "place.badRequest": "Anyị aghọtaghị ọchụchọ ahụ. Jiri mkpụrụedemede ole na ole.",
  "place.unavailable": "Atụmatụ adịghị ugbu a.",
  "place.looking": "Anyị na-achọ ebe...",
  "place.noMatchAddress": "Ahụghị ya. Nwaa ebe a ma ama ma ọ bụ aha okporo ụzọ.",
  "place.noMatchStops": "Ahụbeghị ya. Ọdụ ole na ole ka anyị maara ugbu a.",
  "place.suggestions": "Atụmatụ maka {label}",
  "place.stop": "Ọdụ ụgbọ · {area}",
  "place.address": "Adreesị",
  "place.addressAt": "Adreesị · {where}",
  "place.addressOff": "Ọchụchọ adreesị anaghị arụ ọrụ ugbu a.",
  "place.finding": "Anyị na-achọ ebe ahụ...",
  "place.addressProblem":
    "Anyị enweghị ike iji adreesị ahụ. Nwaa nke ọzọ, ma ọ bụ họrọ ya na map.",
  "place.count": "Atụmatụ {n} dị",

  "picker.failed": "Map emeghe. Laghachi ma dee aha ebe ahụ.",
  "picker.fallback":
    "Google Maps emeghe, ya mere anyị na-eji OpenStreetMap.",
  "picker.finding": "Anyị na-achọ ebe ekwentị gị chere na ị nọ...",
  "picker.found":
    "Ekwentị gị kwuru na ị nọ n'ime okirikiri na-acha anụnụ anụnụ (ihe dị ka {m} m). Bugharịa map ka akara ahụ nọrọ kpọmkwem ebe ị nọ.",
  "picker.denied":
    "Egbochiri ọnọdụ maka saịtị a. Kwe ka ọ rụọ ọrụ na ntọala ihe nchọgharị gị, ma ọ bụ bugharịa map gaa ebe ị nọ.",
  "picker.unavailable":
    "Anyị enweghị ike ịhụ ebe ị nọ. Bugharịa map gaa ebe ị nọ.",
  "picker.outside":
    "Ekwentị gị kwuru na ị nọ na mpụga Legọs, ya mere anyị leghaara ya anya. Bugharịa map gaa ezigbo ebe ị nọ.",
  "picker.myLocation": "Ebe m nọ",
  "picker.useSpot": "Jiri ebe a",
  "pin.outside": "Ebe ahụ dị na mpụga Legọs. Bughachi map.",
  "pin.nearest": "Ọdụ kacha nso: {stop}, ihe dị ka {distance}.",
  "pin.tooFar":
    "Ọ dị anya ije ụkwụ, ya mere ọ dịbeghị ụzọ na-amalite ebe a. Ntụpọ odo odo bụ ọdụ anyị maara.",

  "map.heading": "MAP",
  "map.unavailable": "Map adịghị ugbu a.",
  "map.show": "Gosi map",
  "map.region": "Map nke njem ahụ",
  "map.loading": "Anyị na-ebudata map...",
  "map.failKey": "Ọrụ map anabataghị igodo anyị, ya mere map enweghị ike imeghe. Ndepụta dị n'okpuru ka na-egosi ụzọ.",
  "map.failNetwork": "Anyị enweghị ike iru ọrụ map. Lelee njikọ gị ma nwaa ọzọ. Ndepụta dị n'okpuru ka na-egosi ụzọ.",
  "map.failOther": "Map emeghe. Ndepụta dị n'okpuru ka na-egosi ụzọ.",
  "map.fallback": "Google Maps emeghe, ya mere map a na-eji OpenStreetMap.",
  "map.you": "Ntụpọ na-acha anụnụ anụnụ bụ gị. Ahịrị kpụchapụrụ akpụchapụ na-atụ aka n'ọdụ na-esote.",
  "map.note": "Ahịrị ahụ na-eso okporo ụzọ n'etiti ọdụ, mana bọs ma ọ bụ keke gị nwere ike isi n'okporo ụzọ ọzọ. Igosi map na-akpọtụrụ {provider}.",
  "map.privacy": "Ọkwa nzuzo",
  "map.yourStart": "Ebe ị malitere",
  "map.yourDestination": "Ebe ị na-aga",

  "msg.tooMany.title": "Ị chọọla nke ukwuu",
  "msg.tooMany.text": "Chere ntakịrị, wee nwaa ọzọ.",
  "msg.badLink.title": "Njikọ a ezighị ezi",
  "msg.badLink.text": "Laghachi ma chọọ ọzọ.",
  "msg.noRoutes.title": "Ahụbeghị ụzọ ọ bụla",
  "msg.gone.title": "Njem a adịghịzi",
  "msg.gone.text":
    "Ụzọ na-agbanwe ka anyị na-agbakwunye data. Laghachi ma chọọ ọzọ.",
  "msg.backToRoutes": "Laghachi n'ụzọ niile",
  "coverage.none": "Anyị enwebeghị ọdụ ọ bụla.",
  "coverage.near": "Ọdụ kacha nso na {place} bụ {stop}, ihe dị ka {distance}.",
  "coverage.yourStart": "ebe ị na-amalite",
  "coverage.yourDestination": "ebe ị na-aga",
  "coverage.fewAreas": "Naanị mpaghara ole na ole ka anyị na-ekpuchi ugbu a.",
  "coverage.noLink":
    "Anyị maara ọdụ dị nso n'ebe abụọ ahụ, mana ọ dịbeghị ụgbọ jikọrọ ha.",

  "routes.title": "{area} gaa {stop}",
  "routes.sort": "Hazie ụzọ",
  "routes.tab.best": "Ụzọ niile",
  "routes.tab.cheapest": "Nke kacha ọnụ ala",
  "routes.tab.fastest": "Nke kacha ọsọ",
  "routes.traffic": "Oge bụ atụmatụ, okporo ụzọ jupụtara nwere ike ịgbanwe ya",
  "routes.loading": "Anyị na-ebudata ụzọ...",

  "card.bestMatch": "KACHA MMA",
  "card.cheapest": "KACHA ỌNỤ ALA",
  "card.fastest": "KACHA ỌSỌ",
  "card.breakdown": "Nkọwa ego ụgbọ",
  "card.start": "Malite",
  "reason.only": "Naanị ụzọ anyị hụrụ, {transfers}",
  "reason.both": "Kacha ọnụ ala ma kacha ọsọ, {transfers}",
  "reason.cheapest": "Kacha ọnụ ala, {transfers}",
  "reason.fastest": "Kacha ọsọ, {transfers}",
  "reason.fewer": "Mgbanwe ụgbọ dị obere karịa nke kacha mma ({transfers})",
  "reason.balance": "Nhazi n'etiti ego na oge, {transfers}",
  "reason.other": "Ụzọ ọzọ, {transfers}",
  "transfers.none": "na-agbanweghị ụgbọ",
  "transfers.one": "ị ga-agbanwe ụgbọ otu ugboro",
  "transfers.many": "ị ga-agbanwe ụgbọ ugboro {n}",
  "confidence.sample": "Atụmatụ, a kwadobeghị ya",
  "confidence.low": "Otu onye kọrọ ya",
  "confidence.medium": "Ọtụtụ ndị njem kọrọ ya",
  "confidence.high": "E kwadoro ego a",
  "via.walk": "Ije ụkwụ",
  "via.direct": "Kpọmkwem",
  "via.stop": "Site na {stop}",
  "via.transfer": "Na mgbanwe ụgbọ",
  "start.get": "Buru ụzọ ruo {stop}",
  "start.walk": "Buru ụzọ ruo {stop} (ije ụkwụ ihe dị ka nkeji {min})",
  "end.getOff": "Rịdata na {stop}",
  "end.getOffWalk": "Rịdata na {stop}, wee jee ụkwụ ihe dị ka nkeji {min}",
  "row.walkTo": "Jee ụkwụ gaa {stop} (ihe dị ka nkeji {min})",
  "row.walkFrom": "Jee ụkwụ site na {stop} ruo ebe ị na-aga (ihe dị ka nkeji {min})",
  "row.ride": "Site na {from} gaa {to}",
  "fare.none": "Enweghị ego",
  "fare.free": "N'efu",

  "mode.walk": "Ije ụkwụ",
  "mode.keke": "Keke",
  "mode.bus": "Bọs",
  "mode.brt": "BRT",
  "mode.rail": "Ụgbọ okporo ígwè",
  "mode.ferry": "Ụgbọ mmiri",
  "tag.walk": "IJE ỤKWỤ",
  "tag.done": "Ị RUOLA",

  "trip.title": "Nkọwa ego ụgbọ",
  "trip.loading": "Anyị na-ebudata nkọwa ego ụgbọ...",
  "trip.start": "MMALITE",
  "trip.end": "NJEDEBE",
  "trip.parts": "Ego akụkụ ọ bụla nke njem ahụ",
  "trip.total": "Ngụkọta",
  "trip.travelTime":
    "Oge njem {time}, gụnyere ihe dị ka nkeji {low}–{high} iji chere ụgbọ ọ bụla.",
  "trip.negotiated":
    "A na-akpa ọnụ ego danfo na keke, ya mere ihe ị ga-akwụ nwere ike ịdị iche.",
  "trip.startNavigation": "Malite njem",
  "save.save": "Chekwaa njem a",
  "save.saved": "E chekwara ya. Pịa ka iwepụ ya",
  "save.failed":
    "Ekwentị a ekweghị ka anyị chekwaa njem ahụ. Nchọgharị nzuzo nwere ike ịkpata nke a.",

  "report.button": "Kọọ ego ezighị ezi",
  "report.intro":
    "Gwa anyị ego ole ị kwụrụ n'ezie. Anyị na-agbanwe ego naanị mgbe ọtụtụ ndị njem kọọrọ otu ego ahụ. Anyị agaghị ajụ onye ị bụ ma ọ bụ ebe ị nọ.",
  "report.whichRide": "Kedu ụgbọ?",
  "report.shown": "Anyị na-egosi {fare} maka ụgbọ a.",
  "report.paid": "Ego ole ka ị kwụrụ? (naira)",
  "report.paidExample": "dịka 500",
  "report.note": "Ndetu (ọ bụrụ na ịchọrọ)",
  "report.noteExample": "dịka Oge ọgbaghara, mmiri na-ezo",
  "report.noteCount":
    "{count}/{max}. Biko edela aha gị ma ọ bụ nọmba ekwentị gị.",
  "report.badAmount": "Dee ego ị kwụrụ na naira, dịka 500.",
  "report.send": "Zipu akụkọ",
  "report.sending": "Na-ezipu...",
  "report.privacyBefore": "Lee",
  "report.privacyLink": "ọkwa nzuzo anyị",
  "report.privacyAfter": "maka ihe anyị na-edebe.",
  "report.sentTitle": "E zipụla akụkọ",
  "report.sent":
    "Daalụ. Anyị anatala akụkọ gị. Ego ahụ ga-agbanwe mgbe ọtụtụ ndị njem kọọrọ otu ego ahụ.",
  "report.network":
    "Anyị enweghị ike iru Danfo Padi. Lelee njikọ gị ma nwaa ọzọ.",
  "report.rateLimited": "Ị ezipụla ọtụtụ akụkọ. Biko chere nkeji ole na ole.",
  "report.badRequest":
    "Enweghị ike izipu akụkọ ahụ. Lelee ego ahụ ma nwaa ọzọ.",
  "report.switchedOff":
    "A gbanyebeghị akụkọ ego. Biko nwaa ọzọ ma emechaa.",
  "report.serverError": "Anyị enweghị ike ịchekwa akụkọ gị. Biko nwaa ọzọ ma emechaa.",

  "navigation.title": "Ntụziaka",
  "navigation.backToBreakdown": "Laghachi na nkọwa ego ụgbọ",
  "navigation.loading": "Anyị na-ebudata njem gị...",
  "navigation.finished": "Emechaala",
  "navigation.step": "Nzọụkwụ {n} n'ime {total}",
  "navigation.progress": "Ọganihu njem",
  "navigation.lookAt": "O yiri ka ị ruola {stop}.",
  "navigation.yesNext": "Ee, gaa nzọụkwụ ọzọ",
  "navigation.next": "Nzọụkwụ ọzọ",
  "navigation.yourLocation": "EBE Ị NỌ",
  "navigation.followIntro":
    "Ka anyị soro ebe ị nọ ka ị hụ ka ọdụ na-esote si dị anya, ma hụ onwe gị na map. Ọ ga-anọ naanị na ekwentị a, anyị agaghị anata ya. Hapụ ihuenyo a ka ọ meghee, n'ihi na ibe weebụ enweghị ike iso gị n'azụ.",
  "navigation.follow": "Soro ebe m nọ",
  "navigation.finding": "Anyị na-achọ ebe ị nọ...",
  "navigation.stop": "Kwụsị iso",
  "navigation.following": "Anyị na-eso ebe ị nọ",
  "trip.askTitle": "Ị̀ ga-ekenye njem gị ka ụzọ ka mma?",
  "trip.askText": "Mgbe ị na-eso ntụziaka, ngwa ahụ ga-edetu ọdụ ụgbọ ala ị gafere. N'ikpeazụ, ọ bụ gị ga-ahọrọ ma ị ga-eziga ya, ya na ụgbọ ị banyere na ego ị kwụrụ. Anyị anaghị eziga ebe ị nọ, aha gị ma ọ bụ nọmba ekwentị gị. Anyị na-ehichapụ njem mgbe ụbọchị 90 gachara.",
  "trip.yes": "Ee, kenye ya",
  "trip.no": "Mba, daalụ",
  "trip.on": "Ịkekọrịta njem dị na ọrụ.",
  "trip.off": "Ịkekọrịta njem anọghị na ọrụ.",
  "trip.turnOn": "Gbanye ya",
  "trip.turnOff": "Gbanyụọ ya",
  "trip.finishTitle": "Ị̀ ga-ekenye njem a?",
  "trip.finishText": "Ị gafere ọdụ ụgbọ ala {n}. Gwa anyị otú i siri gaa, ka ndị njem ndị ọzọ nweta ntụziaka ka mma.",
  "trip.vehicle": "Kedu ụgbọ ị banyere?",
  "trip.vehicle.danfo": "Danfo",
  "trip.vehicle.korope": "Korope",
  "trip.vehicle.keke": "Keke",
  "trip.vehicle.brt": "Bọs BRT",
  "trip.vehicle.mixed": "Karịa otu",
  "trip.vehicle.other": "Ọzọ",
  "trip.paid": "Ego ole ka ị kwụrụ n'ozuzu? (ọ bụghị iwu)",
  "trip.send": "Ziga njem",
  "trip.sending": "Ọ na-aga...",
  "trip.skip": "Ezigala ya",
  "trip.sentTitle": "Daalụ",
  "trip.sent": "Anyị anatala njem gị. Mgbe ndị njem 12 gara otu ụzọ ọhụrụ ahụ, anyị ga-etinye ya maka onye ọ bụla.",
  "trip.rateLimited": "Ị zigala ọtụtụ njem. Biko chere nkeji ole na ole.",
  "trip.badRequest": "Enweghị ike iziga njem a. Biko nwaa ọzọ.",
  "trip.switchedOff": "Amalitebeghị ịkekọrịta njem. Biko nwaa ọzọ ma emechaa.",
  "trip.serverError": "Anyị enweghị ike ichekwa njem gị. Biko nwaa ọzọ ma emechaa.",
  "trip.howItWorks": "Otú ịkekọrịta njem si arụ ọrụ",
  "remark.thanksTitle": "Daalụ, Padi!",
  "remark.thanksText": "I rutela. Daalụ maka iso Danfo Padi njem. Njem ọma!",
  "remark.title": "Kedu ka njem a si gaa?",
  "remark.good": "Ọ dị mma",
  "remark.okay": "Ọ dị ka o kwesịrị",
  "remark.bad": "Ọ dịghị mma",
  "remark.comment": "Ị nwere ihe ị chọrọ ikwu? (ọ bụghị iwu)",
  "remark.commentHint": "Dịka ọmụmaatụ: ego ụgbọ arịgoola, ebe nkwụsị ụgbọ agbanweela, ma ọ bụ e mechiri ụzọ. Biko edela aha gị ma ọ bụ nọmba ekwentị gị.",
  "remark.send": "Ziga ya",
  "remark.sending": "Ọ na-aga...",
  "remark.skip": "Mba, daalụ",
  "remark.sent": "Daalụ maka okwu gị. Ọ ga-enyere anyị aka ime ka ngwa a ka mma maka onye ọ bụla.",
  "remark.rateLimited": "Ị zigala ọtụtụ. Biko chere nwa oge.",
  "remark.badRequest": "Enweghị ike iziga ya. Biko nwaa ọzọ.",
  "remark.switchedOff": "Agbanyebeghị nke a. Biko nwaa ọzọ ma emechaa.",
  "remark.serverError": "Anyị enweghị ike ịchekwa okwu gị. Biko nwaa ọzọ ma emechaa.",
  "remark.howItWorks": "Otú anyị si eji okwu unu",
  "navigation.accuracy":
    "Izi ezi dị ihe dị ka {m} m. Ọ nwere ike ịdịtụ iche n'etiti ụlọ elu.",
  "navigation.denied":
    "Egbochiri ọnọdụ maka saịtị a. Kwe ka ọ rụọ ọrụ na ntọala ihe nchọgharị gị, wee nwaa ọzọ.",
  "navigation.unavailable":
    "Anyị enweghị ike ịhụ ebe ị nọ. Hụ na ọnọdụ gbanyere ma ị nọ n'èzí, wee nwaa ọzọ.",
  "distance.at": "O yiri ka ị ruola {stop}",
  "distance.to": "Ihe dị ka {distance} ruo {stop}",
  "step.walkTo": "Jee ụkwụ gaa {stop}",
  "step.walkFromHere": "Ọ dị ihe dị ka {m} m site n'ebe ị nọ.",
  "step.about": "Ihe dị ka {time}",
  "step.ride": "{mode} gaa {stop}",
  "step.board": "Banye ụgbọ na {stop}.",
  "step.onBoard": "{time} n'ime ụgbọ",
  "step.waiting": "Nchere: ihe dị ka nkeji {low}–{high}",
  "step.walkToDestination": "Jee ụkwụ ruo ebe ị na-aga",
  "step.fromStop": "Site na {stop}, ọ dị ihe dị ka {m} m.",
  "step.yourDestination": "ebe ị na-aga",
  "step.nextStop": "ọdụ na-esote",
  "step.arrived": "Ị ruola",
  "step.arrivedDetail":
    "Ego na oge nwere ike ịgbanwe, ya mere ihe ị kwụrụ nwere ike ịdị iche na atụmatụ a.",
  "step.totalFare": "Ngụkọta ego {fare}",
  "step.tripTime": "Oge njem {time}",

  "saved.title": "Njem echekwara",
  "saved.subtitle": "Ụzọ gị niile n'otu ebe",
  "saved.loading": "Anyị na-ebudata njem echekwara...",
  "saved.emptyTitle": "Chekwaa njem site n'ụzọ ọ bụla",
  "saved.emptyText":
    "Meghee nkọwa ego ụgbọ ma pịa “Chekwaa njem a”. Njem echekwara na-anọ naanị na ekwentị a.",
  "saved.remove": "Wepụ",
  "saved.removeLabel": "Wepụ njem echekwara: {title}, {via}",

};

const MESSAGES: Record<LangCode, Messages> = { en, pcm, yo, ha, ig };

export type Translate = (
  key: MessageKey,
  values?: Record<string, string | number>,
) => string;

// Fills the {words} in a phrase. A word with no value is left as it is, so a mistake shows up.
function fill(
  template: string,
  values: Record<string, string | number> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

const translators = new Map<LangCode, Translate>();

// The phrasebook for one language. Each language has exactly one, so code can tell English apart.
export function translator(lang: LangCode): Translate {
  const known = translators.get(lang);
  if (known) return known;
  const messages = MESSAGES[lang] ?? en;
  const t: Translate = (key, values) =>
    fill(messages[key] ?? en[key], values);
  translators.set(lang, t);
  return t;
}

export const english: Translate = translator("en");

// Every language's phrases, for the tests that check them.
export const ALL_MESSAGES = MESSAGES;
