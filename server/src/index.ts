// Boot only. Game rules live in game/, rooms in rooms/, networking in net/.
import { loadConfig } from "./config";
import { handleConnection } from "./net/connection";
import { createHttpServer } from "./net/http";
import { createIo } from "./net/io";
import { DojoRoom } from "./rooms/DojoRoom";

const config = loadConfig();
const httpServer = createHttpServer(config.serverId);
const io = await createIo(httpServer, config);

const dojo = new DojoRoom(io, config.syncIntervalMs);
dojo.start();

io.on("connection", (socket) => handleConnection(socket, dojo, config.serverId, config.devCheats));
if (config.devCheats)
  console.warn(`[${config.serverId}] ⚠ DEV CHEATS ON (started with --cheats). Never use this in production.`);

httpServer.listen(config.port, () => {
  console.log(`[${config.serverId}] listening on http://localhost:${config.port}`);
});
