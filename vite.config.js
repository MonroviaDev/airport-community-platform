import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const endpoints = {
  "/api/street-suggestions": () => import("./api/street-suggestions.js"),
  "/api/geocode-origin": () => import("./api/geocode-origin.js"),
  "/api/route-detour": () => import("./api/route-detour.js"),
};
function localApi(server) {
  server.middlewares.use(async (req, res, next) => {
    if (!Object.hasOwn(endpoints, req.url)) return next();
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const handler = await endpoints[req.url]();
    const response = await handler.default.fetch(
      new Request("http://localhost" + req.url, {
        method: "POST",
        body: req,
        duplex: "half",
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  });
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: "local-commute-api",
      configureServer: localApi,
      configurePreviewServer: localApi,
    },
  ],
});
