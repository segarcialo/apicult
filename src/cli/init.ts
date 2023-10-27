import { copySync, existsSync, readFileSync, writeFileSync } from "fs-extra";
import { includes } from "lodash";
import { resolve } from "node:path";

import { Apicult, log } from "@/classes/Apicult";
import { hashFile } from "@/lib/crypto/hash";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

import { ApicultCliParameters } from "./";

/**
 * Creates a new Apicult instance and performs any initialization action:
 * 1. Calls `apicult.initialize()` to set up all Apicult working directories
 * 2. Calculates new Prisma schema hashfile to check if Prisma clients need to be regenerated
 * 3. Checks if Prisma schema has changed or Prisma client is not initialized
 *   3.1. If it is, keeps with the execution
 *   3.2. If it is not, generates it and saves the new Prisma schema hash
 */
export default async function init(params: ApicultCliParameters) {
  const { verbose } = params;
  const apicult = new Apicult(params);
  await apicult.initialize();

  let oldPrismaSchema: string = undefined;

  if (existsSync(apicult.hashFile)) {
    try {
      oldPrismaSchema = readFileSync(apicult.hashFile).toString();
    } catch {
      oldPrismaSchema = undefined;
    }
  }

  const newPrismaSchema = (await hashFile(apicult.prismaSchemaFile)) || "";

  if (
    !isPrismaClientInitialized(apicult) ||
    !oldPrismaSchema ||
    !newPrismaSchema ||
    oldPrismaSchema !== newPrismaSchema
  ) {
    // Generate new Prisma client
    await executePrismaCommand({
      apicult,
      verbose,
      command: "generate",
      args: [],
    });

    // Save new Prisma schema hash
    writeFileSync(apicult.hashFile, newPrismaSchema);

    try {
      // Copy `node_modules/.prisma` folder from client project to Apicult project
      // so it is always up to date and there is no path error.
      copySync(
        resolve(apicult.nodeModulesDir, ".prisma"),
        resolve(apicult.apicultNodeModulesDir, ".prisma"),
        {
          recursive: true,
          overwrite: true,
        }
      );
    } catch (err) {
      log.error(
        `Could not copy ${resolve(
          apicult.nodeModulesDir,
          ".prisma"
        )} into ${resolve(apicult.apicultNodeModulesDir, ".prisma")}`
      );
    }

    // If no Apicult instance is returned, process will start again.
    // In the next execution, Prisma client will already be generated and Prisma schema
    // hashed will match, so it would not enter inside this `if` again
    return undefined;
  }

  return apicult;
}

/**
 * Checks if Prisma client is initialized by checking the content of the file
 */
function isPrismaClientInitialized(
  apicult: Pick<Apicult, "nodeModulesDir" | "apicultNodeModulesDir">
) {
  const notInitializedMessage = "@prisma/client did not initialize yet";

  try {
    const apicultDotPrismaIndex = resolve(
      apicult.apicultNodeModulesDir,
      ".prisma/client/index.js"
    );

    if (!existsSync(apicultDotPrismaIndex)) {
      return false;
    }

    const apicultDotPrismaIndexContent = readFileSync(
      apicultDotPrismaIndex
    ).toString();

    if (includes(apicultDotPrismaIndexContent, notInitializedMessage)) {
      return false;
    }

    const nodeModulesDotPrismaIndex = resolve(
      apicult.nodeModulesDir,
      ".prisma/client/index.js"
    );

    if (!existsSync(nodeModulesDotPrismaIndex)) {
      return false;
    }

    const nodeModulesDotPrismaIndexContent = readFileSync(
      nodeModulesDotPrismaIndex
    ).toString();

    if (includes(nodeModulesDotPrismaIndexContent, notInitializedMessage)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
