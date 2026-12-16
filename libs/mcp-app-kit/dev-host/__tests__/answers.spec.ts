import { describe, expect, it } from 'vitest';
import { answerFor, inputOf, withoutAnswers } from '../answers';

const FIXTURE = {
  request: { title: 'T' },
  __answers: [
    { when: { path: 'a.md' }, result: { file: { path: 'a.md' } } },
    {
      when: { path: 'b.md', action: 'view' },
      result: { file: { path: 'b.md' } },
    },
    {
      when: { path: 'bad.md' },
      result: { isError: true, content: [{ type: 'text', text: 'down' }] },
    },
  ],
};

describe('answerFor', () => {
  it('answers a call whose arguments hold every key of a `when`', () => {
    expect(answerFor(FIXTURE, { path: 'a.md', action: 'view' })).toEqual({
      content: [{ type: 'text', text: '{"file":{"path":"a.md"}}' }],
      structuredContent: { file: { path: 'a.md' } },
    });
  });

  it('wants all the keys of a `when` to match', () => {
    expect(answerFor(FIXTURE, { path: 'b.md' })).toEqual(
      answerFor(FIXTURE, {}),
    );
    expect(
      answerFor(FIXTURE, { path: 'b.md', action: 'view' }).structuredContent,
    ).toEqual({ file: { path: 'b.md' } });
  });

  it('takes the first answer that matches', () => {
    const twice = {
      __answers: [
        { when: { x: 1 }, result: { n: 1 } },
        { when: { x: 1 }, result: { n: 2 } },
      ],
    };
    expect(answerFor(twice, { x: 1 }).structuredContent).toEqual({ n: 1 });
  });

  it('matches an array or object argument by value', () => {
    const fixture = {
      __answers: [
        { when: { ids: ['a', 'b'] }, result: { hit: 'array' } },
        { when: { filter: { kind: 'x' } }, result: { hit: 'object' } },
      ],
    };
    expect(answerFor(fixture, { ids: ['a', 'b'] }).structuredContent).toEqual({
      hit: 'array',
    });
    expect(
      answerFor(fixture, { filter: { kind: 'x' } }).structuredContent,
    ).toEqual({ hit: 'object' });
    expect(answerFor(fixture, { ids: ['a'] }).structuredContent).toEqual({});
    expect(
      answerFor(fixture, { ids: { 0: 'a', 1: 'b' } }).structuredContent,
    ).toEqual({});
  });

  it('rejects an `__answers` entry without a `when` or a `result`, naming it', () => {
    expect(() =>
      answerFor({ __answers: [{ result: { n: 1 } }] }, { x: 1 }),
    ).toThrow('__answers[0] needs a "when" object and a "result" object');
    expect(() =>
      answerFor(
        { __answers: [{ when: { x: 1 }, result: {} }, { when: [] }] },
        { x: 1 },
      ),
    ).toThrow('__answers[1]');
  });

  it('gives a result that is already a tool result as it is', () => {
    expect(answerFor(FIXTURE, { path: 'bad.md' })).toEqual({
      isError: true,
      content: [{ type: 'text', text: 'down' }],
    });
  });

  it('falls back to the fixture itself, without its answers', () => {
    const result = answerFor(FIXTURE, { path: 'other.md' });
    expect(result.structuredContent).toEqual({ request: { title: 'T' } });
  });

  it('copes with a call that has no arguments and a fixture that has no answers', () => {
    expect(answerFor({ a: 1 }, undefined).structuredContent).toEqual({ a: 1 });
  });
});

describe('withoutAnswers', () => {
  it('drops the answers a fixture carries and keeps the rest', () => {
    expect(withoutAnswers(FIXTURE)).toEqual({ request: { title: 'T' } });
  });
});

describe('inputOf', () => {
  it('names the fixture, and adds what its `__input` holds', () => {
    expect(inputOf({ request: {} }, 'a.json')).toEqual({ fixture: 'a.json' });
    expect(
      inputOf({ __input: { requests: [{ url: 'u' }] } }, 'a.json'),
    ).toEqual({ fixture: 'a.json', requests: [{ url: 'u' }] });
  });

  it('keeps `__input` out of the result sent to the app', () => {
    expect(withoutAnswers({ request: {}, __input: { a: 1 } })).toEqual({
      request: {},
    });
  });
});
