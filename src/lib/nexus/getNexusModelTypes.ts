// dependencies
import { arg, list, objectType } from "nexus";
import { NexusEnumTypeDef, NexusInputObjectTypeDef } from "nexus/dist/core";

import { Apicult, log } from "@/classes/Apicult";
import { ModelBlueprint } from "@/classes/ModelBlueprint";
import getNexusFilterInputType from "@/lib/nexus/getNexusFilterInputType";
import getNexusSortEnumType from "@/lib/nexus/getNexusSortEnumType";
import { isEmpty, times } from "@/lib/utils/lodash";

// types
import type { Model } from "@/classes/Model";
export default (model: Model<any>, apicult: Apicult) => {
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
      Object.values(model.attributes).forEach((attribute) => {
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
        if (attribute.type === "model" && !attribute.isArray) {
          // Attribute returning foreign model
          tAttribute.field(attribute.name, {
            ...attributeOptions,
            type: attribute.foreignModel.name,
            resolve(parent, _, context) {
              const id = parent[attribute.foreignAttributeName];

              if (!id) {
                return null;
              }

              return context.db[attribute.foreignModel.prismaName].findUnique({
                where: {
                  [attribute.foreignModelPrimaryKey.name]: id,
                },
              });
            },
          });

          // Attribute returning foreign model primary key as scalar
          tAttribute.field(attribute.foreignAttributeName, {
            ...attributeOptions,
            type: attribute.foreignModelPrimaryKey.nexusOutputTypeName,
          });

          return;
        }

        if (attribute.type === "model" && attribute.isArray) {
          // Attribute returning an array of models
          t.nonNull.list.field(attribute.name, {
            ...attributeOptions,
            type: attribute.foreignModel.name,
            resolve(parent, _, context) {
              const pkArray = parent[attribute.foreignAttributeName];

              if (isEmpty(pkArray)) {
                return [];
              }

              return Promise.all(
                pkArray.map((item) => {
                  return context.db[
                    attribute.foreignModel.prismaName
                  ].findUnique({
                    where: {
                      [attribute.foreignModelPrimaryKey.name]: item,
                    },
                  });
                })
              );
            },
          });

          // Attribute returning an array of primary keys
          t.nonNull.list.field(attribute.foreignAttributeName, {
            ...attributeOptions,
            type: attribute.foreignModelPrimaryKey.nexusOutputTypeName,
          });

          return;
        }

        tAttribute.field(attribute.name, {
          ...attributeOptions,
          type: attribute.nexusOutputTypeName,
          description: `Count of associated ${attribute.model.name} models via ${attribute.model.name}.${attribute.name}`,
        });
      });

      // Check for foreign reverse attributes to expose
      model.foreignReverseAttributes.forEach((attribute) => {
        const filterInputTypeDef = getNexusFilterInputType(attribute.model, [
          attribute,
        ]);

        const sortEnumTypeDef = getNexusSortEnumType(
          attribute.model,
          attribute.name
        );

        reverseTypeDefs.push(filterInputTypeDef);

        // List of associates models returning foreign models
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
          async resolve(parent, args, context) {
            const action = "read";
            const blueprint = "findMany";

            return await context.db.$transaction(
              async (trx) => {
                const transactionContext = {
                  ...context,
                  db: trx,
                };

                const transformedArgs = await attribute.model.transformArgs(
                  {
                    action,
                    blueprint,
                    args: {
                      ...args,
                      filters: attribute.model.parsePrismaWhere(args?.filters),
                    },
                  },
                  transactionContext
                );

                const fetchedRecords = await trx[attribute.model.prismaName]
                  .findMany({
                    skip: args.skip || 0,
                    ...(args.take ? { take: args.take } : {}),
                    orderBy: attribute.model.parsePrismaOrderBy(args.sort),
                    where: {
                      ...transformedArgs?.filters,
                      [attribute.foreignAttributeName]: attribute.isArray
                        ? {
                            has: parent[model.primaryKey],
                          }
                        : parent[model.primaryKey],
                    },
                  })
                  .catch((e: any): any[] => {
                    log.error(e);
                    return [];
                  });

                const allowedRecords =
                  await attribute.model.filterAllowedRecords(
                    {
                      action,
                      blueprint,
                      records: fetchedRecords,
                    },
                    transactionContext
                  );

                const safeRecords = allowedRecords.map((item) =>
                  attribute.model.toPublicJson(item)
                );

                return attribute.model.transformOutput(
                  {
                    output: safeRecords as any,
                    action,
                    blueprint,
                    args: transformedArgs,
                  },
                  transactionContext
                );
              },
              {
                maxWait: apicult.prismaTransactionMaxWait,
                timeout: apicult.prismaTransactionTimeout,
              }
            );
          },
        });

        // List of associated attributes returning a Count model instead of a Model list
        t.nonNull.field(attribute.foreignReverseCountAttributeName, {
          type: ModelBlueprint.countOutputTypeName,
          description: `Count of associated ${attribute.foreignModelName} models via ${attribute.model.name}.${attribute.name}`,
          args: {
            filters: arg({
              type: filterInputTypeDef,
              description: `Result filtering criteria`,
            }),
          },
          async resolve(parent, args, context) {
            const action = "read";
            const blueprint = "count";

            return await context.db.$transaction(
              async (trx) => {
                const transactionContext = {
                  ...context,
                  db: trx,
                };

                const transformedArgs = await attribute.model
                  .transformArgs(
                    {
                      action,
                      blueprint,
                      args: {
                        ...args,
                        filters: attribute.model.parsePrismaWhere(
                          args?.filters
                        ),
                      },
                    },
                    transactionContext
                  )
                  .catch(() => {
                    return args;
                  });

                let output = {
                  total: 0,
                  filtered: 0,
                };

                /**
                 * There are two different scenarios:
                 * 1. No `allowRecord` is defined, so no row-level permissions are applied
                 *    In this case, no records are filtered and Prisma `.count()` is used
                 *    This is more performant
                 * 2. Row-level permissions are applied
                 *    In this case, it is mandatory to use a `.findMany()` and apply `allowRecord`
                 *    This is waaay less performant
                 */

                const isAllowRecordNeeded = await attribute.model
                  .isAllowRecordNeeded(
                    {
                      action,
                      blueprint,
                    },
                    transactionContext
                  )
                  .catch((error: any) => {
                    log.error(error);
                    return true;
                  });

                if (isAllowRecordNeeded) {
                  const allowRecordSelectFilter =
                    attribute.model.getAllowRecordSelectFilter();

                  // Case 1. Row-level permissions are applied
                  const allFetchedModels = await trx[attribute.model.prismaName]
                    .findMany({
                      where: {
                        [attribute.foreignAttributeName]: attribute.isArray
                          ? { has: parent[model.primaryKey] }
                          : parent[model.primaryKey],
                      },
                      select: allowRecordSelectFilter,
                    })
                    .catch((e: any) => {
                      throw e;
                    });

                  const allowedRecords =
                    await attribute.model.filterAllowedRecords(
                      {
                        action,
                        blueprint,
                        records: allFetchedModels,
                      },
                      transactionContext
                    );

                  const filteredFetchedRecords = await trx[
                    attribute.model.prismaName
                  ]
                    .findMany({
                      where: {
                        ...transformedArgs?.filters,
                        [attribute.foreignAttributeName]: attribute.isArray
                          ? { has: parent[model.primaryKey] }
                          : parent[model.primaryKey],
                      },
                      select: allowRecordSelectFilter,
                    })
                    .catch((e: any) => {
                      throw e;
                    });

                  const allowedFilteredRecords =
                    await attribute.model.filterAllowedRecords(
                      {
                        action,
                        blueprint,
                        records: filteredFetchedRecords,
                      },
                      transactionContext
                    );

                  output = {
                    total: allowedRecords.length,
                    filtered: allowedFilteredRecords.length,
                  };
                } else {
                  // Case 2. No row-level permissions
                  output = {
                    total: await trx[attribute.model.prismaName]
                      .count({
                        where: {
                          [attribute.foreignAttributeName]: attribute.isArray
                            ? { has: parent[model.primaryKey] }
                            : parent[model.primaryKey],
                        },
                      })
                      .catch((e: any) => {
                        throw e;
                      }),
                    filtered: await trx[attribute.model.prismaName]
                      .count({
                        where: {
                          ...transformedArgs?.filters,
                          [attribute.foreignAttributeName]: attribute.isArray
                            ? { has: parent[model.primaryKey] }
                            : parent[model.primaryKey],
                        },
                      })
                      .catch((e: any) => {
                        throw e;
                      }),
                  };
                }

                return await attribute.model.transformOutput(
                  {
                    output: output as any,
                    action,
                    blueprint,
                    args: transformedArgs,
                  },
                  transactionContext
                );
              },
              {
                maxWait: apicult.prismaTransactionMaxWait,
                timeout: apicult.prismaTransactionTimeout,
              }
            );
          },
        });
      });
    },
  });

  return [modelTypeDef, ...reverseTypeDefs];
};
