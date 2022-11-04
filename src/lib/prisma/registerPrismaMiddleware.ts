import { Console } from "console";
import {
  camelCase,
  cloneDeep,
  each,
  find,
  includes,
  isArray,
  isObject,
  map,
  merge,
  reduce,
} from "lodash";

import { Apicult } from "@/classes/Apicult";

/**
 * Creates a new Prisma Client for `context.db` and sets soft delete and lifecycle middlewares for models
 * @returns PrismaClient
 */
export default function registerPrismaMiddleware(apicult: Apicult) {
  let foundRecord: any;
  // Prisma Middleware Docs: https://www.prisma.io/docs/concepts/components/prisma-client/middleware

  // Apply a soft delete middleware for models with enabled `softDelete`
  // Prisma Docs for soft delete: https://www.prisma.io/docs/concepts/components/prisma-client/middleware/soft-delete-middleware
  apicult.context.db.$use(async (params: any, next: any) => {
    const prismaModelName = camelCase(params.model);
    const originalAction = params.action;
    const { context } = apicult;

    const foundModel = find(
      apicult.models,
      (item) => item.name === params.model
    );

    switch (params.action) {
      case "create":
        if (foundModel.hasBeforeCreate) {
          params.args.data =
            (await foundModel.beforeCreate({
              record: params.args.data,
              context: apicult.context,
            })) || params.args.data;
        }
        break;

      case "createMany":
        if (foundModel.hasBeforeCreate) {
          params.args.data = await Promise.all(
            map(
              params.args.data || [],
              async (item) =>
                (await foundModel.beforeCreate({
                  record: item,
                  context,
                })) || item
            )
          );
        }
        break;

      // Change findUnique to findFirst, as findUnique only allows a where criteria for PK
      case "findUnique":
      case "findFirst":
        if (foundModel.softDelete) {
          params.action = "findFirst";
          params.args = merge({ where: { deletedAt: null } }, params.args);
          // Note: If `deletedAt` is specified in the original where, deleted records will be returned
        }
        break;

      case "findMany":
      case "aggregate":
        if (foundModel.softDelete) {
          params.args = merge({ where: { deletedAt: null } }, params.args);
          // Note: If `deletedAt: true` is specified in the original where, deleted records will be returned
        }
        break;

      case "update":
        if (foundModel.hasBeforeUpdate || foundModel.hasAfterUpdate) {
          foundRecord = await apicult.context.db[prismaModelName].findFirst({
            where: params.args.where,
          });
        }

        if (foundModel.hasBeforeUpdate && foundRecord) {
          params.args.data =
            (await foundModel
              .beforeUpdate({
                record: cloneDeep(foundRecord),
                changes: params.args.data,
                context,
              })
              .catch((e) => {
                throw e;
              })) || params.args?.data;
        }

        // Change update to updateMany, as update only allows a where criteria for PK
        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            where: { deletedAt: null },
            data: { deletedAt: null },
          });
        }
        break;
      case "updateMany":
        if (foundModel.hasBeforeUpdate || foundModel.hasAfterUpdate) {
          foundRecord = await apicult.context.db[prismaModelName].findMany({
            where: params.args.where,
          });
        }

        if (foundModel.hasBeforeUpdate) {
          params.args.data = await Promise.all(
            map(
              foundRecord,
              async (record) =>
                (await foundRecord.beforeUpdate(
                  cloneDeep(record),
                  params.args?.data,
                  apicult.context
                )) || record
            )
          );
        }

        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            where: { deletedAt: null },
            data: { deletedAt: null },
          });
        }

        break;

      // If deleting a soft delete model, change `delete` for `update` with a new `deletedAt` value
      case "delete":
        if (foundModel.hasBeforeDelete || foundModel.hasAfterDelete) {
          foundRecord = await apicult.context.db[prismaModelName].findUnique({
            where: params.args.where,
          });
        }

        if (foundModel.hasBeforeDelete) {
          await foundModel.beforeDelete({
            record: cloneDeep(foundRecord),
            criteria: params.args.where,
            context,
          });
        }

        if (foundModel.softDelete) {
          params.action = "update";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }
        break;

      case "deleteMany":
        foundRecord = await apicult.context.db[prismaModelName].findMany({
          where: params.args.where,
        });

        if (foundModel.hasBeforeDelete) {
          await Promise.all(
            map(
              foundRecord,
              async (record) =>
                (await foundRecord.beforeDelete({
                  record: cloneDeep(record),
                  criteria: params.args.where,
                  context: apicult.context,
                })) || record
            )
          );
        }

        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }
        break;
    }

    // Run the actual query
    let result = await next(params);

    // Check if findMany, createMany or deleteMany has been called
    // If so, return the affected records instead of a count
    // Prisma docs on CRUD actions: https://www.prisma.io/docs/concepts/components/prisma-client/crud
    if (includes(["createMany", "updateMany"], params.action)) {
      const where = isArray(params.args.data)
        ? {
            OR: map(params.args.data || [], (item) => {
              return reduce(
                merge(params.args?.where || {}, item),
                (memo, val, key) => {
                  if (isObject(val)) {
                    return memo;
                  }

                  return merge(memo, { [key]: val });
                },
                {} as Record<string, any>
              );
            }),
          }
        : reduce(
            merge(params.args.where || {}, params.args.data),
            (memo, val, key) => {
              if (isObject(val)) {
                return memo;
              }

              return merge(memo, { [key]: val });
            },
            {} as Record<string, any>
          );

      result = await apicult.context.db[prismaModelName].findMany({
        where,
      });
    } else if (params.action === "deleteMany") {
      result = foundRecord;
    }

    // Execute afterCreate/afterUpdate/afterDelete callbacks
    switch (originalAction) {
      case "create":
        await foundModel.afterCreate({
          record: result,
          context,
        });
        break;

      case "createMany":
        await Promise.all(
          each(
            result,
            async (record) =>
              await foundModel.afterCreate({
                record,
                context,
              })
          )
        );
        break;

      case "update":
        result = isArray(result) ? result[0] : result;
        await foundModel.afterUpdate({
          newRecord: result,
          oldRecord: foundRecord,
          context,
        });
        break;

      case "updateMany":
        result = await Promise.all(
          each(result, async (newRecord) => {
            const oldRecord = find(
              foundRecord,
              (r) =>
                r[foundModel.primaryKey] === newRecord[foundModel.primaryKey]
            );
            await foundModel.afterUpdate({
              newRecord,
              oldRecord,
              context,
            });
          })
        );
        break;

      case "delete":
        await foundModel.afterDelete({
          record: result,
          context,
        });
        break;

      case "deleteMany":
        result = await Promise.all(
          each(
            result,
            async (record) =>
              await foundModel.afterDelete({
                record,
                context,
              })
          )
        );
        break;
    }

    return result;
  });
}
