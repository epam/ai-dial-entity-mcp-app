type Answer = {
  when: Record<string, unknown>;
  result: Record<string, unknown>;
};

type ToolResult = {
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

/** The keys of a fixture that are the dev host's own, not part of the result. */
const HOST_KEYS = ['__answers', '__input'];

/**
 * The fixture without its `__answers` and `__input`: what is sent to the app
 * as the result of the call that opened it.
 * @param fixture - the parsed fixture file
 */
export const withoutAnswers = (
  fixture: Record<string, unknown>,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(fixture).filter(([key]) => !HOST_KEYS.includes(key)),
  );

/**
 * The arguments of the call that opened the app: the fixture's name, and
 * what the fixture's `__input` adds for an app that reads its own call.
 * @param fixture - the parsed fixture file
 * @param name - the fixture's file name
 */
export const inputOf = (
  fixture: Record<string, unknown>,
  name: string,
): Record<string, unknown> => {
  const input = fixture.__input;
  const own =
    typeof input === 'object' && input !== null && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  return { fixture: name, ...own };
};

/**
 * Structural equality of two JSON values, so a `when` key can name an array or
 * an object argument.
 * @param a - a JSON value
 * @param b - another JSON value
 */
const jsonEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return (
    keysA.length === keysB.length &&
    keysA.every(
      (key) =>
        Object.hasOwn(b, key) &&
        jsonEqual(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  );
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The fixture's `__answers`, each checked to have a `when` and a `result`
 * object.
 * @param fixture - the parsed fixture file
 */
const answersOf = (fixture: Record<string, unknown>): Answer[] => {
  if (!Array.isArray(fixture.__answers)) return [];
  fixture.__answers.forEach((answer: unknown, index) => {
    if (!isRecord(answer) || !isRecord(answer.when) || !isRecord(answer.result))
      throw new Error(
        `__answers[${index}] needs a "when" object and a "result" object`,
      );
  });
  return fixture.__answers as Answer[];
};

/**
 * Answers a `tools/call` the app makes: the `result` of the first of the
 * fixture's `__answers` whose `when` keys all equal the call's arguments,
 * compared structurally, and throwing on an entry that is not well formed (a
 * result that already has `content` is a whole tool result, any other is
 * structured content), else the fixture itself.
 * @param fixture - the parsed fixture file
 * @param args - the arguments of the call
 */
export const answerFor = (
  fixture: Record<string, unknown>,
  args: Record<string, unknown> | undefined,
): ToolResult => {
  const hit = answersOf(fixture).find((answer) =>
    Object.entries(answer.when).every(([key, value]) =>
      jsonEqual(args?.[key], value),
    ),
  );
  const body = hit?.result ?? withoutAnswers(fixture);
  if (Array.isArray(body.content)) return body as unknown as ToolResult;
  return {
    content: [{ type: 'text', text: JSON.stringify(body) }],
    structuredContent: body,
  };
};
