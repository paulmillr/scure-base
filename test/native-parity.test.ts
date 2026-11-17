import * as random from '@paulmillr/jsbt/random.js';
import { it } from '@paulmillr/jsbt/test.js';
import { deepStrictEqual as eql, throws } from 'node:assert';
import { __TESTS, base64, base64url, hex, type BytesCoder } from '../index.ts';

type Outcome = { ok: true; value: Uint8Array } | { ok: false };

const outcome = (fn: () => Uint8Array): Outcome => {
  try {
    return { ok: true, value: fn() };
  } catch {
    return { ok: false };
  }
};

const hasBase64Builtin =
  typeof (Uint8Array as any).from([]).toBase64 === 'function' &&
  typeof (Uint8Array as any).fromBase64 === 'function';
const hasHexBuiltin =
  typeof (Uint8Array as any).from([]).toHex === 'function' &&
  typeof (Uint8Array as any).fromHex === 'function';

const ascii = random.integer({ min: 0, max: 0x7f }).map((code) => String.fromCharCode(code));
const base64Char = random.constantFrom(
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=_- \t\n\r'
);
const hexChar = random.constantFrom(...'0123456789abcdefABCDEFxyz+- ');
const stringInput = (targeted: random.Arbitrary<string>) =>
  random.oneof(
    random.string({ unit: targeted, maxLength: 128 }),
    random.string({ unit: ascii, maxLength: 128 })
  );

const NUM_RUNS = 262_144;

function assertRandom<Ts extends unknown[]>(property: random.Property<Ts>) {
  const seed = (Math.random() * 0x1_0000_0000) | 0;
  try {
    random.assert(property, { numRuns: NUM_RUNS, seed });
  } catch (error) {
    const prefix = `Differential test failed (seed=${seed}, numRuns=${NUM_RUNS})`;
    if (error instanceof Error) {
      error.message = `${prefix}: ${error.message}`;
      throw error;
    }
    throw new Error(`${prefix}: ${String(error)}`);
  }
}

function differential(
  name: string,
  selected: BytesCoder,
  fallback: BytesCoder,
  input: random.Arbitrary<string>,
  enabled: boolean
) {
  it(`native parity: ${name}`, () => {
    if (!enabled) return;
    assertRandom(
      random.property(random.uint8Array({ maxLength: 256 }), (bytes) => {
        eql(selected.encode(bytes), fallback.encode(bytes));
      })
    );
    assertRandom(
      random.property(input, (str) => {
        eql(
          outcome(() => selected.decode(str)),
          outcome(() => fallback.decode(str))
        );
      })
    );
  });
}

differential('base64', base64, __TESTS.base64Fallback, stringInput(base64Char), hasBase64Builtin);
differential(
  'base64url',
  base64url,
  __TESTS.base64urlFallback,
  stringInput(base64Char),
  hasBase64Builtin
);
differential('hex', hex, __TESTS.hexFallback, stringInput(hexChar), hasHexBuiltin);

it('base64 rejects incomplete chunks on affected JSC versions (#42)', () => {
  for (const coder of [base64, base64url]) {
    for (const input of ['====', 'aQ=', 'aQ===', 'aaaa====', 'a', 'a===', 'a==', 'aaaaa', 'aa=='])
      throws(() => coder.decode(input));
    eql(coder.decode(''), new Uint8Array());
    eql(coder.decode('aQ=='), Uint8Array.of(105));
  }
  eql(base64.decode('+/8='), Uint8Array.of(251, 255));
  eql(base64url.decode('-_8='), Uint8Array.of(251, 255));
});

it.runWhen(import.meta.url);
