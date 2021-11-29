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
  fallback: any;
  prismaDefaultDecorator?(value: any): string;
}

export class PersimonScalar {
  persimonType: string;

  prismaType: string;
  prismaFilters: Record<string, string>;

  nexusTypeName: string;
  nexusTypeDef: NexusScalarTypeDef<string>;
  nexusInputType: string;
  nexusInputTypeDef: NexusInputObjectTypeDef<string>;

  sortable: boolean;

  fallback: any;

  constructor(params: PersimonScalarParams) {
    this.persimonType = params.persimonType;
    this.prismaType = params.prismaType;

    if (typeof params.nexusType === "string") {
      this.nexusTypeName = params.nexusType;
    } else {
      this.nexusTypeDef = <NexusScalarTypeDef<string>>params.nexusType;
      this.nexusTypeName = this.nexusTypeDef.name;
    }

    if (params.nexusInputType) {
      this.nexusInputTypeDef = params.nexusInputType;
      this.nexusInputType = this.nexusInputTypeDef.name;
    }

    if (params.prismaFilters) {
      this.prismaFilters = params.prismaFilters || {};
    }

    this.sortable = Boolean(params.sortable);
    this.fallback = params.fallback;

    if (params.prismaDefaultDecorator) {
      this.getPrismaDefaultDecorator = params.prismaDefaultDecorator;
    }
  }

  static getScalars(persimon: Persimon) {
    return <PersimonScalar[]>getFilesOfType([persimon.lib], "scalar");
  }

  getNexusTypeDefs() {
    return compact([this.nexusTypeDef, this.nexusInputTypeDef]);
  }

  getPrismaDefaultDecorator(value: any) {
    // May be overridden
    return `@default(${value})`;
  }
}
