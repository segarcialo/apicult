import { copySync, existsSync } from "fs-extra";
import { resolve } from "path";

import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/prisma/executePrismaCommand";

export default async function patch(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  /**
   * Copy migration files from migrationsDir to schemaDir,
   * since schemaDir is in node_modules by default and it is volatile,
   * but migration files reside on migrationsDir
   */
  const migrationsSchemaDir = resolve(persimon.schemaDir, "migrations");
  copySync(persimon.migrationsDir, migrationsSchemaDir, {
    overwrite: true,
    recursive: true,
  });

  const commandParams = params?.createOnly ? "--create-only" : "";
  try {
    executePrismaCommand({
      persimon,
      verbose: true,
      command: `migrate dev ${commandParams}`,
    });

    /**
     * Copy migration files from schemaDir back to migrationsDir
     */
    copySync(migrationsSchemaDir, persimon.migrationsDir, {
      overwrite: true,
      recursive: true,
    });
  } catch (e) {
    console.error(e);
  }
}
