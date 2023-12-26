import { copySync } from "fs-extra";
import { resolve } from "node:path";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";
import { deployViewMigrationsFile } from "@/lib/utils/viewDefinitions";

export default async function deploy(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  /**
   * Move migration files from migrationsDir to schemaDir,
   * since schemaDir is in node_modules by default and it is volatile,
   * but migration files reside on migrationsDir
   */
  const dest = resolve(apicult.schemaDir, "migrations");
  copySync(apicult.migrationsDir, dest, { overwrite: true, recursive: true });

  try {
    await executePrismaCommand({
      command: "migrate deploy",
      apicult,
      verbose: true,
      args: [],
    });
  } catch (e) {
    log.error(e);
  }

  /**
   * Execute view SQL definitions
   */
  await deployViewMigrationsFile(apicult);

  return false;
}
