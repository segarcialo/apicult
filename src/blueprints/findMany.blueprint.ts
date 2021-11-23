import { arg, queryField, list, objectType } from "nexus";

import { PersimonError, serverError } from "../classes/Error";
import { PersimonPolicy } from "../classes/Policy";

import type { PersimonModelBlueprint } from "../classes/ModelBlueprint";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies, outputTypeName } = blueprint;
  const successTypeName = model.name;

  const queryDef = queryField((t) => {
    t.nonNull.field(name, {
      type: outputTypeName,
      description: `Fetch many ${model.name} records`,
      args: {
        skip: arg({
          type: "Int",
          description: `# of results to skip`,
        }),
        take: arg({
          type: "Int",
          description: "Max # of results to fetch",
        }),
        sort: arg({
          type: list(model.nexusSortEnumTypeName),
          description: `Result sorting criteria. Defaults to "${model.primaryKey}_asc"`,
        }),
        filters: arg({
          type: model.nexusFilterInputTypeName,
          description: `Result filtering criteria`,
        }),
      },

      async resolve(_, args, context) {
        let error = await PersimonPolicy.validate(context, policies);

        if (error) {
          return { error };
        }

        const fetchedRecords = await context.db[model.singularName]
          .findMany({
            skip: args.skip || 0,
            take: args.take || 15,
            orderBy: model.parsePrismaOrderBy(args.sort),
            where: model.parsePrismaWhere(args.filters),
          })
          .catch((e: any) => {
            console.error(e);
            error = serverError;
          });

        return error ? { error } : { success: fetchedRecords };
      },
    });
  });

  const outputTypeDef = objectType({
    name: outputTypeName,
    description: `Results for fetching many ${model.name} records`,
    definition(t) {
      t.nullable.list.field({
        name: "success",
        description: `Successful result for fetching many ${model.name} records. The fetched records are returned.`,
        type: successTypeName,
      });
      t.nullable.field({
        name: "error",
        description: `Error result for fetching many ${model.name} records`,
        type: PersimonError.nexusType,
      });
    },
  });

  return [queryDef, outputTypeDef];
};
