import { createServer, type Server } from "node:http";

/** Plain HTTP server: /health for load balancers; Socket.IO attaches to it. */
export function createHttpServer(serverId: string): Server {
  return createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, serverId }));
      return;
    }
    res.writeHead(404).end();
  });
}
