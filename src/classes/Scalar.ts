import { allow } from "graphql-shield";
import { compact, map, merge, reduce } from "lodash";
import {
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
  NexusScalarTypeDef,
} from "nexus/dist/core";

import getFilesOfType from "@/lib/utils/getFilesOfType";

import { Model } from "./Model";

import type { Persimon } from "./Persimon";
import type { GraphQLScalarType } from "graphql";
export interface ScalarParams {
  persimonType: string;
  nexusType: String | NexusScalarTypeDef<string> | GraphQLScalarType;
  nexusInputType?: NexusInputObjectTypeDef<string>;
  nexusFilterType?: NexusInputObjectTypeDef<string>;
  nexusOutputType?: String | NexusObjectTypeDef<string> | Model;
  prismaType: string;
  prismaSchema?: string;
  prismaFilters?: Record<string, string>;
  sortable: boolean;
  fallback: any;
  prismaDefaultDecorator?(value: any): string;
  validate?(value: any): boolean;
  parse?(value: string): any;
  serialize?(value: any): string;
}

export class Scalar {
  params: ScalarParams;
  persimonType: string;
  model: Model;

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

  constructor(params: ScalarParams) {
    this.params = params;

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
    } else if (params.nexusOutputType instanceof Model) {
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
    return <Scalar[]>getFilesOfType([persimon.persimonDir], ["scalar"]);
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

  static getShieldRules(persimon: Persimon) {
    const rules = map(persimon.scalars, (s) => {
      if (!s.model) {
        return {};
      }

      return {
        [s.model.name]: reduce(
          s.model.attributes,
          (memo2, attribute) => merge(memo2, { [attribute.name]: allow }),
          {}
        ),
      };
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }

  validate(value: any) {
    if (typeof this.params.validate === "function") {
      try {
        return this.params.validate(this.parse(value));
      } catch {
        return undefined;
      }
    }
    return value;
  }

  parse(value: any) {
    if (typeof this.params.parse === "function") {
      try {
        return this.params.parse(value);
      } catch {
        return undefined;
      }
    }
    return value;
  }

  serialize(value: any) {
    if (typeof this.params.serialize === "function") {
      try {
        return this.params.serialize(value);
      } catch {
        return undefined;
      }
    }
    return value;
  }
}
