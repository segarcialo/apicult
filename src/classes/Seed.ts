import type { Persimon } from "./Persimon";
import type { PersimonModel } from "./Model";
import { compact, each, filter, find, isEmpty, map, merge, reduce, uniq } from "lodash";

import seedPrismaData from "../lib/prisma/seedPrismaData";
import getFilesOfType from "../lib/utils/getFilesOfType";

export interface PersimonModelSeedOptions {
  /**
   * Truncate model table before inserting any record
   */
  truncate?: boolean;

  /**
   * Skip already existing records
   */
  skipDuplicates?: boolean;
}

export interface PersimonSeedParams {
  /**
   * Name of the model
   */
  model: string;

  /**
   * Options for this seed
   */
  options?: PersimonModelSeedOptions;

  /**
   * Array of data objects to seed
   */
  data: any[];

  /**
   * If `true`, data will not be seeded
   */
  disabled?: boolean;
}

export class PersimonSeed {
  params: PersimonSeedParams;
  model: PersimonModel;
  options: PersimonModelSeedOptions;
  data: any[];
  dependencies: PersimonModel[] = [];
  nullableDependencies: PersimonModel[] = [];
  disabled: boolean;

  constructor(params: PersimonSeedParams) {
    this.params = params;
    this.options = merge(
      { truncate: false, skipDuplicates: true },
      params.options || {}
    );
    this.data = params.data;
    this.disabled = Boolean(params?.disabled);
  }

  hydrate(persimon: Persimon) {
    const foundModel = find(
      persimon.models,
      (m) => m.name === this.params.model
    );

    if (!foundModel) {
      return;
    }

    foundModel.seed = this;
    this.model = foundModel;

    // Get foreign model names to insert their seeds before inserting
    // the seeds for the current model.
    // Otherwise, it will crash with a foreign constraint database error
    let nullableDependencies: PersimonModel[] = [];

    this.dependencies = uniq(
      reduce(
        this.model.attributes,
        (memo, attribute) => {
          if (
            attribute.type === "model" &&
            attribute.foreignModel.name !== this.model.name
          ) {
            const isDependency = !attribute.allowNull;

            if (isDependency) {
              memo.push(attribute.foreignModel);
            }

            const isAlreadyNullableDependency = Boolean(
              find(
                nullableDependencies,
                (d) => d.name === attribute.foreignModel.name
              )
            );

            if (isDependency && isAlreadyNullableDependency) {
              nullableDependencies = filter(
                nullableDependencies,
                (d) => d.name !== attribute.foreignModel.name
              );
            } else if (!isDependency && !isAlreadyNullableDependency) {
              nullableDependencies.push(attribute.foreignModel);
            }
          }
          return memo;
        },
        []
      )
    );

    this.nullableDependencies = uniq(nullableDependencies);

    this.data = compact(
      map(this.data, (item) => {
        try {
          return this.model.parsePrismaModel(item);
        } catch {
          return null;
        }
      })
    );
  }

  static getSeeds(persimon: Persimon) {
    const seeds: PersimonSeed[] = getFilesOfType([persimon.src], "seeds");

    each(seeds, (seed) => seed.hydrate(persimon));

    return seeds;
  }

  static async seedData(persimon: Persimon) {
    return seedPrismaData(persimon);
  }
}
