/**
 * Copy prisma generated files from main node modules folder
 * into persimon's node modules prisma folder
 *
 * Only necessary when developing Persimon with a `yarn link`
 */

import { copySync } from "fs-extra";
import { resolve } from "path";

import { Persimon } from "../../classes/Persimon";

export default function copyPrismaModulesFolder(persimon: Persimon) {
  copySync(
    resolve(persimon.nodeModulesDir, ".prisma"),
    resolve(persimon.persimonNodeModulesDir, ".prisma"),
    { overwrite: true, recursive: true }
  );
}
