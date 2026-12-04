import type { CampSeed } from "../../../lib/south-bay/campDirectory";
import SignalApp from "../SignalApp";
import CampsView from "../views/CampsView";

// The /camps island: the app shell with this page's own view bundled eagerly,
// so hydration never waits on a lazy chunk. See EagerViews in SignalApp.
export default function CampsApp({ buildDayPt, seed }: { buildDayPt: string; seed: CampSeed }) {
  return <SignalApp campSeed={seed} initialTab="camps" eager={{ camps: CampsView }} buildDayPt={buildDayPt} />;
}
