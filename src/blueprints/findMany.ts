import {
  isString,
  camelCase,
  reduce,
  includes,
  last,
  initial,
  find,
  map,
} from "lodash";
import { plural } from "pluralize";
import { arg, queryField, enumType, list, inputObjectType } from "nexus";
import pascalCase from "../utils/pascalCase";

import type { Model } from "../classes/Model";
import type { Scalar } from "../classes/Scalar";

export default (model: Model, models?: Model[], scalars?: Scalar[]) => {
  const findMany = Boolean(model.blueprints?.findMany);

  if (!findMany) {
    return;
  }

  const queryName = isString(findMany)
    ? findMany
    : camelCase(plural(model.name));

  const enumSortTypeName = pascalCase(`${model.name}_sort_enum`);

  const getEnumSortItem = (
    attribute: string,
    direction: string,
    foreignAttribute?: string
  ) => {
    const extendedDirection = {
      asc: "ascending",
      desc: "descending",
    }[direction];

    const displayedAttribute = foreignAttribute
      ? `${attribute}.${foreignAttribute}`
      : attribute;

    return {
      name: `${attribute}_${direction}`,
      description: `Sort ${model.name} results by ${displayedAttribute} in ${extendedDirection} order`,
    };
  };

  const enumSortType = enumType({
    name: enumSortTypeName,
    description: `Possible values for sorting ${model.name} results`,
    members: [
      {
        name: "asc",
        description: getEnumSortItem(model.primaryKey, "asc").description,
      },
      {
        name: "desc",
        description: getEnumSortItem(model.primaryKey, "desc").description,
      },
      ...reduce(
        model.attributes,
        (memo, attribute) => [
          ...memo,
          getEnumSortItem(
            attribute.name,
            "asc",
            attribute.foreignModelPrimaryKey?.name
          ),
          getEnumSortItem(
            attribute.name,
            "desc",
            attribute.foreignModelPrimaryKey?.name
          ),
        ],
        []
      ),
    ],
  });

  // const filterInputType = inputObjectType({
  //   name: pascalCase(`${model.name}_filter_input`),
  //   description: `Possible filters for filtering ${model.name} results`,
  //   definition(t) {
  //     // TODO
  //     // Mapear cada atributo para devolver filtros para String, Number o Boolean
  //     // Para foreignModels, mirar el primaryKey
  //     // Después, añadir un arg al queryType con el filtro
  //     // Finalmente, utilizar los filtros de Prisma
  //   },
  // });

  const queryType = queryField((t) => {
    t.nonNull.list.field(queryName, {
      type: model.name,
      description: `Get many ${model.name} records`,
      args: {
        skip: arg({
          type: "Int",
          description: `# of results to skip`,
        }),
        take: arg({
          type: "Int",
          description: "Max # of results to retrieve",
        }),
        sort: arg({
          type: list(enumSortTypeName),
          description: `Result sorting criteria. Defaults to "${model.primaryKey}_asc"`,
        }),
      },
      resolve(_, args, context) {
        const orderBy = args.sort
          ? map(args.sort, (sortItem) => {
              let sortKey = model.primaryKey;
              let sortDir = "asc";

              if (includes(["asc", "desc"], sortItem)) {
                sortDir = sortItem;
              } else if (sortItem) {
                sortDir = last(sortItem.split("_"));
                sortKey = initial(sortItem.split("_")).join("_");

                const attribute = model.attributes[sortKey];

                if (attribute.type === "model") {
                  sortKey = attribute.foreignFieldName;
                }
              }

              return { [sortKey]: sortDir.toLowerCase() };
            })
          : { [model.primaryKey]: "asc" };

        return context.db[model.singularName].findMany({
          skip: args.skip || 0,
          take: args.take || 15,
          orderBy,
        });
      },
    });
  });

  return [
    enumSortType,
    // filterInputType,
    queryType,
  ];
};
