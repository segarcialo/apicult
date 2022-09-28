import { existsSync } from "fs";
import { moveSync } from "fs-extra";
import { resolve } from "path";

import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/prisma/executePrismaCommand";

export default async function patch(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  const commandParams = params?.createOnly ? "--create-only" : "";
  try {
    executePrismaCommand({
      persimon,
      verbose: true,
      command: `migrate dev ${commandParams}`,
    });

    /**
     * Move migrated files from schemaDir to migrationsDir,
     * since schemaDir is in node_modules by default and it is volatile
     */
    const source = resolve(persimon.schemaDir, "migrations");
    if (existsSync(source)) {
      moveSync(source, persimon.migrationsDir);
    }
  } catch (e) {
    console.error(e);
  }
}
