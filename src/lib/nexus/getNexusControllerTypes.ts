import { objectType, extendType, nonNull, arg, nullable } from "nexus";
import { each, reduce } from "lodash";

import pascalCase from "../utils/pascalCase";
import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) => {
  const controllerType = extendType({
    type: pascalCase(controller.type),
    definition(t) {
      t.field(controller.name, {
        description: controller.description,
        type: controller.nexusOutputTypeName,
        args: reduce(
          controller.args,
          (memo, input) => {
            const argParams = { type: input.scalar.nexusTypeName };
            return {
              ...memo,
              [input.name]: input.required
                ? nonNull(arg(argParams))
                : nullable(arg(argParams)),
            };
          },
          {}
        ),
        async resolve(_, args, context) {
          // Policies are already taken into account inside controller.resolve(args, context)
          return controller.resolve(args, context);
        },
      });
    },
  });

  const outputTypeDef = objectType({
    name: controller.nexusOutputTypeName,
    description: `Output of ${controller.name} controller`,
    definition(t) {
      each(controller.output, (output) => {
        const tInput = output.required ? t.nonNull : t.nullable;

        tInput.field({
          name: output.name,
          description: output.description || output.name,
          type: output.scalar.nexusTypeName,
        });
      });
    },
  });

  return [controllerType, outputTypeDef];
};
