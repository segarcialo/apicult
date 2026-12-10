import { copySync } from "fs-extra";
import { resolve } from "path";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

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
    const exitCode = await executePrismaCommand({
      command: "migrate deploy",
      apicult,
      verbose: true,
      args: [],
    });

    // Make `apicult deploy` fail when migrations fail,
    // so CI/CD pipelines stop instead of deploying with a half-migrated database
    if (exitCode !== 0) {
      log.error(`\`prisma migrate deploy\` failed with exit code ${exitCode}`);
      process.exitCode = exitCode;
    }
  } catch (e) {
    log.error(e);
    process.exitCode = 1;
  }

  return false;
}
