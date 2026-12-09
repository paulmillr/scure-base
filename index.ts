/*! scure-base - MIT License (c) 2022 Paul Miller (paulmillr.com) */

/** Transforms values between two representations. */
export interface Coder<F, T> {
  /**
   * Converts a value from the input representation to the output representation.
   * @param from - Value in the source representation.
   * @returns Converted value.
   */
  encode(from: F): T;
  /**
   * Converts a value from the output representation back to the input representation.
   * @param to - Value in the target representation.
   * @returns Converted value.
   */
  decode(to: T): F;
}

/** Coder that works with byte arrays and strings. */
export interface BytesCoder extends Coder<Uint8Array, string> {
  /**
   * Encodes bytes into a string representation.
   * @param data - Bytes to encode.
   * @returns Encoded string.
   */
  encode: (data: Uint8Array) => string;
  /**
   * Decodes a string representation into raw bytes.
   * @param str - Encoded string.
   * @returns Decoded bytes.
   */
  decode: (str: string) => Uint8Array<ArrayBuffer>;
}

/**
 * Bytes API type helpers for old + new TypeScript.
 *
 * TS 5.6 has `Uint8Array`, while TS 5.9+ made it generic `Uint8Array<ArrayBuffer>`.
 * We can't use specific return type, because TS 5.6 will error.
 * We can't use generic return type, because most TS 5.9 software will expect specific type.
 *
 * Maps typed-array input leaves to broad forms.
 * These are compatibility adapters, not ownership guarantees.
 *
 * - `TArg` keeps byte inputs broad.
 * - `TRet` marks byte outputs for TS 5.6 and TS 5.9+ compatibility.
 */
export type TypedArg<T> = T extends BigInt64Array
  ? BigInt64Array
  : T extends BigUint64Array
    ? BigUint64Array
    : T extends Float32Array
      ? Float32Array
      : T extends Float64Array
        ? Float64Array
        : T extends Int16Array
          ? Int16Array
          : T extends Int32Array
            ? Int32Array
            : T extends Int8Array
              ? Int8Array
              : T extends Uint16Array
                ? Uint16Array
                : T extends Uint32Array
                  ? Uint32Array
                  : T extends Uint8ClampedArray
                    ? Uint8ClampedArray
                    : T extends Uint8Array
                      ? Uint8Array
                      : never;
/** Maps typed-array output leaves to narrow TS-compatible forms. */
export type TypedRet<T> = T extends BigInt64Array
  ? ReturnType<typeof BigInt64Array.of>
  : T extends BigUint64Array
    ? ReturnType<typeof BigUint64Array.of>
    : T extends Float32Array
      ? ReturnType<typeof Float32Array.of>
      : T extends Float64Array
        ? ReturnType<typeof Float64Array.of>
        : T extends Int16Array
          ? ReturnType<typeof Int16Array.of>
          : T extends Int32Array
            ? ReturnType<typeof Int32Array.of>
            : T extends Int8Array
              ? ReturnType<typeof Int8Array.of>
              : T extends Uint16Array
                ? ReturnType<typeof Uint16Array.of>
                : T extends Uint32Array
                  ? ReturnType<typeof Uint32Array.of>
                  : T extends Uint8ClampedArray
                    ? ReturnType<typeof Uint8ClampedArray.of>
                    : T extends Uint8Array
                      ? ReturnType<typeof Uint8Array.of>
                      : never;
/** Recursively adapts byte-carrying API input types. See {@link TypedArg}. */
export type TArg<T> =
  | T
  | ([TypedArg<T>] extends [never]
      ? T extends (...args: infer A) => infer R
        ? ((...args: { [K in keyof A]: TRet<A[K]> }) => TArg<R>) & {
            [K in keyof T]: T[K] extends (...args: any) => any ? T[K] : TArg<T[K]>;
          }
        : T extends [infer A, ...infer R]
          ? [TArg<A>, ...{ [K in keyof R]: TArg<R[K]> }]
          : T extends readonly [infer A, ...infer R]
            ? readonly [TArg<A>, ...{ [K in keyof R]: TArg<R[K]> }]
            : T extends (infer A)[]
              ? TArg<A>[]
              : T extends readonly (infer A)[]
                ? readonly TArg<A>[]
                : T extends Promise<infer A>
                  ? Promise<TArg<A>>
                  : T extends object
                    ? { [K in keyof T]: TArg<T[K]> }
                    : T
      : TypedArg<T>);
/** Recursively adapts byte-carrying API output types. See {@link TypedArg}. */
export type TRet<T> = T extends unknown
  ? T &
      ([TypedRet<T>] extends [never]
        ? T extends (...args: infer A) => infer R
          ? ((...args: { [K in keyof A]: TArg<A[K]> }) => TRet<R>) & {
              [K in keyof T]: T[K] extends (...args: any) => any ? T[K] : TRet<T[K]>;
            }
          : T extends [infer A, ...infer R]
            ? [TRet<A>, ...{ [K in keyof R]: TRet<R[K]> }]
            : T extends readonly [infer A, ...infer R]
              ? readonly [TRet<A>, ...{ [K in keyof R]: TRet<R[K]> }]
              : T extends (infer A)[]
                ? TRet<A>[]
                : T extends readonly (infer A)[]
                  ? readonly TRet<A>[]
                  : T extends Promise<infer A>
                    ? Promise<TRet<A>>
                    : T extends object
                      ? { [K in keyof T]: TRet<T[K]> }
                      : T
        : TypedRet<T>)
  : never;

// Freeze the result of a thunk. `/* @__PURE__ */ freeze(() => expr)` keeps the whole
// initializer tree-shakable: the annotated call's only argument is a function literal,
// so bundlers drop everything (inner chain()/alphabet() calls included) when unused.
const freeze = <T>(fn: () => T): Readonly<T> => Object.freeze(fn());

function isBytes(a: unknown): a is Uint8Array {
  // Plain `instanceof Uint8Array` is too strict for some Buffer / proxy / cross-realm cases. The
  // fallback still requires a real ArrayBuffer view, so plain JSON-deserialized
  // `{ constructor: ... }` spoofing is rejected. `BYTES_PER_ELEMENT === 1` keeps the
  // fallback on byte-oriented views.
  return (
    a instanceof Uint8Array ||
    (ArrayBuffer.isView(a) &&
      a.constructor.name === 'Uint8Array' &&
      'BYTES_PER_ELEMENT' in a &&
      a.BYTES_PER_ELEMENT === 1)
  );
}
/** Asserts something is Uint8Array. */
function abytes(b: Uint8Array | undefined): void {
  if (!isBytes(b)) throw new TypeError('Uint8Array expected');
}

function afn(input: Function): input is Function {
  if (typeof input !== 'function') throw new TypeError('function expected');
  return true;
}

function astr(label: string, input: unknown): input is string {
  if (typeof input !== 'string') throw new TypeError(`${label}: string expected`);
  return true;
}

function anumber(n: number, title = 'number'): void {
  if (typeof n !== 'number') throw new TypeError(`${title}: expected number, got ${typeof n}`);
  if (!Number.isSafeInteger(n)) throw new RangeError(`${title}: expected safe integer, got ${n}`);
}

// Fast-path links
// ---------------
// Links exchange Uint8Array buffers of digit values / char codes instead of number[] /
// string[] of single-char strings, avoiding per-symbol heap allocations. Only usable for
// single-char ASCII alphabets of <= 128 symbols with bits in (0..8]. The generic "Slow"
// originals (multi-char alphabets, digits above 255, bits up to 32) live in test/slow.ts
// as the differential-testing reference.
// Validation must stay in sync with the Slow versions: same canonical-padding
// strictness on decode, same rejection of unknown letters.

declare const TextEncoder: any;
declare const TextDecoder: any;

// UTF-8 TextDecoder builds a string from ASCII codes 2x faster than `TextDecoder('latin1')`
// (4x on freshly allocated, our exact case).
// All codes here are < 128 (range is validated elsewhere): UTF-8 agrees with ASCII byte-for-byte.
// UTF-8 needs no ICU, so the probe only guards runtimes without TextDecoder at all (Hermes).
const asciiDecoder: { decode: (codes: Uint8Array) => string } | undefined = /* @__PURE__ */ (() => {
  try {
    const decoder = new TextDecoder();
    // Self-check on the domain we use (codes < 128): reject broken polyfills at
    // probe time instead of producing corrupted codec output later.
    return decoder.decode(Uint8Array.of(0x41, 0x30, 0x2b, 0x7f)) === 'A0+\x7f'
      ? decoder
      : undefined;
  } catch (e) {
    return undefined;
  }
})();

const B2S_CHUNK = 8192; // char codes per String.fromCharCode call, avoids arg-count limits
function charcodesToString(codes: Uint8Array): string {
  const len = codes.length;
  // Measured crossover on freshly allocated Uint8Arrays: V8 keeps <= 64-byte typed arrays
  // on-heap, where String.fromCharCode beats TextDecoder's C++ boundary copy by 1.8x-7x.
  if (asciiDecoder !== undefined && len > 64) return asciiDecoder.decode(codes);
  if (len <= B2S_CHUNK) return String.fromCharCode.apply(null, codes as unknown as number[]);
  let res = '';
  for (let i = 0; i < len; i += B2S_CHUNK)
    res += String.fromCharCode.apply(null, codes.subarray(i, i + B2S_CHUNK) as unknown as number[]);
  return res;
}

// Build ASCII encode (digit -> charCode) and decode (charCode -> digit, 0x80 = invalid)
// tables. Using 0x80 as the invalid sentinel lets decode loops mask indices with `& 0x7f`
// (eliminating bounds checks) and accumulate `(c | d)` into a single error bitmask (`>> 7`).
function buildTables(
  letters: string,
  aliases?: string,
  foldCase = false
): { enc: Uint8Array; dec: Uint8Array } {
  const len = letters.length;
  if (len > 128) throw new Error('alphabet: invalid');
  const enc = new Uint8Array(len);
  const dec = new Uint8Array(128).fill(0x80);
  for (let i = 0; i < len; i++) {
    const code = letters.charCodeAt(i);
    if (code > 127) throw new Error('alphabet: invalid');
    enc[i] = code;
    dec[code] = i;
    const lc = code | 32;
    if (foldCase && lc >= 97 && lc <= 122) dec[code ^ 32] = i;
  }
  if (aliases !== undefined) {
    for (let i = 0; i < aliases.length; i += 2) {
      const code = aliases.charCodeAt(i);
      const target = dec[aliases.charCodeAt(i + 1)]!;
      dec[code] = target;
      if (foldCase) dec[code | 32] = target;
    }
  }
  return { enc, dec };
}

function throwUnknownLetter(
  str: string,
  start: number,
  end: number,
  dec: Uint8Array,
  letters: string,
  nonAsciiErr?: string
): void {
  for (let i = start; i < end; i++) {
    const c = str.charCodeAt(i);
    if (c > 127 && nonAsciiErr !== undefined) throw new Error(nonAsciiErr);
    if (c > 127 || dec[c] === 0x80)
      throw new Error(`Unknown letter "${str[i]}". Allowed: ${letters}`);
  }
}

const idArr = (n: number) => new Uint8Array(n).map((_, i) => i);

function encodeRadix2(
  bytes: Uint8Array,
  bits: number,
  pad: boolean,
  enc: Uint8Array
): Uint8Array<ArrayBuffer> {
  abytes(bytes);
  const len = bytes.length;
  const mask = (1 << bits) - 1;
  const outLen = pad
    ? Math.ceil(len / (bits === 5 ? 5 : 3)) * (bits === 5 ? 8 : 4)
    : Math.ceil((len * 8) / bits);
  const out = new Uint8Array(outLen);
  let i = 0;
  let j = 0;
  if (bits === 6) {
    for (; i + 2 < len; i += 3) {
      const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
      out[j++] = enc[n >> 18]!;
      out[j++] = enc[(n >> 12) & 63]!;
      out[j++] = enc[(n >> 6) & 63]!;
      out[j++] = enc[n & 63]!;
    }
  } else if (bits === 5) {
    for (; i + 4 < len; i += 5) {
      const b2 = bytes[i + 2]!;
      const hi = (bytes[i]! << 12) | (bytes[i + 1]! << 4) | (b2 >> 4);
      const lo = ((b2 & 15) << 16) | (bytes[i + 3]! << 8) | bytes[i + 4]!;
      out[j++] = enc[hi >> 15]!;
      out[j++] = enc[(hi >> 10) & 31]!;
      out[j++] = enc[(hi >> 5) & 31]!;
      out[j++] = enc[hi & 31]!;
      out[j++] = enc[lo >> 15]!;
      out[j++] = enc[(lo >> 10) & 31]!;
      out[j++] = enc[(lo >> 5) & 31]!;
      out[j++] = enc[lo & 31]!;
    }
  }
  let carry = 0;
  let pos = 0;
  for (; i < len; i++) {
    carry = (carry << 8) | bytes[i]!;
    pos += 8;
    for (; pos >= bits; pos -= bits) out[j++] = enc[(carry >> (pos - bits)) & mask]!;
  }
  if (pos > 0) out[j++] = enc[(carry << (bits - pos)) & mask]!;
  if (pad) while (j < outLen) out[j++] = 0x3d;
  return out;
}

function checkPad(carry: number, pos: number, bits: number): void {
  carry = (carry << (8 - pos)) & 0xff;
  if (pos >= bits) throw new Error('Excess padding');
  if (carry > 0) throw new Error(`Non-zero padding: ${carry}`);
}

function decodeRadix2(
  digits: ArrayLike<number>,
  bits: number,
  checkWord = false
): Uint8Array<ArrayBuffer> {
  const len = digits.length;
  const res = new Uint8Array(Math.floor((len * bits) / 8));
  let carry = 0;
  let pos = 0;
  let j = 0;
  for (let i = 0; i < len; i++) {
    const w = digits[i]!;
    if (checkWord && ((w | 0) !== w || (w & ~31) !== 0))
      throwInvalidWord(w, 'radix2.decode', 'convertRadix2: invalid word=');
    carry = (carry << bits) | w;
    pos += bits;
    for (; pos >= 8; pos -= 8) res[j++] = (carry >> (pos - 8)) & 0xff;
  }
  checkPad(carry, pos, bits);
  return res;
}

// Byte <-> digit link: encode accepts any bytes, decode always allocates fresh bytes.
interface RadixCoder extends Coder<Uint8Array, Uint8Array> {
  decode(digits: Uint8Array): Uint8Array<ArrayBuffer>;
}

/**
 * Linear 8 <-> bits regrouping (radix2Slow semantics), with Uint8Array digits and
 * preallocated output.
 */
function radix2(bits: number): RadixCoder {
  anumber(bits);
  if (bits <= 0 || bits > 8) throw new RangeError('radix2: bits should be in (0..8]');
  const id = idArr(1 << bits);
  return {
    encode: (bytes: Uint8Array) => encodeRadix2(bytes, bits, false, id),
    decode: (digits: Uint8Array) => decodeRadix2(digits, bits),
  };
}

/**
 * Digit <-> letter mapping fused with string join (chain(alphabetSlow(letters), join(''))
 * semantics), via char-code lookup tables.
 */
function alphabet(letters: string): Coder<Uint8Array, string> {
  const { enc: encTable, dec: decTable } = buildTables(letters);
  return {
    encode: (digits: Uint8Array): string => {
      const codes = new Uint8Array(digits.length);
      for (let i = 0; i < digits.length; i++) {
        const d = digits[i]!;
        const code = encTable[d];
        if (code === undefined) throw new Error(`alphabet.encode: invalid digit ${d}`);
        codes[i] = code;
      }
      return charcodesToString(codes);
    },
    decode: (input: string): Uint8Array<ArrayBuffer> => {
      astr('decode', input);
      const slen = input.length;
      const digits = new Uint8Array(slen);
      for (let i = 0; i < slen; i++) {
        const code = input.charCodeAt(i);
        const digit = code < 128 ? decTable[code]! : 0x80;
        if (digit === 0x80) throwUnknownLetter(input, i, slen, decTable, letters);
        digits[i] = digit;
      }
      return digits;
    },
  };
}

type ArgumentTypes<F extends Function> = F extends (...args: infer A) => any ? A : never;
type BytesFn = (data: Uint8Array) => Uint8Array;
// Public hash callback: accepts hashes typed over either broad or ArrayBuffer-backed byte arrays.
type HashFn = (data: Uint8Array<ArrayBuffer>) => Uint8Array;
function unsafeWrapper<T extends (...args: any) => any>(fn: T) {
  afn(fn);
  return function (...args: ArgumentTypes<T>): ReturnType<T> | void {
    // Only for *Unsafe APIs that intentionally collapse validation failures to `undefined`.
    // Do not wrap code that needs to preserve exception details.
    try {
      return fn.apply(null, args);
    } catch (e) {}
  };
}

function checksum(len: number, fn: BytesFn): RadixCoder {
  anumber(len);
  // Reject degenerate zero-byte checksums up front so callers don't accidentally
  // build a no-op checksum stage.
  if (len <= 0) throw new RangeError(`checksum length must be positive: ${len}`);
  afn(fn);
  const _fn = fn as BytesFn;
  // Uses the first `len` bytes of fn(data) in both directions.
  // Current call sites rely on `len > 0` and checksum functions that return at least that many bytes.
  return {
    encode(data: Uint8Array) {
      abytes(data);
      const sum = _fn(data).slice(0, len);
      const res = new Uint8Array(data.length + len);
      res.set(data);
      res.set(sum, data.length);
      return res;
    },
    decode(data: Uint8Array) {
      abytes(data);
      const payload = data.slice(0, -len);
      const oldChecksum = data.slice(-len);
      const newChecksum = _fn(payload).slice(0, len);
      for (let i = 0; i < len; i++)
        if (newChecksum[i] !== oldChecksum[i]) throw new Error('Invalid checksum');
      return payload;
    },
  };
}

// RFC 4648 aka RFC 3548
// ---------------------

// Fused power-of-two (base16/base32/base64) codec: single pass bytes <-> ASCII chars,
// no intermediate digit buffers or SlicedString overhead on decode.
function genRadix2(
  bits: 4 | 5 | 6,
  letters: string,
  pad: boolean,
  aliases?: string,
  foldCase = false,
  nonAsciiErr?: string
): BytesCoder {
  const { enc, dec } = buildTables(letters, aliases, foldCase);
  const b2 = bits * 2;
  const b3 = bits * 3;
  const b4 = bits * 4;
  return {
    encode: (bytes: Uint8Array): string => charcodesToString(encodeRadix2(bytes, bits, pad, enc)),
    decode(str: string): Uint8Array<ArrayBuffer> {
      astr('decode', str);
      let end = str.length;
      if (pad) {
        if ((end * bits) & 7) throw new Error('padding: invalid length');
        for (; end > 0 && str.charCodeAt(end - 1) === 0x3d; end--) {
          if (((end - 1) * bits) % 8 === 0) throw new Error('padding: excess padding');
        }
      }
      const res = new Uint8Array(Math.floor((end * bits) / 8));
      let carry = 0;
      let pos = 0;
      let i = 0;
      let j = 0;
      let bad = 0;
      // 4 chars at a time: residual <= 7 + 4*bits <= 27 (bits=5) or 0+24 (bits=6) fits in int32.
      for (; i + 3 < end; i += 4) {
        const c0 = str.charCodeAt(i);
        const c1 = str.charCodeAt(i + 1);
        const c2 = str.charCodeAt(i + 2);
        const c3 = str.charCodeAt(i + 3);
        const d0 = dec[c0 & 0x7f]!;
        const d1 = dec[c1 & 0x7f]!;
        const d2 = dec[c2 & 0x7f]!;
        const d3 = dec[c3 & 0x7f]!;
        bad |= c0 | c1 | c2 | c3 | d0 | d1 | d2 | d3;
        carry = (carry << b4) | (d0 << b3) | (d1 << b2) | (d2 << bits) | d3;
        pos += b4;
        for (; pos >= 8; pos -= 8) res[j++] = (carry >> (pos - 8)) & 0xff;
      }
      for (; i < end; i++) {
        const c = str.charCodeAt(i);
        const d = dec[c & 0x7f]!;
        bad |= c | d;
        carry = ((carry << bits) | d) & 0xffff;
        pos += bits;
        if (pos >= 8) {
          pos -= 8;
          res[j++] = (carry >> pos) & 0xff;
        }
      }
      if (bad >> 7) throwUnknownLetter(str, 0, end, dec, letters, nonAsciiErr);
      checkPad(carry, pos, bits);
      return res;
    },
  };
}

/**
 * base16 encoding from RFC 4648.
 * This codec uses RFC 4648 Table 5's uppercase alphabet directly.
 * RFC 4648 §8 calls base16 "case-insensitive hex encoding", but we intentionally do not case-fold decode input here.
 * Use `hex` for case-insensitive hex decoding.
 * @example
 * ```js
 * base16.encode(Uint8Array.from([0x12, 0xab]));
 * // => '12AB'
 * ```
 */
export const base16: BytesCoder = /* @__PURE__ */ freeze(() =>
  genRadix2(4, '0123456789ABCDEF', false)
);

const B32_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B32_HEX = '0123456789ABCDEFGHIJKLMNOPQRSTUV';

/**
 * base32 encoding from RFC 4648. Has padding.
 * RFC 4648 §6 Table 3 uses uppercase letters, and RFC 4648 §3.4 allows applications to choose
 * upper- or lowercase alphabets. We keep the published uppercase table and do not case-fold decode input.
 * Use `base32nopad` for unpadded version.
 * Also check out `base32hex`, `base32hexnopad`, `base32crockford`.
 * @example
 * ```js
 * base32.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'CKVQ===='
 * base32.decode('CKVQ====');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base32: BytesCoder = /* @__PURE__ */ freeze(() => genRadix2(5, B32_STD, true));

/**
 * base32 encoding from RFC 4648. No padding.
 * This variant inherits RFC 4648 base32's uppercase table and intentionally does not case-fold decode input.
 * Use `base32` for padded version.
 * Also check out `base32hex`, `base32hexnopad`, `base32crockford`.
 * @example
 * ```js
 * base32nopad.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'CKVQ'
 * base32nopad.decode('CKVQ');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base32nopad: BytesCoder = /* @__PURE__ */ freeze(() => genRadix2(5, B32_STD, false));
/**
 * base32 encoding from RFC 4648. Padded. Compared to ordinary `base32`, slightly different alphabet.
 * RFC 4648 §7 Table 4 uses uppercase letters, and we intentionally keep that table without case-folding decode input.
 * Use `base32hexnopad` for unpadded version.
 * @example
 * ```js
 * base32hex.encode(Uint8Array.from([0x12, 0xab]));
 * // => '2ALG===='
 * base32hex.decode('2ALG====');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base32hex: BytesCoder = /* @__PURE__ */ freeze(() => genRadix2(5, B32_HEX, true));

/**
 * base32 encoding from RFC 4648. No padding. Compared to ordinary `base32`, slightly different alphabet.
 * This variant inherits RFC 4648 base32hex's uppercase table and intentionally does not case-fold decode input.
 * Use `base32hex` for padded version.
 * @example
 * ```js
 * base32hexnopad.encode(Uint8Array.from([0x12, 0xab]));
 * // => '2ALG'
 * base32hexnopad.decode('2ALG');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base32hexnopad: BytesCoder = /* @__PURE__ */ freeze(() =>
  genRadix2(5, B32_HEX, false)
);
/**
 * base32 encoding from RFC 4648. Doug Crockford's version.
 * See {@link https://www.crockford.com/base32.html | Douglas Crockford's Base32}.
 * @example
 * ```js
 * base32crockford.encode(Uint8Array.from([0x12, 0xab]));
 * // => '2ANG'
 * base32crockford.decode('2ANG');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base32crockford: BytesCoder = /* @__PURE__ */ freeze(() =>
  genRadix2(
    5,
    '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
    false,
    'O0I1L1',
    true,
    'base32crockford.decode: ASCII expected'
  )
);

// Built-in base64 conversion https://caniuse.com/mdn-javascript_builtins_uint8array_frombase64
// Require both directions + subarray offset self-check (guards buggy experimental V8 --js-base-64).
// prettier-ignore
const hasBase64Builtin: boolean = /* @__PURE__ */ (() => {
  const s: any = Uint8Array.of(1, 2).subarray(1);
  return typeof s.toBase64 === 'function' && typeof (Uint8Array as any).fromBase64 === 'function' && s.toBase64() === 'Ag==';
})();

// Native `Uint8Array.fromBase64()` accepts ASCII whitespace (U+0009/000A/000C/000D/0020).
// Reject them first so the native path still follows RFC 4648 §3.3; nopad also rejects '='.
const ASCII_WHITESPACE = /[\t\n\f\r ]/;

function wrapBase64Native(fallback: BytesCoder, isUrl: boolean, pad: boolean): BytesCoder {
  if (!hasBase64Builtin) return fallback;
  const alphabet = isUrl ? 'base64url' : 'base64';
  // Pass undefined for default padded base64 so V8 skips options-bag property lookups (~55ns).
  const encOpts = isUrl || !pad ? { alphabet, omitPadding: !pad } : undefined;
  const decOpts = { alphabet, lastChunkHandling: pad ? 'strict' : 'loose' };
  return {
    encode: (b) => (abytes(b), (b as any).toBase64(encOpts)),
    decode(s) {
      astr('base64', s);
      // Pure-JS fused decode beats C++ fromBase64 options-bag + regex overhead on short strings.
      if (s.length < 128) return fallback.decode(s);
      if (ASCII_WHITESPACE.test(s) || (!pad && s.includes('='))) throw new Error('invalid base64');
      if (!pad && s.length & 3) fallback.decode(s.slice(-(s.length & 3)));
      return (Uint8Array as any).fromBase64(s, decOpts);
    },
  };
}

const B64_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** base64 from RFC 4648. Padded. Pure JS version */
const base64Fallback: BytesCoder = /* @__PURE__ */ freeze(() => genRadix2(6, B64_STD, true));

/** base64url from RFC 4648. Padded. Pure JS version */
const base64urlFallback: BytesCoder = /* @__PURE__ */ freeze(() => genRadix2(6, B64_URL, true));

/**
 * base64 from RFC 4648. Padded.
 * Alternative variants: `base64nopad`, `base64url`, `base64urlnopad`.
 * Utilizes native `Uint8Array.fromBase64` builtin, otherwise falls back to `base64fallback` when it's unavailable.
 * @example
 * ```js
 * base64.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'Eqs='
 * base64.decode('Eqs=');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base64: BytesCoder = /* @__PURE__ */ freeze(() =>
  wrapBase64Native(base64Fallback, false, true)
);
/**
 * base64 from RFC 4648. No padding.
 * Use `base64` for padded version.
 * @example
 * ```js
 * base64nopad.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'Eqs'
 * base64nopad.decode('Eqs');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base64nopad: BytesCoder = /* @__PURE__ */ freeze(() =>
  wrapBase64Native(genRadix2(6, B64_STD, false), false, false)
);

/**
 * base64 from RFC 4648, using URL-safe alphabet. Padded.
 * Use `base64urlnopad` for unpadded version.
 * Falls back to built-in function, when available.
 * @example
 * ```js
 * base64url.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'Eqs='
 * base64url.decode('Eqs=');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base64url: BytesCoder = /* @__PURE__ */ freeze(() =>
  wrapBase64Native(base64urlFallback, true, true)
);

/**
 * base64 from RFC 4648, using URL-safe alphabet. No padding.
 * Use `base64url` for padded version.
 * @example
 * ```js
 * base64urlnopad.encode(Uint8Array.from([0x12, 0xab]));
 * // => 'Eqs'
 * base64urlnopad.decode('Eqs');
 * // => Uint8Array.from([0x12, 0xab])
 * ```
 */
export const base64urlnopad: BytesCoder = /* @__PURE__ */ freeze(() =>
  wrapBase64Native(genRadix2(6, B64_URL, false), true, false)
);

// baseN radix code (base58, base36)
// ---------------------------------
// Base conversion 256 <-> BASE done on 24-bit Int32Array limbs (V8 SMI range) and 4-digit
// groups (BASE**4), using round-up float64 reciprocal `(1 + 3e-16) / GROUP` so `(cur * inv) | 0`
// replaces float64 division with zero correction branch (exhaustively verified over [0, 2**24)):
// - encode: cur < BASE**4 * 2**24 < 2**48 < 2**53
// - decode: cur < 2**24 * BASE**4 + BASE**4 < 2**48 < 2**53; divide by 2**24 is exact
// Still O(n^2) overall like any positional-base conversion — see the base58 DoS note.
const B58_ABC = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const RADIX_BASE_N_MAX_LENGTH = 65536;
const BASE_N_MAX_BYTES = 2048;
const BASE_N_MAX_CHARS = 4096;

function baseNEncode(bytes: Uint8Array, BASE: number, enc: Uint8Array): Uint8Array<ArrayBuffer> {
  const blen = bytes.length;
  if (blen === 0) return new Uint8Array(0);
  let zeros = 0;
  while (zeros < blen - 1 && bytes[zeros] === 0) zeros++;
  const sigBytes = blen - zeros;
  const nlimbs = ((sigBytes + 2) / 3) | 0;
  const limbs = new Int32Array(nlimbs);
  for (let i = zeros, b = sigBytes % 3 || 3, l = 0; i < blen; b = 3) {
    let v = 0;
    for (let e = i + b; i < e; i++) v = (v << 8) | bytes[i]!;
    limbs[l++] = v;
  }
  const b2 = BASE * BASE;
  const GROUP = b2 * b2;
  const invGroup = (1 + 3e-16) / GROUP;
  const groups: number[] = [];
  let pos = 0;
  while (pos < nlimbs) {
    let carry = 0;
    for (let k = pos; k < nlimbs; k++) {
      const cur = carry * 16777216 + limbs[k]!;
      const q = (cur * invGroup) | 0;
      carry = cur - q * GROUP;
      limbs[k] = q;
    }
    groups.push(carry);
    while (pos < nlimbs && limbs[pos] === 0) pos++;
  }
  const top = groups.length - 1;
  let sig = top * 4 + 1;
  for (let v = groups[top]!; v >= BASE; v = (v / BASE) | 0) sig++;
  const res = new Uint8Array(zeros + sig);
  if (zeros > 0) res.fill(enc[0]!, 0, zeros);
  let j = res.length - 1;
  for (let g = 0; g <= top; g++) {
    let v = groups[g]!;
    for (let k = g < top ? 4 : j - zeros + 1; k > 0; k--) {
      const q = (v / BASE) | 0;
      res[j--] = enc[v - q * BASE]!;
      v = q;
    }
  }
  return res;
}

function baseNDecode(
  str: string,
  BASE: number,
  dec: Uint8Array,
  z0: number,
  abc: string
): Uint8Array<ArrayBuffer> {
  const slen = str.length;
  if (slen === 0) return new Uint8Array(0);
  let zeros = 0;
  while (zeros < slen - 1 && str.charCodeAt(zeros) === z0) zeros++;
  const sigChars = slen - zeros;
  const limbs = new Int32Array((((sigChars * 6) / 24) | 0) + 2);
  let used = 0;
  let bad = 0;
  for (let i = zeros, group = sigChars & 3 || 4; i < slen; group = 4) {
    let gval = 0;
    let factor = 1;
    for (const end = i + group; i < end; i++) {
      const c = str.charCodeAt(i);
      const d = dec[c & 0x7f]!;
      bad |= c | d;
      gval = gval * BASE + d;
      factor *= BASE;
    }
    let carry = gval;
    for (let k = 0; k < used; k++) {
      const cur = limbs[k]! * factor + carry;
      carry = Math.floor(cur / 16777216);
      limbs[k] = cur - carry * 16777216;
    }
    if (carry > 0) limbs[used++] = carry;
  }
  if (bad >> 7) throwUnknownLetter(str, zeros, slen, dec, abc);
  const top = used > 0 ? limbs[used - 1]! : 0;
  const valueBytes = used === 0 ? 1 : (used - 1) * 3 + (top >= 65536 ? 3 : top >= 256 ? 2 : 1);
  const res = new Uint8Array(zeros + valueBytes);
  let j = res.length - 1;
  for (let k = 0; k < used; k++) {
    const limb = limbs[k]!;
    res[j--] = limb & 0xff;
    if (j >= zeros) res[j--] = (limb >> 8) & 0xff;
    if (j >= zeros) res[j--] = limb >> 16;
  }
  return res;
}

const B58_T = /* @__PURE__ */ buildTables(B58_ABC);
const radix58: RadixCoder = /* @__PURE__ */ freeze(() => {
  const id = idArr(58);
  return {
    encode: (bytes: Uint8Array) => {
      abytes(bytes);
      if (bytes.length >= RADIX_BASE_N_MAX_LENGTH) throw new Error('invalid length');
      return baseNEncode(bytes, 58, id);
    },
    decode: (digits: Uint8Array) => {
      abytes(digits);
      const dlen = digits.length;
      if (dlen >= RADIX_BASE_N_MAX_LENGTH) throw new Error('invalid length');
      let s = '';
      for (let i = 0; i < dlen; i++) {
        const d = digits[i]!;
        if (d >= 58) throw new Error(`invalid integer: ${d}`);
        s += B58_ABC[d]!;
      }
      return baseNDecode(s, 58, B58_T.dec, 0x31, B58_ABC);
    },
  };
});

const genBaseN = (BASE: number, abc: string): BytesCoder => {
  const { enc, dec } = abc === B58_ABC ? B58_T : buildTables(abc);
  const z0 = enc[0]!;
  return {
    encode(bytes: Uint8Array): string {
      abytes(bytes);
      if (bytes.length > BASE_N_MAX_BYTES) throw new Error('invalid length');
      return charcodesToString(baseNEncode(bytes, BASE, enc));
    },
    decode(str: string): Uint8Array<ArrayBuffer> {
      astr('baseN.decode', str);
      if (str.length > BASE_N_MAX_CHARS) throw new Error('invalid length');
      return baseNDecode(str, BASE, dec, z0, abc);
    },
  };
};

/**
 * base36: lowercase alphanumeric, big-endian positional (multibase `k` payload,
 * used by e.g. IPNS/CID addresses). Leading zero bytes map to leading `0` digits.
 * Quadratic (O(n^2)) - so, can't be used on large inputs.
 * @example
 * ```js
 * const text = base36.encode(Uint8Array.from([0, 1, 2]));
 * base36.decode(text);
 * // => Uint8Array.from([0, 1, 2])
 * ```
 */
export const base36: BytesCoder = /* @__PURE__ */ freeze(() =>
  genBaseN(36, '0123456789abcdefghijklmnopqrstuvwxyz')
);

const genBase58 = (abc: string) => genBaseN(58, abc);

/**
 * base58: base64 without ambigous characters +, /, 0, O, I, l.
 * Quadratic (O(n^2)) - so, can't be used on large inputs.
 * @example
 * ```js
 * const text = base58.encode(Uint8Array.from([0, 1, 2]));
 * base58.decode(text);
 * // => Uint8Array.from([0, 1, 2])
 * ```
 */
export const base58: BytesCoder = /* @__PURE__ */ freeze(() => genBase58(B58_ABC));
/**
 * base58: flickr version. Check out `base58`.
 * @example
 * Round-trip bytes with the Flickr alphabet.
 * ```ts
 * const text = base58flickr.encode(Uint8Array.from([0, 1, 2]));
 * base58flickr.decode(text);
 * ```
 */
export const base58flickr: BytesCoder = /* @__PURE__ */ freeze(() =>
  genBase58('123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ')
);
/**
 * base58: XRP version. Check out `base58`.
 * @example
 * Round-trip bytes with the XRP alphabet.
 * ```ts
 * const text = base58xrp.encode(Uint8Array.from([0, 1, 2]));
 * base58xrp.decode(text);
 * ```
 */
export const base58xrp: BytesCoder = /* @__PURE__ */ freeze(() =>
  genBase58('rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz')
);

// Data len (index) -> encoded block len.
// Monero pads each 1..8-byte block to this fixed base58 width so decode can recover the tail length.
const XMR_BLOCK_LEN = [0, 2, 3, 5, 6, 7, 9, 10, 11];

/**
 * base58: XMR version. Check out `base58`.
 * Done in 8-byte blocks (which equals 11 chars in decoding). Last (non-full) block padded with '1' to size in XMR_BLOCK_LEN.
 * Block encoding significantly reduces quadratic complexity of base58.
 * @example
 * Round-trip bytes with the Monero block codec.
 * ```ts
 * const text = base58xmr.encode(Uint8Array.from([0, 1, 2]));
 * base58xmr.decode(text);
 * ```
 */
export const base58xmr: BytesCoder = /* @__PURE__ */ freeze(() => ({
  encode(data: Uint8Array) {
    abytes(data);
    const len = data.length;
    const out = new Uint8Array((len >> 3) * 11 + XMR_BLOCK_LEN[len & 7]!);
    out.fill(0x31);
    for (let i = 0, j = 0; i < len; i += 8) {
      const sub = data.subarray(i, i + 8);
      const chars = XMR_BLOCK_LEN[sub.length]!;
      const block = baseNEncode(sub, 58, B58_T.enc);
      out.set(block, j + chars - block.length);
      j += chars;
    }
    return charcodesToString(out);
  },
  decode(str: string) {
    astr('base58xmr.decode', str);
    const strLen = str.length;
    const tailChars = strLen % 11;
    const tailBytes = tailChars === 0 ? 0 : XMR_BLOCK_LEN.indexOf(tailChars);
    if (tailBytes === -1) throw new Error(`base58xmr: invalid block length ${tailChars}`);
    const res = new Uint8Array(Math.floor(strLen / 11) * 8 + tailBytes);
    for (let i = 0, w = 0; i < strLen; i += 11) {
      const slice = str.slice(i, i + 11);
      const blockLen = slice.length === 11 ? 8 : tailBytes;
      const block = base58.decode(slice);
      const diff = block.length - blockLen;
      for (let j = 0; j < diff; j++) {
        if (block[j] !== 0) throw new Error('base58xmr: wrong padding');
      }
      for (let j = diff; j < block.length; j++) res[w++] = block[j]!;
    }
    return res;
  },
}));

/**
 * Method, which creates base58check encoder.
 * Requires function, calculating sha256.
 * Callers must include any version bytes in `data`; this helper only applies the
 * 4-byte double-SHA256 checksum used by Bitcoin Base58Check.
 * @param sha256 - Function used to calculate the checksum hash.
 * @returns base58check codec using 4 checksum bytes.
 * @throws On wrong argument types. {@link TypeError}
 * @example
 * Create a base58check codec from a SHA-256 implementation.
 * ```ts
 * import { createBase58check } from '@scure/base';
 * import { sha256 } from '@noble/hashes/sha2.js';
 * const coder = createBase58check(sha256);
 * coder.encode(Uint8Array.from([1, 2, 3]));
 * ```
 */
export const createBase58check = (sha256: HashFn): BytesCoder => {
  // Validate the hash function at construction time so wrong inputs fail before returning a coder.
  afn(sha256);
  const _sha256 = sha256 as BytesFn;
  const chk = checksum(4, (data: Uint8Array) => _sha256(_sha256(data)));
  return {
    encode: (data) => base58.encode(chk.encode(data)),
    decode: (str) => chk.decode(base58.decode(str)),
  };
};

/**
 * Use `createBase58check` instead.
 * @deprecated Use {@link createBase58check} instead.
 * Callers must include any version bytes in `data`; this alias keeps the same
 * 4-byte double-SHA256 checksum behavior as `createBase58check`.
 * @param sha256 - Function used to calculate the checksum hash.
 * @returns base58check codec using 4 checksum bytes.
 * @example
 * Create a base58check codec with the deprecated alias.
 * ```ts
 * import { base58check } from '@scure/base';
 * import { sha256 } from '@noble/hashes/sha2.js';
 * const coder = base58check(sha256);
 * coder.encode(Uint8Array.from([1, 2, 3]));
 * ```
 */
export const base58check: (sha256: HashFn) => BytesCoder = createBase58check;

// Bech32 code
// -----------
/** Result of bech32 decoding. */
export interface Bech32Decoded<Prefix extends string = string> {
  /** Human-readable bech32 prefix. */
  prefix: Prefix;
  /** Decoded 5-bit word payload. */
  words: number[];
}
/** Result of bech32 decoding with original bytes attached. */
export interface Bech32DecodedWithArray<Prefix extends string = string> {
  /** Human-readable bech32 prefix. */
  prefix: Prefix;
  /** Decoded 5-bit word payload. */
  words: number[];
  /** Decoded payload converted back into raw bytes. */
  bytes: Uint8Array<ArrayBuffer>;
}

// BIP 173 character tables + 32-entry 5-bit polymod lookup table (128 bytes).
// In BECH_DEC: bits 0..4 = 5-bit value, bit 5 (0x20) = lower, bit 6 (0x40) = upper, bit 7 (0x80) = invalid.
const BECH_STR = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH_TABLES = /* @__PURE__ */ (() => {
  const { enc, dec } = buildTables(BECH_STR);
  for (let i = 0; i < 32; i++) {
    const c = enc[i]!;
    if (c >= 97) {
      dec[c] = i | 0x20;
      dec[c - 32] = i | 0x40;
    }
  }
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  const polymod = new Int32Array(32);
  for (let b = 0; b < 32; b++) {
    let x = 0;
    for (let i = 0; i < 5; i++) if ((b >> i) & 1) x ^= gen[i]!;
    polymod[b] = x;
  }
  return { enc, dec, polymod };
})();

function polymodStep(chk: number): number {
  return ((chk & 0x1ffffff) << 5) ^ BECH_TABLES.polymod[chk >>> 25]!;
}

function throwInvalidWord(w: number, label: string, msg: string): never {
  if (typeof w !== 'number' || !Number.isSafeInteger(w))
    throw new TypeError(`${label}: array of numbers expected`);
  throw new Error(`${msg}${w}`);
}

function bechToWords(from: Uint8Array): number[] {
  abytes(from);
  const len = from.length;
  const res = new Array<number>(Math.ceil((len * 8) / 5));
  let carry = 0;
  let pos = 0;
  let j = 0;
  for (let i = 0; i < len; i++) {
    carry = (carry << 8) | from[i]!;
    pos += 8;
    for (; pos >= 5; pos -= 5) res[j++] = (carry >> (pos - 5)) & 31;
  }
  if (pos > 0) res[j] = (carry << (5 - pos)) & 31;
  return res;
}

function bechPrefix(str: string, end: number, label: string, out?: Uint8Array): number {
  let chk = 1;
  let flags = 0;
  for (let i = 0; i < end; i++) {
    let c = str.charCodeAt(i);
    if (c < 33 || c > 126) throw new Error(`${label}: printable ASCII expected`);
    const lc = c | 32;
    if (lc >= 97 && lc <= 122) {
      flags |= c === lc ? 0x20 : 0x40;
      c = lc;
    }
    if (out !== undefined) out[i] = c;
    chk = polymodStep(chk) ^ (c >> 5);
  }
  chk = polymodStep(chk);
  // Low 5 bits (c & 0x1f) are identical for 'A'..'Z' and 'a'..'z'.
  for (let i = 0; i < end; i++) chk = polymodStep(chk) ^ (str.charCodeAt(i) & 0x1f);
  // Pack 2 case bits (flags: 0x20/0x40) above the 30-bit polymod state (bits 30..31).
  return chk | (flags << 25);
}

function bechFromWords(to: number[], trusted: boolean): Uint8Array<ArrayBuffer> {
  if (!trusted && !Array.isArray(to))
    throw new TypeError('radix2.decode: array of numbers expected');
  return decodeRadix2(to, 5, !trusted);
}

/** bech32 codec surface. */
export interface Bech32 {
  /**
   * Encodes a human-readable prefix and 5-bit words into a bech32 string.
   * @param prefix - Human-readable prefix.
   * @param words - 5-bit words or raw bytes.
   * @param limit - Maximum accepted output length, or `false` to disable the limit.
   * @returns Encoded bech32 string.
   */
  encode<Prefix extends string>(
    prefix: Prefix,
    words: number[] | Uint8Array,
    limit?: number | false
  ): `${Lowercase<Prefix>}1${string}`;
  /**
   * Decodes a bech32 string into prefix and words.
   * @param str - Encoded bech32 string.
   * @param limit - Maximum accepted input length, or `false` to disable the limit.
   * @returns Decoded prefix and 5-bit words.
   */
  decode<Prefix extends string>(
    str: `${Prefix}1${string}`,
    limit?: number | false
  ): Bech32Decoded<Prefix>;
  decode(str: string, limit?: number | false): Bech32Decoded;
  /**
   * Encodes raw bytes by first converting them to 5-bit words.
   * @param prefix - Human-readable prefix.
   * @param bytes - Raw bytes to encode.
   * @returns Encoded bech32 string.
   */
  encodeFromBytes(prefix: string, bytes: Uint8Array): string;
  /**
   * Decodes a bech32 string and converts the payload back into bytes.
   * @param str - Encoded bech32 string.
   * @param limit - Maximum accepted input length, or `false` to disable the limit.
   * @returns Decoded prefix, words, and bytes.
   */
  decodeToBytes(str: string, limit?: number | false): Bech32DecodedWithArray;
  /**
   * Decodes a bech32 string, returning `undefined` instead of throwing on invalid input.
   * @param str - Encoded bech32 string.
   * @param limit - Maximum accepted input length, or `false` to disable the limit.
   * @returns Decoded prefix and words, or `undefined` for invalid input.
   */
  decodeUnsafe(str: string, limit?: number | false): void | Bech32Decoded<string>;
  /**
   * Converts 5-bit words back into raw bytes.
   * @param to - 5-bit words to decode.
   * @returns Decoded bytes.
   */
  fromWords(to: number[]): Uint8Array<ArrayBuffer>;
  /**
   * Converts 5-bit words back into raw bytes, returning `undefined` instead of throwing.
   * @param to - 5-bit words to decode.
   * @returns Decoded bytes, or `undefined` for invalid input.
   */
  fromWordsUnsafe(to: number[]): void | Uint8Array<ArrayBuffer>;
  /**
   * Converts raw bytes into 5-bit words for bech32 encoding.
   * @param from - Raw bytes to convert.
   * @returns 5-bit words.
   */
  toWords(from: Uint8Array): number[];
}
function genBech32(encoding: 'bech32' | 'bech32m'): Bech32 {
  // BIP 173 uses final xor constant 1; BIP 350 swaps in 0x2bc830a3 for Bech32m.
  const ENCODING_CONST = encoding === 'bech32' ? 1 : 0x2bc830a3;
  const { enc, dec } = BECH_TABLES;
  const fromWords = (to: number[]): Uint8Array<ArrayBuffer> => bechFromWords(to, false);
  const fromWordsUnsafe = unsafeWrapper(fromWords);

  function encode<Prefix extends string>(
    prefix: Prefix,
    words: number[] | Uint8Array,
    limit: number | false = 90
  ): `${Lowercase<Prefix>}1${string}` {
    astr('bech32.encode prefix', prefix);
    if (limit !== false) anumber(limit, 'limit');
    if (!isBytes(words) && !Array.isArray(words))
      throw new TypeError('bech32.encode: array of numbers expected');
    const plen = prefix.length;
    if (plen === 0) throw new TypeError(`Invalid prefix length ${plen}`);
    const wlen = words.length;
    // Total output is hrp + `1` separator + payload words + 6 checksum chars.
    const actualLength = plen + 7 + wlen;
    if (limit !== false && actualLength > limit)
      throw new TypeError(`Length ${actualLength} exceeds limit ${limit}`);
    const out = new Uint8Array(actualLength);
    let chk = bechPrefix(prefix, plen, 'bech32.encode prefix', out) & 0x3fffffff;
    out[plen] = 0x31; // '1'
    let pos = plen + 1;
    for (let i = 0; i < wlen; i++) {
      const w = words[i]!;
      if ((w | 0) !== w || (w & ~31) !== 0)
        throwInvalidWord(w, 'bech32.encode', 'alphabet.encode: invalid digit ');
      chk = polymodStep(chk) ^ w;
      out[pos++] = enc[w]!;
    }
    for (let i = 0; i < 6; i++) chk = polymodStep(chk);
    chk ^= ENCODING_CONST;
    for (let i = 0; i < 6; i++) out[pos++] = enc[(chk >>> (5 * (5 - i))) & 31]!;
    return charcodesToString(out) as `${Lowercase<Prefix>}1${string}`;
  }

  function decode<Prefix extends string>(
    str: `${Prefix}1${string}`,
    limit?: number | false
  ): Bech32Decoded<Prefix>;
  function decode(str: string, limit?: number | false): Bech32Decoded;
  function decode(str: string, limit: number | false = 90): Bech32Decoded {
    astr('bech32.decode input', str);
    if (limit !== false) anumber(limit, 'limit');
    const slen = str.length;
    // Minimum length is 1-char hrp + `1` separator + 6-char checksum.
    if (slen < 8 || (limit !== false && slen > limit))
      throw new TypeError(`invalid string length ${slen}, expected (8..${limit})`);
    const sepIndex = str.lastIndexOf('1');
    if (sepIndex <= 0) throw new Error(`invalid separator "1"`);
    const dataStart = sepIndex + 1;
    const dataLen = slen - dataStart;
    if (dataLen < 6) throw new Error('invalid data length');
    const pref = bechPrefix(str, sepIndex, 'bech32.decode input');
    let chk = pref & 0x3fffffff;
    let flags = (pref >>> 25) & 0x60;
    const payloadEnd = slen - 6;
    const words = new Array<number>(dataLen - 6);
    for (let i = dataStart; i < slen; i++) {
      const c = str.charCodeAt(i);
      const v = dec[c & 0x7f]!;
      flags |= v | (c & ~0x7f);
      const w = v & 31;
      if (i < payloadEnd) words[i - dataStart] = w;
      chk = polymodStep(chk) ^ w;
    }
    if (flags & ~0x7f) {
      for (let i = dataStart; i < slen; i++) {
        const c = str.charCodeAt(i);
        if (c < 33 || c > 126) throw new Error('bech32.decode input: printable ASCII expected');
      }
      throwUnknownLetter(str, dataStart, slen, dec, BECH_STR);
    }
    if ((flags & 0x60) === 0x60) throw new Error(`mixed-case string not allowed`);
    if (chk !== ENCODING_CONST) throw new Error(`Invalid checksum in ${str}`);
    const p = str.slice(0, sepIndex);
    return { prefix: flags & 0x40 ? p.toLowerCase() : p, words };
  }

  const decodeUnsafe = unsafeWrapper(decode);

  function decodeToBytes(str: string, limit: number | false = 90): Bech32DecodedWithArray {
    const { prefix, words } = decode(str, limit);
    return {
      prefix,
      words,
      bytes: bechFromWords(words, true),
    };
  }

  function encodeFromBytes(prefix: string, bytes: Uint8Array) {
    // Keep the convenience wrapper on encode()'s default 90-char cap; custom limits should call encode(prefix, toWords(bytes), limit).
    return encode(prefix, bechToWords(bytes));
  }

  return {
    encode,
    decode,
    encodeFromBytes,
    decodeToBytes,
    decodeUnsafe,
    fromWords,
    fromWordsUnsafe,
    toWords: bechToWords,
  };
}

/**
 * bech32 from BIP 173. Operates on words.
 * For high-level helpers, check out {@link https://github.com/paulmillr/scure-btc-signer | scure-btc-signer}.
 * @example
 * Convert bytes to words, encode them, then decode back.
 * ```ts
 * const words = bech32.toWords(Uint8Array.from([1, 2, 3]));
 * const text = bech32.encode('bc', words);
 * bech32.decode(text);
 * ```
 */
export const bech32: Bech32 = /* @__PURE__ */ freeze(() => genBech32('bech32'));

/**
 * bech32m from BIP 350. Operates on words.
 * It was to mitigate `bech32` weaknesses.
 * For high-level helpers, check out {@link https://github.com/paulmillr/scure-btc-signer | scure-btc-signer}.
 * @example
 * Convert bytes to words, encode them with bech32m, then decode back.
 * ```ts
 * const words = bech32m.toWords(Uint8Array.from([1, 2, 3]));
 * const text = bech32m.encode('bc', words);
 * bech32m.decode(text);
 * ```
 */
export const bech32m: Bech32 = /* @__PURE__ */ freeze(() => genBech32('bech32m'));

/**
 * ASCII-to-byte decoder. Rejects non-ASCII text and bytes instead of doing UTF-8 replacement.
 * Method names follow `BytesCoder`, so `encode(bytes)` returns a string and `decode(string)` returns bytes.
 * @example
 * ```js
 * const b = ascii.decode("ABC"); // => new Uint8Array([ 65, 66, 67 ])
 * const str = ascii.encode(b); // "ABC"
 * ```
 */
export const ascii: BytesCoder = /* @__PURE__ */ freeze(() => ({
  encode(data: Uint8Array) {
    abytes(data);
    for (let i = 0; i < data.length; i++) {
      const byte = data[i]!;
      // ASCII is 7-bit; reject bytes outside 0x00..0x7f instead of silently widening to
      // Latin-1/UTF-8. Validating up front keeps the error position exact while the
      // string itself is built in bulk (~3x faster at 1KB than per-char concat).
      if (byte > 127) throw new RangeError(`non-ASCII byte ${byte} at ${i}`);
    }
    return charcodesToString(data);
  },
  decode(str: string) {
    if (typeof str !== 'string') throw new TypeError('ascii string expected, got ' + typeof str);
    const res = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      // Indexed access is much faster than Uint8Array.from(str, mapFn) here and keeps
      // exact error positions.
      const charCode = str.charCodeAt(i);
      if (charCode > 127) throw new RangeError(`non-ASCII char "${str[i]}" (${charCode}) at ${i}`);
      res[i] = charCode;
    }
    return res;
  },
}));

const _isWellFormedShim = (str: string): boolean => {
  // encodeURI rejects malformed UTF-16, giving a compact fallback that matches native
  // isWellFormed on our tests/fuzz corpus.
  try {
    return encodeURI(str) !== null;
  } catch {
    return false;
  }
};
const _isWellFormed: (str: string) => boolean = /* @__PURE__ */ (() =>
  // Pick the native check once so utf8.decode doesn't re-probe String.prototype on every call.
  typeof ('' as any).isWellFormed === 'function'
    ? (str) => (str as any).isWellFormed()
    : _isWellFormedShim)();
// This fallback stays small because strict UTF-8 only needs fatal decoding plus well-formed
// UTF-16 checks, not the replacement, streaming, or legacy-encoding behavior of full platform
// text codecs.
const utf8err = (i: number) => new TypeError(`invalid utf8 at byte ${i}`);
const utf8Fallback: BytesCoder = /* @__PURE__ */ freeze(() => ({
  encode(data: Uint8Array) {
    abytes(data);
    let res = '';
    for (let i = 0; i < data.length;) {
      const a = data[i++]!;
      if (a < 0b1000_0000) {
        res += String.fromCharCode(a);
        continue;
      }
      if (a < 0b1100_0010 || i >= data.length) throw utf8err(i - 1);
      const b = data[i++]!;
      if ((b & 0b1100_0000) !== 0b1000_0000) throw utf8err(i - 1);
      let cp = ((a & 0b0001_1111) << 6) | (b & 0b0011_1111);
      if (a >= 0b1110_0000) {
        if (i >= data.length) throw utf8err(i - 1);
        const c = data[i++]!;
        if (
          (c & 0b1100_0000) !== 0b1000_0000 ||
          (a === 0b1110_0000 && b < 0b1010_0000) ||
          (a === 0xed && b >= 0b1010_0000)
        )
          throw utf8err(i - 1);
        cp = ((a & 0b0000_1111) << 12) | ((b & 0b0011_1111) << 6) | (c & 0b0011_1111);
        if (a >= 0b1111_0000) {
          if (i >= data.length) throw utf8err(i - 1);
          const d = data[i++]!;
          if (
            a > 0b1111_0100 ||
            (d & 0b1100_0000) !== 0b1000_0000 ||
            (a === 0b1111_0000 && b < 0b1001_0000) ||
            (a === 0b1111_0100 && b >= 0b1001_0000)
          )
            throw utf8err(i - 1);
          cp =
            ((a & 7) << 18) |
            ((b & 0b0011_1111) << 12) |
            ((c & 0b0011_1111) << 6) |
            (d & 0b0011_1111);
        }
      }
      if (cp < 0x10000) res += String.fromCharCode(cp);
      else {
        cp -= 0x10000;
        res += String.fromCharCode((cp >> 10) + 0xd800, (cp & 0x3ff) + 0xdc00);
      }
    }
    return res;
  },
  decode(str: string) {
    astr('utf8', str);
    if (!_isWellFormed(str)) throw new TypeError('utf8 expected well-formed string');
    // Direct Uint8Array writes are much faster than number[] + Uint8Array.from on Hermes and
    // large Node inputs.
    const res = new Uint8Array(str.length * 3);
    let pos = 0;
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0b1000_0000) {
        res[pos++] = c;
        continue;
      }
      if (c >= 0xd800 && c <= 0xdfff) {
        const d = str.charCodeAt(++i);
        c = 0x10000 + ((c - 0xd800) << 10) + d - 0xdc00;
      }
      if (c >= 0x10000) {
        res[pos++] = (c >> 18) | 0b1111_0000;
        res[pos++] = ((c >> 12) & 0b0011_1111) | 0b1000_0000;
      } else if (c >= 0x800) res[pos++] = (c >> 12) | 0b1110_0000;
      else res[pos++] = (c >> 6) | 0b1100_0000;
      if (c >= 0x800) res[pos++] = ((c >> 6) & 0b0011_1111) | 0b1000_0000;
      res[pos++] = (c & 0b0011_1111) | 0b1000_0000;
    }
    return res.subarray(0, pos);
  },
}));

/**
 * Strict UTF-8-to-byte decoder. Uses built-in TextDecoder / TextEncoder when available.
 * Method names follow `BytesCoder`, so `encode(bytes)` returns a string and
 * `decode(string)` returns bytes.
 * `encode(bytes)` requires Uint8Array input, preserves an explicit leading BOM, and
 *   throws on invalid UTF-8 bytes.
 * `decode(string)` requires a primitive string and throws on malformed UTF-16 strings with
 *   lone surrogates.
 * @example
 * ```js
 * const b = utf8.decode("hey"); // => new Uint8Array([ 104, 101, 121 ])
 * const str = utf8.encode(b); // "hey"
 * ```
 */
export const utf8: BytesCoder = /* @__PURE__ */ freeze(() => {
  let _utf8Encoder: any;
  let _utf8Decoder: any;
  const utf8Builtin: BytesCoder = {
    // ignoreBOM preserves an explicit leading U+FEFF;
    // fatal rejects invalid UTF-8 bytes instead of replacing them.
    encode(data) {
      abytes(data);
      return (
        _utf8Decoder || (_utf8Decoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true }))
      ).decode(data);
    },
    decode(str) {
      astr('utf8', str);
      if (!_isWellFormed(str)) throw new TypeError('utf8 expected well-formed string');
      return (_utf8Encoder || (_utf8Encoder = new TextEncoder())).encode(str);
    },
  };
  return {
    // Select each direction once at module init, since
    // TextEncoder and TextDecoder can exist independently.
    encode: typeof TextDecoder === 'function' ? utf8Builtin.encode : utf8Fallback.encode,
    decode: typeof TextEncoder === 'function' ? utf8Builtin.decode : utf8Fallback.decode,
  };
});

/** Lowercase hex with case-insensitive decoding. Pure JS version. */
const hexFallback: BytesCoder = /* @__PURE__ */ freeze(() => {
  const coder = genRadix2(4, '0123456789abcdef', false, undefined, true);
  return {
    encode: coder.encode,
    decode(s: string) {
      astr('hex', s);
      if (s.length % 2 !== 0) throw new TypeError(`hex.decode: odd-length string (${s.length})`);
      return coder.decode(s);
    },
  };
});

// Keep internal parity probes behind a test-only export.
export const __TESTS: {
  alphabet: typeof alphabet;
  base64Fallback: BytesCoder;
  base64urlFallback: BytesCoder;
  hexFallback: BytesCoder;
  radix2: typeof radix2;
  radix58: typeof radix58;
  checksum: typeof checksum;
  utf8Fallback: BytesCoder;
  _isWellFormedShim: (str: string) => boolean;
} = /* @__PURE__ */ freeze(() => ({
  alphabet: alphabet,
  base64Fallback: base64Fallback,
  base64urlFallback: base64urlFallback,
  hexFallback: hexFallback,
  radix2: radix2,
  radix58: radix58,
  checksum: checksum,
  utf8Fallback: utf8Fallback,
  _isWellFormedShim: _isWellFormedShim,
}));

// Built-in hex conversion https://caniuse.com/mdn-javascript_builtins_uint8array_fromhex
// prettier-ignore
const hasHexBuiltin: boolean = /* @__PURE__ */ (() =>
  // Require both directions before enabling the native hex path so encode/decode stay symmetric.
  typeof (Uint8Array as any).from([]).toHex === 'function' &&
  typeof (Uint8Array as any).fromHex === 'function')();
// prettier-ignore
const hexBuiltin: BytesCoder = {
  // Keep local type guards so the native path preserves library-level input errors.
  // Native toHex emits lowercase hex, matching the fallback alphabet and Node's hex strings.
  encode(data) { abytes(data); return (data as any).toHex(); },
  // Native fromHex accepts either hex case and rejects odd-length / non-hex syntax.
  decode(s) { astr('hex', s); return (Uint8Array as any).fromHex(s); },
};
/**
 * hex string decoder. Uses built-in function, when available.
 * Lowercase codec; unlike `base16`, this variant accepts either hex case and emits lowercase.
 * @example
 * ```js
 * const b = hex.decode("0102ff"); // => new Uint8Array([ 1, 2, 255 ])
 * const str = hex.encode(b); // "0102ff"
 * ```
 */
export const hex: BytesCoder = /* @__PURE__ */ freeze(() =>
  hasHexBuiltin ? hexBuiltin : hexFallback
);
