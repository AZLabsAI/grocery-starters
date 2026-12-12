import { httpErr, readLimited } from "./security.mjs";

const SYSTEM =
  'You choose exactly one recipe id from the list the user provides. Never invent recipes, ids or prices. Reply with JSON only: {"id":"<id>","reason":"<one short sentence>"}.';

export async function askOllama({ baseUrl, model, candidates, budgetCents, servings, timeoutMs = 60000 }) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
  let text;
  try {
    const res = await fetch(new URL("/api/chat", baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: ctl.signal,
      redirect: "error",
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        options: { temperature: 0 },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: JSON.stringify({ budgetCents, servings, recipes: candidates }) },
        ],
      }),
    });
    if (!res.ok) throw httpErr(502, "ollama_unavailable");
    text = await readLimited(res, 256 * 1024);
  } catch (e) {
    throw e.status ? e : httpErr(502, "ollama_unavailable");
  } finally {
    clearTimeout(timer);
  }
  let choice;
  try {
    choice = JSON.parse(JSON.parse(text).message.content);
  } catch (e) {
    throw httpErr(502, "ollama_bad_output");
  }
  if (!choice || typeof choice.id !== "string" || !candidates.some((c) => c.id === choice.id)) {
    throw httpErr(502, "ollama_bad_choice");
  }
  return {
    id: choice.id,
    reason: typeof choice.reason === "string"
      ? choice.reason.replace(/[\u0000-\u001f]/g, " ").slice(0, 200)
      : "",
  };
}
