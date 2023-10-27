import type { Apicult } from "./Apicult";
import type { Model } from "./Model";
import { compact, each, filter, find, map, merge, reduce, uniq } from "lodash";

import seedPrismaData from "@/lib/prisma/seedPrismaData";
import getFilesOfType from "@/lib/utils/getFilesOfType";

export interface SeedOptions {
  /**
   * Truncate model table before inserting any record
   */
  truncate?: boolean;

  /**
   * Skip already existing records
   */
  skipDuplicates?: boolean;
}

export interface SeedParams<T> {
  /**
   * Name of the model
   */
  model: string;

  /**
   * Options for this seed
   */
  options?: SeedOptions;

  /**
   * Array of data objects to seed
   */
  data: T[];

  /**
   * If `true`, data will not be seeded
   */
  disabled?: boolean;
}

export class Seed<T = Record<string, any>> {
  params: SeedParams<T>;
  model: Model<any>;
  options: SeedOptions;
  data: any[];
  dependencies: Model<any>[] = [];
  nullableDependencies: Model<any>[] = [];
  disabled: boolean;

  constructor(params: SeedParams<T>) {
    this.params = params;
    this.options = merge(
      { truncate: false, skipDuplicates: true },
      params.options || {}
    );
    this.data = params.data;
    this.disabled = Boolean(params?.disabled);
  }

  hydrate(apicult: Apicult) {
    const foundModel = find(
      apicult.models,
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
    let nullableDependencies: Model<any>[] = [];

    this.dependencies = uniq(
      reduce(
        this.model.attributes,
        (memo, attribute) => {
          if (
            attribute.type === "model" &&
            !attribute.isArray &&
            attribute.foreignModel.name !== this.model.name
          ) {
            const isDependency = attribute.required;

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

  static getSeeds(apicult: Apicult) {
    const seeds: Seed[] = getFilesOfType({
      dirs: [apicult.distDir],
      types: ["seed", "seeds"],
      serializeName(object) {
        return object.params.model;
      },
    });

    each(seeds, (seed) => seed.hydrate(apicult));

    return seeds;
  }

  static async seedData(apicult: Apicult) {
    if (apicult.seed) {
      return seedPrismaData(apicult);
    }
  }
}
