import { getAppCommonConfig } from '@app/common';
import { HttpService } from '@app/core';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { NestFactory } from '@nestjs/core';
import { WINSTON_MODULE_PROVIDER, WinstonModule } from 'nest-winston';
import { Logger } from 'winston';
import { getStdioSafeWinstonConfig } from './config/stdio-safe-winston.config';
import { createMcpHttpServer, MCP_PATH } from './http/mcp-http-server';
import { AppModule } from './modules/app.module';
import { validateTokenOrExit } from './modules/project-service-client/decode-and-validate-token';
import { ProjectServiceHttpClient } from './modules/project-service-client/project-service-http.client';
import { registerAllTools } from './modules/tools/tools.module';

async function bootstrap() {
  const { nodeEnv } = getAppCommonConfig();
  const logger = WinstonModule.createLogger(
    getStdioSafeWinstonConfig('mcp-server', nodeEnv),
  );

  // Hosted mode: each request brings its own API key, so no token is configured here.
  const httpPort = Number(process.env.MCP_HTTP_PORT);
  if (httpPort) {
    const httpApp = await NestFactory.createApplicationContext(AppModule, { logger });
    createMcpHttpServer(
      httpApp.get(HttpService, { strict: false }),
      httpApp.get<Logger>(WINSTON_MODULE_PROVIDER),
    ).listen(httpPort, () =>
      logger.log({
        message: `mcp-server listening on :${httpPort}${MCP_PATH}`,
        context: 'Application',
      }),
    );
    return;
  }

  // Fail fast before building the DI graph — a bad token should never leave
  // ProjectServiceClientModule half-wired.
  validateTokenOrExit(logger);

  // No HTTP listener in stdio mode: mcp-server is a child process spawned directly by
  // the MCP client (Claude Desktop/Code/Cursor `command`/`args`), not by Docker
  // or an HTTP-facing gateway.
  const app = await NestFactory.createApplicationContext(AppModule, { logger });

  const mcpServer = new McpServer({ name: 'mcp-server', version: '1.0.0' });
  registerAllTools(mcpServer, {
    client: app.get(ProjectServiceHttpClient),
    logger: app.get<Logger>(WINSTON_MODULE_PROVIDER),
  });

  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);

  logger.log({ message: 'mcp-server ready on stdio', context: 'Application' });
}

bootstrap().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error(
    `[mcp-server] Fatal startup error: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
