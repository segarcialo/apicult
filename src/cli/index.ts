#!/usr/bin/env node

// dependencies
import { config as loadEnv } from "dotenv";
import { existsSync } from "fs";
import { has, snakeCase } from "lodash";
import minimist from "minimist";
import { resolve } from "path";

// actions
import init from "./actions/init";
import prisma from "./actions/prisma";
import start from "./actions/start";

// types
import type { PersimonParameters } from "../classes/Persimon";

// self-invoked function
(async (): Promise<void> => {
  if (!existsSync("./src")) {
    console.error("⚠ Please, make sure all your code is in a `./src` folder.");
    return process.exit(0);
  }

  loadEnv();

  const args = process.argv.slice(2);
  const parsedArgs = minimist(args);

  let config: any;
  try {
    config = require(resolve(".persimon/persimon.config.json"));
  } catch {
    config = {};
  }

  const getConfig = (key: string): any =>
    (has(parsedArgs, key) && parsedArgs[key]) ||
    (has(process.env, snakeCase(key).toUpperCase()) &&
      process.env[snakeCase(key).toUpperCase()]) ||
    (has(config, key) && config[key]) ||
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
    runCommand: getConfig("runCommand") || "tsc",
    typescript: getConfig("typescript") || false,
    tsConfig: getConfig("tsConfig") || "tsconfig.json",
    prismaSchema: getConfig("prismaSchema"),
    debug: Boolean(getConfig("debug")),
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
