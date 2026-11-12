import { isAuthenticated, json } from "../_lib/http.js";
import { listResponses, StoreNotConfigured } from "../_lib/store.js";

export async function GET(request: Request) {
  if (!isAuthenticated(request))
    return json({ error: "Sessão expirada. Entre novamente." }, 401);
  try {
    return json({ responses: await listResponses() });
  } catch (error) {
    console.error("forms/responses", error);
    if (error instanceof StoreNotConfigured)
      return json({ error: "Banco de dados não configurado na Vercel." }, 503);
    return json({ error: "Não foi possível carregar as respostas." }, 500);
  }
}
