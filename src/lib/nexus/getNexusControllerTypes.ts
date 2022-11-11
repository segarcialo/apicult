import { each, reduce, times } from "lodash";
import { arg, extendType, list, nonNull, nullable, objectType } from "nexus";

import { sanitizeControllerArgs } from "./sanitizeNexusArgs";

import type { Controller } from "@/classes/Controller";
export default (controller: Controller<any, any>) => {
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
              type: controllerArg.struct
                ? controllerArg.struct.nexusInputTypeName
                : controllerArg.scalar.nexusInputTypeName,
              description: controllerArg.description,
            };

            let argObj: any = arg(commonArgParams);

            times(controllerArg.arrayDepth, () => {
              argObj = list(argObj);
            });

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
          return await context.db.$transaction(async (trx) => {
            const transactionContext = {
              ...context,
              db: trx,
            };
            // Policies are already taken into account inside shieldRules

            // Args have to be sanitized to process file uploads and model types
            const sanitizedArgs = await sanitizeControllerArgs({
              controller,
              args,
              context: transactionContext,
            });

            const transformedArgs = await controller.transformArgs(
              {
                args: sanitizedArgs,
              },
              transactionContext
            );

            const output = await controller.resolve(
              transformedArgs,
              transactionContext
            );

            return controller.transformOutput(
              {
                args: transformedArgs,
                output,
              },
              transactionContext
            );
          });
        },
      });
    },
  });

  const outputTypeDef = objectType({
    name: controller.nexusOutputTypeName,
    description: `Output of ${controller.name} controller`,
    definition(t) {
      each(controller.output, (output) => {
        let tOutput = output.required ? t.nonNull : t.nullable;

        times(output.arrayDepth, () => {
          tOutput = tOutput.list;
        });

        let type = output.scalar?.nexusOutputTypeName;

        if (output.model) {
          type = output.model.nexusModelTypeName;
        }

        if (output.struct) {
          type = output.struct.nexusOutputTypeName;
        }

        tOutput.field({
          name: output.name,
          description: output.description,
          type,
        });
      });
    },
  });

  return [controllerType, outputTypeDef];
};
