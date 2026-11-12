import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "path";
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";

// Em desenvolvimento, executa as funções de /api (as mesmas da Vercel)
// dentro do servidor do Vite. Na Vercel elas rodam como Functions.
function localApi(): Plugin {
  const handle = async (
    server: ViteDevServer,
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    // Mesmo comportamento das rewrites do vercel.json.
    if (url.pathname === "/forms" || url.pathname === "/forms/admin") {
      req.url = `${url.pathname}/${url.search}`;
      return next();
    }
    const match = url.pathname.match(/^\/api\/(forms\/[a-z-]+)$/);
    if (!match) return next();
    try {
      const mod = (await server.ssrLoadModule(`/api/${match[1]}.ts`)) as Record<
        string,
        ((request: Request) => Response | Promise<Response>) | undefined
      >;
      const handler = mod[req.method || "GET"];
      if (!handler) {
        res.statusCode = 405;
        return res.end();
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers))
        if (typeof value === "string") headers.set(key, value);
      const request = new Request(url, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method || "GET")
          ? undefined
          : Buffer.concat(chunks),
      });
      const response = await handler(request);
      res.statusCode = response.status;
      response.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      server.config.logger.error(String(error));
      res.statusCode = 500;
      res.end("Erro na API local");
    }
  };
  return {
    name: "nossolar-local-api",
    apply: "serve",
    configureServer(server) {
      Object.assign(
        process.env,
        loadEnv(server.config.mode, process.cwd(), ""),
      );
      server.middlewares.use((req, res, next) =>
        handle(server, req, res, next),
      );
    },
  };
}

export default defineConfig(({ isSsrBuild }) => {
  return {
    plugins: [react(), tailwindcss(), localApi()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
    build: isSsrBuild
      ? {}
      : {
          rollupOptions: {
            output: {
              // Código compartilhado entre o site e /forms fica num pacote estável.
              manualChunks(id: string) {
                if (
                  /node_modules[\/](react|react-dom|scheduler|motion|framer-motion|motion-dom|motion-utils)[\/]/.test(
                    id,
                  )
                )
                  return "vendor";
              },
            },
            input: {
              main: path.resolve(__dirname, "index.html"),
              forms: path.resolve(__dirname, "forms/index.html"),
              formsAdmin: path.resolve(__dirname, "forms/admin/index.html"),
            },
          },
        },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== "true",
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  };
});
