// dependencies
import { singular, plural } from "pluralize";
import { camelCase, has, reduce } from "lodash";
// import { modelToGraphQL } from "../graphQL/transformTypes";

// // types
// import type { NexusObjectTypeDef } from "nexus/dist/definitions/objectType";

// models
import ModelAttribute, { IModelAttribute } from "./ModelAttribute";
// import { NexusExtendTypeDef } from "nexus/dist/core";

export interface IModel {
  name: string;
  singularName?: string;
  pluralName?: string;
  description?: string;
  primaryKey: string;
  attributes: Record<string, IModelAttribute>;
  blueprints?: IModelBlueprints;
}

export interface IModelBlueprints {
  findMany?: string | boolean;
  findOne?: string | boolean;
}

export default class Model {
  name: string;
  pluralName: string;
  singularName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, ModelAttribute>;
  blueprints: IModelBlueprints = {
    findOne: true,
    findMany: true,
  };
  // graphQLDef: (
  //   | NexusObjectTypeDef<string>
  //   | NexusExtendTypeDef<"Query">
  //   | NexusExtendTypeDef<"Mutation">
  // )[];

  constructor(params: IModel) {
    this.name = params.name;
    this.singularName = camelCase(params.singularName || singular(params.name));
    this.pluralName = camelCase(params.pluralName || plural(params.name));
    this.description = params.description || params.name;
    this.primaryKey = params.primaryKey;

    // checks
    if (this.singularName === this.pluralName) {
      // TODO Error: No puede tener el mismo nombre
    }

    if (!has(this.attributes, this.primaryKey)) {
      // TODO Error: No existe la PK en los atributos
    }

    this.attributes = reduce(
      params.attributes,
      (memo, attribute, attributeName) => {
        const modelAttribute = new ModelAttribute({
          ...attribute,
          name: attributeName,
        });

        return {
          ...memo,
          [modelAttribute.name]: modelAttribute,
        };
      },
      {}
    );

    // Nexus type?
    this.blueprints = params.blueprints;
    // this.graphQLDef = modelToGraphQL(this);
  }
}
