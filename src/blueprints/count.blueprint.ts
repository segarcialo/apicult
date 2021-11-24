import { queryField, arg } from "nexus";

import { PersimonModelBlueprint } from "../classes/ModelBlueprint";
import { PersimonPolicy } from "../classes/Policy";

export default (blueprint: PersimonModelBlueprint) => {
  const { name, model, policies } = blueprint;

  const queryDef = queryField((t) => {
    t.nonNull.field(name, {
      type: PersimonModelBlueprint.countOutputTypeName,
      description: `Count ${model.name} records`,
      args: {
        filters: arg({
          type: model.nexusFilterInputTypeDef,
          description: `Result filtering criteria`,
        }),
      },
      async resolve(_, args, context) {
        const policyError = await PersimonPolicy.validate(context, policies);

        if (policyError) {
          throw policyError;
        }

        return {
          total: await context.db[model.singularName]
            .count()
            .catch((e: any) => {
              throw e;
            }),
          filtered: await context.db[model.singularName]
            .count({
              where: model.parsePrismaWhere(args.filters),
            })
            .catch((e: any) => {
              throw e;
            }),
        };
      },
    });
  });

  return [queryDef];
};
