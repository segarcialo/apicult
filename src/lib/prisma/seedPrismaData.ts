import { includes, isEmpty, padEnd, reduce } from "lodash";

import type { Persimon } from "../../classes/Persimon";
import type { PersimonSeed } from "../../classes/Seed";

export default async function seedPrismaData(persimon: Persimon) {
  let longestModelNameLength = 15;

  const seeds = reduce(
    persimon.models,
    (memo: PersimonSeed[], model) => {
      if (!model.seed || isEmpty(model.seed.data) || model.seed.disabled) {
        return memo;
      }

      if (model.name.length > longestModelNameLength) {
        longestModelNameLength = model.name.length;
      }

      return [...memo, model.seed];
    },
    []
  ).sort((prev, curr) => {
    return includes(prev.after, curr.model.name) ? 1 : -1;
  });

  const db = persimon.context.db as any;

  if (isEmpty(seeds)) {
    console.debug("\n🌱 No seeds detected.");
    return;
  }

  console.info(`\n🌱 ${seeds.length} models with seeds detected:`);

  let totalRecords = 0;

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    totalRecords += seed.data.length;

    const displayName = padEnd(seed.model.name, longestModelNameLength);

    if (seed.options.truncate) {
      console.debug(
        `\t${displayName} — Table \`${seed.model.tableName}\` was truncated before inserting records.`
      );

      await db[seed.model.singularName].deleteMany();
    }

    await db[seed.model.singularName].createMany({
      data: seed.data,
      skipDuplicates: seed.options.skipDuplicates,
    });

    console.info(
      `\t${displayName} — ${seed.data.length} records were created.`
    );

    const primaryKey = seed.model.attributes[seed.model.primaryKey];

    if (primaryKey.autoIncrement) {
      // Reset table PostgreSQL sequence ID so there are no overlaps
      await db.$queryRawUnsafe(
        `SELECT pg_catalog.setval(pg_get_serial_sequence('${seed.model.tableName}', '${primaryKey.columnName}'), coalesce(MAX("${primaryKey.columnName}"), 0) + 1, false) FROM "${seed.model.tableName}"`
      );
    }
  }

  console.info(`\n🌻 Database seeded with a total of ${totalRecords} records.`);
}
