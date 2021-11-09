// dependencies
import { singular, plural } from "pluralize";
import { camelCase, has, reduce, first, chain } from "lodash";
import { basename } from "path";

// utils
import getFilesOfType from "../utils/getFilesOfType";

// models
import { ModelAttribute, IModelAttribute } from "./ModelAttribute";
export interface ModelParams {
  name?: string;
  singularName?: string;
  pluralName?: string;
  description?: string;
  primaryKey: string;
  attributes: Record<string, IModelAttribute>;
  blueprints?: ModelBlueprints;
}

export interface ModelBlueprints {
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
  blueprints: ModelBlueprints = {
    findOne: true,
    findMany: true,
    createOne: true,
  };

  constructor(params: ModelParams) {
    this.description = params.description || params.name;
    this.primaryKey = params.primaryKey;

    this.singularName = params.singularName;
    this.pluralName = params.pluralName;

    if (params.name) {
      this.setName(params.name);
    }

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
          _model: this,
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

  setName(name: string) {
    console.log(name);
    console.log(singular(name));
    this.name = name;
    this.singularName = camelCase(this.singularName || singular(name));
    this.pluralName = camelCase(this.pluralName || plural(name));
  }

  static getModels(dir: string) {
    const files = getFilesOfType([dir], "model");

    return chain(files)
      .map((path) => {
        const filename = basename(path);

        try {
          const model: Model = require(path).default;
          model.setName(model.name || first(filename.split(".")));
          return model;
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
