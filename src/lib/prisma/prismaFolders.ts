/**
 * Copy prisma generated files from main node modules folder
 * into apicult's node modules prisma folder
 *
 * Only necessary when developing Apicult with a `yarn link`
 */

import { existsSync, readFileSync } from "fs";
import { symlinkSync } from "fs-extra";
import { includes } from "lodash";
import { resolve } from "path";

import { Apicult } from "@/classes/Apicult";

const notInitializedMessage = "@prisma/client did not initialize yet";

export function linkPrismaFolders(
  apicult: Pick<Apicult, "nodeModulesDir" | "apicultNodeModulesDir">
) {
  if (!existsSync(resolve(apicult.apicultNodeModulesDir, ".prisma"))) {
    symlinkSync(
      resolve(apicult.nodeModulesDir, ".prisma"),
      resolve(apicult.apicultNodeModulesDir, ".prisma")
    );
  }

  if (!existsSync(resolve(apicult.nodeModulesDir, ".prisma"))) {
    symlinkSync(
      resolve(apicult.apicultNodeModulesDir, ".prisma"),
      resolve(apicult.nodeModulesDir, ".prisma")
    );
  }

  if (!existsSync(resolve(apicult.nodeModulesDir, "prisma"))) {
    symlinkSync(
      resolve(apicult.apicultNodeModulesDir, "prisma"),
      resolve(apicult.nodeModulesDir, "prisma")
    );
  }

  if (!existsSync(resolve(apicult.nodeModulesDir, "@prisma"))) {
    symlinkSync(
      resolve(apicult.apicultNodeModulesDir, "@prisma"),
      resolve(apicult.nodeModulesDir, "@prisma")
    );
  }
}

export function isPrismaClientInitialized(
  apicult: Pick<Apicult, "nodeModulesDir" | "apicultNodeModulesDir">
) {
  linkPrismaFolders(apicult);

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
