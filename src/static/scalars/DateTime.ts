// https://www.apollographql.com/docs/apollo-server/schema/custom-scalars
// https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference

// graphql
// Int, Float, String, Boolean, and ID

// prisma
// String, Boolean, Int, BigInt, Float,
// Decimal, DateTime, Json, Bytes, Unsupported

import moment from "moment";
import { Kind } from "graphql/language";
import { UserInputError } from "apollo-server-core";

import type { Moment } from "moment";

interface AbstractSyntaxTree {
  kind: string;
  value: any;
}

export default {
  description: "Date and Time as a Moment.js instance",

  fallbackGraphQL: "String",

  fallbackPrisma: "DateTime",

  serialize(value: Moment): string {
    return value.toISOString();
  },

  parseValue(value: string): Moment {
    return moment(value);
  },

  parseLiteral(ast: AbstractSyntaxTree) {
    if (ast.kind !== Kind.STRING) {
      throw new UserInputError(
        `Cannot parse a non-string DateTime value: ${ast.value}`
      );
    }
    return moment(ast.value);
  },
};
