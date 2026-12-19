// The decorative 3D art (public/illustrations). One matte-clay set in the TopTierPrep colors, no text in any image.
// Square pieces are 512 px with a transparent background; the Home greeting is a wider group of objects.
// Rendered only through <Art> (src/components/ui/art.tsx), never under numbers or text.

type ArtAsset = { src: string; width: number; height: number };

const square = (file: string): ArtAsset => ({ src: `/illustrations/shared/${file}.webp`, width: 512, height: 512 });

export const ART = {
  target: square("target"),
  road: square("road"),
  globe: square("globe"),
  cap: square("cap"),
  chat: square("chat"),
  coins: square("coins"),
  medal: square("medal"),
  idCard: square("id-card"),
  clipboard: square("clipboard"),
  shield: square("shield"),
  key: square("key"),
  chart: square("chart"),
  magnifier: square("magnifier"),
  envelope: square("envelope"),
  calendar: square("calendar"),
  campus: square("campus"),
  // Cap on books, a globe and a paper plane: the Home greeting card.
  greeting: { src: "/illustrations/home/greeting.webp", width: 720, height: 627 },
} as const satisfies Record<string, ArtAsset>;

export type ArtName = keyof typeof ART;
