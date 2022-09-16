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
      "-j, --jwt-secret <secret>",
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
      "-q, --fix-sequences",
      "Reset all serial sequences from database to the current number of rows in each table"
    ).default(false)
  )
  .action(async (options: Record<string, any>, { args }) =>
    executeCommand("start", options, args)
  );

// Prisma command
program
  .command("prisma")
  .description("🔼 Uses underlying Prisma client (use at your own risk!)")
  .option(
    "-s, --schema </path/to/prisma.schema>",
    "Path to schema.prisma file",
    ".persimon/schema.prisma"
  )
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
    console.error("⚠ Please, make sure all your code is in a `./src` folder.");
    return process.exit(0);
  }

  const getConfig = (key: string): any =>
    (has(options, key) && options[key]) ||
    (has(process.env, snakeCase(key).toUpperCase()) &&
      process.env[snakeCase(key).toUpperCase()]);
  null;

  const parameters: PersimonCliParameters = {
    verbose: Boolean(getConfig("verbose")) || Boolean(getConfig("debug")),
    seed: Boolean(getConfig("seed")),
    port: parseInt(getConfig("port"), 10),
    jwtSecret: getConfig("jwtSecret"),
    sslCert: getConfig("sslCert"),
    sslKey: getConfig("sslKey"),
    debug: Boolean(getConfig("debug")),
    createOnly: getConfig("createOnly"),
    fixSequences: getConfig("fixSequences"),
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
