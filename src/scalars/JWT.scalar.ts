import { JWTResolver } from "graphql-scalars";

import { Scalar } from "@/classes/Scalar";

const JWT_REGEX = /^(?:[\w-]*\.){2}[\w-]*$/;

export default new Scalar({
  persimonType: "jwt",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: JWTResolver,

  prismaType: "String",

  sortable: false,

  fallback: "",

  example:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",

  openApiType: "string",

  validate(value) {
    // Not really an in-depth typecheck but only a fast format check
    return typeof value === "string" && JWT_REGEX.test(value);
  },
});
