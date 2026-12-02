import { HomeScreen } from "@/components/HomeScreen";
import { getNetwork } from "@/lib/data";

// The page itself only reads the stops, so the map can show where we cover. The interactive
// screen is in HomeScreen.
export default async function HomePage() {
  const network = await getNetwork();
  const stops = network.stops.map(({ id, name, lat, lng }) => ({
    id,
    name,
    lat,
    lng,
  }));
  return <HomeScreen stops={stops} />;
}
