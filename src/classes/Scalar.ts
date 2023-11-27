import { allow } from "graphql-shield";
import {
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
  NexusScalarTypeDef,
} from "nexus/dist/core";
import { basename } from "node:path";

import { Model } from "@/classes/Model";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import { compact, merge, reduce } from "@/lib/utils/lodash";

import type { Apicult } from "@/classes/Apicult";
import type { GraphQLScalarType } from "graphql";

// https://swagger.io/docs/specification/data-models/data-types/
export type OpenApiType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "array"
  | "object";

export interface ScalarParams {
  apicultType: string;
  nexusType: string | NexusScalarTypeDef<string> | GraphQLScalarType;
  nexusInputType?: NexusInputObjectTypeDef<string>;
  nexusFilterType?: NexusInputObjectTypeDef<string>;
  nexusFilterArrayType?: NexusInputObjectTypeDef<string>;
  nexusOutputType?: string | NexusObjectTypeDef<string> | Model<any>;
  prismaType: string;
  prismaSchema?: string;
  prismaFilters?: Record<string, string>;
  openApiType: OpenApiType;
  openApiFormat?: string;
  sortable: boolean;
  fallback: any;
  getPrismaDefaultDecorator?(value: any): string;
  getPrismaDefaultDecoratorValue?(value: any): string;
  validate?(value: any): boolean;
  parse?(value: string): any;
  serialize?(value: any): string;
  example: any;
}

export class Scalar {
  params: ScalarParams;
  apicultType: string;
  model: Model<any>;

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
  nexusFilterArrayTypeName: string;
  nexusFilterArrayTypeDef: NexusInputObjectTypeDef<string>;

  nexusOutputTypeName: string;
  nexusOutputTypeDef: NexusObjectTypeDef<string> | NexusScalarTypeDef<string>;

  openApiType: OpenApiType;
  openApiFormat: string;

  sortable: boolean;

  fallback: any;
  example: any;

  constructor(params: ScalarParams) {
    this.params = params;

    this.apicultType = params.apicultType;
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

    if (params.nexusFilterArrayType) {
      this.nexusFilterArrayTypeDef = params.nexusFilterArrayType;
      this.nexusFilterArrayTypeName = params.nexusFilterArrayType.name;
    }

    if (params.prismaFilters) {
      this.prismaFilters = params.prismaFilters || {};
    }

    this.openApiType = params.openApiType;
    this.openApiFormat = params.openApiFormat || undefined;

    this.sortable = Boolean(params.sortable);
    this.fallback = params.fallback;
    this.example = params.example;

    if (params.getPrismaDefaultDecorator) {
      this.getPrismaDefaultDecorator = params.getPrismaDefaultDecorator;
    }

    if (params.getPrismaDefaultDecoratorValue) {
      this.getPrismaDefaultDecoratorValue =
        params.getPrismaDefaultDecoratorValue;
    }
  }

  static getScalars(apicult: Apicult) {
    return <Scalar[]>getFilesOfType({
      dirs: [apicult.apicultDir],
      types: ["scalar"],
      serializeName(object) {
        const baseName = basename(object.__filePath);
        const fileName = baseName.split(".");
        return fileName ? fileName[0] : baseName;
      },
    });
  }

  getNexusTypeDefs() {
    return compact([
      this.nexusTypeDef,
      this.nexusInputTypeDef,
      this.nexusOutputTypeDef,
      this.nexusFilterTypeDef,
      this.nexusFilterArrayTypeDef,
    ]);
  }

  getPrismaDefaultDecorator(value: any) {
    // May be overridden
    return `@default(${this.getPrismaDefaultDecoratorValue(value)})`;
  }

  getPrismaDefaultDecoratorValue(value: any) {
    // May be overriden
    return `${value}`;
  }

  static getShieldRules(apicult: Apicult) {
    const rules = apicult.scalars.map((s) => {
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

    return rules.reduce((memo, rule) => merge(memo, rule), {});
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
