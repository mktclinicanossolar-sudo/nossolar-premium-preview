import { isAuthenticated, json, sameOrigin } from "../_lib/http.js";
import {
  deleteResponse,
  listResponses,
  StoreNotConfigured,
} from "../_lib/store.js";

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

/** Exclui uma resposta: DELETE /api/forms/responses?id=<id> */
export async function DELETE(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Origem não permitida." }, 403);
  if (!isAuthenticated(request))
    return json({ error: "Sessão expirada. Entre novamente." }, 401);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id))
    return json({ error: "Resposta inválida." }, 400);
  try {
    const removed = await deleteResponse(id);
    if (!removed)
      return json(
        { error: "Resposta não encontrada. Ela já pode ter sido excluída." },
        404,
      );
    return json({ ok: true });
  } catch (error) {
    console.error("forms/responses delete", error);
    return json(
      { error: "Não foi possível excluir agora. Tente novamente." },
      500,
    );
  }
}
