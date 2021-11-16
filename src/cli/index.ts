#!/usr/bin/env node

// dependencies
import minimist from "minimist";
import rc from "rc";
import { config as loadEnv } from "dotenv";
import { snakeCase } from "lodash";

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
  const rcConfig = rc("persimon");

  const getConfig = (key: string): any =>
    parsedArgs[key] ||
    process.env[`PERSIMON_${snakeCase(key).toUpperCase()}`] ||
    rcConfig[key];

  const parameters: PersimonParameters = {
    args: args.slice(1),
    verbose: Boolean(getConfig("verbose")),
    mock: Boolean(getConfig("mock")),
    fast: Boolean(getConfig("fast")),
    port: parseInt(getConfig("port"), 10),
    jwtSecret: getConfig("jwtSecret"),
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
