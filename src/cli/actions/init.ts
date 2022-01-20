// dependencies
import { existsSync, writeFileSync, copySync } from "fs-extra";
import { resolve } from "path";
// classes
import type { PersimonParameters } from "../../classes/Persimon";

// utils
import { prismaSchema } from "../../lib/utils/executePrismaCommand";
import initDefaultPrismaSchema from "../../lib/prisma/initDefaultPrismaSchema";
import initDefaultTypescriptConfig from "../../lib/utils/initDefaultTypescriptConfig";
import hasTypescript from "../../lib/utils/detectTypescript";
import executePrismaCommand from "../../lib/utils/executePrismaCommand";

const configFile = ".persimon/persimon.config.json";

export default async (params: PersimonParameters) => {
  const oldTypescriptParam = params.typescript;
  const oldTsConfigParam = params.tsConfig;

  // Generate a default empty Prisma schema if Prisma schema does not exist
  if (!existsSync(prismaSchema)) {
    initDefaultPrismaSchema();
  }

  // Generate a new Prisma client
  if (!params.fast) {
    executePrismaCommand("generate");
    
      copySync(
        "./node_modules/.prisma",
        "./node_modules/persimon/node_modules/.prisma",
        { overwrite: true }
      );
  }

  // Check if there is any TypeScript file in the src folder
  const existsConfig = existsSync(configFile);

  if (!existsConfig) {
    params.typescript = hasTypescript("./src");
    console.log(
      params.typescript ? "💙 TypeScript detected." : "💛 JavaScript detected."
    );
  }

  if (params.typescript && !existsSync(params.tsConfig)) {
    console.log(
      "No tsconfig.json file detected. Generating a new tsconfig.json at the root project folder."
    );
    initDefaultTypescriptConfig();
    params.tsConfig = "tsconfig.json";
  }

  try {
  } catch {}

  if (
    oldTypescriptParam !== params.typescript ||
    oldTsConfigParam !== params.tsConfig
  ) {
    writeFileSync(
      configFile,
      JSON.stringify({
        ...(require(resolve(configFile)) || {}),
        typescript: params.typescript,
        tsConfig: params.tsConfig,
      })
    );
  }

  return params;
};
