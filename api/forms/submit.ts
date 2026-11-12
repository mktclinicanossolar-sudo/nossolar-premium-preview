import { randomUUID } from "node:crypto";
import { clientIp, json, sameOrigin } from "../_lib/http.js";
import { rateLimit, saveResponse, StoreNotConfigured } from "../_lib/store.js";
import { validateSubmission, type StoredResponse } from "../_lib/survey.js";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Origem não permitida." }, 403);
  const raw = await request.text();
  if (raw.length > 40_000) return json({ error: "Resposta muito longa." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Resposta inválida." }, 400);
  }
  const result = validateSubmission(body);
  if ("error" in result) return json({ error: result.error }, 400);
  try {
    if (!(await rateLimit("submit", clientIp(request), 10, 3600)))
      return json(
        { error: "Muitos envios seguidos. Tente novamente mais tarde." },
        429,
      );
    const record: StoredResponse = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      v: 1,
      ...result.value,
    };
    await saveResponse(record);
    return json({ ok: true }, 201);
  } catch (error) {
    console.error("forms/submit", error);
    if (error instanceof StoreNotConfigured)
      return json(
        { error: "O envio ainda não está disponível. Tente mais tarde." },
        503,
      );
    return json(
      { error: "Não foi possível enviar agora. Tente novamente." },
      500,
    );
  }
}
