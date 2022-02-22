import { reduce, isEmpty, includes } from "lodash";

import type { Persimon } from "../../classes/Persimon";
import type { PersimonSeed } from "../../classes/Seed";

export default async function seedPrismaData(persimon: Persimon) {
  const seeds = reduce(
    persimon.models,
    (memo: PersimonSeed[], model) => {
      if (!model.seed) {
        return memo;
      }

      return [...memo, model.seed];
    },
    []
  ).sort((prev, curr) => {
    return includes(prev.after, curr.model.name) ? 1 : -1;
  });

  const db = persimon.context.db as any;

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];

    if (isEmpty(seed.data)) {
      continue;
    }

    if (seed.options.truncate) {
      await db[seed.model.singularName].deleteMany();
    }

    await db[seed.model.singularName].createMany({
      data: seed.data,
      skipDuplicates: seed.options.skipDuplicates,
    });

    const primaryKey = seed.model.attributes[seed.model.primaryKey];

    if (primaryKey.autoIncrement) {
      // Reset table PostgreSQL sequence ID so there are no overlaps
      await db.$queryRawUnsafe(
        `SELECT pg_catalog.setval(pg_get_serial_sequence('${seed.model.tableName}', '${primaryKey.columnName}'), coalesce(MAX("${primaryKey.columnName}"), 0) + 1, false) FROM "${seed.model.tableName}"`
      );
    }
  }
}
