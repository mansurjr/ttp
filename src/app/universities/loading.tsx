// First visit to the Explorer: skeleton rows in the shape of the real list (spec 3.3).
// Filter changes keep the old list on screen (dimmed) instead, see ResultsRegion.
import { ExplorerSkeleton } from "@/components/universities/explorer/skeleton";

export default function Loading() {
  return <ExplorerSkeleton />;
}
