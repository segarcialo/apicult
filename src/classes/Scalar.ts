import { compact } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";

import type {
  NexusScalarTypeDef,
  NexusInputObjectTypeDef,
} from "nexus/dist/core";
import type { Persimon } from "./Persimon";

export interface PersimonScalarParams {
  persimonType: string;
  nexusType: String | NexusScalarTypeDef<string>;
  nexusInputType?: NexusInputObjectTypeDef<string>;
  prismaType: string;
  prismaFilters?: Record<string, string>;
  sortable: boolean;
}

export class PersimonScalar {
  persimonType: string;

  prismaType: string;
  prismaFilters: Record<string, string>;

  nexusType: string;
  nexusTypeDef: NexusScalarTypeDef<string>;
  nexusInputType: string;
  nexusInputTypeDef: NexusInputObjectTypeDef<string>;

  sortable: boolean;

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

    this.sortable = Boolean(params.sortable);
  }

  static getScalars(persimon: Persimon) {
    return <PersimonScalar[]>getFilesOfType([persimon.lib], "scalar");
  }

  getNexusTypeDefs() {
    return compact([this.nexusTypeDef, this.nexusInputTypeDef]);
  }
}
