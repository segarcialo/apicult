import { scalarType, inputObjectType } from "nexus";
import { Kind } from "graphql/language";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "datetime",

  nexusType: scalarType({
    name: "DateTime",

    description: "Date custom scalar type",

    parseValue(value) {
      return new Date(value || null);
    },

    serialize(value) {
      return value.toISOString();
    },

    parseLiteral(ast) {
      if (ast.kind !== Kind.STRING) {
        return null;
      }

      return new Date(ast.value);
    },
  }),

  nexusFilterType: inputObjectType({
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
        description:
          "Checks if a datetime is before or equals a given datetime",
      });

      t.nullable.field({
        name: "afterOrEqual",
        type: "DateTime",
        description: "Checks if a datetime is after or equals a given datetime",
      });
    },
  }),

  prismaType: "DateTime",

  prismaFilters: {
    equals: "equals",
    notEquals: "equals",
    before: "lt",
    after: "gt",
    beforeOrEqual: "gte",
    afterOrEqual: "bte",
  },

  sortable: true,

  fallback: "",
});
