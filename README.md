# llm-json

[![CI](https://github.com/forjoa/llm-json/actions/workflows/ci.yml/badge.svg)](https://github.com/forjoa/llm-json/actions/workflows/ci.yml)

Get **valid, typed JSON out of any LLM**, even one without native structured outputs.

| Function | What it does |
| --- | --- |
| `extractJson(text)` | Finds the first JSON object/array in prose or a ## Install

```bash
npm i github:forjoa/llm-json
```

Ships compiled ESM with type declarations (`dist/`), so it works in plain Node 18+ as well as Vite, Next.js,
Expo/Metro and Bun. No install scripts run. Try it in the [playground](https://llm-toolkit-playground.vercel.app).

```` ```json ```` fence, string-aware; closes truncated output |
| `repairJson(json)` | Fixes comments, trailing commas, single quotes, unquoted keys, `True`/`False`/`None` |
| `parseLlmJson(text, schema?)` | Extract → parse → repair if needed → validate with zod; never throws, returns readable errors (`age: Expected number…`) |
| `generateJson(generate, schema)` | Calls your model until the output validates, feeding the previous error back as feedback |

```ts
import { z } from "zod";
import { generateJson } from "llm-json";

const Invoice = z.object({ vendor: z.string(), total: z.number(), currency: z.string().length(3) });

const { value, attempts } = await generateJson(async (feedback) => {
  const res = await client.messages.create({ /* … */ messages: [
    { role: "user", content: prompt + (feedback ? `\n\n${feedback}` : "") },
  ] });
  return res.content.find((b) => b.type === "text")?.text ?? "";
}, Invoice);
```

Provider-agnostic: `generate` wraps whatever client you use. When the provider supports native structured outputs,
prefer them — this library is for everything else (local models, older APIs, free-form prompts).

TypeScript, zod as the only dependency, tested with Vitest. MIT.
