// dependencies
import { singular, plural } from "pluralize";
import {
  camelCase,
  has,
  reduce,
  isEmpty,
  startsWith,
  merge,
  includes,
  map,
  last,
  initial,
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
    if (isEmpty(filters)) {
      return undefined;
    }

    return reduce(
      filters,
      (memo, filter, attributeName) => {
        const attribute = this.attributes[attributeName];

        let fieldName = attribute.name;
        let fieldType = attribute.type;
        let prismaFilters = attribute.scalar.prismaFilters;

        if (attribute.type === "model") {
          fieldName = attribute.foreignFieldName;
          fieldType = attribute.foreignModelPrimaryKey.type;
          prismaFilters = attribute.foreignModelPrimaryKey.scalar.prismaFilters;
        }

        if (!prismaFilters) {
          return memo;
        }

        return reduce(
          filter,
          (memoItem: any, value, criteria) => {
            if (!prismaFilters[criteria]) {
              return;
            }

            const serializedValue = attribute.scalar.nexusTypeDef
              ? attribute.scalar.nexusTypeDef.value.serialize(value)
              : value;

            const prismaFilter = {
              [fieldName]: {
                ...(memoItem[fieldName] || {}),
                ...(insensitive && fieldType === "string"
                  ? { mode: "insensitive" }
                  : {}),
                [prismaFilters[criteria]]: serializedValue,
              },
            };

            return startsWith(criteria, "not")
              ? merge(memoItem, {
                  NOT: prismaFilter,
                })
              : merge(memoItem, prismaFilter);
          },
          memo
        );
      },
      {}
    );
  }

  parsePrismaOrderBy(sort: string) {
    if (isEmpty(sort)) {
      return {
        [this.primaryKey]: "asc",
      };
    }

    return map(sort, (sortItem) => {
      let sortKey = this.primaryKey;
      let sortDir = "asc";

      if (includes(["asc", "desc"], sortItem)) {
        sortDir = sortItem;
      } else if (sortItem) {
        sortDir = last(sortItem.split("_"));
        sortKey = initial(sortItem.split("_")).join("_");

        const attribute = this.attributes[sortKey];

        if (attribute.type === "model") {
          sortKey = attribute.foreignFieldName;
        }
      }

      return { [sortKey]: sortDir.toLowerCase() };
    });
  }
}
