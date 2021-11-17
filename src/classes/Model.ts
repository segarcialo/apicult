// dependencies
import { singular, plural } from "pluralize";
import { camelCase, has, reduce, map, each, compact, mapValues } from "lodash";

// lib
import getFilesOfType from "../lib/utils/getFilesOfType";
import getNexusModelType from "../lib/nexus/getNexusModelType";
import getNexusSortEnumType from "../lib/nexus/getNexusSortEnumType";
import getNexusFilterInputType from "../lib/nexus/getNexusFilterInputType";

import parsePrismaWhere from "../lib/prisma/parsePrismaWhere";
import parsePrismaOrderBy from "../lib/prisma/parsePrismaOrderBy";

// models
import {
  PersimonModelAttribute,
  PersimonModelAttributeParams,
} from "./ModelAttribute";
import { PersimonModelBlueprint } from "./ModelBlueprint";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
} from "nexus/dist/core";

import type { Persimon } from "./Persimon";
import type {
  PersimonModelBlueprintParams,
  PersimonModelBlueprintType,
} from "./ModelBlueprint";

export interface PersimonModelParams {
  name: string;
  singularName?: string;
  pluralName?: string;
  description?: string;
  primaryKey: string;
  attributes: Record<string, PersimonModelAttributeParams>;
  blueprints?: Record<PersimonModelBlueprintType, PersimonModelBlueprintParams>;
}

export class PersimonModel {
  name: string;
  pluralName: string;
  singularName: string;
  description: string;
  primaryKey: string;
  attributes: Record<string, PersimonModelAttribute>;

  blueprints: Record<string, PersimonModelBlueprint>;

  nexusSortEnumTypeDef: NexusEnumTypeDef<string>;
  nexusFilterInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusModelTypeDef: NexusObjectTypeDef<string>;

  constructor(params: PersimonModelParams) {
    this.description = params.description || params.name;
    this.primaryKey = params.primaryKey;

    this.name = params.name;
    this.singularName = camelCase(this.singularName || singular(this.name));
    this.pluralName = camelCase(this.pluralName || plural(this.name));

    if (this.singularName === this.pluralName) {
      // TODO Throw error
    }

    if (!has(this.attributes, this.primaryKey)) {
      // TODO Throw error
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

    this.blueprints = mapValues(
      params.blueprints,
      (blueprint, blueprintType: PersimonModelBlueprintType) => {
        const isBoolean = typeof blueprint === "boolean";

        return new PersimonModelBlueprint({
          name: blueprint.name,
          type: blueprintType,
          model: this,
          enabled: isBoolean ? blueprint : blueprint.enabled,
          policies: isBoolean ? [] : blueprint.policies,
        });
      }
    );
  }

  static getModels(persimon: Persimon) {
    const models = <PersimonModel[]>getFilesOfType([persimon.src], "model");

    each(models, (model) => {
      each(model.attributes, (attribute) => {
        attribute.hydrate(persimon, <PersimonModel[]>models);
      });
    });

    each(models, (model) => {
      model.hydrate(persimon);
    });

    return models;
  }

  hydrate(persimon: Persimon) {
    this.nexusModelTypeDef = getNexusModelType(this);
    this.nexusSortEnumTypeDef = getNexusSortEnumType(this);
    this.nexusFilterInputTypeDef = getNexusFilterInputType(this);

    each(this.blueprints, (blueprint) => {
      blueprint.hydrate(persimon);
    });
  }

  getNexusTypeDefs() {
    return compact([
      this.nexusSortEnumTypeDef,
      this.nexusFilterInputTypeDef,
      ...map(this.attributes, (a) => a.getNexusTypeDefs()),
      ...map(this.blueprints, (b) => b.getNexusTypeDefs()),
      this.nexusModelTypeDef,
    ]);
  }

  parsePrismaWhere(filters: any, insensitive: boolean = true) {
    return parsePrismaWhere(this, filters, insensitive);
  }

  parsePrismaOrderBy(sort: string) {
    return parsePrismaOrderBy(this, sort);
  }
}
