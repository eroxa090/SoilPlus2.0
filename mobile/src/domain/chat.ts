export type Message = { role: "user" | "assistant"; content: string };

/** How much of the talk is kept, on the phone and in what the model sees. */
export const KEEP = 20;

const isMessage = (m: unknown): m is Message => {
  const o = m as Message | null;
  return !!o && typeof o === "object" && (o.role === "user" || o.role === "assistant") && typeof o.content === "string";
};

export function readChat(json: string | null): Message[] {
  try {
    const saved: unknown = JSON.parse(json ?? "[]");
    return Array.isArray(saved) ? saved.filter(isMessage).slice(-KEEP) : [];
  } catch {
    return [];
  }
}

/** Questions that got no answer stay on screen, but the model expects turns to alternate: it gets them as one. */
export function forModel(messages: Message[]): Message[] {
  const out: Message[] = [];
  for (const m of messages.slice(-KEEP)) {
    const last = out.at(-1);
    if (last?.role === m.role) out[out.length - 1] = { ...last, content: `${last.content}\n\n${m.content}` };
    else out.push(m);
  }
  return out;
}
