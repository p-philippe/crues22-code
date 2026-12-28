/**
 * Connecteur MCP Crues 22 (https://crues22-mcp-git.vercel.app/mcp).
 *
 * Source de la vigilance officielle (bulletin Vigicrues daté), des alertes APIC
 * et Vigicrues Flash, et des stations sans donnée avec leur dernière mesure.
 * La synthèse (`get_summary`) met une dizaine de secondes à revenir : elle est
 * gardée 3 minutes et partagée entre l'accueil et la carte 3D.
 */
import { cached } from "./http";

const MCP = process.env.CRUES22_MCP ?? "https://crues22-mcp-git.vercel.app/mcp";

export type McpResult = Record<string, any>;

export async function mcp(
  name: string,
  args: Record<string, unknown> = {},
  timeoutMs = 25_000,
): Promise<McpResult> {
  const res = await fetch(MCP, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
  const msg = (await res.json()) as {
    result?: { isError?: boolean; structuredContent?: unknown; content?: Array<{ text?: string }> };
    error?: { message?: string };
  };
  if (msg.error) throw new Error(msg.error.message || "MCP");
  if (msg.result?.isError) throw new Error(msg.result.content?.[0]?.text?.slice(0, 160) || "outil en erreur");
  return (msg.result?.structuredContent ?? JSON.parse(msg.result?.content?.[0]?.text ?? "null")) as McpResult;
}

/** Synthèse du connecteur, 3 minutes de cache. */
export function mcpSummary(): Promise<McpResult> {
  return cached("mcp-summary", 180_000, () => mcp("get_summary"), 3600_000);
}
