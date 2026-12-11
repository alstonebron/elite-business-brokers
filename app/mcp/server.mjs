// Elite Business Brokers — OpenAI App / MCP server.
// Transports: stdio (default, local dev / desktop clients) and streamable
// HTTP (POST /mcp JSON-RPC) for remote hosting behind HTTPS -- the shape
// ChatGPT Apps expect. Same tools, same engine. Run: node server.mjs [stdio|http]
import { createInterface } from 'node:readline';
import { createServer } from 'node:http';
import { calculate, buyingPower, workingCapital, INDUSTRIES, DRIVERS } from './engine.mjs';

const TOOLS = [
  {
    name: 'calculate_valuation',
    description: 'Estimate a business value range from SDE and industry. price = SDE x blended multiple (base multiple adjusted by value drivers, clamped to the 0.85-1.15x band). Also returns seller net after commission+closing, SDE-margin benchmark vs industry, and buyer figures when down/rate/term are given. Estimate, not an appraisal.',
    inputSchema: {
      type: 'object',
      required: ['sde'],
      properties: {
        sde: { type: 'number', description: 'Seller discretionary earnings per year (profit + owner salary + one-time expenses).' },
        industryId: { type: 'string', enum: INDUSTRIES.map(i => i.id), description: 'Industry category id.' },
        revenue: { type: 'number', description: 'Optional annual revenue; benchmarks the SDE margin.' },
        drivers: {
          type: 'object',
          description: 'Optional value drivers.',
          properties: {
            ownerInvolvement: { type: 'string', enum: ['fulltime', 'parttime', 'absentee'] },
            growth: { type: 'string', enum: ['decline', 'flat', 'growth'] },
            durability: { type: 'string', enum: ['new', 'mixed', 'recurring'] },
            qualifications: { type: 'string', enum: ['licensed', 'experience', 'capable'] },
            records: { type: 'string', enum: ['messy', 'reasonable', 'audited'] },
          },
        },
        commissionPct: { type: 'number', description: 'Broker commission % for seller net (default model 10).' },
        closingPct: { type: 'number', description: 'Closing costs % for seller net (default model 3).' },
        downPct: { type: 'number', description: 'Buyer down payment %; enables buyer figures.' },
        ratePct: { type: 'number', description: 'Loan annual rate %.' },
        termYears: { type: 'number', description: 'Loan term years.' },
        cash: { type: 'number', description: 'Cash available for down payment; enables buying power.' },
      },
    },
  },
  {
    name: 'buyer_affordability',
    description: 'Reverse affordability: given cash available, down %, rate, term, SDE and target DSCR, returns the max price the buyer can service and which constraint binds (cash or coverage).',
    inputSchema: {
      type: 'object', required: ['cash'],
      properties: {
        cash: { type: 'number', description: 'Cash available for the down payment.' },
        downPct: { type: 'number', description: 'Down payment % (default 20).' },
        ratePct: { type: 'number', description: 'Loan annual rate % (default 9).' },
        termYears: { type: 'number', description: 'Loan term years (default 10).' },
        sde: { type: 'number', description: 'Target business SDE for coverage.' },
        targetDscr: { type: 'number', description: 'Target debt-service coverage (default 1.25).' },
      },
    },
  },
  {
    name: 'working_capital',
    description: 'Working capital and current/quick ratios from current assets, inventory and current liabilities.',
    inputSchema: {
      type: 'object', required: ['currentAssets', 'currentLiabilities'],
      properties: {
        currentAssets: { type: 'number' },
        inventory: { type: 'number' },
        currentLiabilities: { type: 'number' },
      },
    },
  },
  {
    name: 'list_industries',
    description: 'List industry categories with base SDE multiples, bands and typical SDE margins, plus the five value drivers.',
    inputSchema: { type: 'object', properties: {} },
  },
];

function textResult(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj, null, 1) }] };
}

function callTool(name, args = {}) {
  switch (name) {
    case 'calculate_valuation': return textResult(calculate(args));
    case 'buyer_affordability': return textResult(buyingPower({
      cash: args.cash, downPct: args.downPct ?? 20, ratePct: args.ratePct ?? 9,
      termYears: args.termYears ?? 10, sde: args.sde, targetDscr: args.targetDscr ?? 1.25 }));
    case 'working_capital': return textResult(workingCapital(args));
    case 'list_industries': return textResult({ industries: INDUSTRIES, drivers: DRIVERS });
    default: return { content: [{ type: 'text', text: 'Unknown tool: ' + name }], isError: true };
  }
}

function handle(msg) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  try {
    if (msg.method === 'initialize') {
      return reply({
        protocolVersion: msg.params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'elite-business-brokers-calculator', version: '2.1.0' },
      });
    }
    if (msg.method === 'notifications/initialized') return null;
    if (msg.method === 'tools/list') return reply({ tools: TOOLS });
    if (msg.method === 'tools/call') return reply(callTool(msg.params?.name, msg.params?.arguments || {}));
    if (msg.method === 'ping') return reply({});
    return fail(-32601, 'Method not found');
  } catch (e) {
    return fail(-32603, String(e));
  }
}

const mode = process.argv[2] || 'stdio';
if (mode === 'http') {
  const port = Number(process.env.PORT || 8787);
  const server = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, server: 'elite-business-brokers-calculator', version: '2.1.0' }));
    }
    if (req.method !== 'POST' || req.url !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'POST JSON-RPC to /mcp' }));
    }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1_000_000) req.destroy(); });
    req.on('end', () => {
      let msg;
      try { msg = JSON.parse(body || '{}'); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
      }
      const out = handle(msg);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(out ? JSON.stringify(out) : '');
    });
  });
  server.listen(port, '0.0.0.0', () => console.error(`EBB MCP (http) listening on :${port}  POST /mcp  GET /health`));
} else {
  const rl = createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    const out = handle(msg);
    if (out) process.stdout.write(JSON.stringify(out) + '\n');
  });
}
