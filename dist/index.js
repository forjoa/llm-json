/** Returns the first complete JSON object or array in `text`, ignoring prose and code fences. */
export function extractJson(text) {
    const fenced = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(text);
    const source = fenced ? fenced[1] : text;
    const start = source.search(/[[{]/);
    if (start < 0)
        return null;
    const stack = [];
    let inString = false;
    let quote = "";
    for (let i = start; i < source.length; i++) {
        const c = source[i];
        if (inString) {
            if (c === "\\")
                i++;
            else if (c === quote)
                inString = false;
            continue;
        }
        if (c === '"' || c === "'") {
            inString = true;
            quote = c;
        }
        else if (c === "{" || c === "[")
            stack.push(c === "{" ? "}" : "]");
        else if (c === "}" || c === "]") {
            stack.pop();
            if (stack.length === 0)
                return source.slice(start, i + 1);
        }
    }
    // Truncated output: close what is still open.
    return source.slice(start) + (inString ? quote : "") + stack.reverse().join("");
}
/** Fixes the mistakes models make most: comments, trailing commas, single quotes, bare keys, Python literals. */
export function repairJson(json) {
    let out = "";
    let i = 0;
    while (i < json.length) {
        const c = json[i];
        if (c === '"' || c === "'") {
            // Copy a string, normalising single quotes to double quotes.
            let j = i + 1;
            let body = "";
            while (j < json.length && json[j] !== c) {
                if (json[j] === "\\") {
                    body += json[j] + (json[j + 1] ?? "");
                    j += 2;
                    continue;
                }
                body += c === "'" && json[j] === '"' ? '\\"' : json[j];
                j++;
            }
            out += `"${body}"`;
            i = j + 1;
        }
        else if (c === "/" && json[i + 1] === "/") {
            while (i < json.length && json[i] !== "\n")
                i++;
        }
        else if (c === "/" && json[i + 1] === "*") {
            const end = json.indexOf("*/", i + 2);
            i = end < 0 ? json.length : end + 2;
        }
        else if (/[A-Za-z_$]/.test(c)) {
            let j = i;
            while (j < json.length && /[\w$]/.test(json[j]))
                j++;
            const word = json.slice(i, j);
            const literal = { True: "true", False: "false", None: "null", undefined: "null" };
            const rest = json.slice(j).trimStart();
            if (rest.startsWith(":"))
                out += `"${word}"`;
            else
                out += literal[word] ?? word;
            i = j;
        }
        else {
            out += c;
            i++;
        }
    }
    return out.replace(/,(\s*[}\]])/g, "$1");
}
/** Extract + repair + JSON.parse + (optional) zod validation, never throwing. */
export function parseLlmJson(text, schema) {
    const raw = extractJson(text);
    if (!raw)
        return { ok: false, error: "No JSON object or array found in the output" };
    let value;
    try {
        value = JSON.parse(raw);
    }
    catch {
        try {
            value = JSON.parse(repairJson(raw));
        }
        catch (err) {
            return { ok: false, error: `Invalid JSON: ${err.message}` };
        }
    }
    if (!schema)
        return { ok: true, value: value };
    const parsed = schema.safeParse(value);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ") };
}
/**
 * Calls `generate` until its output parses and validates, feeding the previous error
 * back so the model can correct itself. Provider-agnostic: `generate` wraps any LLM call.
 */
export async function generateJson(generate, schema, { maxAttempts = 3 } = {}) {
    let feedback = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const output = await generate(feedback);
        const result = parseLlmJson(output, schema);
        if (result.ok)
            return { value: result.value, attempts: attempt };
        feedback = `Your previous answer was not valid: ${result.error}. Reply with only the corrected JSON.`;
    }
    throw new Error(`No valid JSON after ${maxAttempts} attempts: ${feedback}`);
}
//# sourceMappingURL=index.js.map