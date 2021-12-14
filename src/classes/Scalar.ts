import { compact, merge, reduce } from "lodash";

import getFilesOfType from "../lib/utils/getFilesOfType";

import { NexusScalarTypeDef, NexusInputObjectTypeDef } from "nexus/dist/core";
import { NexusObjectTypeDef } from "nexus/dist/core";
import { allow } from "graphql-shield";

import type { Persimon } from "./Persimon";
import type { GraphQLScalarType } from "graphql";
import { PersimonModel } from "./Model";

export interface PersimonScalarParams {
  persimonType: string;
  nexusType: String | NexusScalarTypeDef<string> | GraphQLScalarType;
  nexusInputType?: NexusInputObjectTypeDef<string>;
  nexusFilterType?: NexusInputObjectTypeDef<string>;
  nexusOutputType?: String | NexusObjectTypeDef<string> | PersimonModel;
  prismaType: string;
  prismaSchema?: string;
  prismaFilters?: Record<string, string>;
  sortable: boolean;
  fallback: any;
  prismaDefaultDecorator?(value: any): string;
}

export class PersimonScalar {
  persimonType: string;
  model: PersimonModel;

  prismaType: string;
  prismaSchema: string;
  prismaFilters: Record<string, string>;

  nexusTypeName: string;
  nexusTypeDef: NexusScalarTypeDef<string>;

  nexusInputTypeName: string;
  nexusInputTypeDef:
    | NexusInputObjectTypeDef<string>
    | NexusScalarTypeDef<string>;

  nexusFilterTypeName: string;
  nexusFilterTypeDef: NexusInputObjectTypeDef<string>;

  nexusOutputTypeName: string;
  nexusOutputTypeDef: NexusObjectTypeDef<string> | NexusScalarTypeDef<string>;

  sortable: boolean;

  fallback: any;

  constructor(params: PersimonScalarParams) {
    this.persimonType = params.persimonType;
    this.prismaType = params.prismaType;
    this.prismaSchema = params.prismaSchema;

    if (typeof params.nexusType === "string") {
      this.nexusTypeName = params.nexusType;
    } else {
      this.nexusTypeDef = <NexusScalarTypeDef<string>>params.nexusType;
      this.nexusTypeName = this.nexusTypeDef.name;
    }

    this.nexusInputTypeDef = params.nexusInputType || this.nexusTypeDef;
    this.nexusInputTypeName =
      this.nexusInputTypeDef?.name || this.nexusTypeName;

    if (typeof params.nexusOutputType === "string") {
      this.nexusOutputTypeName = params.nexusOutputType;
    } else if (params.nexusOutputType instanceof NexusObjectTypeDef) {
      this.nexusOutputTypeDef = params.nexusOutputType;
      this.nexusOutputTypeName = this.nexusOutputTypeDef.name;
    } else if (params.nexusOutputType instanceof PersimonModel) {
      this.model = params.nexusOutputType;
      this.nexusOutputTypeName = this.model.name;
    } else {
      this.nexusOutputTypeName = this.nexusTypeName;
    }

    if (params.nexusFilterType) {
      this.nexusFilterTypeDef = params.nexusFilterType;
      this.nexusFilterTypeName = params.nexusFilterType.name;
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
    return compact([
      this.nexusTypeDef,
      this.nexusInputTypeDef,
      this.nexusOutputTypeDef,
      this.nexusFilterTypeDef,
    ]);
  }

  getPrismaDefaultDecorator(value: any) {
    // May be overridden
    return `@default(${value})`;
  }

  getShieldRules() {
    if (!this.model) {
      return {};
    }

    return {
      [this.model.name]: reduce(
        this.model.attributes,
        (memo2, attribute) => merge(memo2, { [attribute.name]: allow }),
        {}
      ),
    };
  }
}
