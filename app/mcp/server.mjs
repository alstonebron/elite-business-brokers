// Elite Business Brokers — OpenAI App / MCP server (stdio transport).
// Wraps the SAME pure engine the website uses (app/calc/calculator.js,
// copied here as engine.mjs so this folder is deployable as-is).
// Run: node server.mjs   (speaks MCP JSON-RPC over stdin/stdout)
import { createInterface } from 'node:readline';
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

const rl = createInterface({ input: process.stdin });
let buf = '';
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
  const fail = (code, message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code, message } }) + '\n');
  if (msg.method === 'initialize') {
    reply({
      protocolVersion: msg.params?.protocolVersion || '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'elite-business-brokers-calculator', version: '2.0.0' },
    });
  } else if (msg.method === 'notifications/initialized') {
    // no reply
  } else if (msg.method === 'tools/list') {
    reply({ tools: TOOLS });
  } else if (msg.method === 'tools/call') {
    try { reply(callTool(msg.params?.name, msg.params?.arguments || {})); }
    catch (e) { fail(-32603, String(e)); }
  } else if (msg.method === 'ping') {
    reply({});
  } else {
    fail(-32601, 'Method not found');
  }
});
