#!/usr/bin/env node

// dependencies
import { config as loadEnv } from "dotenv";
import { existsSync, readFileSync } from "fs";
import { has, snakeCase } from "lodash";
import minimist from "minimist";
import { resolve } from "path";

// actions
import init from "./actions/init";
import prisma from "./actions/prisma.js";
import start from "./actions/start";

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

  const args = process.argv.slice(2);
  const parsedArgs = minimist(args);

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
    schemaOnly: Boolean(getConfig("schemaOnly")),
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
