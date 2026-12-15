// mini-mcp.js: the smallest possible MCP server (stdio), for the pretend services in the demo.
// Each demo tool answers with exactly what it received, so you can see what Aidos let through.

import readline from "node:readline";

export function serve({ name, instructions, tools }) {
  const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");
  readline.createInterface({ input: process.stdin }).on("line", async (line) => {
    const { id, method, params = {} } = JSON.parse(line);
    if (method === "initialize") {
      return send({ jsonrpc: "2.0", id, result: {
        protocolVersion: params.protocolVersion || "2025-06-18",
        capabilities: { tools: {} }, serverInfo: { name, version: "0.1.0" }, instructions } });
    }
    if (method === "tools/list") {
      return send({ jsonrpc: "2.0", id, result: { tools: tools.map(({ run, ...t }) => t) } });
    }
    if (method === "tools/call") {
      const tool = tools.find((t) => t.name === params.name);
      if (!tool) return send({ jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown tool ${params.name}` } });
      const text = await tool.run(params.arguments || {});
      return send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: false } });
    }
    if (method === "ping") return send({ jsonrpc: "2.0", id, result: {} });
    if (id !== undefined) send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  });
}

export const received = (args) => "What we received:\n" + JSON.stringify(args, null, 2);
