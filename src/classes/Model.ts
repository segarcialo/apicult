// dependencies
import { singular, plural } from "pluralize";
import {
  camelCase,
  has,
  reduce,
  merge,
  map,
  chain,
  each,
  compact,
} from "lodash";
import { basename } from "path";

// lib
import getFilesOfType from "../lib/utils/getFilesOfType";
import getNexusModelType from "../lib/nexus/getNexusModelType";
import getNexusSortEnumType from "../lib/nexus/getNexusSortEnumType";
import getNexusFilterInputType from "../lib/nexus/getNexusFilterInputType";

import parsePrismaWhere from "../lib/prisma/parsePrismaWhere";
import parsePrismaOrderBy from "../lib/prisma/parsePrismaOrderBy";

// blueprints
import getFindManyTypeDefs from "../blueprints/findMany";
import getFindOneTypeDefs from "../blueprints/findOne";
import getCreateOneTypeDefs from "../blueprints/createOne";
import getCountTypeDefs from "../blueprints/count";

// models
import {
  PersimonModelAttribute,
  PersimonModelAttributeParams,
} from "./ModelAttribute";

import type {
  NexusEnumTypeDef,
  NexusInputObjectTypeDef,
  NexusObjectTypeDef,
  NexusExtendTypeDef,
} from "nexus/dist/core";
import type { Persimon } from "../classes/Persimon";

export interface PersimonModelParams {
  name: string;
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
  count?: string | boolean;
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
    count: true,
  };

  nexusSortEnumTypeDef: NexusEnumTypeDef<string>;
  nexusFilterInputTypeDef: NexusInputObjectTypeDef<string>;
  nexusModelTypeDef: NexusObjectTypeDef<string>;

  nexusFindManyTypeDefs: NexusExtendTypeDef<"Query">[];
  nexusFindOneTypeDefs: NexusExtendTypeDef<"Query">[];
  nexusCreateOneTypeDefs: (
    | NexusExtendTypeDef<"Mutation">
    | NexusInputObjectTypeDef<string>
  )[];
  nexusCountTypeDefs: NexusExtendTypeDef<"Query">[];

  constructor(params: PersimonModelParams) {
    this.description = params.description || params.name;
    this.primaryKey = params.primaryKey;

    this.name = params.name;
    this.singularName = camelCase(this.singularName || singular(this.name));
    this.pluralName = camelCase(this.pluralName || plural(this.name));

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

    this.blueprints = merge(this.blueprints, params.blueprints);
  }

  static getModels(persimon: Persimon) {
    const files = getFilesOfType([persimon.src], "model");

    return chain(files)
      .map((path) => {
        const filename = basename(path);

        try {
          const model: PersimonModel = require(path).default;
          return model;
        } catch (e) {
          // TODO Error
          console.error(`ERROR EN ${filename}`);
          console.error(e);
          return;
        }
      })
      .compact()
      .map((model, i, models) => {
        each(model.attributes, (attribute) => {
          attribute.hydrate(<PersimonModel[]>models, persimon.scalars);
        });

        return model;
      })
      .map((model) => {
        model.hydrate();
        return model;
      })
      .value();
  }

  hydrate() {
    this.nexusModelTypeDef = getNexusModelType(this);
    this.nexusSortEnumTypeDef = getNexusSortEnumType(this);
    this.nexusFilterInputTypeDef = getNexusFilterInputType(this);

    this.nexusCreateOneTypeDefs = getCreateOneTypeDefs(this) || [];
    this.nexusFindOneTypeDefs = getFindOneTypeDefs(this) || [];
    this.nexusFindManyTypeDefs = getFindManyTypeDefs(this) || [];
    this.nexusCountTypeDefs = getCountTypeDefs(this) || [];
  }

  getNexusTypeDefs() {
    return compact([
      this.nexusSortEnumTypeDef,
      this.nexusFilterInputTypeDef,
      ...this.nexusCreateOneTypeDefs,
      ...this.nexusFindOneTypeDefs,
      ...this.nexusFindManyTypeDefs,
      ...this.nexusCountTypeDefs,
      ...map(this.attributes, (a) => a.getNexusTypeDefs()),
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
