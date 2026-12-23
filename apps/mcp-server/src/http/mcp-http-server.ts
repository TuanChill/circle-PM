import { HttpService } from '@app/core';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { Logger } from 'winston';
import { ProjectServiceHttpError } from '../modules/project-service-client/project-service-http-error';
import { ProjectServiceHttpClient } from '../modules/project-service-client/project-service-http.client';
import { registerAllTools } from '../modules/tools/tools.module';

export const MCP_PATH = '/mcp';
const HEALTH_PATH = '/health';
const API_KEY_PREFIX = 'circle_';
const MAX_BODY_BYTES = 1024 * 1024;
/** These never reach project-service on their own, so the key is checked for them here. */
const METHODS_TO_VERIFY = new Set(['initialize', 'tools/list']);

class HttpRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

/**
 * Stateless Streamable HTTP server: every request carries its caller's API key
 * and gets its own MCP server, so callers never share credentials or state.
 */
export function createMcpHttpServer(httpService: HttpService, logger: Logger): Server {
  return createServer((req, res) => {
    handleRequest(req, res, httpService, logger).catch((error: unknown) => {
      const known = error instanceof HttpRequestError;
      if (!known) {
        logger.error({
          message: 'mcp http request failed',
          context: 'McpHttpServer',
          error: error instanceof Error ? error.message : String(error),
        });
      }
      if (res.headersSent) {
        res.end();
        return;
      }
      sendJson(
        res,
        known ? error.status : 500,
        {
          jsonrpc: '2.0',
          error: {
            code: -32000,
            message: known ? error.message : 'Internal server error',
          },
          id: null,
        },
        known ? error.headers : {},
      );
    });
  });
}

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  httpService: HttpService,
  logger: Logger,
): Promise<void> {
  const path = (req.url ?? '').split('?')[0];
  if (path === HEALTH_PATH) {
    sendJson(res, 200, { status: 'ok' });
    return;
  }
  if (path !== MCP_PATH) throw new HttpRequestError(404, 'Not found');
  if (req.method !== 'POST') {
    throw new HttpRequestError(405, 'Method not allowed', { Allow: 'POST' });
  }

  const client = new ProjectServiceHttpClient(httpService, readApiKey(req), logger);
  const body = await readJsonBody(req);
  const messages = Array.isArray(body) ? body : [body];
  if (messages.some((message) => METHODS_TO_VERIFY.has(message?.method))) {
    await verifyApiKey(client);
  }

  const server = new McpServer({ name: 'circle', version: '1.0.0' });
  registerAllTools(server, { client, logger });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on('close', () => void server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
}

function readApiKey(req: IncomingMessage): string {
  const key = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (!key?.startsWith(API_KEY_PREFIX)) throw unauthorized();
  return key;
}

async function verifyApiKey(client: ProjectServiceHttpClient): Promise<void> {
  try {
    await client.get('/workspaces');
  } catch (error) {
    if ((error as ProjectServiceHttpError).status === 401) throw unauthorized();
    throw new HttpRequestError(503, 'Circle API is unavailable, try again shortly');
  }
}

function unauthorized(): HttpRequestError {
  return new HttpRequestError(
    401,
    'A valid Circle API key is required. Create one in Settings > Security & access.',
    { 'WWW-Authenticate': 'Bearer' },
  );
}

async function readJsonBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpRequestError(413, 'Request body is too large', {
        Connection: 'close',
      });
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpRequestError(400, 'Request body must be valid JSON');
  }
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}
