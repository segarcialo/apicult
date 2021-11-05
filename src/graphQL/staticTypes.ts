import { enumType, inputObjectType } from "nexus";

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

export const StringFilterInput = inputObjectType({
  name: "StringFilterInput",
  description: "Possible advanced filters for a String value",
  definition(t) {
    t.nullable.string("contains", {
      description: "Checks if value contains a given string",
    });
    t.nullable.string("notContains", {
      description: "Checks if value does not contain a given string",
    });
    t.nullable.list.string("in", {
      description: "Checks if value is contained in a given string array",
    });
    t.nullable.list.string("notIn", {
      description: "Checks if value is not contained in a given string array",
    });
    t.nullable.string("equals", {
      description: "Checks if value equals a given string",
    });
    t.nullable.string("notEquals", {
      description: "Checks if value does not equal a given string",
    });
    t.nullable.string("startsWith", {
      description: "Checks if value starts with a given string",
    });
    t.nullable.string("notStartsWith", {
      description: "Checks if value does not start with a given string",
    });
    t.nullable.string("endsWith", {
      description: "Checks if value ends with a given string",
    });
    t.nullable.string("notEndsWith", {
      description: "Checks if value does not end with a given string",
    });
  },
});

export const NumberFilterInput = inputObjectType({
  name: "NumberFilterInput",
  description: "Possible advanced filters for a Number value",
  definition(t) {
    t.nullable.int("equals", {
      description: "Checks if value equals a given number",
    });
    t.nullable.int("notEquals", {
      description: "Checks if value does not equal a given number",
    });
    t.nullable.int("biggerThan", {
      description: "Checks if value is bigger than a given number",
    });
    t.nullable.int("biggerThanOrEqual", {
      description: "Checks if value is bigger than or equal a given number",
    });
    t.nullable.int("lowerThan", {
      description: "Checks if value is lower than a given number",
    });
    t.nullable.int("lowerThanOrEqual", {
      description: "Checks if value is lower than or equal a given number",
    });
  },
});

export const DateTimeFilterInput = inputObjectType({
  name: "DateTimeFilterInput",
  description: "Possible advanced filters for a DateTime value",
  definition(t) {
    t.nullable.field({
      name: "equals",
      type: "DateTime",
      description: "Checks if a datetime equals a given datetime",
    });

    t.nullable.field({
      name: "notEquals",
      type: "DateTime",
      description: "Checks if a datetime equals a given datetime",
    });

    t.nullable.field({
      name: "before",
      type: "DateTime",
      description: "Checks if a datetime is before a given datetime",
    });

    t.nullable.field({
      name: "after",
      type: "DateTime",
      description: "Checks if a datetime is after a given datetime",
    });

    t.nullable.field({
      name: "beforeOrEqual",
      type: "DateTime",
      description: "Checks if a datetime is before or equals a given datetime",
    });

    t.nullable.field({
      name: "afterOrEqual",
      type: "DateTime",
      description: "Checks if a datetime is after or equals a given datetime",
    });
  },
});

// https://www.prisma.io/docs/concepts/components/prisma-client/filtering-and-sorting#filter-conditions-and-operators

// export default [SortDirectionEnum];
export default [
  SortDirectionEnum,
  StringFilterInput,
  NumberFilterInput,
  DateTimeFilterInput,
];
