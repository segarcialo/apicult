import { find, merge } from "lodash";

import { Apicult, log } from "@/classes/Apicult";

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
      // If deleting a soft delete model, change `delete` for `update` with a new `deletedAt` value
      case "delete":
        if (foundModel.deleteMode === "soft") {
          params.action = "update";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }
        break;

      case "deleteMany":
        if (foundModel.deleteMode === "soft") {
          params.action = "updateMany";
          params.args = merge(params.args, {
            data: { deletedAt: new Date() },
          });
        }

        break;

      default:
        break;
    }

    const result = await next(params).catch((err) => {
      log.error(err);
      throw err;
    });

    return result;
  });
}
