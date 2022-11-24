import { find, keys, map } from "lodash";

import { ApicultError } from "@/classes/ApicultError";
import { Model } from "@/classes/Model";
import { Context } from "@/main";

export interface SanitizeModelArgsParams {
  model: Model<any>;
  args: Record<string, any>;
  context: Context;
}

export async function checkModelArgConsistency(
  params: SanitizeModelArgsParams
) {
  const { model, args, context } = params;

  const { attributes } = model;

  const argNames = keys(args);

  /**
   * Args of type model and model[] have to be checked
   */
  for await (const argName of argNames) {
    const argValue = args[argName];
    const attribute = find(attributes, (a) => a.name === argName);

    if (!attribute || argValue === null || argValue === undefined) {
      continue;
    }

    if (attribute.type === "model" && attribute.isArray) {
      await Promise.all(
        map(argValue, async (id, i) => {
          const existingRecord = await context.db[
            attribute.foreignModelName
          ].findUnique({
            where: { [attribute.foreignModel.primaryKey]: id },
          });

          if (!existingRecord) {
            throw new ApicultError(
              `${attribute.foreignModelName} with ${attribute.foreignModelPrimaryKey.name} = ${id} provided in ${attribute.name}[${i}] does not exist`
            );
          }
        })
      );
    }

    if (attribute.type === "model" && !attribute.isArray) {
      const existingModel = await context.db[
        attribute.foreignModelName
      ].findUnique({
        where: {
          [attribute.foreignModel.primaryKey]: argValue,
        },
      });

      if (!existingModel) {
        throw new ApicultError(
          `${attribute.foreignModelName} with ${attribute.foreignModelPrimaryKey.name} = ${argValue} provided in ${argName} does not exist`
        );
      }
    }

    continue;
  }

  return args;
}
