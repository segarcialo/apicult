import { allow } from "graphql-shield";
import { compact, each, flatten, isEmpty, map, merge, reduce } from "lodash";
import { NexusInputObjectTypeDef, NexusObjectTypeDef } from "nexus/dist/core";

import getNexusStructTypes from "@/lib/nexus/getNexusStructTypes";
import { getChildrenPopulate } from "@/lib/utils/array";
import getFilesOfType from "@/lib/utils/getFilesOfType";
import pascalCase from "@/lib/utils/pascalCase";

import { Apicult } from "./Apicult";
import { StructAttribute } from "./StructAttribute";

import type { StructAttributeParams } from "./StructAttribute";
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

    each(structs, (struct) => {
      struct.hydrate(apicult);
      each(struct.attributes, (attribute) => {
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
      ...compact(flatten(map(this.attributes, (a) => a.getNexusTypeDefs()))),
      ...this.nexusStructTypeDefs,
    ];
  }

  static getShieldRules(apicult: Apicult) {
    const rules = map(apicult.structs, (struct) => {
      return {
        [struct.nexusInputTypeName]: allow,
        [struct.nexusOutputTypeName]: allow,
      };
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }

  getRawPrismaInclude(populate: string[], apicult: Apicult) {
    if (isEmpty(populate)) {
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
