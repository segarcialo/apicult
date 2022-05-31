import { camelCase, clone, each, find, includes, isArray, map, mapValues, merge } from "lodash";

import type { Persimon } from "../../classes/Persimon";

/**
 * Creates a new Prisma Client for `context.db` and sets soft delete and lifecycle middlewares for models
 * @returns PrismaClient
 */
export default function registerPrismaMiddleware(persimon: Persimon) {
  let foundRecord: any;
  // Prisma Middleware Docs: https://www.prisma.io/docs/concepts/components/prisma-client/middleware

  // Apply a soft delete middleware for models with enabled `softDelete`
  // Prisma Docs for soft delete: https://www.prisma.io/docs/concepts/components/prisma-client/middleware/soft-delete-middleware
  persimon.context.db.$use(async (params: any, next: any) => {
    const originalAction = params.action;

    const foundModel = find(
      persimon.models,
      (item) => item.name === params.model
    );

    switch (params.action) {
      case "create":
        if (foundModel.hasBeforeCreate) {
          params.args.data =
            (await foundModel.beforeCreate(
              params.args.data,
              persimon.context
            )) || params.args.data;
        }
        break;

      case "createMany":
        if (foundModel.hasBeforeCreate) {
          params.args.data = await Promise.all(
            map(
              params.args.data || [],
              async (item) =>
                (await foundModel.beforeCreate(item, persimon.context)) || item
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
          foundRecord = await persimon.context.db[
            camelCase(params.model)
          ].findUnique(params.args.where);
        }

        if (foundModel.hasBeforeUpdate && foundRecord) {
          params.args.data =
            (await foundModel.beforeUpdate(
              clone(foundRecord),
              params.args.data,
              persimon.context
            )) || params.args?.data;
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
          foundRecord = await persimon.context.db[
            camelCase(params.model)
          ].findMany(params.args.where);
        }

        if (foundModel.hasBeforeUpdate) {
          params.args.data = await Promise.all(
            map(
              foundRecord,
              async (record) =>
                (await foundRecord.beforeUpdate(
                  clone(record),
                  params.args?.data,
                  persimon.context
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
          foundRecord = await persimon.context.db[
            camelCase(params.model)
          ].findUnique(params.args.where);
        }

        if (foundModel.hasBeforeDelete) {
          await foundModel.beforeDelete(
            clone(foundRecord),
            params.args.where,
            persimon.context
          );
        }

        if (foundModel.softDelete) {
          params.action = "update";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }
        break;

      case "deleteMany":
        foundRecord = await persimon.context.db[
          camelCase(params.model)
        ].findMany(params.args.where);

        if (foundModel.hasBeforeDelete) {
          await Promise.all(
            map(
              foundRecord,
              async (record) =>
                (await foundRecord.beforeDelete(
                  clone(record),
                  params.args.where,
                  persimon.context
                )) || record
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
              return mapValues(merge(params.args.where || {}, item), (val) =>
                isArray(val) ? { equals: val } : val
              );
            }),
          }
        : mapValues(merge(params.args.where || {}, params.args.data), (val) =>
            isArray(val) ? { equals: val } : val
          );

      result = await persimon.context.db[camelCase(params.model)].findMany({
        where,
      });
    } else if (params.action === "deleteMany") {
      result = foundRecord;
    }

    // Execute afterCreate/afterUpdate/afterDelete callbacks
    switch (originalAction) {
      case "create":
        await foundModel.afterCreate(result, persimon.context);
        break;

      case "createMany":
        await Promise.all(
          each(
            result,
            async (newRecord) =>
              await foundModel.afterCreate(newRecord, persimon.context)
          )
        );
        break;

      case "update":
        await foundModel.afterUpdate(result[0], foundRecord, persimon.context);
        break;

      case "updateMany":
        result = await Promise.all(
          each(result, async (newRecord) => {
            const oldRecord = find(
              foundRecord,
              (r) =>
                r[foundModel.primaryKey] === newRecord[foundModel.primaryKey]
            );
            await foundModel.afterUpdate(
              newRecord,
              oldRecord,
              persimon.context
            );
          })
        );
        break;

      case "delete":
        await foundModel.afterDelete(result, persimon.context);
        break;

      case "deleteMany":
        result = await Promise.all(
          each(
            result,
            async (deletedRecord) =>
              await foundModel.afterDelete(deletedRecord, persimon.context)
          )
        );
        break;
    }

    return result;
  });
}
