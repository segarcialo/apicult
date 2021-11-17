import { objectType, extendType, nonNull, arg, nullable } from "nexus";
import { each, reduce } from "lodash";

import pascalCase from "../utils/pascalCase";
import { PersimonError } from "../../classes/Error";
import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) => {
  const controllerType = extendType({
    type: pascalCase(controller.type),
    definition(t) {
      t.field(controller.name, {
        description: controller.description,
        type: controller.nexusOutputType,
        args: reduce(
          controller.inputs,
          (memo, input) => {
            const argParams = { type: input.scalar.nexusType };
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
          return controller.resolve(args, context).catch((error) => {
            console.error(error);
            return { error };
          });
        },
      });
    },
  });

  const outputTypeDef = objectType({
    name: controller.nexusOutputType,
    description: `Results for ${controller.name} controller`,
    definition(t) {
      const tSuccess = controller.isArray ? t.list : t;
      tSuccess.field({
        name: "success",
        description: `Successful result for ${controller.name} controller`,
        type: controller.nexusSuccessType,
      });
      t.nullable.field({
        name: "error",
        description: `Error result for ${controller.name} controller`,
        type: PersimonError.nexusType,
      });
    },
  });

  const successTypeDef = objectType({
    name: controller.nexusSuccessType,
    description: `Successful result ${controller.name} controller`,
    definition(t) {
      each(controller.output, (output) => {
        const tInput = output.required ? t.nonNull : t.nullable;

        tInput.field({
          name: output.name,
          description: output.description || output.name,
          type: output.scalar.nexusType,
        });
      });
    },
  });

  return [controllerType, outputTypeDef, successTypeDef];
};
