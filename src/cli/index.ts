#!/usr/bin/env node

// dependencies
import { spawn } from "child_process";
import { Command, Option } from "commander";
import { config as loadEnv } from "dotenv";
import { flatten, map, uniq } from "lodash";

import {
  ApicultParameters,
  DEFAULT_APICULT_PARAMETERS,
  log,
} from "@/classes/Apicult";
import { LOG_LEVELS } from "@/classes/Log";
import { isPrismaClientInitialized } from "@/lib/prisma/prismaFolders";
import { intParser } from "@/lib/utils/commander";

import deploy from "./actions/deploy";
import patch from "./actions/patch";
import prisma from "./actions/prisma.js";
import start from "./actions/start";
import studio from "./actions/studio";
import init from "./init";

loadEnv();

const packageJson = require("../../package.json");

const program = new Command(packageJson.name);

type ApicultCommand = "start" | "prisma" | "patch" | "deploy" | "studio";

export interface ApicultCliParameters extends ApicultParameters {
  createOnly?: boolean;
  verbose?: boolean;
}

// Commander Docs: https://www.npmjs.com/package/commander

// Metadata
program
  .description(packageJson.description)
  .version(packageJson.version, "-v, --version")
  .helpOption("-h, --help", "Shows this help menu")
  .configureHelp({
    sortSubcommands: true,
    sortOptions: true,
  })
  .showSuggestionAfterError()
  .showHelpAfterError("(add --help for additional information)")
  .usage("<command> [options]")
  .addHelpCommand("help [command]", "🔎 Displays help for command");

// Start command
program
  .command("start")
  .description("🐝 Starts an Apicult server")
  .addOption(
    new Option(
      "-e, --environment <environment>",
      "Environment in which the application may run"
    )
      .env("NODE_ENV")
      .default(DEFAULT_APICULT_PARAMETERS.environment)
  )
  .addOption(
    new Option(
      "-l, --log-level <logLevel>",
      "Default log level if none is defined in {log|logs}.config.{js|ts}"
    )
      .env("LOG_LEVEL")
      .choices(LOG_LEVELS)
  )
  .addOption(
    new Option("-s, --seed", "Seed database on start with *.seed.{js|ts} files")
      .env("SEED")
      .default(DEFAULT_APICULT_PARAMETERS.seed)
  )
  .addOption(
    new Option("-p, --port <port>", "Port to listen for HTTP(s) requests")
      .argParser(intParser)
      .env("PORT")
      .default(DEFAULT_APICULT_PARAMETERS.port)
  )
  .addOption(
    new Option(
      "--jwt-secret <secret>",
      "JWT Secret for encrypting JWT tokens. Changing this will invalidate previous JWT tokens"
    )
      .env("JWT_SECRET")
      .default(DEFAULT_APICULT_PARAMETERS.jwtSecret)
  )
  .addOption(
    new Option(
      "-c, --ssl-cert </path/to/cert>",
      "Path to SSL certificate for HTTPS. Use in conjunction with `-k | --ssl-cert`"
    ).env("SSL_CERT")
  )
  .addOption(
    new Option(
      "-k, --ssl-key </path/to/key>",
      "Path to SSL key for HTTPS. Use in conjunction with `-c | --ssl-key`"
    ).env("SSL_KEY")
  )
  .addOption(
    new Option(
      "--fix-sequences",
      "Reset all serial sequences from database to the current number of rows in each table"
    )
      .env("FIX_SEQUENCES")
      .default(DEFAULT_APICULT_PARAMETERS.fixSequences)
  )
  .addOption(
    new Option(
      "--schema-dir </path/to/schema/dir>",
      "Directory where GraphQL and Prisma schemas will be generated"
    )
      .env("SCHEMA_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.schemaDir)
  )
  .addOption(
    new Option(
      "--dist-dir </path/to/dist/dir>",
      "Directory where transpiled code will be generated"
    )
      .env("DIST_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.distDir)
  )
  .addOption(
    new Option(
      "--src-dir </path/to/src/dir>",
      'Directory where source code is (default: "src")'
    )
      .env("SRC_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.srcDir)
  )
  .addOption(
    new Option(
      "--uploads-dir </path/to/uploads/dir>",
      "Directory where uploaded files will be stored"
    )
      .env("UPLOADS_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.uploadsDir)
  )
  .addOption(
    new Option(
      "--migrations-dir </path/to/migrations/dir>",
      "Directory where Prisma migration files will be generated"
    )
      .env("MIGRATIONS_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.migrationsDir)
  )
  .addOption(
    new Option(
      "--logs-dir </path/to/logs/dir>",
      "Directory where application logs will be stored"
    )
      .env("LOGS_DIR")
      .default(DEFAULT_APICULT_PARAMETERS.logsDir)
  )
  .addOption(
    new Option("--ts-config </path/to/config/dir>", "Path to tsconfig.json")
      .env("TS_CONFIG")
      .default(DEFAULT_APICULT_PARAMETERS.tsConfig)
  )
  .addOption(
    new Option(
      "--graphql-endpoint <graphql-endpoint>",
      "URL for GraphQL without preceding slash"
    )
      .env("GRAPHQL_ENDPOINT")
      .default(DEFAULT_APICULT_PARAMETERS.graphqlEndpoint)
  )
  .addOption(
    new Option(
      "--swagger-endpoint <swagger-endpoint>",
      "Url for Swagger without preceding slash"
    )
      .env("SWAGGER_ENDPOINT")
      .default(DEFAULT_APICULT_PARAMETERS.swaggerEndpoint)
  )
  .addOption(
    new Option(
      "--depth-limit </path/to/config/dir>",
      "Depth limit for nested GraphQL queries"
    )
      .argParser(intParser)
      .env("DEPTH_LIMIT")
      .default(DEFAULT_APICULT_PARAMETERS.depthLimit)
  )
  .addOption(
    new Option(
      "--prisma-transaction-timeout <seconds>",
      "Prisma transaction timeout for database operations. Transactions not resolved at this amount of seconds will throw"
    )
      .argParser(intParser)
      .env("PRISMA_TRANSACTION_TIMEOUT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaTransactionTimeout)
  )
  .addOption(
    new Option(
      "--prisma-transaction-max-wait <seconds>",
      "Prisma transaction max wait for database connection"
    )
      .argParser(intParser)
      .env("PRISMA_TRANSACTION_MAX_WAIT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaTransactionMaxWait)
  )
  .addOption(
    new Option(
      "--node-bin <path/to/node/bin>",
      "Path to Node binary if using portable Node or a non-default installation"
    )
      .env("NODE_BIN")
      .default(DEFAULT_APICULT_PARAMETERS.nodeBin)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror <http://prisma-engines-mirror.url>",
      "Custom Prisma Engines Mirror URL"
    )
      .env("PRISMA_ENGINES_MIRROR")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirror)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror-port <port>",
      "Local Prisma Engines Mirror Port to use in case no PRISMA_ENGINES_MIRROR is defined"
    )
      .argParser(intParser)
      .env("PRISMA_ENGINES_MIRROR_PORT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirrorPort)
  )
  .addOption(
    new Option("--max-old-space-size <MB>", "Limit Node.js RAM memory usage")
      .argParser(intParser)
      .env("MAX_OLD_SPACE_SIZE")
      .default(DEFAULT_APICULT_PARAMETERS.maxOldSpaceSize)
  )
  .addOption(
    new Option(
      "--cors-allowed-origins <http[s]://origin1:port1[,http[s]://origin2:port2]...]>",
      "Comma-separated allowed CORS origins. Defaults to none in production and `*` in otherwise"
    ).env("CORS_ALLOWED_ORIGINS")
  )
  .addOption(
    new Option(
      "--allow-external-errors",
      "Allow external errors when in production mode. If set to `false`, all errors will be sent as Server Error"
    )
      .env("ALLOW_EXTERNAL_ERRORS")
      .default(DEFAULT_APICULT_PARAMETERS.allowExternalErrors)
  )
  .addOption(
    new Option(
      "--postgresql-extensions <extension 1>[,<extension 2>[...,<extension N>]]",
      "PostgreSQL extensions to enable"
    ).env("POSTGRESQL_EXTENSIONS")
    // .default(DEFAULT_APICULT_PARAMETERS.postgresqlExtensions)
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("start", options, args)
  );

// Prisma command
program
  .command("prisma")
  .description("🔼 Uses underlying Prisma client (use at your own risk!)")
  .addOption(
    new Option(
      "-s, --schema </path/to/prisma.schema>",
      "Path to schema.prisma file"
    )
  )
  .addOption(
    new Option(
      "--node-bin <path/to/node/bin>",
      "Path to Node binary if using portable Node or a non-default installation"
    )
      .env("NODE_BIN")
      .default(DEFAULT_APICULT_PARAMETERS.nodeBin)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror <http://prisma-engines-mirror.url>",
      "Custom Prisma Engines Mirror URL"
    )
      .env("PRISMA_ENGINES_MIRROR")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirror)
  )

  .addOption(
    new Option(
      "--prisma-engines-mirror-port <port>",
      "Local Prisma Engines Mirror Port to use in case no PRISMA_ENGINES_MIRROR is defined"
    )
      .argParser(intParser)
      .env("PRISMA_ENGINES_MIRROR_PORT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirrorPort)
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("prisma", options, args)
  )
  .addOption(
    new Option("--max-old-space-size <MB>", "Limit Node.js RAM memory usage")
      .argParser(intParser)
      .env("MAX_OLD_SPACE_SIZE")
      .default(DEFAULT_APICULT_PARAMETERS.maxOldSpaceSize)
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("prisma", options, args)
  );

program
  .command("patch")
  .description(
    "💻 Converts code changes into SQL statements and applies them to current database (use for development)"
  )
  .addOption(
    new Option("--create-only", "Do not apply changes to database").default(
      false
    )
  )
  .addOption(
    new Option(
      "--node-bin <path/to/node/bin>",
      "Path to Node binary if using portable Node or a non-default installation"
    )
      .env("NODE_BIN")
      .default(DEFAULT_APICULT_PARAMETERS.nodeBin)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror <http://prisma-engines-mirror.url>",
      "Custom Prisma Engines Mirror URL"
    )
      .env("PRISMA_ENGINES_MIRROR")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirror)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror-port <port>",
      "Local Prisma Engines Mirror Port to use in case no PRISMA_ENGINES_MIRROR is defined"
    )
      .argParser(intParser)
      .env("PRISMA_ENGINES_MIRROR_PORT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirrorPort)
  )
  .addOption(
    new Option("--max-old-space-size <MB>", "Limit Node.js RAM memory usage")
      .argParser(intParser)
      .env("MAX_OLD_SPACE_SIZE")
      .default(DEFAULT_APICULT_PARAMETERS.maxOldSpaceSize)
  )

  .addOption(
    new Option(
      "--postgresql-extensions <extension 1>[,<extension 2>[...,<extension N>]]",
      "PostgreSQL extensions to enable"
    ).env("POSTGRESQL_EXTENSIONS")
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("patch", options, args)
  );

program
  .command("deploy")
  .description(
    "🎢 Deploys all SQL statements to the current database (use for production)"
  )
  .addOption(
    new Option(
      "--node-bin <path/to/node/bin>",
      "Path to Node binary if using portable Node or a non-default installation"
    )
      .env("NODE_BIN")
      .default(DEFAULT_APICULT_PARAMETERS.nodeBin)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror <http://prisma-engines-mirror.url>",
      "Custom Prisma Engines Mirror URL"
    )
      .env("PRISMA_ENGINES_MIRROR")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirror)
  )
  .addOption(
    new Option("--max-old-space-size <MB>", "Limit Node.js RAM memory usage")
      .argParser(intParser)
      .env("MAX_OLD_SPACE_SIZE")
      .default(DEFAULT_APICULT_PARAMETERS.maxOldSpaceSize)
  )
  .addOption(
    new Option(
      "--prisma-engines-mirror-port <port>",
      "Local Prisma Engines Mirror Port to use in case no PRISMA_ENGINES_MIRROR is defined"
    )
      .argParser(intParser)
      .env("PRISMA_ENGINES_MIRROR_PORT")
      .default(DEFAULT_APICULT_PARAMETERS.prismaEnginesMirrorPort)
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("deploy", options, args)
  );

program
  .command("studio")
  .description("🧪 Executes Prisma Studio web database editor")
  .addOption(
    new Option("--max-old-space-size <MB>", "Limit Node.js RAM memory usage")
      .argParser(intParser)
      .env("MAX_OLD_SPACE_SIZE")
      .default(DEFAULT_APICULT_PARAMETERS.maxOldSpaceSize)
  )
  .action(
    async (options: Record<string, any>, { args }) =>
      await startCommand("studio", options, args)
  );

program.parse();

async function startCommand(
  command: ApicultCommand,
  options: Record<string, any>,
  args: string[] = []
): Promise<void> {
  const postgresqlExtensions: string[] =
    options?.postgresqlExtensions?.split(",")?.map((item) => item.trim()) ||
    DEFAULT_APICULT_PARAMETERS.postgresqlExtensions;

  const extendedOptions = {
    ...DEFAULT_APICULT_PARAMETERS,
    ...options,
    postgresqlExtensions,
  };

  const parameters = {
    ...extendedOptions,
    port: safeNumber(extendedOptions.port),
    depthLimit: safeNumber(extendedOptions.depthLimit),
    prismaTransactionTimeout: safeNumber(
      extendedOptions.prismaTransactionTimeout
    ),
    prismaTransactionMaxWait: safeNumber(
      extendedOptions.prismaTransactionMaxWait
    ),
    prismaEnginesMirrorPort: safeNumber(
      extendedOptions.prismaEnginesMirrorPort
    ),
    maxOldSpaceSize: safeNumber(extendedOptions.maxOldSpaceSize),
    corsAllowedOrigins: options.corsAllowedOrigins
      ? uniq(
          map(flatten([options.corsAllowedOrigins.split(",")]), (item) =>
            item.trim()
          )
        )
      : undefined,
  } as ApicultParameters;

  log.debug(`Executing \`${command}\` command...`);

  const apicult = await init(parameters);

  // If `apicult` is null, Prisma Client is not initialized and it has to be reexecuted
  if (!apicult) {
    return reexecuteCommand().catch((e) => {
      log.error(e);
    });
  }

  let doRetry = false;

  switch (command) {
    case "start":
      doRetry = await start(apicult, parameters, args);
      break;

    case "patch":
      doRetry = await patch(apicult, parameters, args);
      break;

    case "deploy":
      doRetry = await deploy(apicult, parameters, args);
      break;

    case "studio":
      doRetry = await studio(apicult, parameters, args);
      break;

    case "prisma":
      doRetry = await prisma(apicult, parameters, args);
      break;
  }

  if (doRetry) {
    log.info(`Taking a deep breath and reexecuting \`${command}\` command...`);

    return reexecuteCommand().catch((e) => {
      log.error(e);
    });
  }
}

function safeNumber(value: number | string) {
  return typeof value === "number" ? value : parseInt(value, 10) || 0;
}

async function reexecuteCommand() {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.argv[0], process.argv.slice(1), {
      stdio: "inherit",
    });

    child.on("error", reject);

    child.on("close", resolve);
  });
}
