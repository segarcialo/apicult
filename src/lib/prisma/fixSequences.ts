/**
 * Serial sequences for PostgreSQL get bugged when seeding data and restart to 1
 * When running Apicult with `--fix-sequences`, every sequence in the database gets fixed
 *
 * Official PostgreSQL Docs: https://wiki.postgresql.org/wiki/Fixing_Sequences
 */

import { Apicult, log } from "@/classes/Apicult";
import { isEmpty } from "@/lib/utils/lodash";

let alreadyFixed = false;

/**
 * select setVal('schema.sequence_name', 1, false) <-- "false" here is important
 * Third parameter specifies if the current value is already used or not
 * Value `false` tells Postgres to use id=1 for next record. Otherwise, serials will start at `2`
 */
const QUERY = String`
    SELECT 
        'SELECT SETVAL(' ||
          quote_literal(quote_ident(sequence_namespace.nspname) || '.' || quote_ident(class_sequence.relname)) ||
          ', COALESCE(MAX(' ||quote_ident(pg_attribute.attname)|| '), 1), MAX(id) is not null) FROM ' ||
          quote_ident(table_namespace.nspname)|| '.'||quote_ident(class_table.relname)|| ';' as query
    FROM pg_depend 
        INNER JOIN pg_class AS class_sequence
            ON class_sequence.oid = pg_depend.objid 
                AND class_sequence.relkind = 'S'
        INNER JOIN pg_class AS class_table
            ON class_table.oid = pg_depend.refobjid
        INNER JOIN pg_attribute 
            ON pg_attribute.attrelid = class_table.oid
                AND pg_depend.refobjsubid = pg_attribute.attnum
        INNER JOIN pg_namespace as table_namespace
            ON table_namespace.oid = class_table.relnamespace
        INNER JOIN pg_namespace AS sequence_namespace
            ON sequence_namespace.oid = class_sequence.relnamespace
    ORDER BY sequence_namespace.nspname, class_sequence.relname;
`
  .replace(/\n/gim, " ")
  .replace(/\t/gim, " ");

type QueryListResult = {
  query: string;
}[];

type QuerySetValResult = {
  setval: number;
}[];

export async function fixSequences(apicult: Apicult, force?: boolean) {
  if (!apicult.fixSequences) {
    log.debug("No sequences will be fixed as `fixSequences` is `false`");
    return;
  }

  if (alreadyFixed && !force) {
    log.trace("Sequences were already fixed, so will not be fixed again.");
    return;
  }
  if (alreadyFixed && force) {
    log.trace(
      "Sequences were already fixed, but they are forced to be fixed again."
    );
  }

  const { context } = apicult;

  log.trace(QUERY);
  const queryListResult = (await context.db
    .$queryRawUnsafe(QUERY)
    .catch((e: any) => {
      log.error(e);
      return [] as QueryListResult;
    })) as QueryListResult;

  if (isEmpty(queryListResult)) {
    log.trace("No sequences found in database");
    return;
  }

  // Each item is a query that must be executed
  for await (const { query } of queryListResult) {
    try {
      log.trace(query);
      const result = (await context.db.$queryRawUnsafe(
        query
      )) as QuerySetValResult;
      log.trace(result[0].setval);
    } catch (e) {
      log.error(e);
      throw e;
    }
  }

  alreadyFixed = true;

  log.trace(`${queryListResult.length} sequences fixed successfully`);
}
