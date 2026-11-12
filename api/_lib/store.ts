// Armazenamento das respostas.
// Produção (Vercel): Upstash Redis pela API REST. A integração da Vercel
// Marketplace cria KV_REST_API_URL / KV_REST_API_TOKEN; um banco criado direto
// no Upstash usa UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
// Desenvolvimento local, sem essas variáveis: arquivo .data/forms-responses.json.
import { createHash } from "node:crypto";
import type { StoredResponse } from "./survey.js";

const KEY = "nossolar:forms:responses";
const url = () =>
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const token = () =>
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const isDeployed = () => Boolean(process.env.VERCEL);

export class StoreNotConfigured extends Error {}

function mode(): "redis" | "file" {
  if (url() && token()) return "redis";
  if (isDeployed())
    throw new StoreNotConfigured("Banco de dados não configurado.");
  return "file";
}

async function redis<T = unknown>(command: (string | number)[]): Promise<T> {
  const res = await fetch(url(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });
  const data = (await res.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };
  if (!res.ok || data.error)
    throw new Error(`Redis: ${data.error || res.status}`);
  return data.result as T;
}

async function fileOps() {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const file = path.join(process.cwd(), ".data", "forms-responses.json");
  return {
    async read(): Promise<StoredResponse[]> {
      try {
        return JSON.parse(await fs.readFile(file, "utf8"));
      } catch {
        return [];
      }
    },
    async write(list: StoredResponse[]) {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, JSON.stringify(list, null, 2));
    },
  };
}

export async function saveResponse(response: StoredResponse) {
  if (mode() === "redis") {
    await redis(["LPUSH", KEY, JSON.stringify(response)]);
    return;
  }
  const f = await fileOps();
  const list = await f.read();
  list.unshift(response);
  await f.write(list);
}

/** Exclui uma resposta pelo id. Retorna false se ela não existir. */
export async function deleteResponse(id: string): Promise<boolean> {
  if (mode() === "redis") {
    const raw = await redis<string[]>(["LRANGE", KEY, 0, -1]);
    const match = raw.find((item) => {
      try {
        return (JSON.parse(item) as StoredResponse).id === id;
      } catch {
        return false;
      }
    });
    if (!match) return false;
    const removed = await redis<number>(["LREM", KEY, 1, match]);
    return removed > 0;
  }
  const f = await fileOps();
  const list = await f.read();
  const next = list.filter((r) => r.id !== id);
  if (next.length === list.length) return false;
  await f.write(next);
  return true;
}

/** Mais recentes primeiro. */
export async function listResponses(): Promise<StoredResponse[]> {
  if (mode() === "redis") {
    const raw = await redis<string[]>(["LRANGE", KEY, 0, -1]);
    return raw.flatMap((item) => {
      try {
        return [JSON.parse(item) as StoredResponse];
      } catch {
        return [];
      }
    });
  }
  return (await fileOps()).read();
}

// Limite simples por janela de tempo. O IP nunca é gravado junto da resposta:
// só um hash temporário, que expira com a janela.
const memoryHits = new Map<string, { count: number; reset: number }>();
export async function rateLimit(
  scope: string,
  ip: string,
  max: number,
  windowSec: number,
) {
  const salt = process.env.FORMS_SESSION_SECRET || "nossolar";
  const id = createHash("sha256")
    .update(`${salt}:${scope}:${ip}`)
    .digest("hex")
    .slice(0, 32);
  const key = `nossolar:forms:rl:${scope}:${id}`;
  if (mode() === "redis") {
    const count = await redis<number>(["INCR", key]);
    if (count === 1) await redis(["EXPIRE", key, windowSec]);
    return count <= max;
  }
  const now = Date.now();
  const hit = memoryHits.get(key);
  if (!hit || hit.reset < now) {
    memoryHits.set(key, { count: 1, reset: now + windowSec * 1000 });
    return true;
  }
  hit.count += 1;
  return hit.count <= max;
}
