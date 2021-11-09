// dependencies
import { singular, plural } from "pluralize";
import { camelCase, has, reduce, first, chain } from "lodash";
import { basename } from "path";

// utils
import getFilesOfType from "../utils/getFilesOfType";

// models
import {
  PersimonModelAttribute,
  PersimonModelAttributeParams,
} from "./ModelAttribute";
export interface PersimonModelParams {
  name?: string;
  singularName?: string;
  pluralName?: string;
  description?: string;
  primaryKey: string;
  attributes: Record<string, PersimonModelAttributeParams>;
  blueprints?: PersimonModelBlueprints;
}

export interface PersimonModelBlueprints {
  findMany?: string | boolean;
  findOne?: string | boolean;
  createOne?: string | boolean;
}

export class PersimonModel {
  name: string;
  pluralName: string;
  singularName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, PersimonModelAttribute>;
  blueprints: PersimonModelBlueprints = {
    findOne: true,
    findMany: true,
    createOne: true,
  };

  constructor(params: PersimonModelParams) {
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
        const modelAttribute = new PersimonModelAttribute({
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
          const model: PersimonModel = require(path).default;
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
