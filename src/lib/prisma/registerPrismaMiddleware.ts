import { camelCase, clone, find, map, merge } from "lodash";

import { Apicult } from "@/classes/Apicult";

/**
 * Creates a new Prisma Client for `context.db` and sets soft delete and lifecycle middlewares for models
 * @returns PrismaClient
 */
export default function registerPrismaMiddleware(apicult: Apicult) {
  // Prisma Middleware Docs: https://www.prisma.io/docs/concepts/components/prisma-client/middleware

  // Apply a soft delete middleware for models with enabled `softDelete`
  // Prisma Docs for soft delete: https://www.prisma.io/docs/concepts/components/prisma-client/middleware/soft-delete-middleware
  apicult.context.db.$use(async (params: any, next: any) => {
    const foundModel = find(
      apicult.models,
      (item) => item.name === params.model
    );

    const prismaModelName = camelCase(params.model);
    const originalAction = clone(params.action);

    let previouslyFetchedRecord: any;
    let previouslyFetchedRecords: any;

    switch (originalAction) {
      case "create":
        break;

      case "createMany":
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
        // Change update to updateMany, as update only allows a where criteria for PK
        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            where: { deletedAt: null },
            data: { deletedAt: null },
          });
        }

        previouslyFetchedRecord = await apicult.context.db[
          prismaModelName
        ].findFirst({
          where: params.args.where,
          select: {
            [foundModel.primaryKey]: true,
          },
        });

        break;
      case "updateMany":
        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            where: { deletedAt: null },
            data: { deletedAt: null },
          });
        }

        previouslyFetchedRecords = await apicult.context.db[
          prismaModelName
        ].findMany({
          where: params.args.where,
          select: {
            [foundModel.primaryKey]: true,
          },
        });

        break;

      // If deleting a soft delete model, change `delete` for `update` with a new `deletedAt` value
      case "delete":
        if (foundModel.softDelete) {
          params.action = "update";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }
        break;

      case "deleteMany":
        if (foundModel.softDelete) {
          params.action = "updateMany";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }

        previouslyFetchedRecords = await apicult.context.db[
          prismaModelName
        ].findMany({
          where: params.args.where,
        });

        break;
    }

    const result = await next(params);

    switch (originalAction) {
      case "update":
        return await apicult.context.db[prismaModelName].findFirst({
          where: {
            [foundModel.primaryKey]:
              previouslyFetchedRecord[foundModel.primaryKey],
          },
        });

      case "updateMany":
        return await apicult.context.db[prismaModelName].findMany({
          where: {
            [foundModel.primaryKey]: {
              in: map(previouslyFetchedRecords, foundModel.primaryKey),
            },
          },
        });

      case "deleteMany":
        return previouslyFetchedRecords;

      default:
        return result;
    }
  });
}
