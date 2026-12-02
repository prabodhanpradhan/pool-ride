import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';

// Resolves to <repo>/openapi/openapi.yaml from both src/ (dev) and dist/ (build).
const specPath = new URL('../../../openapi/openapi.yaml', import.meta.url);

const swaggerPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>PoolRide API docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({ url: '/docs/openapi.yaml', dom_id: '#swagger-ui' });
    </script>
  </body>
</html>`;

/** Serves the OpenAPI contract and a Swagger UI page at /docs. */
export async function registerDocs(app: FastifyInstance): Promise<void> {
  const spec = await readFile(specPath, 'utf8');

  app.get('/docs/openapi.yaml', async (_request, reply) => {
    return reply.type('application/yaml').send(spec);
  });

  app.get('/docs', async (_request, reply) => {
    return reply.type('text/html').send(swaggerPage);
  });
}
