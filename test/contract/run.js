#!/usr/bin/env node
/**
 * Pruebas de contrato de Apicult
 *
 * Arranca la aplicación de `test/contract/fixture` con el Apicult compilado
 * en `dist` (sin base de datos ni servidor HTTP) y genera las "huellas" de lo
 * que ve una aplicación que usa Apicult:
 *
 * - schema.graphql   Esquema GraphQL generado (ordenado)
 * - schema.prisma    Esquema Prisma generado
 * - rules.json       Reglas de graphql-shield por tipo y campo
 * - rest.json        Endpoints REST registrados
 * - openapi.json     Esquema OpenAPI (Swagger)
 * - loaded.json      Entidades cargadas (modelos, controladores, políticas...)
 * - api.d.ts.txt     Declaraciones de tipos públicas de `dist`
 * - http-*.json      Respuestas HTTP reales en desarrollo y producción (ver http.js)
 *
 * Uso (desde la raíz del repo, después de `yarn build`):
 *   node test/contract/run.js            Compara con test/contract/baseline
 *   node test/contract/run.js --update   Regenera la referencia
 *
 * Escrito en JavaScript plano para poder ejecutarse con cualquier versión de
 * Node soportada (16, 24, 26) sin transpilar
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "../..");
const FIXTURE_DIR = path.resolve(__dirname, "fixture");
const BASELINE_DIR = path.resolve(__dirname, "baseline");
const OUTPUT_DIR = path.resolve(__dirname, "output");

const isUpdate = process.argv.includes("--update");

function stableStringify(value) {
  const seen = new WeakSet();
  const sortValue = (v) => {
    if (typeof v === "bigint") return `${v.toString()}n`;
    if (typeof v === "function") return `[Function ${v.name || "anonymous"}]`;
    if (!v || typeof v !== "object") return v;
    if (seen.has(v)) return "[Circular]";
    seen.add(v);
    if (Array.isArray(v)) return v.map(sortValue);
    return Object.keys(v)
      .sort()
      .reduce((memo, key) => {
        memo[key] = sortValue(v[key]);
        return memo;
      }, {});
  };
  return JSON.stringify(sortValue(value), null, 2) + "\n";
}

function normalize(buffer) {
  // Ignora finales de línea (CRLF/LF) y espacios al final del fichero
  return buffer.toString().replace(/\r\n?/g, "\n").trimEnd() + "\n";
}

function copyDir(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function listFiles(dir, filter) {
  const result = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (filter(full)) result.push(full);
    }
  };
  walk(dir);
  return result.sort();
}

/**
 * Serializa una regla de graphql-shield a algo comparable:
 * nombre de la regla o, para reglas lógicas (and/or/not), su composición
 */
function serializeRule(rule) {
  if (!rule) return null;
  if (Array.isArray(rule.rules)) {
    return {
      [rule.constructor.name]: rule.rules.map(serializeRule),
    };
  }
  return rule.name || rule.constructor.name;
}

function serializeRules(rules) {
  return Object.keys(rules)
    .sort()
    .reduce((memo, type) => {
      const typeRules = rules[type];
      memo[type] =
        typeRules && typeof typeRules === "object" && !typeRules.constructor.name.startsWith("Rule") && !Array.isArray(typeRules.rules)
          ? Object.keys(typeRules)
              .sort()
              .reduce((fieldMemo, field) => {
                fieldMemo[field] = serializeRule(typeRules[field]);
                return fieldMemo;
              }, {})
          : serializeRule(typeRules);
      return memo;
    }, {});
}

function serializePolicies(policies) {
  if (typeof policies === "boolean") return policies;
  return (policies || []).map((policy) => policy.name);
}

/**
 * Proceso hijo: inicializa Apicult en `workDir` y, si se indica `outDir`,
 * escribe las huellas del contrato
 */
async function child(workDir, outDir, mode = "contract") {
  process.chdir(workDir);

  const isHttp = mode.startsWith("http-");
  const environment = mode === "http-production" ? "production" : "development";

  // Mismo orden de carga que la CLI (`dist/cli/index.js`): primero
  // `classes/Apicult` y después el punto de entrada. Si se carga antes
  // `main.js`, la dependencia circular Log -> getFilesOfType -> Apicult -> Log
  // de Apicult 0.29 falla con "Log is not a constructor"
  require(path.join(workDir, "node_modules", "apicult", "dist", "classes", "Apicult"));
  const apicultModule = require(path.join(workDir, "node_modules", "apicult"));
  const { printSchema, lexicographicSortSchema } = require(require.resolve(
    "graphql",
    { paths: [ROOT_DIR] }
  ));

  const { Apicult, DEFAULT_APICULT_PARAMETERS } = apicultModule;

  const apicult = new Apicult({
    ...DEFAULT_APICULT_PARAMETERS,
    environment,
    // Puerto libre cualquiera para las pruebas HTTP (el puerto aparece en OpenAPI)
    port: isHttp ? 0 : DEFAULT_APICULT_PARAMETERS.port,
    logLevel: "warn",
    // Evita levantar el espejo local de motores de Prisma (no hay red en CI)
    prismaEnginesMirror: "http://127.0.0.1:9",
  });

  await apicult.initialize();

  if (isHttp) {
    const { runHttpChecks } = require("./http");
    const results = await runHttpChecks({
      apicult,
      apicultModule,
      paths: [fs.realpathSync(workDir), workDir, fs.realpathSync(ROOT_DIR), ROOT_DIR],
    });
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `http-${environment}.json`), stableStringify(results));
    return 0;
  }

  const server = apicult.server;
  const outputs = {};

  outputs["schema.graphql"] = printSchema(
    lexicographicSortSchema(server.generateGraphQLSchema())
  );

  outputs["schema.prisma"] = fs
    .readFileSync(apicult.prismaSchemaFile)
    .toString()
    .replace(/\r\n/g, "\n");

  outputs["rules.json"] = stableStringify(
    serializeRules(server.getGraphQLShieldRules())
  );

  outputs["rest.json"] = stableStringify(
    apicult.restEndpoints
      .map((endpoint) => ({
        name: endpoint.name,
        methods: endpoint.methods,
        url: endpoint.expressUrl,
        policies: serializePolicies(endpoint.policies),
      }))
      .sort((a, b) =>
        `${a.url} ${a.name}`.localeCompare(`${b.url} ${b.name}`)
      )
  );

  // Los ejemplos de tipo fecha usan la hora actual: se normalizan
  outputs["openapi.json"] = stableStringify(
    server.generateOpenApiSchema()
  ).replace(/"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z"/g, '"<fecha>"');

  const names = (list) =>
    (list || []).map((item) => item.name || item.nexusTypeName).sort();

  outputs["loaded.json"] = stableStringify({
    models: names(apicult.models),
    controllers: names(apicult.controllers),
    policies: names(apicult.policies),
    structs: names(apicult.structs),
    restEndpoints: names(apicult.restEndpoints),
    cronJobs: names(apicult.cronJobs),
    scalars: names(apicult.scalars),
  });

  // API pública: main.d.ts y los módulos que exporta. Los módulos internos
  // (lib/utils, lib/prisma, cli...) no forman parte del contrato
  const publicDirs = ["classes", "lib/crypto", "lib/interfaces"].map((dir) =>
    path.join(ROOT_DIR, "dist", dir)
  );
  outputs["api.d.ts.txt"] = listFiles(path.join(ROOT_DIR, "dist"), (file) =>
    file.endsWith(".d.ts") &&
    (file === path.join(ROOT_DIR, "dist", "main.d.ts") ||
      publicDirs.some((dir) => file.startsWith(dir + path.sep)))
  )
    .map((file) => {
      const relative = path.relative(ROOT_DIR, file).replace(/\\/g, "/");
      const content = fs.readFileSync(file).toString().replace(/\r\n/g, "\n");
      return `// ===== ${relative}\n${content}`;
    })
    .join("\n");

  if (!outDir) {
    return 0;
  }

  fs.mkdirSync(outDir, { recursive: true });
  for (const [file, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(outDir, file), content);
  }

  return 0;
}

function runChild(args) {
  const result = spawnSync(process.execPath, [__filename, "--child", ...args], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    console.error(`El proceso de prueba terminó con código ${result.status}`);
    process.exit(result.status || 1);
  }
}

async function main() {
  if (!fs.existsSync(path.join(ROOT_DIR, "dist", "main.js"))) {
    console.error("No existe dist/main.js. Ejecuta `yarn build` antes.");
    process.exit(2);
  }

  // Copia la aplicación de prueba a un directorio temporal limpio
  // y enlaza `node_modules/apicult` al Apicult compilado de este repo
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "apicult-contract-"));
  copyDir(FIXTURE_DIR, workDir);
  fs.mkdirSync(path.join(workDir, "node_modules"), { recursive: true });
  fs.symlinkSync(
    ROOT_DIR,
    path.join(workDir, "node_modules", "apicult"),
    process.platform === "win32" ? "junction" : "dir"
  );

  /**
   * Dos procesos, como en un uso real:
   * 1. Calentamiento: transpila la aplicación a node_modules/.apicult/dist
   * 2. Medición: arranca de nuevo con ese `dist` ya presente
   *
   * Apicult 0.29 guarda en caché la lista de ficheros de `dist` antes de
   * transpilar, así que en un primer arranque con `dist` vacío no carga nada
   */
  const firstStartDir = path.join(workDir, "..", `${path.basename(workDir)}-primer-arranque`);
  runChild([workDir, firstStartDir]);

  const targetDir = isUpdate ? BASELINE_DIR : OUTPUT_DIR;
  fs.rmSync(targetDir, { recursive: true, force: true });
  runChild([workDir, targetDir]);

  // Peticiones HTTP reales, en desarrollo y en producción (procesos separados:
  // Apicult guarda estado global, como el entorno o el secreto JWT)
  runChild([workDir, targetDir, "http-development"]);
  runChild([workDir, targetDir, "http-production"]);

  /**
   * El primer arranque (con `dist` vacío) debe cargar lo mismo que el segundo.
   * Apicult <= 0.29.2 no cargaba nada en el primer arranque. No forma parte
   * de la referencia: solo se avisa
   */
  const firstStartOk = ["loaded.json", "schema.graphql"].every(
    (file) =>
      normalize(fs.readFileSync(path.join(firstStartDir, file))) ===
      normalize(fs.readFileSync(path.join(targetDir, file)))
  );
  fs.rmSync(firstStartDir, { recursive: true, force: true });

  let differences = 0;

  const outputs = fs.readdirSync(targetDir).reduce((memo, file) => {
    memo[file] = normalize(fs.readFileSync(path.join(targetDir, file)));
    return memo;
  }, {});

  const firstStartMessage = firstStartOk
    ? "✓ primer arranque: carga lo mismo que el segundo"
    : "✗ primer arranque: NO carga lo mismo que el segundo (fallo de caché de Apicult <= 0.29.2)";

  if (isUpdate) {
    console.log(firstStartMessage);
    console.log(`Referencia actualizada en ${BASELINE_DIR}`);
    return 0;
  }

  console.log(firstStartMessage);
  if (!firstStartOk) {
    differences++;
  }

  // Comparación con la referencia
  for (const file of Object.keys(outputs)) {
    const baselineFile = path.join(BASELINE_DIR, file);
    // En Windows, git puede guardar la referencia con CRLF al hacer checkout
    const expected = fs.existsSync(baselineFile)
      ? normalize(fs.readFileSync(baselineFile))
      : null;

    if (expected === null) {
      console.log(`✗ ${file}: no hay referencia (ejecuta con --update)`);
      differences++;
    } else if (expected !== outputs[file]) {
      console.log(`✗ ${file}: distinto de la referencia`);
      differences++;
    } else {
      console.log(`✓ ${file}`);
    }
  }

  if (differences) {
    console.log(
      `\n${differences} diferencia(s). Compara test/contract/output con test/contract/baseline (por ejemplo: git diff --no-index test/contract/baseline test/contract/output)`
    );
    return 1;
  }

  console.log("\nContrato sin cambios");
  return 0;
}

const childIndex = process.argv.indexOf("--child");

(childIndex !== -1
  ? child(
      process.argv[childIndex + 1],
      process.argv[childIndex + 2],
      process.argv[childIndex + 3]
    )
  : main()
)
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
