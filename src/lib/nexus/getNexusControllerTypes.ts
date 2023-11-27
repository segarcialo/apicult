import { arg, extendType, list, nonNull, nullable, objectType } from "nexus";

import { sanitizeControllerArgs } from "@/lib/nexus/sanitizeControllerArgs";
import { flatten, reduce, times } from "@/lib/utils/lodash";
import { Apicult, ControllerAttribute, File, log } from "@/main";

import type { Controller } from "@/classes/Controller";
export default function getNexusControllerTypes(
  controller: Controller<any, any>,
  apicult: Apicult
) {
  const controllerTypeDef = extendType({
    type: controller.operation,
    definition(t) {
      t.nonNull.field(controller.name, {
        description: controller.description,
        type: controller.nexusOutputTypeName,
        args: reduce(
          controller.args,
          (memo, controllerArg) => {
            const commonArgParams = {
              type: controllerArg.nexusInputTypeName,
              description: controllerArg.description,
            };

            let argObj: any = arg(commonArgParams);

            times(controllerArg.arrayDepth, () => {
              argObj = list(argObj);
            });

            // Not required if has defaultValue
            return {
              ...memo,
              [controllerArg.name]:
                controllerArg.required &&
                controllerArg.defaultValue === undefined
                  ? nonNull(argObj)
                  : nullable(argObj),
            };
          },
          {}
        ),
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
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

              // Delete files if any has `deleteAfterResolving`

              const deleteAfterResolvingFiles = reduce(
                controller.args,
                (memo, arg) => {
                  if (!arg.deleteAfterResolving) {
                    return memo;
                  }

                  // Array of files
                  const fileItem = {
                    arg,
                    files: flatten<any>([sanitizedArgs[arg.name]]),
                  };

                  return [...memo, fileItem];
                },
                [] as { arg: ControllerAttribute; files: File[] }[]
              );

              for await (const { files, arg } of deleteAfterResolvingFiles) {
                let index = -1;
                for await (const file of files) {
                  index++;
                  if (!file.path) {
                    continue;
                  }

                  const { path } = file;

                  try {
                    await file.delete();

                    const sanitizedArgName = arg.isArray
                      ? `${controller.name}.${arg.name}[${index}]`
                      : `${controller.name}.${arg.name}`;

                    log.debug(
                      `File from ${controller.operation} arg ${sanitizedArgName} deleted sucessfully after executing resolver: ${path}`
                    );
                  } catch (e) {
                    const sanitizedArgName = arg.isArray
                      ? `${controller.name}.${arg.name}[${index}]`
                      : `${controller.name}.${arg.name}`;

                    log.warn(
                      `File from ${controller.operation} arg ${sanitizedArgName} could not be deleted after executing resolver: ${path}`
                    );
                    log.warn(e);
                  }
                }
              }

              return controller.transformOutput(
                {
                  args: transformedArgs,
                  output,
                },
                transactionContext
              );
            },
            {
              maxWait: apicult.prismaTransactionMaxWait,
              timeout: apicult.prismaTransactionTimeout,
            }
          );
        },
      });
    },
  });

  const outputTypeDef = objectType({
    name: controller.nexusOutputTypeName,
    description: `Output of ${controller.name} controller`,
    definition(t) {
      Object.values(controller.output).forEach((output) => {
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

  return [controllerTypeDef, outputTypeDef];
}
