import { arg, extendType, nonNull } from "nexus";

import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  forbiddenGraphQLResponse,
  forbiddenHttpResponse,
  notFoundGraphQLResponse,
  notFoundHttpResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { RestEndpointAttributeType } from "@/classes/RestEndpointAttribute";

import type {
  ModelBlueprint,
  ModelBlueprintResolveFnParams,
  ModelBlueprintType,
} from "@/classes/ModelBlueprint";

const blueprintType = "findOne" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export async function resolve(params: ModelBlueprintResolveFnParams) {
  const { args, context, blueprint, notFoundError } = params;
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  // Transform args to common filter format for `transformArgs`
  const filters = {
    [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
  };

  const transformedArgs = await model.transformArgs({
    context,
    action,
    blueprint: blueprintType,
    args: { filters },
  });

  const fetchedRecord = await context.db[model.singularName]
    .findFirst({
      where: transformedArgs.filters,
    })
    .catch((e: any) => {
      throw e;
    });

  if (!fetchedRecord) {
    return notFoundError();
  }

  const isAllowed = await model.allowRecord({
    context,
    action,
    blueprint: blueprintType,
    record: fetchedRecord,
  });

  if (!isAllowed) {
    throw notFoundError();
  }

  console.log(fetchedRecord);
  const safeRecord = model.toPublicJson(fetchedRecord);

  return model.transformOutput({
    context,
    output: safeRecord,
    action,
    blueprint: blueprintType,
    args: transformedArgs,
  });
}

export function getNexusTypeDefs(blueprint: ModelBlueprint) {
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const queryTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nullable.field(blueprint.name, {
        description: `Fetch a single ${model.name} record`,
        type: model.name,
        args: {
          [primaryKeyAttribute.name]: arg({
            type: nonNull(primaryKeyAttribute.scalar.nexusInputTypeName),
            description: `${model.name} identifier (${primaryKeyAttribute.name})`,
          }),
        },
        async resolve(_, args, context) {
          return resolve({
            args,
            context,
            blueprint,
            forbiddenError() {
              return forbiddenGraphQLResponse();
            },
            notFoundError() {
              return null;
            },
          });
        },
      });
    },
  });

  return [queryTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint) {
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  return new RestEndpoint<any, any>({
    name: blueprint.name,

    method: ["get"],

    policies: model.crud.read.params.policies,

    url: blueprint.endpointUrl,

    args: {
      [primaryKeyAttribute.name]: {
        type: primaryKeyAttribute.scalar
          .persimonType as RestEndpointAttributeType,
      },
    },

    async resolve(args, context) {
      return resolve({
        args,
        context,
        blueprint,
        forbiddenError() {
          return forbiddenHttpResponse();
        },
        notFoundError() {
          return notFoundHttpResponse();
        },
      });
    },
  });
}
