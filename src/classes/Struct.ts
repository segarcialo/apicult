import { allow } from "graphql-shield";
import { NexusInputObjectTypeDef, NexusObjectTypeDef } from "nexus/dist/core";

import { Apicult } from "@/classes/Apicult";
import { StructAttribute } from "@/classes/StructAttribute";
import getNexusStructTypes from "@/lib/nexus/getNexusStructTypes";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import {
  compact,
  flatten,
  isEmpty,
  merge,
  pascalCase,
  reduce,
} from "@/lib/utils/lodash";
import { getChildrenPopulate } from "@/lib/utils/populate";

import type { StructAttributeParams } from "@/classes/StructAttribute";

export interface StructParams {
  name: string;
  description?: string;
  attributes: Record<string, StructAttributeParams>;
  inputName?: string;
  outputName?: string;
}

export class Struct {
  params: StructParams;

  name: string;
  description?: string;
  attributes: Record<string, StructAttribute>;

  nexusInputTypeName: string;
  nexusOutputTypeName: string;
  nexusStructTypeDefs: (
    | NexusObjectTypeDef<string>
    | NexusInputObjectTypeDef<string>
  )[];

  constructor(params: StructParams) {
    this.params = params;
    this.name = pascalCase(params.name);
    this.description = params.description || this.name;

    this.nexusInputTypeName = pascalCase(
      params.inputName || `${this.name}_input`
    );
    this.nexusOutputTypeName = pascalCase(
      params.outputName || `${this.name}_output`
    );

    this.attributes = reduce(
      params.attributes || {},
      (memo, attribute, attributeName) => {
        const structAttribute = new StructAttribute(
          attribute,
          attributeName,
          this
        );

        return {
          ...memo,
          [structAttribute.name]: structAttribute,
        };
      },
      {}
    );
  }

  static getStructs(apicult: Apicult) {
    const structs = <Struct[]>getFilesOfType({
      dirs: [apicult.distDir],
      types: ["struct", "structs"],
      serializeName(object) {
        return object.name;
      },
    });

    structs.forEach((struct) => {
      struct.hydrate(apicult);
      Object.values(struct.attributes).forEach((attribute) => {
        attribute.hydrate(apicult, structs);
      });
    });

    return structs;
  }

  hydrate(apicult: Apicult) {
    this.nexusStructTypeDefs = getNexusStructTypes(this);
  }

  getNexusTypeDefs() {
    return [
      ...compact(
        flatten(Object.values(this.attributes).map((a) => a.getNexusTypeDefs()))
      ),
      ...this.nexusStructTypeDefs,
    ];
  }

  static getShieldRules(apicult: Apicult) {
    const rules = apicult.structs.map((struct) => {
      return {
        [struct.nexusInputTypeName]: allow,
        [struct.nexusOutputTypeName]: allow,
      };
    });

    return rules.reduce((memo, rule) => merge(memo, rule), {});
  }

  getRawPrismaInclude(populate: string[], apicult: Apicult) {
    if (!populate.length) {
      return undefined;
    }

    /**
     * Structs can only populate attributes that are either model or struct
     * When populating struct attributes, `populate` string[] must be updated
     * with the corresponding sub-attributes, as it is a recursive call
     */
    const computedRawInclude = reduce(
      this.attributes,
      (memo, item) => {
        const attributePopulate = getChildrenPopulate(populate, item.name);

        const attribute = this.attributes[item.name];

        if (!attribute) {
          return memo;
        }

        if (attribute.type === "model") {
          const prismaInclude = attribute.model?.getRawPrismaInclude(
            attributePopulate,
            apicult
          );

          return isEmpty(prismaInclude)
            ? memo
            : {
                ...memo,
                [item.name]: prismaInclude,
              };
        }

        if (attribute.type === "struct") {
          const prismaInclude = attribute.struct?.getRawPrismaInclude(
            attributePopulate,
            apicult
          );

          return isEmpty(prismaInclude)
            ? memo
            : {
                ...memo,
                [item.name]: prismaInclude,
              };
        }

        return memo;
      },
      {}
    );

    return isEmpty(computedRawInclude) ? undefined : computedRawInclude;
  }
}
