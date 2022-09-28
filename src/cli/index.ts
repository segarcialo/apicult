#!/usr/bin/env node

// dependencies
import { Command, Option } from "commander";
import { config as loadEnv } from "dotenv";
import { existsSync } from "fs";
import { has, snakeCase } from "lodash";

import { PersimonParameters } from "../classes/Persimon";
import { intParser } from "../lib/utils/commander";
import deploy from "./actions/deploy";
import patch from "./actions/patch";
import prisma from "./actions/prisma.js";
import start from "./actions/start";
import init from "./init";

const packageJson = require("../../package.json");

const program = new Command(packageJson.name);

type PersimonCommand = "start" | "prisma" | "patch" | "deploy";

export interface PersimonCliParameters extends PersimonParameters {
  createOnly?: boolean;
}

loadEnv();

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
  .description("🍊 Starts a Persimon server")
  .addOption(
    new Option(
      "-e, --environment",
      "Environment in which the application may run"
    ).default("development")
  )
  .addOption(new Option("-v, --verbose", "Verbose mode").default(false))
  .addOption(
    new Option(
      "-d, --debug",
      "Debug mode. Includes verbose output and further configuration data"
    ).default(false)
  )
  .addOption(
    new Option(
      "-s, --seed",
      "Seed database on start with *.seed.{js|ts} files"
    ).default(false)
  )
  .addOption(
    new Option("-p, --port <port>", "Port to listen for HTTP(s) requests")
      .default(2000)
      .argParser(intParser)
  )
  .addOption(
    new Option(
      "--jwt-secret <secret>",
      "JWT Secret for encrypting JWT tokens. Changing this will invalidate previous JWT tokens"
    ).default("persimon")
  )
  .addOption(
    new Option(
      "-c, --ssl-cert </path/to/cert>",
      "Path to SSL certificate for HTTPS. Use in conjunction with `-k | --ssl-key`"
    )
  )
  .addOption(
    new Option(
      "-k, --ssl-key </path/to/key>",
      "Path to SSL key for HTTPS. Use in conjunction with `-c | --ssl-cert`"
    )
  )
  .addOption(
    new Option(
      "--fix-sequences",
      "Reset all serial sequences from database to the current number of rows in each table"
    ).default(false)
  )
  .addOption(
    new Option(
      "--schema-dir </path/to/schema/dir>",
      "Directory where GraphQL and Prisma schemas will be generated"
    ).default("node_modules/.persimon/schemas")
  )
  .addOption(
    new Option(
      "--dist-dir </path/to/dist/dir>",
      "Directory where transpiled code will be generated"
    ).default("node_modules/.persimon/dist")
  )
  .addOption(
    new Option(
      "--src-dir </path/to/src/dir>",
      "Directory where source code is"
    ).default("src")
  )
  .addOption(
    new Option(
      "--uploads-dir </path/to/uploads/dir>",
      "Directory where uploaded files will be stored"
    ).default("uploads")
  )
  .addOption(
    new Option(
      "--migrations-dir </path/to/migrations/dir>",
      "Directory where Prisma migration files will be generated"
    ).default("migrations")
  )
  .addOption(
    new Option(
      "--ts-config </path/to/config/dir>",
      "Path to tsconfig.json"
    ).default("tsconfig.json")
  )
  .addOption(
    new Option(
      "--depth-limit </path/to/config/dir>",
      "Depth limit for nested GraphQL queries"
    ).default(10)
  )
  .action(async (options: Record<string, any>, { args }) =>
    executeCommand("start", options, args)
  );

// Prisma command
program
  .command("prisma")
  .description("🔼 Uses underlying Prisma client (use at your own risk!)")
  .option("-s, --schema </path/to/prisma.schema>", "Path to schema.prisma file")
  .action(async (options: Record<string, any>, { args }) =>
    executeCommand("prisma", options, args)
  );

program
  .command("patch")
  .description(
    "💻 Converts code changes into SQL statements and applies them to current database (use for development)"
  )
  .option("--create-only", "Do not apply changes to database", false)
  .action(async (options: Record<string, any>, { args }) =>
    executeCommand("patch", options, args)
  );

program
  .command("deploy")
  .description(
    "🎢 Deploys all SQL statements to the current database (use for production)"
  )
  .action(async (options: Record<string, any>, { args }) =>
    executeCommand("deploy", options, args)
  );

program.parse();

async function executeCommand(
  command: PersimonCommand,
  options: Record<string, any>,
  args: string[] = []
): Promise<void> {
  if (!existsSync("./src")) {
    console.error("⚠ Please, make sure all your code is in your `src` folder.");
    return process.exit(0);
  }

  /**
   * Function to get config parameters. Priority order (higher to lower) is:
   * 1. Command line arguments
   * 2. Environment variables in CONSTANT_CASE (aka upper snake_case)
   * 3. Config file in camelCase
   *
   * Switch/case is repeated as booleans are parsed in a different way
   */
  const getConfig = function <T = string>(
    key: string,
    returnType: "string" | "number" | "boolean" = "string"
  ): T | undefined {
    //1. Command line arguments
    if (has(options, [key])) {
      const raw = (options[key] || "").toString().trim();

      switch (returnType) {
        case "string":
          return raw as T;
        case "number":
          return parseInt(`${raw}`, 10) as T;
        case "boolean":
          return Boolean(raw) as T;
      }
    }

    // 2. Environment variables in CONSTANT_CASE (aka upper snake_case)
    const constantCaseKey = snakeCase(key).toUpperCase();

    if (has(process.env, constantCaseKey)) {
      const raw = (process.env.constantCaseKey || "").toString().trim();

      switch (returnType) {
        case "string":
          return raw.toString().trim() as T;
        case "number":
          return parseInt(`${raw}`, 10) as T;
        case "boolean":
          return (raw.toUpperCase() === "TRUE") as T;
      }
    }

    // 3. Config file in camelCase

    return undefined;
  };

  const parameters: PersimonCliParameters = {
    environment:
      getConfig<string>("environment") || getConfig<string>("nodeEnv"),
    verbose: getConfig<boolean>("verbose", "boolean"),
    seed: getConfig<boolean>("seed", "boolean"),
    port: getConfig<number>("port", "number"),
    jwtSecret: getConfig<string>("jwtSecret"),
    sslCert: getConfig<string>("sslCert"),
    sslKey: getConfig<string>("sslKey"),
    debug: getConfig<boolean>("debug", "boolean"),
    createOnly: getConfig<boolean>("createOnly", "boolean"),
    fixSequences: getConfig<boolean>("fixSequences", "boolean"),
    schemaDir: getConfig<string>("schemaDir"),
    distDir: getConfig<string>("distDir"),
    srcDir: getConfig<string>("srcDir"),
    uploadsDir: getConfig<string>("srcDir"),
    migrationsDir: getConfig<string>("migrationsDir"),
    tsConfig: getConfig<string>("tsConfig"),
    depthLimit: getConfig<number>("depthLimit", "number"),
  };

  const persimon = await init(parameters);

  switch (command) {
    case "start":
      return start(persimon, parameters, args);

    case "patch":
      return patch(persimon, parameters, args);

    case "deploy":
      return deploy(persimon, parameters, args);

    case "prisma":
      return prisma(persimon, parameters, args);
  }
}
