import type { z } from "zod";
/** Returns the first complete JSON object or array in `text`, ignoring prose and code fences. */
export declare function extractJson(text: string): string | null;
/** Fixes the mistakes models make most: comments, trailing commas, single quotes, bare keys, Python literals. */
export declare function repairJson(json: string): string;
export type ParseResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    error: string;
};
/** Extract + repair + JSON.parse + (optional) zod validation, never throwing. */
export declare function parseLlmJson<T = unknown>(text: string, schema?: z.ZodType<T>): ParseResult<T>;
/**
 * Calls `generate` until its output parses and validates, feeding the previous error
 * back so the model can correct itself. Provider-agnostic: `generate` wraps any LLM call.
 */
export declare function generateJson<T>(generate: (feedback: string | null) => Promise<string>, schema: z.ZodType<T>, { maxAttempts }?: {
    maxAttempts?: number | undefined;
}): Promise<{
    value: T;
    attempts: number;
}>;
