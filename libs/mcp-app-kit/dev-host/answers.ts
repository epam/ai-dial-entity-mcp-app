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
 * Answers a `tools/call` the app makes: the `result` of the first of the
 * fixture's `__answers` whose `when` keys all equal the call's arguments (a
 * result that already has `content` is a whole tool result, any other is
 * structured content), else the fixture itself.
 * @param fixture - the parsed fixture file
 * @param args - the arguments of the call
 */
export const answerFor = (
  fixture: Record<string, unknown>,
  args: Record<string, unknown> | undefined,
): ToolResult => {
  const answers = Array.isArray(fixture.__answers)
    ? (fixture.__answers as Answer[])
    : [];
  const hit = answers.find((answer) =>
    Object.entries(answer.when).every(([key, value]) => args?.[key] === value),
  );
  const body = hit?.result ?? withoutAnswers(fixture);
  if (Array.isArray(body.content)) return body as unknown as ToolResult;
  return {
    content: [{ type: 'text', text: JSON.stringify(body) }],
    structuredContent: body,
  };
};
