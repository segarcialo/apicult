/**
 * Pruebas HTTP del contrato de Apicult
 *
 * Levanta el servidor de la aplicación de prueba con una base de datos falsa
 * en memoria (las lecturas devuelven vacío y las escrituras fallan) y graba
 * lo que recibiría un cliente: código de estado, cabeceras relevantes y cuerpo.
 *
 * No usa `apicult.start()` (que necesita Prisma Client y registra señales,
 * seeds, cron...), solo `apicult.server.start()`, que es lo que atiende las
 * peticiones
 */

const http = require("http");

const ORIGIN = "http://frontend.example";

const RECORDED_HEADERS = [
  "content-type",
  "content-disposition",
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-allow-methods",
  "access-control-allow-headers",
];

/**
 * Base de datos falsa con la forma de Prisma Client
 */
function createFakeDb() {
  const readResults = {
    findMany: [],
    groupBy: [],
    findFirst: null,
    findUnique: null,
    count: 0,
    aggregate: {},
  };

  const delegate = new Proxy(
    {},
    {
      get(_, operation) {
        if (Object.prototype.hasOwnProperty.call(readResults, operation)) {
          return async () => readResults[operation];
        }
        return async () => {
          throw new Error("Base de datos de prueba: operación no disponible");
        };
      },
    }
  );

  const db = new Proxy(
    {},
    {
      get(_, property) {
        if (property === "then") return undefined;
        if (property === "$transaction") {
          return async (arg) => (Array.isArray(arg) ? Promise.all(arg) : arg(db));
        }
        if (["$connect", "$disconnect"].includes(property)) return async () => {};
        if (["$use", "$on"].includes(property)) return () => {};
        if (typeof property === "string" && /^\$(query|execute)/.test(property)) {
          return async () => [];
        }
        return delegate;
      },
    }
  );

  return db;
}

function request(port, { method = "POST", path = "/graphql", headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const payload =
      body === undefined || Buffer.isBuffer(body) || typeof body === "string"
        ? body
        : JSON.stringify(body);

    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        method,
        path,
        headers: {
          ...(payload !== undefined ? { "content-length": Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() })
        );
      }
    );
    req.on("error", reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

function normalizeValue(value, paths) {
  if (Array.isArray(value)) return value.map((v) => normalizeValue(v, paths));
  if (value && typeof value === "object") {
    return Object.keys(value).reduce((memo, key) => {
      // Las trazas cambian con cualquier cambio interno: solo se graba si hay traza
      memo[key] = key === "stacktrace" ? "<stacktrace>" : normalizeValue(value[key], paths);
      return memo;
    }, {});
  }
  if (typeof value === "string") {
    return paths.reduce((text, path) => text.split(path).join("<ruta>"), value);
  }
  return value;
}

function normalizeResponse(response, paths) {
  const headers = RECORDED_HEADERS.reduce((memo, name) => {
    if (response.headers[name] !== undefined) memo[name] = response.headers[name];
    return memo;
  }, {});

  let body;
  try {
    body = normalizeValue(JSON.parse(response.body), paths);
  } catch {
    const text = response.body.trim();
    body = text.length > 300 ? `<texto de más de 300 caracteres>` : normalizeValue(text, paths);
  }

  return { status: response.status, headers, body };
}

function multipartBody(boundary, parts) {
  const chunks = parts.map(({ name, filename, contentType, content }) => {
    const disposition = `form-data; name="${name}"${filename ? `; filename="${filename}"` : ""}`;
    return (
      `--${boundary}\r\nContent-Disposition: ${disposition}\r\n` +
      (contentType ? `Content-Type: ${contentType}\r\n` : "") +
      `\r\n${content}\r\n`
    );
  });
  return chunks.join("") + `--${boundary}--\r\n`;
}

async function runHttpChecks({ apicult, apicultModule, paths }) {
  const db = createFakeDb();
  apicult.context = {
    db,
    unsafeNonTransactionalDb: db,
    environment: apicult.environment,
  };

  await apicult.server.start();
  const { port } = apicult.server.httpServer.address();

  // Token válido de un usuario que no existe en la base de datos falsa:
  // la política `isAuthenticated` responderá `false` con sesión (prohibido)
  const token = apicultModule.encodeJWT({ user: { username: "prueba", role: "operator" } });

  const json = { "content-type": "application/json" };
  const withOrigin = { ...json, origin: ORIGIN };
  const withToken = { ...json, authorization: `Bearer ${token}` };

  const boundary = "----apicult-contract";
  const uploadBody = multipartBody(boundary, [
    {
      name: "operations",
      content: JSON.stringify({
        query: "mutation ($file: Upload!) { uploadFileDemo(file1: $file) { content } }",
        variables: { file: null },
      }),
    },
    { name: "map", content: JSON.stringify({ 0: ["variables.file"] }) },
    { name: "0", filename: "prueba.txt", contentType: "text/plain", content: "hola" },
  ]);

  const checks = {
    "graphql: consulta correcta": { headers: json, body: { query: "{ zones { id name } }" } },
    "graphql: consulta de un registro que no existe": { headers: json, body: { query: "{ firstZone { id } }" } },
    "graphql: sin sesión (me)": { headers: json, body: { query: "{ me { session { user { username } } } }" } },
    "graphql: con sesión y sin permiso (projectStats)": {
      headers: withToken,
      body: { query: "{ projectStats { total } }" },
    },
    "graphql: variables inválidas": {
      headers: json,
      body: { query: "query ($take: Int) { zones(take: $take) { id } }", variables: { take: "abc" } },
    },
    "graphql: error de sintaxis": { headers: json, body: { query: "{ zones {" } },
    "graphql: campo inexistente": { headers: json, body: { query: "{ zones { noExiste } }" } },
    "graphql: error del servidor (escritura falla)": {
      headers: json,
      body: { query: 'mutation { createZone(data: { name: "x" }) { id } }' },
    },
    "graphql: introspección": { headers: json, body: { query: "{ __schema { queryType { name } } }" } },
    "graphql: GET sin cabecera anti-CSRF": { method: "GET", path: "/graphql?query=%7B__typename%7D" },
    "graphql: GET con apollo-require-preflight": {
      method: "GET",
      path: "/graphql?query=%7B__typename%7D",
      headers: { "apollo-require-preflight": "true" },
    },
    "graphql: subida de fichero sin sesión": {
      headers: { "content-type": `multipart/form-data; boundary=${boundary}`, "apollo-require-preflight": "true" },
      body: uploadBody,
    },
    "graphql: subida de fichero sin cabecera anti-CSRF": {
      headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      body: uploadBody,
    },
    "cors: preflight": {
      method: "OPTIONS",
      headers: {
        origin: ORIGIN,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,authorization",
      },
    },
    "cors: petición con Origin": { headers: withOrigin, body: { query: "{ __typename }" } },
    "rest: POST /greeting/Mundo": { method: "POST", path: "/greeting/Mundo", headers: json, body: {} },
    "rest: GET /download/example/file sin sesión": { method: "GET", path: "/download/example/file" },
    "rest: GET /tickets/1 sin sesión": { method: "GET", path: "/tickets/1" },
    "rest: GET /tickets/1 con sesión y sin permiso": {
      method: "GET",
      path: "/tickets/1",
      headers: { authorization: `Bearer ${token}` },
    },
    "rest: ruta inexistente": { method: "GET", path: "/no-existe" },
  };

  const results = {};
  for (const [name, check] of Object.entries(checks)) {
    results[name] = normalizeResponse(await request(port, check), paths);
  }

  await new Promise((resolve) => apicult.server.httpServer.close(resolve));

  return results;
}

module.exports = { runHttpChecks };
