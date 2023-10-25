import { copySync } from "fs-extra";
import { includes } from "lodash";
import { resolve } from "node:path";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultCliParameters } from "@/cli";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";

export default async function patch(
  apicult: Apicult,
  params: ApicultCliParameters,
  args: string[]
) {
  let doRetry = false;

  /**
   * Copy migration files from migrationsDir to schemaDir,
   * since schemaDir is in node_modules by default and it is volatile,
   * but migration files reside on migrationsDir
   */
  const migrationsSchemaDir = resolve(apicult.schemaDir, "migrations");
  copySync(apicult.migrationsDir, migrationsSchemaDir, {
    overwrite: true,
    recursive: true,
  });

  try {
    await executePrismaCommand({
      apicult,
      verbose: true,
      command: "migrate dev",
      args: params?.createOnly ? ["--create-only"] : [],
    }).catch((e) => {
      log.error(e);
      doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
    });

    /**
     * Copy migration files from schemaDir back to migrationsDir
     */
    copySync(migrationsSchemaDir, apicult.migrationsDir, {
      overwrite: true,
      recursive: true,
    });
  } catch (e) {
    doRetry = includes(e.toString(), "@prisma/client did not initialize yet");
    log.error(e);
  }

  return doRetry;
}
