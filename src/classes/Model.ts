// dependencies
import { singular, plural } from "pluralize";
import { camelCase, has, reduce, first, chain } from "lodash";
import { basename } from "path";

// utils
import getFilesOfType from "../utils/getFilesOfType";

// models
import { ModelAttribute, IModelAttribute } from "./ModelAttribute";
export interface IModel {
  name?: string;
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
  createOne?: string | boolean;
}

export class Model {
  name: string;
  pluralName: string;
  singularName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, ModelAttribute>;
  blueprints: IModelBlueprints = {
    findOne: true,
    findMany: true,
    createOne: true,
  };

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

    this.blueprints = params.blueprints;
  }

  static getModels(dir: string) {
    const files = getFilesOfType([dir], "model");

    return chain(files)
      .map((path) => {
        const filename = basename(path);

        try {
          const content: IModel = require(path).default;

          return new Model({
            ...content,
            name: content.name || first(filename.split(".")),
          });
        } catch (e) {
          // TODO Error
          console.error(`ERROR EN ${filename}`);
          console.error(e);
          return;
        }
      })
      .compact()
      .value();
  }
}
