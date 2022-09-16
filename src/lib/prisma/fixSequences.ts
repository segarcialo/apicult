/**
 * Serial sequences for PostgreSQL get bugged when seeding data and restart to 1
 * When running Persimon with `--fix-sequences`, every sequence in the database gets fixed
 *
 * Official PostgreSQL Docs: https://wiki.postgresql.org/wiki/Fixing_Sequences
 */

import { isEmpty, map } from "lodash";

import { Persimon } from "../../classes/Persimon";

const QUERY = `
SELECT 'SELECT SETVAL(' ||
       quote_literal(quote_ident(PGT.schemaname) || '.' || quote_ident(S.relname)) ||
       ', COALESCE(MAX(' ||quote_ident(C.attname)|| '), 1) ) FROM ' ||
       quote_ident(PGT.schemaname)|| '.'||quote_ident(T.relname)|| ';' as query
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

type QueryListResponse = { query: string }[];

export async function fixSequences(persimon: Persimon) {
  if (!persimon.fixSequences) {
    return;
  }

  const { context } = persimon;

  const queryResponse = (await context.db
    .$queryRawUnsafe(QUERY)
    .catch(() => [] as QueryListResponse)) as QueryListResponse;

  if (isEmpty(queryResponse)) {
    return;
  }

  // Each item is a query that must be executed
  const queries = map(queryResponse, "query");

  for (let i = 0; i < queries.length; i++) {
    const query = queries[i];

    if (persimon.debug) {
      console.log(query);
    }

    await context.db.$queryRawUnsafe(query).catch();
  }
}
