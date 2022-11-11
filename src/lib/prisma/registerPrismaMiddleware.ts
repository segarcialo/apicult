import { find, merge } from "lodash";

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

    switch (params.action) {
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
        break;
      case "updateMany":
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
        break;
    }

    return await next(params);
  });
}
