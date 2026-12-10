import { spawn } from 'node:child_process';
const PORT = 8799;
const cwd = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const p = spawn(process.execPath, ['server.mjs', 'http'], { cwd, env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'inherit', 'inherit'] });
const base = `http://127.0.0.1:${PORT}`;
async function rpc(o) {
  const r = await fetch(base + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
try {
  await wait(1200);
  const h = await (await fetch(base + '/health')).json();
  const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
  await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
  const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const call = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'buyer_affordability', arguments: { cash: 100000, downPct: 20, ratePct: 9, termYears: 10, sde: 200000, targetDscr: 1.25 } } });
  let bp = null; try { bp = JSON.parse(call.result.content[0].text); } catch {}
  console.log('health:', h.ok, '| server:', init.result.serverInfo.name, '| tools:', (list.result.tools || []).length);
  console.log('buyingPower:', JSON.stringify(bp));
  const pass = h.ok === true && (list.result.tools || []).length === 4 && bp && bp.maxPrice === 500000 && bp.limiting === 'cash';
  console.log(pass ? 'PASS HTTP MCP' : 'FAIL HTTP MCP');
  process.exitCode = pass ? 0 : 1;
} finally { p.kill(); }
