import { camelCase, map, reduce } from "lodash";
import { arg, extendType, nullable } from "nexus";

import { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { model } = blueprint;

  const typeDefs = reduce(
    model.attributes,
    (memo, attribute) => {
      // Only process scalar attributes
      if (attribute.noDistinct) {
        return memo;
      }

      // const onlyAttributeResultName = pascalCase(
      //   `${model.name}_with_${attribute.name}_only`
      // );

      const blueprintName = camelCase(
        `${model.name}_distinct_${attribute.name}`
      );

      // // Type for `ModelNameWithAttributeNameOnly`
      // const onlyAttributeResultDef = objectType({
      //   name: onlyAttributeResultName,
      //   description: `${model.name} record with only ${attribute.name} attribute`,
      //   definition(t) {
      //     t.field(attribute.name, {
      //       description: attribute.description,
      //       deprecation: attribute.deprecation,
      //       type: attribute.scalar.nexusOutputTypeName,
      //     });
      //   },
      // });

      // As for now, blueprint returns an array of values
      // In the future, it can return records with only the given attribute

      const blueprintDef = extendType({
        type: blueprint.operation,
        definition(t) {
          t.nonNull.list.field(blueprintName, {
            type: attribute.scalar.nexusOutputTypeName,
            // type: onlyAttributeResultName,
            description: `Distinct ${attribute.name} values from ${model.name}`,
            args: {
              filters: nullable(
                arg({
                  type: model.nexusFilterInputTypeName,
                  description: `Result filtering criteria`,
                })
              ),
              sort: arg({
                type: PersimonModelBlueprint.sortDirectionEnumTypeName,
                description: "Sort direction",
              }),
            },
            async resolve(parent, args, context) {
              const fetchedRecords = await context.db[model.singularName]
                .findMany({
                  where: {
                    ...model.parsePrismaWhere(args.filters),
                  },
                  orderBy: {
                    [attribute.name]: args.sort || "asc",
                  },
                  distinct: [attribute.name],
                  select: {
                    [attribute.name]: true,
                  },
                })
                .catch((e: any) => {
                  throw e;
                });

              // Convert fetched records into an array of values
              return map(fetchedRecords, (item) => item[attribute.name]);
            },
          });
        },
      });

      return [...memo, blueprintDef];
    },
    []
  );

  return typeDefs;
};
