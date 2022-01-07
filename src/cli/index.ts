#!/usr/bin/env node

// dependencies
import minimist from "minimist";
import { config as loadEnv } from "dotenv";
import { snakeCase } from "lodash";
import { resolve } from "path";

// actions
import start from "./actions/start";
import prisma from "./actions/prisma";

// types
import type { PersimonParameters } from "../classes/Persimon";

// self-invoked function
(async (): Promise<void> => {
  loadEnv();

  const args = process.argv.slice(2);
  const parsedArgs = minimist(args);

  let config: any;
  try {
    config = require(resolve("persimon.config.json"));
  } catch {
    config = {};
  }

  const getConfig = (key: string): any =>
    parsedArgs[key] ||
    process.env[snakeCase(key).toUpperCase()] ||
    config[key] ||
    null;

  const parameters: PersimonParameters = {
    args: args.slice(1),
    verbose: Boolean(getConfig("verbose")),
    seed: Boolean(getConfig("seed")),
    fast: Boolean(getConfig("fast")),
    port: parseInt(getConfig("port"), 10),
    jwtSecret: getConfig("jwtSecret"),
    sslCert: getConfig("sslCert"),
    sslKey: getConfig("sslKey"),
    runCommand: getConfig("runCommand") || "tsc",
  };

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
