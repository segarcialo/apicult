import type { Prisma } from "@prisma/client";

export default (errorMessage?: string) =>
  (
    error:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientUnknownRequestError
      | Prisma.PrismaClientRustPanicError
      | Prisma.PrismaClientInitializationError
      | Prisma.PrismaClientValidationError
  ) => {
    console.error(error);

    throw new Error(errorMessage || "Server Error");
  };
