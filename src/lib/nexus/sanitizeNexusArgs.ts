import { find, keys } from "lodash";

import { PersimonModel } from "../../classes/Model";
import { PersimonController } from "../../classes/Controller";
import { PersimonUpload } from "../../classes/Upload";
import { Persimon } from "../../classes/Persimon";

export async function sanitizeArgs(
  model: PersimonModel | PersimonController,
  args: Record<string, any>
) {
  const attributes =
    model instanceof PersimonModel ? model.attributes : model.args;

  const sanitizedArgs: Record<string, any> = {};
  const argNames = keys(args);

  for (let i = 0; i < argNames.length; i++) {
    const argName = argNames[i];
    const argValue = args[argName];
    const argDef = find(attributes, (attribute) => attribute.name === argName);

    if (argDef.type !== "file") {
      sanitizedArgs[argName] = argValue;
      continue;
    }

    sanitizedArgs[argName] = await PersimonUpload.process(argValue, {
      allowedMimeTypes: argDef.allowedMimeTypes,
      ignoredMimeTypes: argDef.ignoredMimeTypes,
      save: argDef.saveOnUpload,
    });
  }

  return sanitizedArgs;
}
