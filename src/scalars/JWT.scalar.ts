import { inputObjectType } from "nexus";
import { JWTResolver } from "graphql-scalars";
import { PersimonScalar } from "../classes/Scalar";

export default new PersimonScalar({
  persimonType: "jwt",

  // https://github.com/Urigo/graphql-scalars/blob/master/src/scalars/BigInt.ts
  nexusType: JWTResolver,

  prismaType: "String",

  sortable: false,

  fallback: "",
});
