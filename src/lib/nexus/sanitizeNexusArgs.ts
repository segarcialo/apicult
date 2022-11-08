import { find, isEmpty, keys } from "lodash";

import { Controller } from "@/classes/Controller";
import { File } from "@/classes/File";
import { log } from "@/main";

export async function sanitizeControllerArgs(
  controller: Controller<any, any>,
  args: Record<string, any>,
  context: any
) {
  const attributes = controller.args;

  const sanitizedArgs: Record<string, any> = {};
  const argNames = keys(args);

  for (let i = 0; i < argNames.length; i++) {
    const argName = argNames[i];
    const argValue = args[argName];
    const argDef = find(attributes, (attribute) => attribute.name === argName);

    // If it's a file, it needs to be processed as a File instance
    if (argDef.type === "file") {
      sanitizedArgs[argName] = await File.process(argValue, {
        acceptedMimeTypes: argDef.acceptedMimeTypes,
        ignoredMimeTypes: argDef.ignoredMimeTypes,
        save: argDef.saveOnUpload,
        folder: argDef.uploadDir,
        hashedDirectory: argDef.uploadAsHashedDirectory,
      });

      continue;
    }

    // If it's a model, it needs to be matched
    if (argDef.type === "model" && argDef.model) {
      let tryAgain = false;

      let fetchedModel = await context.db[argDef.model.prismaName]
        .findUnique({
          where: {
            [argDef.model.primaryKey]: argValue,
          },
          ...(isEmpty(argDef.modelRawInclude)
            ? {}
            : { include: argDef.modelRawInclude }),
        })
        .catch((err) => {
          log.warn(
            `Could not fetch model arg \`${argDef.name}\` for controller \`${controller.name}\`. Will try again without any Prisma include option.`
          );
          log.error(err);
          tryAgain = true;
        });

      if (tryAgain) {
        fetchedModel = await context.db[argDef.model.prismaName]
          .findUnique({
            where: {
              [argDef.model.primaryKey]: argValue,
            },
          })
          .catch((err) => {
            log.warn(
              `Could not fetch model arg \`${argDef.name}\` for controller \`${controller.name}\` by any means, so it will be \`undefined\`. So sorry :(`
            );
            log.error(err);
            throw err;
          });
      }

      sanitizedArgs[argName] = fetchedModel || null;
      // TODO Throw error if not found

      continue;
    }

    // If none of the above, just return the value
    sanitizedArgs[argName] = argValue;
  }

  return sanitizedArgs;
}
