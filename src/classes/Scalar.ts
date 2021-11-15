import { NexusScalarTypeDef, NexusInputObjectTypeDef } from "nexus/dist/core";
import { compact } from "lodash";

export interface PersimonScalarParams {
  persimonType: string;
  nexusType: String | NexusScalarTypeDef<string>;
  nexusInputType?: NexusInputObjectTypeDef<string>;
  prismaType: string;
  prismaFilters?: Record<string, string>;
  example: any;
}

export class PersimonScalar {
  persimonType: string;

  prismaType: string;
  prismaFilters: Record<string, string>;

  nexusType: string;
  nexusTypeDef: NexusScalarTypeDef<string>;
  nexusInputType: string;
  nexusInputTypeDef: NexusInputObjectTypeDef<string>;

  example: any;

  constructor(params: PersimonScalarParams) {
    this.persimonType = params.persimonType;
    this.prismaType = params.prismaType;

    if (typeof params.nexusType === "string") {
      this.nexusType = params.nexusType;
    } else {
      this.nexusTypeDef = <NexusScalarTypeDef<string>>params.nexusType;
      this.nexusType = this.nexusTypeDef.name;
    }

    if (params.nexusInputType) {
      this.nexusInputTypeDef = params.nexusInputType;
      this.nexusInputType = this.nexusInputTypeDef.name;
    }

    if (params.prismaFilters) {
      this.prismaFilters = params.prismaFilters || {};
    }

    this.example = params.example;
  }

  getNexusTypeDefs() {
    return compact([this.nexusTypeDef, this.nexusInputTypeDef]);
  }
}
