import { existsSync, rmSync, writeFileSync } from "fs-extra";

import { Apicult, log } from "@/classes/Apicult";
import { View } from "@/classes/View";
import { isEmpty, isEqual, sortBy, uniq } from "@/lib/utils/lodash";

const MAX_VIEW_SORT_ITERATIONS = 3;

export function generateViewsMigrationFile(apicult: Apicult) {
  const views = apicult.models.filter((model) => model.isView);

  if (existsSync(apicult.viewDefinitionsFile)) {
    rmSync(apicult.viewDefinitionsFile);
  }

  if (isEmpty(views)) {
    return;
  }

  // TODO Sort views by dependencies

  const sortedViews = recursiveSortViews(views);

  const viewDefinitions = sortedViews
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

  const sortedViews = recursiveSortViews(views);

  await apicult.context.db.$transaction(
    async (trx) => {
      for await (const view of sortedViews) {
        if (!view.viewSqlDefinition) {
          continue;
        }

        log.trace(`   * Creating view ${view.name}...`);

        await trx.$queryRawUnsafe(view.viewSqlDefinition).catch((e: any) => {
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

/**
 * Sort the view array by its foreign model dependencies,
 * so no view will be inserted before its foreign models, avoiding
 * a foreign key contraint error
 *
 * This function accepts an index as second parameter to get
 * how many times function has been called
 */
function recursiveSortViews(views: View<any>[], i = 1) {
  if (i > MAX_VIEW_SORT_ITERATIONS) {
    log.trace(
      `Max number of iterations for recursive view sorting exceeded (${MAX_VIEW_SORT_ITERATIONS}). views might have inconsistencies.`
    );
    return views;
  }

  log.trace(`Recursive view sorting iteration = ${i}`);

  const isLastIteration = i === MAX_VIEW_SORT_ITERATIONS;

  // Put views without dependencies first
  const viewsWithoutDependencies = sortBy(
    views.filter((v) => isEmpty(v.viewDependencyNames)),
    (v) => v.name
  );

  const viewsWithDependencies = views.filter(
    (v) => !isEmpty(v.viewDependencyNames)
  );

  // If no dependencies, return the view array in ascending alphabetical order
  if (isEmpty(viewsWithDependencies)) {
    return viewsWithoutDependencies;
  }

  // Register view model relation inconsistency errors if any
  let totalErrors: string[] = [];

  /**
   * Sort views depending on dependencies
   * views must be after their dependencies but before their dependants
   * If a view A is a dependency of B and B is a nullable dependency of A, A goes first
   */
  const allSortedViews = viewsWithDependencies.reduce(
    (sortedViews, nextView) => {
      // Register current view relation inconsistency errors if any
      const errors: string[] = [];

      let lastDependencyPosition = 0;
      // let lastNullableDependencyPosition = 0;
      let lastDependantPosition = sortedViews.length;

      // Find the position in which the next view must go depending on the already sorted views
      // At first iteration, position will be the end of the array
      const computedPosition = sortedViews.reduce(
        (currentPosition, sortedView, i) => {
          const sortedIsDependantOnCurrent = Boolean(
            sortedView.viewDependencyNames.find((d) => d === nextView.name)
          );

          const currentIsDependantOnSorted = Boolean(
            nextView.viewDependencyNames.find((d) => d === sortedView.name)
          );

          // If no relation from one another, position is left as is
          if (!sortedIsDependantOnCurrent && !currentIsDependantOnSorted) {
            return currentPosition;
          }

          // If sorted view is a dependency of next view, at least next must be after it
          lastDependencyPosition =
            currentIsDependantOnSorted && lastDependencyPosition < i
              ? i
              : lastDependencyPosition;

          // If sorted view is dependant on next view, at least next must be before it
          lastDependantPosition =
            sortedIsDependantOnCurrent && lastDependantPosition > i
              ? i
              : lastDependantPosition;

          // Check for inconsistencies
          if (lastDependencyPosition > lastDependantPosition) {
            const dependencyModel = sortedViews[lastDependencyPosition];
            const dependantModel = sortedViews[lastDependantPosition];

            if (isLastIteration) {
              errors.push(
                `views for model ${nextView.name} cannot be inserted before ${dependencyModel.name} and after ${dependantModel.name}`
              );
            }

            return currentPosition;
          }

          return lastDependantPosition;
        },
        lastDependantPosition
      );

      if (!isEmpty(errors)) {
        totalErrors = [...totalErrors, ...uniq(errors)];
        return sortedViews;
      }

      // Model must be BEFORE firstDependantPosition but AFTER lastDependencyPosition

      return [
        ...sortedViews.slice(0, computedPosition),
        nextView,
        ...sortedViews.slice(computedPosition),
      ];
    },
    viewsWithoutDependencies as View<any>[]
  );

  // Errors only pop if not at last iteration
  if (!isEmpty(totalErrors)) {
    totalErrors.forEach((error) => {
      log.error(`* ${error}`);
    });
    return process.exit(0);
  }

  /**
   * If sorted views are at the same order than last iteration, return them.
   * Otherwise, iterate again
   */
  const isSameOrderThanPrevious = isEqual(
    views.map((v) => v.name),
    allSortedViews.map((v) => v.name)
  );

  return isSameOrderThanPrevious
    ? allSortedViews
    : recursiveSortViews(allSortedViews, i + 1);
}
