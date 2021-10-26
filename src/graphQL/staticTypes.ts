import { enumType } from "nexus";

export const SortDirectionEnum = enumType({
  name: "SortDirectionEnum",
  description: "Possible values for sorting results",
  members: [
    {
      name: "ASC",
      description: "Sort results in ascending order",
    },
    {
      name: "DESC",
      description: "Sort results in descending order",
    },
  ],
});

// https://www.prisma.io/docs/concepts/components/prisma-client/filtering-and-sorting#filter-conditions-and-operators

export default [SortDirectionEnum];
