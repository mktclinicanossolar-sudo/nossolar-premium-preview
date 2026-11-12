import {
  authConfigured,
  clearSessionCookie,
  clientIp,
  createSessionCookie,
  isAuthenticated,
  json,
  passwordMatches,
  sameOrigin,
} from "../_lib/http.js";
import { rateLimit } from "../_lib/store.js";

/** Informa se a sessão do painel está ativa. */
export function GET(request: Request) {
  return json({
    authenticated: isAuthenticated(request),
    configured: authConfigured(),
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: "Origem não permitida." }, 403);
  if (!authConfigured())
    return json(
      { error: "O acesso ao painel ainda não foi configurado." },
      503,
    );
  try {
    if (!(await rateLimit("login", clientIp(request), 8, 900)))
      return json({ error: "Muitas tentativas. Aguarde 15 minutos." }, 429);
  } catch (error) {
    console.error("forms/login rate limit", error);
  }
  const { password } = (await request.json().catch(() => ({}))) as {
    password?: unknown;
  };
  if (typeof password !== "string" || !passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: "Senha incorreta." }, 401);
  }
  return json({ ok: true }, 200, {
    "Set-Cookie": createSessionCookie(request),
  });
}

export function DELETE(request: Request) {
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(request) });
}
