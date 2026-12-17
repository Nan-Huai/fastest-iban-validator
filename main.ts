// Fastest Bulk IBAN Checksum Validator in Node (make.fun).
//
// Reads the one case file in /input (<id>.in, one candidate IBAN per line)
// and writes "<CC> VALID" / "<CC> INVALID" (or "XX INVALID" when fewer
// than two leading ASCII letters) per line to /output/<id>.out.
// Locally MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR stand in for /input and
// /output:  MAKEFUN_INPUT_DIR=in MAKEFUN_OUTPUT_DIR=out node main.ts
//
// One pass over the raw bytes, tuned for cold CPU (Node start included):
// - Two 256-entry tables map each byte to its checksum value (digit
//   0-9, letter 10-35, either case, else -1) and multiplier, so spaces,
//   LF, punctuation and the >= 0x80 bytes of non-A-Z UTF-8 letters all
//   fall out of the same lookup; no string is ever built per line.
// - The checksum is carried in the rearranged order without moving
//   anything: the body (characters from the 5th on) is accumulated as it
//   is scanned, and the head (country + check digits, six expanded
//   digits) is folded in at the end with 10^6 mod 97 = 27. A letter's
//   two-digit expansion multiplies the running value by 100, which is
//   3 mod 97, so letters multiply by 3 and digits by 10; the running
//   value is reduced mod 97 whenever it passes 10^7, which keeps it a
//   small integer (faster than rarer reductions of a large double).
// - A line that is already decided (bad leading letters, a letter in
//   the check digits, a bad character, or a 31st body character) is
//   skipped to its LF instead of being scanned to the end.
// - Answers are written as bytes into one preallocated buffer, grown by
//   doubling only if a test of mostly empty lines needs it, and written
//   with a single write.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(`${inDir}/${name}`);
const n = buf.length;

// Byte -> checksum value: 0-9 digit, 10-35 letter (either case), else -1.
const val = new Int8Array(256).fill(-1);
for (let d = 0; d < 10; d++) val[48 + d] = d;
for (let l = 0; l < 26; l++) {
  val[65 + l] = 10 + l;
  val[97 + l] = 10 + l;
}
// Byte -> multiplier: 10 for a digit, 3 for a letter (100 mod 97).
const mul = new Int8Array(256);
for (let d = 0; d < 10; d++) mul[48 + d] = 10;
for (let l = 0; l < 26; l++) {
  mul[65 + l] = 3;
  mul[97 + l] = 3;
}

let out = Buffer.allocUnsafe(n > 1024 ? n : 1024);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }

  // First non-space byte.
  let b = buf[i++];
  while (b === 32) b = buf[i++];
  if (b === 10) {
    // Empty or spaces-only line.
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }
  let v = val[b];
  if (v < 10) {
    // Digit, punctuation or non-A-Z letter first: XX INVALID.
    while (buf[i++] !== 10) {}
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }
  const c0 = b >= 97 ? b - 32 : b;
  const head0 = v;

  b = buf[i++];
  while (b === 32) b = buf[i++];
  v = b === 10 ? -1 : val[b];
  if (v < 10) {
    if (b !== 10) while (buf[i++] !== 10) {}
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }
  const c1 = b >= 97 ? b - 32 : b;
  // Head value mod 97 so far: letters expand to two digits (x100 = x3).
  let head = head0 * 3 + v;

  // Two check digits.
  b = buf[i++];
  while (b === 32) b = buf[i++];
  v = b === 10 ? -1 : val[b];
  if (v < 0 || v > 9) {
    if (b !== 10) while (buf[i++] !== 10) {}
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }
  head = head * 10 + v;

  b = buf[i++];
  while (b === 32) b = buf[i++];
  v = b === 10 ? -1 : val[b];
  if (v < 0 || v > 9) {
    if (b !== 10) while (buf[i++] !== 10) {}
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }
  head = head * 10 + v;

  // Body: 11..30 alphanumeric characters for a 15..34 character IBAN.
  let rem = 0;
  let count = 0;
  let bad = false;
  for (;;) {
    b = buf[i++];
    v = val[b];
    if (v >= 0) {
      count++;
      if (count > 30) { bad = true; break; }
      rem = rem * mul[b] + v;
      if (rem > 1e7) rem %= 97;
    } else if (b === 32) {
      continue;
    } else if (b === 10) {
      break;
    } else {
      bad = true;
      break;
    }
  }
  if (bad) {
    if (b !== 10) while (buf[i++] !== 10) {}
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    continue;
  }

  if (count >= 11 && (rem * 27 + head) % 97 === 1) {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73;
    out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
}

writeFileSync(`${outDir}/${name.replace(/\.in$/, '.out')}`, out.subarray(0, o));
