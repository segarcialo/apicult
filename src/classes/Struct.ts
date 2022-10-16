import { allow } from "graphql-shield";
import { camelCase, each, map, merge, reduce } from "lodash";

import getNexusStructTypes from "@/lib/nexus/getNexusStructTypes";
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
          {
            ...attribute,
            name: attributeName,
          },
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
    const structs = <Struct[]>getFilesOfType([apicult.distDir], ["struct"]);

    each(structs, (struct) => {
      each(struct.attributes, (attribute) => {
        attribute.hydrate(apicult, structs);
      });
    });

    return structs;
  }

  getNexusTypeDefs() {
    return getNexusStructTypes(this);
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
}
