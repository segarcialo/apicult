/**
 * Copy prisma generated files from main node modules folder
 * into apicult's node modules prisma folder
 *
 * Only necessary when developing Apicult with a `yarn link`
 */

import { copySync } from "fs-extra";
import { resolve } from "path";

import { Apicult } from "@/classes/Apicult";

export default function copyPrismaModulesFolder(apicult: Apicult) {
  copySync(
    resolve(apicult.nodeModulesDir, ".prisma"),
    resolve(apicult.apicultNodeModulesDir, ".prisma"),
    { overwrite: true, recursive: true }
  );
}
