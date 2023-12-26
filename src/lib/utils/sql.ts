import { existsSync, rmSync, writeFileSync } from "fs-extra";
import { readFileSync } from "node:fs";

import { Apicult, log } from "@/classes/Apicult";
import { isEmpty } from "@/lib/utils/lodash";

export function generateViewsMigrationFile(apicult: Apicult) {
  const views = apicult.models.filter((model) => model.isView);

  if (existsSync(apicult.viewDefinitionsFile)) {
    rmSync(apicult.viewDefinitionsFile);
  }

  if (isEmpty(views)) {
    return;
  }

  // TODO Sort views by dependencies

  const viewDefinitions = views
    .map((view) => view.viewSqlDefinition)
    .join("\n\n");

  writeFileSync(apicult.viewDefinitionsFile, viewDefinitions);
}

export async function deployViewMigrationsFile(apicult: Apicult) {
  const views = apicult.models.filter((model) => model.isView);

  if (isEmpty(views)) {
    log.trace(`No SQl views to create`);
    return;
  }

  log.trace(`${views.length} SQL views will be created:`);

  apicult.initializeContext();

  await apicult.context.db.$transaction(
    async (trx) => {
      for await (const view of views) {
        if (!view.viewSqlDefinition) {
          continue;
        }

        log.trace(`   * Creating view ${view.name}...`);

        await apicult.context.db
          .$queryRawUnsafe(view.viewSqlDefinition)
          .catch((e: any) => {
            log.error(`Error creating SQL views`);
            throw new Error(e);
          });
      }
    },
    {
      maxWait: apicult.prismaTransactionMaxWait,
      timeout: apicult.prismaTransactionTimeout,
    }
  );

  log.trace(`Views created sucessfully`);
}
