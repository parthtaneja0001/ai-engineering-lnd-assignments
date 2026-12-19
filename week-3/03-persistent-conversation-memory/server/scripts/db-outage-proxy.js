import net from "node:net";

/**
 * Tiny TCP proxy used ONLY to simulate "database unavailable" without stopping the
 * shared local mongod: the server connects to MongoDB through this proxy, and
 * closing the proxy cuts every connection, exactly like the database going away.
 */
export function startProxy({ listenPort, targetHost = "127.0.0.1", targetPort = 27017 }) {
  const sockets = new Set();
  const server = net.createServer((client) => {
    const upstream = net.connect(targetPort, targetHost);
    for (const s of [client, upstream]) {
      sockets.add(s);
      s.on("close", () => sockets.delete(s));
      s.on("error", () => s.destroy());
    }
    client.pipe(upstream).pipe(client);
  });
  return new Promise((resolve) => {
    server.listen(listenPort, "127.0.0.1", () =>
      resolve({
        close: () =>
          new Promise((done) => {
            server.close(() => done());
            for (const s of sockets) s.destroy();
          }),
      })
    );
  });
}
