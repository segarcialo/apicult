import {
  each,
  filter,
  find,
  isEmpty,
  map,
  padEnd,
  reduce,
  sortBy,
  uniq,
} from "lodash";

import { Apicult, log } from "@/classes/Apicult";
import { ApicultError } from "@/main";

import type { Seed } from "@/classes/Seed";
export default async function seedPrismaData(apicult: Apicult) {
  let longestModelNameLength = 15;

  let seeds = reduce(
    apicult.models,
    (memo, model) => {
      if (!model.seed || isEmpty(model.seed.data) || model.seed.disabled) {
        return memo;
      }

      if (model.name.length > longestModelNameLength) {
        longestModelNameLength = model.name.length;
      }

      return [...memo, model.seed];
    },
    [] as Seed[]
  );

  seeds = sortSeedsByDependencies(seeds);

  log.trace(`Seed order: ${map(seeds, (s) => s.model.name).join(", ")}`);

  if (isEmpty(seeds)) {
    log.info();
    log.info("🌱 No seeds detected.");
    return;
  }

  log.info();
  log.info(`🌱 ${seeds.length} models with seeds detected:`);

  let totalRecords = 0;

  await apicult.context.db.$transaction(
    async (trx) => {
      for (let i = 0; i < seeds.length; i++) {
        const seed = seeds[i];
        totalRecords += seed.data.length;

        const displayName = padEnd(seed.model.name, longestModelNameLength);

        if (seed.options.truncate) {
          log.debug(
            `\t${displayName} — Table \`${seed.model.tableName}\` truncated before inserting records`
          );

          await trx[seed.model.prismaName].deleteMany();
        }

        await trx[seed.model.prismaName]
          .createMany({
            data: seed.data,
            skipDuplicates: seed.options.skipDuplicates,
          })
          .catch((err) => {
            log.error(err);
            throw new ApicultError(
              `Could not insert ${seed.model.name} seeds.`
            );
          });

        log.info(`\t${displayName} — Created ${seed.data.length} records`);

        //  // TODO Remove this as Prisma should do it by itself. Also, only applies if database type is Postgres
        // const primaryKey = seed.model.attributes[seed.model.primaryKey];
        // if (primaryKey.autoIncrement) {
        //   // Reset table PostgreSQL sequence ID so there are no overlaps
        //   await db.$queryRawUnsafe(
        //     `SELECT pg_catalog.setval(pg_get_serial_sequence('${seed.model.tableName}', '${primaryKey.columnName}'), coalesce(MAX("${primaryKey.columnName}"), 0) + 1, false) FROM "${seed.model.tableName}"`
        //   );
        // }
      }

      log.info();
      log.info(`🌻 Database seeded with a total of ${totalRecords} records`);
    },
    {
      maxWait: apicult.prismaTransactionMaxWait,
      timeout: apicult.prismaTransactionTimeout,
    }
  );
}

/**
 * Sort the Seed array by its foreign model dependencies,
 * so no seed will be inserted before its foreign models, avoiding
 * a foreign key contraint error
 */
function sortSeedsByDependencies(seeds: Seed[]) {
  // Put seeds without dependencies first
  const seedsWithoutDependencies = sortBy(
    filter(
      seeds,
      (s) => isEmpty(s.dependencies) && isEmpty(s.nullableDependencies)
    ),
    (s) => s.model.name
  );
  const seedsWithDependencies = sortBy(
    filter(
      seeds,
      (s) => !isEmpty(s.dependencies) || !isEmpty(s.nullableDependencies)
    ),
    (s) => s.model.name
  );

  // If no dependencies, return the seed array in ascending alphabetic order
  if (isEmpty(seedsWithDependencies)) {
    return seedsWithoutDependencies;
  }

  // Register seed model relation inconsistency errors if any
  let totalErrors: string[] = [];

  // Sort seeds depending on dependencies
  // Seeds must be after their dependencies but before their dependants
  // If a seed A is a dependency of B and B is a nullable dependency of A, A goes first

  const allSortedSeeds = reduce(
    seedsWithDependencies,
    (sortedSeeds, nextSeed) => {
      // Register current seed relation inconsistency errors if any
      const errors: string[] = [];

      let lastDependencyPosition = 0;
      // let lastNullableDependencyPosition = 0;
      let lastDependantPosition = sortedSeeds.length;
      let lastNullableDependantPosition = sortedSeeds.length;

      // Find the position in which the next seed must go depending on the already sorted seeds
      // At first iteration, position will be the end of the array
      const computedPosition = reduce(
        sortedSeeds,
        (currentPosition, sortedSeed, i) => {
          const sortedIsDependant = Boolean(
            find(sortedSeed.dependencies, (d) => d.name === nextSeed.model.name)
          );

          const sortedIsNullableDependant = Boolean(
            find(
              sortedSeed.nullableDependencies,
              (d) => d.name === nextSeed.model.name
            )
          );

          const sortedIsDependency = Boolean(
            find(nextSeed.dependencies, (d) => d.name === sortedSeed.model.name)
          );

          // const sortedIsNullableDependency = Boolean(
          //   find(
          //     nextSeed.nullableDependencies,
          //     (d) => d.name === sortedSeed.model.name
          //   )
          // );

          // If no relation from one another, position is left as is
          if (
            !sortedIsDependant &&
            !sortedIsNullableDependant &&
            !sortedIsDependency
          ) {
            return currentPosition;
          }

          // If sorted seed is a dependency of next seed, at least next must be after it
          lastDependencyPosition =
            sortedIsDependency && lastDependencyPosition < i
              ? i
              : lastDependencyPosition;

          // lastNullableDependencyPosition =
          //   sortedIsNullableDependency && lastNullableDependencyPosition < i
          //     ? i
          //     : lastNullableDependencyPosition;

          // If sorted seed is dependant on next seed, at least next must be before it
          lastDependantPosition =
            sortedIsDependant && lastDependantPosition > i
              ? i
              : lastDependantPosition;

          lastNullableDependantPosition =
            sortedIsNullableDependant && lastNullableDependantPosition > i
              ? i
              : lastNullableDependantPosition;

          // Check for inconsistencies
          if (lastDependencyPosition > lastDependantPosition) {
            const dependencyModel = sortedSeeds[lastDependencyPosition].model;
            const dependantModel = sortedSeeds[lastDependantPosition].model;
            errors.push(
              `Seeds for model ${nextSeed.model.name} cannot be inserted before ${dependencyModel.name} and after ${dependantModel.name}`
            );

            return currentPosition;
          }

          if (
            lastNullableDependantPosition <= lastDependantPosition &&
            lastNullableDependantPosition > lastDependencyPosition
          ) {
            return lastNullableDependantPosition;
          }

          return lastDependantPosition;
        },
        lastDependantPosition
      );

      if (!isEmpty(errors)) {
        totalErrors = [...totalErrors, ...uniq(errors)];
        return sortedSeeds;
      }

      // Model must be BEFORE firstDependantPosition but AFTER lastDependencyPosition

      return [
        ...sortedSeeds.slice(0, computedPosition),
        nextSeed,
        ...sortedSeeds.slice(computedPosition),
      ];
    },
    seedsWithoutDependencies as Seed[]
  );

  if (!isEmpty(totalErrors)) {
    each(totalErrors, (error) => {
      log.error(`* ${error}`);
    });
    return process.exit(0);
  }

  return allSortedSeeds;
}
