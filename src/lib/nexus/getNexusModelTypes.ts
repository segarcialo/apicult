import { each, times } from "lodash";
// dependencies
import { arg, list, objectType } from "nexus";

import { Persimon } from "@/main";

import getNexusFilterInputType from "./getNexusFilterInputType";
import getNexusSortEnumType from "./getNexusSortEnumType";

// types
import type { Model } from "@/classes/Model";
import type {
  NexusInputObjectTypeDef,
  NexusEnumTypeDef,
} from "nexus/dist/core";
export default (model: Model) => {
  // Array to store Nexus filterInput definitions for filters reverse attributes
  const reverseTypeDefs: (
    | NexusInputObjectTypeDef<string>
    | NexusEnumTypeDef<string>
  )[] = [];

  const modelTypeDef = objectType({
    name: model.nexusModelTypeName,
    description: model.description || model.name,
    definition(t) {
      // Iterate over every attribute to call Nexus `t` function
      each(model.attributes, (attribute) => {
        if (attribute.private) {
          return;
        }

        const attributeOptions = {
          description: attribute.description,
          deprecation: attribute.deprecation,
        };

        // Check if attribute is null or required
        let tAttribute =
          !attribute.required && !attribute.isArray ? t.nullable : t.nonNull;

        // Check if attribute is an array
        times(attribute.arrayDepth, () => {
          tAttribute = tAttribute.list;
        });

        // Define attribute based on foreign model if type === 'model'
        if (attribute.type === "model") {
          tAttribute.field(attribute.name, {
            ...attributeOptions,
            type: attribute.foreignModel.name,
            resolve(parent, _, context) {
              const id = parent[attribute.foreignAttributeName];

              if (!id) {
                return null;
              }

              return context.db[attribute.foreignModel.singularName].findUnique(
                {
                  where: {
                    [attribute.foreignModelPrimaryKey.name]: id,
                  },
                }
              );
            },
          });

          tAttribute.field(attribute.foreignAttributeName, {
            ...attributeOptions,
            type: attribute.foreignModelPrimaryKey.scalar.nexusOutputTypeName,
          });

          return;
        }

        tAttribute.field(attribute.name, {
          ...attributeOptions,
          type: attribute.scalar.nexusOutputTypeName,
        });
      });

      // Check for foreign reverse attributes to expose
      each(model.foreignReverseAttributes, (attribute) => {
        const filterInputTypeDef = getNexusFilterInputType(
          attribute.model,
          attribute.name
        );

        const sortEnumTypeDef = getNexusSortEnumType(
          attribute.model,
          attribute.name
        );

        reverseTypeDefs.push(filterInputTypeDef);

        t.nonNull.list.field(attribute.foreignReverseAttributeName, {
          type: attribute.model.name,
          description: `List of associated ${attribute.model.name} models via ${attribute.model.name}.${attribute.name}`,
          args: {
            skip: arg({
              type: "Int",
              description: `# of results to skip`,
            }),
            take: arg({
              type: "Int",
              description: "Max # of results to fetch",
            }),
            sort: arg({
              type: list(sortEnumTypeDef),
              description: `Result sorting criteria. Defaults to "${attribute.model.primaryKey}_asc"`,
            }),
            filters: arg({
              type: filterInputTypeDef,
              description: `Result filtering criteria`,
            }),
          },
          resolve(parent, args, context) {
            return context.db[attribute.model.singularName]
              .findMany({
                skip: args.skip || 0,
                ...(args.take ? { take: args.take } : {}),
                orderBy: attribute.model.parsePrismaOrderBy(args.sort),
                where: {
                  ...attribute.model.parsePrismaWhere(args.filters),
                  [attribute.foreignAttributeName]: parent[model.primaryKey],
                },
              })
              .catch((e: any): any[] => {
                Persimon.log.error(e);
                return [];
              });
          },
        });
      });
    },
  });

  return [modelTypeDef, ...reverseTypeDefs];
};
