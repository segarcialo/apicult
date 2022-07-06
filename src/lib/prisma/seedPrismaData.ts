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

  seeds = sortSeedsByDependencies(seeds);

  if (persimon.debug) {
    console.log(
      `Seed order:`,
      map(seeds, (s) => s.model.name)
    );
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
    filter(
      seeds,
      (s) => isEmpty(s.dependencies) && isEmpty(s.nullableDependencies)
    )
  );
  const withDependencies = sortBy(
    filter(
      seeds,
      (s) => !isEmpty(s.dependencies) || !isEmpty(s.nullableDependencies)
    ),
    (s) => s.model.name
  );

  // If no dependencies, return the seed array in ascending alphabetic order
  if (isEmpty(withDependencies)) {
    return sortBy(withoutDependencies, (s) => s.model.name);
  }

  const orderedSeeds = reduce(
    [...withoutDependencies, ...withDependencies],
    (memo, seed) => {
      let lastDependencyPosition = 0;

      const firstDependantPosition = reduce(
        memo,
        (memo2, item, i) => {
          const isDependant = Boolean(
            find(item.dependencies, (d) => d.name === seed.model.name)
          );

          const isNullableDependant = Boolean(
            find(item.nullableDependencies, (d) => d.name === seed.model.name)
          );

          const isDependency = Boolean(
            find(seed.dependencies, (d) => d.name === seed.model.name)
          );

          if (!isDependant && !isNullableDependant && !isDependency) {
            return memo2;
          }

          // Current model must be BEFORE dependenants
          if (!isDependency || isNullableDependant) {
            return i < memo2 && i > lastDependencyPosition ? i : memo2;
          }

          lastDependencyPosition =
            i > lastDependencyPosition ? i : lastDependencyPosition;

          return lastDependencyPosition + 1;
        },
        memo.length
      );

      // Model must be BEFORE firstDependantPosition but AFTER lastDependencyPosition

      return [
        ...memo.slice(0, firstDependantPosition),
        seed,
        ...memo.slice(firstDependantPosition),
      ];
    },
    [] as PersimonSeed[]
  );

  return orderedSeeds;
}
