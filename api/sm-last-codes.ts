import type { IncomingMessage, ServerResponse } from "node:http";
import { fetchSouvenirMiniaturLastCodesServer } from "./_smSyncCore";

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const result = await fetchSouvenirMiniaturLastCodesServer();
  res.statusCode = result.status;
  res.end(JSON.stringify(result.body));
}
