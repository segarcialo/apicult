import { each, filter, find, first, isEmpty, map, padEnd, reduce, sortBy } from "lodash";

import type { Persimon } from "../../classes/Persimon";
import type { PersimonSeed } from "../../classes/Seed";

export default async function seedPrismaData(persimon: Persimon) {
  let longestModelNameLength = 15;

  let seeds = reduce(
    persimon.models,
    (memo, model) => {
      if (!model.seed || isEmpty(model.seed.data) || model.seed.disabled) {
        return memo;
      }

      if (model.name.length > longestModelNameLength) {
        longestModelNameLength = model.name.length;
      }

      return [...memo, model.seed];
    },
    [] as PersimonSeed[]
  );
  //   .sort((prev, curr) => {
  //   // If current has no foreign keys, put if before previous (-1)
  //   if (isEmpty(curr.dependencies)) {
  //     return -1;
  //   }

  //   // If current has previous as foreign key, put current after (1)
  //   // If current does not have previous as foreign key, leave it as is (0)
  //   return includes(curr.dependencies, prev.model.name) ? 1 : 0;
  // });

  seeds = sortSeedsByDependencies(seeds);

  if (persimon.debug) {
    console.log(
      `Seed order:`,
      map(seeds, (s) => s.model.name)
    );

    each(seeds, (s) => {
      console.log(`${s.model.name} is after: ${s.dependencies.join(", ")}`);
    });
  }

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

    // TODO Remove this as Prisma should do it by itself. Also, only applies if database type is Postgres
    if (primaryKey.autoIncrement) {
      // Reset table PostgreSQL sequence ID so there are no overlaps
      await db.$queryRawUnsafe(
        `SELECT pg_catalog.setval(pg_get_serial_sequence('${seed.model.tableName}', '${primaryKey.columnName}'), coalesce(MAX("${primaryKey.columnName}"), 0) + 1, false) FROM "${seed.model.tableName}"`
      );
    }
  }

  console.info(`\n🌻 Database seeded with a total of ${totalRecords} records.`);
}

/**
 * Sort the PersimonSeed array by its foreign model dependencies,
 * so no seed will be inserted before its foreign models, avoiding
 * a foreign key contraint error
 */
function sortSeedsByDependencies(seeds: PersimonSeed[]) {
  // Put seeds without dependencies first
  const withoutDependencies = sortBy(
    filter(seeds, (s) => isEmpty(s.dependencies))
  );
  const withDependencies = sortBy(
    filter(seeds, (s) => !isEmpty(s.dependencies)),
    (s) => s.model.name
  );

  // If no dependencies, return the seed array in ascending alphabetic order
  if (isEmpty(withDependencies)) {
    return sortBy(withoutDependencies, (s) => s.model.name);
  }

  const orderedSeeds = reduce(
    withDependencies,
    (memo, seed) => {
      // Current model must be BEFORE dependenants
      const firstDependantPosition = reduce(
        memo,
        (memo2, item, i) => {
          const isDependant = !isEmpty(
            find(item.dependencies, (d) => d.name === seed.model.name)
          );

          return isDependant && i < memo2 ? i : memo2;
        },
        memo.length
      );

      return [
        ...memo.slice(0, firstDependantPosition),
        seed,
        ...memo.slice(firstDependantPosition),
      ];
    },
    [] as PersimonSeed[]
  );

  return [...withoutDependencies, ...orderedSeeds];
}
