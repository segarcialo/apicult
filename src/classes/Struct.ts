import { allow } from "graphql-shield";
import { camelCase, each, map, merge, reduce } from "lodash";

import getNexusStructTypes from "../lib/nexus/getNexusStructTypes";
import getFilesOfType from "../lib/utils/getFilesOfType";
import pascalCase from "../lib/utils/pascalCase";
import { Persimon } from "./Persimon";
import { PersimonStructAttribute } from "./StructAttribute";

import type { PersimonStructAttributeParams } from "./StructAttribute";

export interface PersimonStructParams {
  name: string;
  description?: string;
  attributes: Record<string, PersimonStructAttributeParams>;
  inputName?: string;
  outputName?: string;
}

export class PersimonStruct {
  params: PersimonStructParams;

  name: string;
  description?: string;
  attributes: Record<string, PersimonStructAttribute>;

  nexusInputTypeName: string;
  nexusOutputTypeName: string;

  constructor(params: PersimonStructParams) {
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
        const structAttribute = new PersimonStructAttribute(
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

  static getStructs(persimon: Persimon) {
    const structs = <PersimonStruct[]>(
      getFilesOfType([persimon.src], ["struct"])
    );

    each(structs, (struct) => {
      each(struct.attributes, (attribute) => {
        attribute.hydrate(persimon, structs);
      });
    });

    return structs;
  }

  getNexusTypeDefs() {
    return getNexusStructTypes(this);
  }

  static getShieldRules(persimon: Persimon) {
    const rules = map(persimon.structs, (struct) => {
      return {
        [struct.nexusInputTypeName]: allow,
        [struct.nexusOutputTypeName]: allow,
      };
    });

    return reduce(rules, (memo, rule) => merge(memo, rule), {});
  }
}
