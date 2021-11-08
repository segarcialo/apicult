import type { NexusScalarTypeDef } from "nexus/dist/definitions/scalarType";

export interface IScalar {
  persimonType: string;
  nexusType: String | NexusScalarTypeDef<string>;
  prismaType: string;
  prismaFilters?: Record<string, string>;
}

export class Scalar {
  persimonType: string;

  prismaType: string;
  prismaFilters: Record<string, string>;

  nexusType: string;
  nexusTypeDef: NexusScalarTypeDef<string>;

  constructor(params: IScalar) {
    this.persimonType = params.persimonType;
    this.prismaType = params.prismaType;

    if (typeof params.nexusType === "string") {
      this.nexusType = params.nexusType;
    } else {
      this.nexusTypeDef = <NexusScalarTypeDef<string>>params.nexusType;
      this.nexusType = this.nexusTypeDef.name;
    }

    if (params.prismaFilters) {
      this.prismaFilters = params.prismaFilters || {};
    }
  }
}
