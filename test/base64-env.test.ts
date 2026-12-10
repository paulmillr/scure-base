import { it } from '@paulmillr/jsbt/test.js';
import { deepStrictEqual as eql } from 'node:assert';
import { __TESTS } from '../index.ts';

it('base64 env: probe once and select reliable native methods', async () => {
  const from = Object.getOwnPropertyDescriptor(Uint8Array, 'fromBase64');
  const to = Object.getOwnPropertyDescriptor(Uint8Array.prototype, 'toBase64');
  try {
    for (const mode of ['missing decoder', 'missing encoder', 'lax', 'strict']) {
      const calls: unknown[][] = [];
      const encodings: unknown[] = [];
      Object.defineProperty(Uint8Array, 'fromBase64', {
        configurable: true,
        writable: true,
        value:
          mode === 'missing decoder'
            ? undefined
            : (input: string, options: { alphabet?: string; lastChunkHandling?: string }) => {
                calls.push([input, options]);
                if (mode === 'lax' && input === 'a==') return new Uint8Array();
                const coder =
                  options.alphabet === 'base64url'
                    ? __TESTS.base64urlFallback
                    : __TESTS.base64Fallback;
                return coder.decode(input);
              },
      });
      Object.defineProperty(Uint8Array.prototype, 'toBase64', {
        configurable: true,
        writable: true,
        value:
          mode === 'missing encoder'
            ? undefined
            : function (this: Uint8Array, options: { alphabet?: string } = {}) {
                encodings.push(options);
                const coder =
                  options.alphabet === 'base64url'
                    ? __TESTS.base64urlFallback
                    : __TESTS.base64Fallback;
                return coder.encode(this);
              },
      });
      const mod = await import(`../index.js?base64-env=${encodeURIComponent(mode)}`);
      const expectedProbe = mode === 'lax' || mode === 'strict';
      eql(calls, expectedProbe ? [['a==', { lastChunkHandling: 'strict' }]] : []);
      eql(mod.base64 === mod.__TESTS.base64Fallback, mode !== 'strict');
      eql(mod.base64url === mod.__TESTS.base64urlFallback, mode !== 'strict');
      calls.length = 0;
      for (let i = 0; i < 2; i++) {
        eql(mod.base64.encode(Uint8Array.of(251, 255)), '+/8=');
        eql(mod.base64url.encode(Uint8Array.of(251, 255)), '-_8=');
        eql(mod.base64.decode('+/8='), Uint8Array.of(251, 255));
        eql(mod.base64url.decode('-_8='), Uint8Array.of(251, 255));
      }
      eql(
        calls,
        mode === 'strict'
          ? Array.from({ length: 2 }, () => [
              ['+/8=', { alphabet: 'base64', lastChunkHandling: 'strict' }],
              ['-_8=', { alphabet: 'base64url', lastChunkHandling: 'strict' }],
            ]).flat()
          : []
      );
      eql(encodings.length, mode === 'strict' ? 4 : 0);
    }
  } finally {
    if (from) Object.defineProperty(Uint8Array, 'fromBase64', from);
    else delete (Uint8Array as any).fromBase64;
    if (to) Object.defineProperty(Uint8Array.prototype, 'toBase64', to);
    else delete (Uint8Array.prototype as any).toBase64;
  }
});

it.runWhen(import.meta.url);
