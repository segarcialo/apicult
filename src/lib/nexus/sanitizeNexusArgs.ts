import { find, get, isEmpty, keys, lowerCase } from "lodash";

import { Controller } from "@/classes/Controller";
import { File } from "@/classes/File";
import {
  badRequestGraphQLResponse,
  Context,
  ControllerAttribute,
  log,
  StructAttribute,
} from "@/main";

export interface SanitizeControllerArgsParams {
  controller: Controller<any, any>;
  args: Record<string, any>;
  context: Context;
}

export async function sanitizeControllerArgs(
  params: SanitizeControllerArgsParams
) {
  const { controller, args, context } = params;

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
      if (argDef.isArray) {
        sanitizedArgs[argName] = [];

        for (let j = 0; j < argValue.length; j++) {
          sanitizedArgs[argName][j] = await sanitizeModelArg({
            argValue: argValue[j],
            arg: argDef,
            context,
            controller,
            prismaInclude: argDef.prismaInclude,
          }).catch((e) => {
            throw e;
          });
        }

        continue;
      }

      sanitizedArgs[argName] = await sanitizeModelArg({
        argValue,
        arg: argDef,
        context,
        controller,
        prismaInclude: argDef.prismaInclude,
      }).catch((e) => {
        throw e;
      });

      continue;
    }

    if (argDef.type === "struct" && argDef.struct) {
      if (argDef.isArray) {
        sanitizedArgs[argName] = [];

        for (let j = 0; j < argValue.length; j++) {
          sanitizedArgs[argName][j] = await sanitizeStructArg({
            argValue: argValue[j],
            arg: argDef,
            context,
            controller,
            prismaInclude: argDef.prismaInclude,
          }).catch((e) => {
            throw e;
          });
        }

        continue;
      }

      sanitizedArgs[argName] = await sanitizeStructArg({
        argValue,
        arg: argDef,
        context,
        controller,
        prismaInclude: argDef.prismaInclude,
      }).catch((e) => {
        throw e;
      });

      continue;
    }

    // If none of the above, just return the value
    sanitizedArgs[argName] = argValue;
  }

  return sanitizedArgs;
}

export interface SanitizeModelArgParams {
  controller: Controller<any, any>;
  arg: ControllerAttribute<"arg"> | StructAttribute;
  prismaInclude?: any;
  argValue: any;
  context: Context;
}

export async function sanitizeModelArg(params: SanitizeModelArgParams) {
  const { controller, arg, prismaInclude, argValue, context } = params;

  let tryAgain = false;

  let fetchedModel = await context.db[arg.model.prismaName]
    .findUnique({
      where: {
        [arg.model.primaryKey]: argValue,
      },
      ...(isEmpty(prismaInclude) ? {} : { include: prismaInclude }),
    })
    .catch((err) => {
      log.warn(
        `Could not fetch arg \`${arg.name}\` for ${lowerCase(
          controller.operation
        )} \`${
          controller.name
        }\`. Will try again without any Prisma include option.`
      );
      log.error(err);
      tryAgain = !isEmpty(prismaInclude);
    });

  if (tryAgain) {
    fetchedModel = await context.db[arg.model.prismaName]
      .findUnique({
        where: {
          [arg.model.primaryKey]: argValue,
        },
      })
      .catch((err) => {
        log.warn(
          `Could not fetch arg \`${arg.name}\` for ${lowerCase(
            controller.operation
          )} \`${
            controller.name
          }\` by any means, so it will be \`undefined\`. So sorry :(`
        );
        log.error(err);
        throw err;
      });
  }

  if (!fetchedModel && arg.required) {
    throw badRequestGraphQLResponse(
      `Arg \`${arg.name}\` for ${lowerCase(controller.operation)} \`${
        controller.name
      }\` was received with value \`${argValue}\` but no foreign model was found with that primary key.`
    );
  }

  return fetchedModel || null;
}

export interface SanitizeStructArgParams {
  controller: Controller<any, any>;
  arg: ControllerAttribute<"arg"> | StructAttribute;
  argValue: any;
  context: Context;
  prismaInclude?: Record<string, any>;
}

export async function sanitizeStructArg(params: SanitizeStructArgParams) {
  const { controller, arg, argValue: value, context, prismaInclude } = params;

  const { struct } = arg;

  const sanitizedArgs: Record<string, any> = {};
  const structArgNames = keys(value);

  for (let i = 0; i < structArgNames.length; i++) {
    const argName = structArgNames[i];
    const argValue = value[argName];
    const argDef = find(
      struct.attributes,
      (attribute) => attribute.name === argName
    );

    const childPrismaInclude = get(prismaInclude, argName);

    // If it's a model, it needs to be matched
    if (argDef.type === "model" && argDef.model) {
      if (argDef.isArray) {
        sanitizedArgs[argName] = [];

        for (let j = 0; j < argValue.length; j++) {
          sanitizedArgs[argName][j] = await sanitizeModelArg({
            argValue: argValue[j],
            arg: argDef,
            context,
            controller,
            prismaInclude: childPrismaInclude,
          }).catch((e) => {
            throw e;
          });
        }

        continue;
      }

      sanitizedArgs[argName] = await sanitizeModelArg({
        argValue,
        arg: argDef,
        context,
        controller,
        prismaInclude: childPrismaInclude,
      }).catch((e) => {
        throw e;
      });

      continue;
    }

    if (argDef.type === "struct" && argDef.struct) {
      if (argDef.isArray) {
        sanitizedArgs[argName] = [];

        for (let j = 0; j < argValue.length; j++) {
          sanitizedArgs[argName][j] = await sanitizeStructArg({
            argValue: argValue[j],
            arg: argDef,
            context,
            controller,
            prismaInclude: childPrismaInclude,
          }).catch((e) => {
            throw e;
          });
        }

        continue;
      }

      sanitizedArgs[argName] = await sanitizeStructArg({
        argValue,
        arg: argDef,
        context,
        controller,
        prismaInclude: childPrismaInclude,
      }).catch((e) => {
        throw e;
      });

      continue;
    }

    // If none of the above, just return the value
    sanitizedArgs[argName] = argValue;
  }

  return sanitizedArgs;
}
