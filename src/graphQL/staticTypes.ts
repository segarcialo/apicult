import { enumType } from "nexus";

// TODO
// 1. Enums para sort ASC/DES

export const SortDirection = enumType({
  name: "SortDirection",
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

export default {
  SortDirection,
};
