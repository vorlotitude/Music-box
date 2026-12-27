import coverMirage from "./cover-mirage.png";
import coverAce from "./cover-ace.png";
import coverClutch from "./cover-clutch.jpg";
import coverMeme from "./cover-meme.jpg";
import coverTwilight from "./cover-twilight.png";
import coverPrism from "./cover-prism.png";

export const RECORD_COVERS = [
  coverMirage,
  coverMeme,
  coverClutch,
  coverPrism,
  coverAce,
  coverTwilight,
] as const;

export const COVER_MAP = {
  mirage: coverMirage,
  meme: coverMeme,
  clutch: coverClutch,
  prism: coverPrism,
  ace: coverAce,
  twilight: coverTwilight,
} as const;

/** Deterministically pick a signature record-shop cover art for any box or track id. */
export function pickRecordCover(seed?: string, index = 0): string {
  if (!seed) return RECORD_COVERS[index % RECORD_COVERS.length];
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return RECORD_COVERS[(h + index) % RECORD_COVERS.length];
}
