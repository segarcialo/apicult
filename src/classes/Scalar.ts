import { scalarType } from "nexus";
import type { NexusScalarTypeDef } from "nexus/dist/definitions/scalarType";

interface IScalarFn {
  (value: any): any;
}

export interface IScalar {
  name: string;
  description?: string;
  fallbackPrisma?: string;
  fallbackGraphQL?: string;
  serialize: IScalarFn;
  parseValue: IScalarFn;
  parseLiteral: IScalarFn;
}

export default class Scalar {
  name: string;
  description: string;
  fallbackPrisma: string;
  fallbackGraphQL: string;
  serialize: IScalarFn;
  parseValue: IScalarFn;
  parseLiteral: IScalarFn;
  scalarType: NexusScalarTypeDef<string>;

  constructor(params: IScalar) {
    this.name = params.name;
    this.description = params.description || params.name;

    // TODO comprobar que Fallback sea válido
    this.fallbackPrisma = params.fallbackPrisma || "String";
    this.fallbackGraphQL = params.fallbackPrisma || "String";

    this.serialize = params.serialize;
    this.parseValue = params.parseValue;
    this.parseLiteral = params.parseLiteral;

    this.scalarType = scalarType({
      name: this.name,
      asNexusMethod: this.fallbackGraphQL,
      serialize: this.serialize,
      parseValue: this.parseValue,
      parseLiteral: this.parseLiteral,
    });
  }
}
