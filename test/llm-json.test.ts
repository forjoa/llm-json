import { describe, expect, it } from "vitest";
import { z } from "zod";
import { extractJson, generateJson, parseLlmJson, repairJson } from "../src/index.js";

describe("extractJson", () => {
  it("finds JSON in prose and code fences", () => {
    expect(extractJson('Sure! Here it is: {"a": 1} Hope it helps')).toBe('{"a": 1}');
    expect(extractJson('```json\n[1, 2]\n```')).toBe("[1, 2]");
    expect(extractJson('{"s": "a } inside"} tail')).toBe('{"s": "a } inside"}');
    expect(extractJson("no json here")).toBeNull();
  });

  it("closes truncated output", () => {
    expect(JSON.parse(extractJson('{"items": [1, 2, {"x": "ab')!)).toEqual({ items: [1, 2, { x: "ab" }] });
  });
});

describe("repairJson", () => {
  it("fixes common model mistakes", () => {
    const broken = `{
      // the user
      name: 'Ada "the countess"',
      tags: ['math', 'poetry',],
      active: True, manager: None, /* note */
    }`;
    expect(JSON.parse(repairJson(broken))).toEqual({
      name: 'Ada "the countess"',
      tags: ["math", "poetry"],
      active: true,
      manager: null,
    });
  });

  it("leaves valid JSON untouched", () => {
    const ok = '{"url": "http://x.y/z", "n": -1.5e3, "t": true}';
    expect(JSON.parse(repairJson(ok))).toEqual(JSON.parse(ok));
  });
});

describe("parseLlmJson", () => {
  const Person = z.object({ name: z.string(), age: z.number().int() });

  it("validates against a schema with readable errors", () => {
    expect(parseLlmJson('{"name": "Ada", "age": 36}', Person)).toEqual({ ok: true, value: { name: "Ada", age: 36 } });
    const bad = parseLlmJson('{"name": "Ada", "age": "36"}', Person);
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.error).toMatch(/^age:/);
  });
});

describe("generateJson", () => {
  it("retries with the validation error as feedback", async () => {
    const seen: (string | null)[] = [];
    const replies = ['{"name": "Ada"}', '{"name": "Ada", "age": 36}'];
    const result = await generateJson(
      async (feedback) => {
        seen.push(feedback);
        return replies.shift()!;
      },
      z.object({ name: z.string(), age: z.number() }),
    );
    expect(result).toEqual({ value: { name: "Ada", age: 36 }, attempts: 2 });
    expect(seen[0]).toBeNull();
    expect(seen[1]).toMatch(/age/);
  });

  it("gives up after maxAttempts", async () => {
    await expect(generateJson(async () => "nope", z.object({}), { maxAttempts: 2 })).rejects.toThrow(/2 attempts/);
  });
});
