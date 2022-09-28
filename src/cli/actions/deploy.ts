import { copySync } from "fs-extra";
import { resolve } from "path";

import { PersimonCliParameters } from "../";
import { Persimon } from "../../classes/Persimon";
import executePrismaCommand from "../../lib/prisma/executePrismaCommand";

export default async function deploy(
  persimon: Persimon,
  params: PersimonCliParameters,
  args: string[]
) {
  /**
   * Move migration files from migrationsDir to schemaDir,
   * since schemaDir is in node_modules by default and it is volatile,
   * but migration files reside on migrationsDir
   */
  const dest = resolve(persimon.schemaDir, "migrations");
  copySync(persimon.migrationsDir, dest, { overwrite: true, recursive: true });

  try {
    executePrismaCommand({
      command: "migrate deploy",
      persimon,
      verbose: true,
    });
  } catch (e) {
    console.error(e);
  }
}
