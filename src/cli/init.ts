// dependencies
import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

// classes
import { Persimon } from "../classes/Persimon";
import copyPrismaModulesFolder from "../lib/prisma/copyPrismaModulesFolder";
// utils
import executePrismaCommand from "../lib/prisma/executePrismaCommand";
import generatePrismaSchema from "../lib/prisma/generatePrismaSchema";
import initDefaultPrismaSchema from "../lib/prisma/initDefaultPrismaSchema";
import { hashFile } from "../lib/utils/hash";
import transpile from "../lib/utils/transpiler";
import { PersimonCliParameters } from "./";

const nodeModulesPrismaSchema = "node_modules/.prisma/client/schema.prisma";

export default async (params: PersimonCliParameters) => {
  const { verbose } = params;

  // Initialize a Persimon client just to generate the Prisma schema
  // and to get folder directories to transpilate user's code
  const persimon = new Persimon(params);

  if (verbose) {
    console.log(`# of models = ${persimon.models.length}`);
    console.log(`# of controllers = ${persimon.controllers.length}`);
    console.log(`# of cron jobs = ${persimon.cronJobs.length}`);
    console.log(`# of rest endpoints = ${persimon.restEndpoints.length}`);
    console.log(`# of policies = ${persimon.policies.length}`);
    console.log(`# of seeds = ${persimon.seeds.length}`);
    console.log(`# of structs = ${persimon.structs.length}`);
    console.log(`# of scalars = ${persimon.scalars.length}`);
  }

  await transpile(persimon);

  /**
   * Ensure a Prisma schema exists
   * Only creates the schema if none exists
   */
  initDefaultPrismaSchema(persimon);

  // Generate the Prisma Schema with
  generatePrismaSchema(persimon, verbose);

  const hashFilePath = resolve(persimon.distDir, ".md5");
  let oldPrismaSchema: string = undefined;

  if (existsSync(hashFilePath)) {
    try {
      oldPrismaSchema = readFileSync(hashFilePath).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(persimon.prismaSchemaFile)) || "";

  if (
    !existsSync(nodeModulesPrismaSchema) ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    executePrismaCommand({ persimon, verbose, command: "generate" });
    copyPrismaModulesFolder(persimon);

    writeFileSync(hashFilePath, newPrismaSchema);
  }

  return persimon;
};
