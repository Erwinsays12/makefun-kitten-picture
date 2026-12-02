// make.fun entry: Cutest Kitten Picture Showdown.
//
// The picture this program delivers is entry.png, shipped next to this
// file: a cream kitten in close-up, chin resting on its paws, huge round
// blue eyes looking straight at the viewer, in soft warm window light.
// It was chosen out of a pool of fourteen AI-generated kitten pictures
// through an internal head-to-head tournament scored against the
// competition's own judging brief (kitten charm first, then craft and
// freshness of the idea).
//
// What the program does at grade time is deliberately small and fully
// deterministic: it reads the shipped picture, checks that it really is
// one whole PNG or JPEG inside the competition's size cap and inside
// its 1024 by 1024 pixel cap, and writes those exact bytes to the
// output directory as entry.png. Every run therefore produces
// byte-identical output.
//
// The shipped file is a JPEG payload kept under the name entry.png; the
// gate tells PNG and JPEG apart from their first bytes, so the name is
// fine either way.
//
// Run it locally like this:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PICTURE = new URL('./entry.png', import.meta.url);
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_BYTES = 1_048_576;

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function looksLikePng(data: Buffer): boolean {
  return data.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
}

function looksLikeJpeg(data: Buffer): boolean {
  return (
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[data.length - 2] === 0xff &&
    data[data.length - 1] === 0xd9
  );
}

// The gate also caps the picture at 1024 by 1024 pixels, so read the
// dimensions out of the file itself: the PNG header (IHDR) or the
// JPEG start-of-frame marker, whichever the file turns out to be.
function pngDimensions(data: Buffer): { width: number; height: number } {
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
  };
}

function jpegDimensions(data: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) {
      throw new Error('entry.png has a broken JPEG marker stream');
    }
    const marker = data[offset + 1];
    const length = data.readUInt16BE(offset + 2);
    const isFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isFrame) {
      return {
        height: data.readUInt16BE(offset + 5),
        width: data.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  throw new Error('entry.png has no JPEG start-of-frame marker');
}

const picture = readFileSync(PICTURE);

if (!looksLikePng(picture) && !looksLikeJpeg(picture)) {
  throw new Error('entry.png is not a whole PNG or JPEG image');
}
if (picture.length > MAX_BYTES) {
  throw new Error(
    `entry.png is ${picture.length} bytes, above the ${MAX_BYTES} byte cap`,
  );
}

const dimensions = looksLikePng(picture)
  ? pngDimensions(picture)
  : jpegDimensions(picture);
if (dimensions.width > 1024 || dimensions.height > 1024) {
  throw new Error(
    `entry.png is ${dimensions.width}x${dimensions.height}, above the 1024x1024 cap`,
  );
}

mkdirSync(OUTPUT_DIR, { recursive: true });
const target = join(OUTPUT_DIR, 'entry.png');
copyFileSync(PICTURE, target);

const written = statSync(target).size;
if (written !== picture.length) {
  throw new Error(
    `wrote ${written} bytes but the picture has ${picture.length}`,
  );
}

console.log(`wrote ${target} (${written} bytes)`);
