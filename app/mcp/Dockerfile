# Elite Business Brokers — calculator MCP server (streamable HTTP transport).
# Zero dependencies: Node builtins only, so the image stays tiny and builds fast.
FROM node:22-alpine

WORKDIR /app
COPY app/mcp/package.json ./
COPY app/mcp/server.mjs app/mcp/engine.mjs ./

ENV NODE_ENV=production \
    PORT=8787
EXPOSE 8787

# Run unprivileged; the app needs no writes.
USER node

# Healthcheck hits the server's own /health endpoint.
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.mjs", "http"]
