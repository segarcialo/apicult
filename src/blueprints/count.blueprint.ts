import { queryField, arg } from "nexus";

import { PersimonModelBlueprint } from "../classes/ModelBlueprint";
import { PersimonPolicy } from "../classes/Policy";
import { serverError } from "../classes/Error";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies } = blueprint;

  const queryDef = queryField((t) => {
    t.nonNull.field({
      name,
      type: PersimonModelBlueprint.countOutputTypeName,
      description: `Count ${model.name} records`,
      args: {
        filters: arg({
          type: model.nexusFilterInputTypeDef,
          description: `Result filtering criteria`,
        }),
      },
      async resolve(_, args, context) {
        let error = await PersimonPolicy.validate(context, policies);

        if (error) {
          return {
            error,
          };
        }

        const total = await context.db[model.singularName]
          .count({
            where: model.parsePrismaWhere(args.filters),
          })
          .catch((e: any) => {
            console.error(e);
            error = serverError;
          });

        return error ? { error } : { success: { total } };
      },
    });
  });

  return [queryDef];
};
