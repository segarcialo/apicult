import { find, keys } from "lodash";

import { PersimonModel } from "../../classes/Model";
import { PersimonController } from "../../classes/Controller";
import { PersimonFile } from "../../classes/File";

export async function sanitizeArgs(
  model: PersimonModel | PersimonController,
  args: Record<string, any>,
  context: any
) {
  const attributes =
    model instanceof PersimonModel ? model.attributes : model.args;

  const sanitizedArgs: Record<string, any> = {};
  const argNames = keys(args);

  for (let i = 0; i < argNames.length; i++) {
    const argName = argNames[i];
    const argValue = args[argName];
    const argDef = find(attributes, (attribute) => attribute.name === argName);

    // If it's a file, it needs to be processed as a PersimonFile instance
    if (argDef.type === "file") {
      sanitizedArgs[argName] = await PersimonFile.process(argValue, {
        allowedMimeTypes: argDef.allowedMimeTypes,
        ignoredMimeTypes: argDef.ignoredMimeTypes,
        save: argDef.saveOnUpload,
      });

      continue;
    }

    // If it's a model, it needs to be matched
    if (argDef.type === "model" && argDef.model) {
      const fetchedModel = await context.db[
        argDef.model.singularName
      ].findUnique({
        where: {
          [argDef.model.primaryKey]: argValue,
        },
      });

      sanitizedArgs[argName] = fetchedModel || null;
      // TODO Throw error if not found

      continue;
    }

    // If none of the above, just return the value
    sanitizedArgs[argName] = argValue;
  }

  return sanitizedArgs;
}
