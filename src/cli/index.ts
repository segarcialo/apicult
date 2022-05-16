#!/usr/bin/env node

// dependencies
import { Command, Option } from "commander";
import { config as loadEnv } from "dotenv";
import { existsSync, readFileSync } from "fs";
import { has, snakeCase } from "lodash";
import minimist from "minimist";
import { resolve } from "path";

import { intParser } from "../lib/utils/commander";
import init from "./actions/init";
import prisma from "./actions/prisma.js";
import start from "./actions/start";

const packageJson = require("../../package.json");

const program = new Command(packageJson.name);

// https://www.npmjs.com/package/commander
program
  .description(packageJson.description)
  .version(packageJson.version, "-v, --version")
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
    new Option(
      "-f, --fast",
      "Do not transpile code (use only if no code is changed)"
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
  .helpOption("-h, --help", "Shows this help menu")
  .configureHelp({
    sortSubcommands: true,
    sortOptions: true,
  })
  .showSuggestionAfterError()
  .showHelpAfterError("(add --help for additional information)");

// self-invoked function
(async (): Promise<void> => {
  if (!existsSync("./src")) {
    console.error("⚠ Please, make sure all your code is in a `./src` folder.");
    return process.exit(0);
  }

  loadEnv();

  const hashFile = resolve(".persimon/.md5");
  let prismaSchema: string = undefined;

  if (existsSync(hashFile)) {
    try {
      prismaSchema = readFileSync(hashFile).toString();
    } catch {
      prismaSchema = undefined;
    }
  }

  program.parse();

  const args = process.argv.slice(2);
  const parsedArgs = program.opts();

  const getConfig = (key: string): any =>
    (has(parsedArgs, key) && parsedArgs[key]) ||
    (has(process.env, snakeCase(key).toUpperCase()) &&
      process.env[snakeCase(key).toUpperCase()]);
  null;

  const parameters = await init({
    args: args.slice(1),
    verbose: Boolean(getConfig("verbose")) || Boolean(getConfig("debug")),
    seed: Boolean(getConfig("seed")),
    fast: Boolean(getConfig("fast")),
    port: parseInt(getConfig("port"), 10),
    jwtSecret: getConfig("jwtSecret"),
    sslCert: getConfig("sslCert"),
    sslKey: getConfig("sslKey"),
    debug: Boolean(getConfig("debug")),
    prismaSchema,
  });

  const safeAction = (args[0] || "").trim().toLowerCase();

  switch (safeAction) {
    case "start":
      return start(parameters);

    case "prisma":
      return prisma(parameters);

    default:
      // TODO Menú de HELP
      throw new Error(`Acción ${safeAction} no válida.`);
  }
})();
