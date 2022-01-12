import { objectType, extendType, nonNull, arg, nullable, list } from "nexus";
import { each, reduce } from "lodash";
import { sanitizeArgs } from "./sanitizeNexusArgs";

import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) => {
  const controllerType = extendType({
    type: controller.operation,
    definition(t) {
      t.field(controller.name, {
        description: controller.description,
        type: controller.nexusOutputTypeName,
        args: reduce(
          controller.args,
          (memo, controllerArg) => {
            const commonArgParams = {
              type: controllerArg.scalar.nexusInputTypeName,
              description: controllerArg.description,
            };

            const argObj = controllerArg.isArray
              ? list(arg(commonArgParams))
              : arg(commonArgParams);

            return {
              ...memo,
              [controllerArg.name]: controllerArg.required
                ? nonNull(argObj)
                : nullable(argObj),
            };
          },
          {}
        ),
        async resolve(_, args, context) {
          // Policies are already taken into account inside shieldRules

          // Args have to be sanitized to process file uploads and model types
          const sanitizedArgs = await sanitizeArgs(controller, args, context);

          return controller.resolve(sanitizedArgs, context);
        },
      });
    },
  });

  const outputTypeDef = objectType({
    name: controller.nexusOutputTypeName,
    description: `Output of ${controller.name} controller`,
    definition(t) {
      each(controller.output, (output) => {
        const tOutputRequired = output.required ? t.nonNull : t.nullable;
        const tOutput = output.isArray ? tOutputRequired.list : tOutputRequired;

        tOutput.field({
          name: output.name,
          description: output.description || output.name,
          type: output.model
            ? output.model.nexusModelTypeName
            : output.scalar.nexusOutputTypeName,
        });
      });
    },
  });

  return [controllerType, outputTypeDef];
};
