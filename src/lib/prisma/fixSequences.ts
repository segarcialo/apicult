/**
 * Serial sequences for PostgreSQL get bugged when seeding data and restart to 1
 * When running Apicult with `--fix-sequences`, every sequence in the database gets fixed
 *
 * Official PostgreSQL Docs: https://wiki.postgresql.org/wiki/Fixing_Sequences
 */

import { isEmpty, map } from "lodash";

import { Apicult, log } from "@/classes/Apicult";

const QUERY = `
SELECT 
     quote_ident(PGT.schemaname) || '.' || quote_ident(S.relname) as sequence_name,
     quote_ident(PGT.schemaname) || '.' || quote_ident(T.relname) as table_name,
     quote_ident(C.attname) as attribute_name
FROM pg_class AS S,
     pg_depend AS D,
     pg_class AS T,
     pg_attribute AS C,
     pg_tables AS PGT
WHERE S.relkind = 'S'
    AND S.oid = D.objid
    AND D.refobjid = T.oid
    AND D.refobjid = C.attrelid
    AND D.refobjsubid = C.attnum
    AND T.relname = PGT.tablename
ORDER BY S.relname;`;

type QueryListResult = {
  sequence_name: string;
  table_name: string;
  attribute_name: string;
}[];

type QueryCountResult = {
  next_val: number;
}[];

export async function fixSequences(apicult: Apicult) {
  if (!apicult.fixSequences) {
    log.debug("No sequences will be fixed as `fixSequences` is `false`");
    return;
  }

  const { context } = apicult;

  context.db.$transaction(
    async (trx) => {
      const queryListResult = (await trx
        .$queryRawUnsafe(QUERY)
        .catch((e: any) => {
          log.error(e);
          return [] as QueryListResult;
        })) as QueryListResult;

      if (isEmpty(queryListResult)) {
        log.debug("No sequences found in database");
        return;
      }

      // Each item is a query that must be executed
      for await (const item of queryListResult) {
        try {
          const countQuery = `select coalesce(max(${item.attribute_name}), 1) as next_val from ${item.table_name};`;
          log.trace(countQuery);

          const countQueryResult = (await trx
            .$queryRawUnsafe(countQuery)
            .catch((e: any) => {
              log.error(e);
              return [] as QueryCountResult;
            })) as QueryCountResult;

          const alterSequenceQuery = `ALTER SEQUENCE ${item.sequence_name} RESTART WITH ${countQueryResult[0].next_val};`;
          log.trace(alterSequenceQuery);
          await trx.$queryRawUnsafe(alterSequenceQuery).catch();

          await trx.$queryRawUnsafe(countQuery).catch();
        } catch (e) {
          log.error(e);
        }
      }
    },
    {
      maxWait: apicult.prismaTransactionMaxWait,
      timeout: apicult.prismaTransactionTimeout,
    }
  );
}
