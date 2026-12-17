# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Nan-Huai/fastest-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Nan-Huai/fastest-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

`main.ts` (plain JavaScript with an import line, run by Node.js 22 as
`node main.ts`) reads the one case file in `/input` (`<id>.in`, one
candidate IBAN per line) and writes one answer per line to
`/output/<id>.out`: `<CC> VALID` or `<CC> INVALID`, or `XX INVALID`
when fewer than two leading ASCII letters remain after spaces are
removed. For local runs, `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`
stand in for `/input` and `/output`.

## How it works

One pass over the raw bytes, tuned for cold CPU (Node start included),
with no per-line string, regex or `BigInt`:

- A 256-entry table maps each byte to its checksum value (digit 0–9,
  letter 10–35 in either case) or −1 for everything else, so spaces,
  LF, punctuation and the ≥ 0x80 bytes of non-A–Z UTF-8 letters all
  fall out of the same lookup. A second table gives the multiplier
  (10 for a digit, 3 for a letter: a letter expands to two digits,
  ×100, and 100 ≡ 3 mod 97).
- The checksum is carried in the rearranged order without moving
  anything: the body (characters from the 5th on) is accumulated as it
  is scanned, and the head (country + check digits, six expanded
  digits) is folded in at the end with 10^6 mod 97 = 27. The running
  value is reduced mod 97 whenever it passes 10^7, keeping it in
  small-integer range.
- A line that is already decided (bad leading letters, a letter in the
  check digits, a bad character, or a 31st body character) is skipped
  to its LF instead of being scanned to the end.
- Answers are written as bytes into one preallocated buffer (grown by
  doubling only if a test of mostly empty lines needs it) and written
  with a single write.

No country list or country length is checked: `XX` can be VALID, and
check digits `00`, `01` and `99` pass when the number is 1 mod 97.
Length must be 15–34 and match `/^[A-Z]{2}\d{2}[A-Z0-9]+$/` after
spaces are removed and the rest upper-cased.

## Sample

Input:

```text
GB82 WEST 1234 5698 7654 32
DE89 3704 0044 0532 0130 01
12345
```

Output:

```text
GB VALID
DE INVALID
XX INVALID
```

<sub>Entered on [make.fun](https://make.fun/?ref=hc1jzcsx&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
