import { isEmpty, reduce } from "lodash";
import { arg, extendType, nonNull } from "nexus";

import { ModelAttributeOption } from "@/classes/ModelAttribute";
import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  forbiddenGraphQLResponse,
  forbiddenHttpResponse,
  notFoundGraphQLResponse,
  notFoundHttpResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { RestEndpointAttributeType } from "@/classes/RestEndpointAttribute";
import { Apicult } from "@/main";

import type {
  ModelBlueprint,
  ModelBlueprintResolveFnParams,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface FindOneBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "findOne";
  readonly output: T;
}

const blueprintType = "findOne" as ModelBlueprintType;
const action = "read" as ModelCrudAction;

export async function resolve(
  params: ModelBlueprintResolveFnParams,
  apicult: Apicult
) {
  const { args, context, blueprint, notFoundError } = params;
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  // Transform args to common filter format for `transformArgs`
  const filters = {
    [primaryKeyAttribute.name]: args[primaryKeyAttribute.name],
  };

  return await context.db.$transaction(
    async (trx) => {
      const transactionContext = {
        ...context,
        db: trx,
      };

      const transformedArgs = await model.transformArgs(
        {
          action,
          blueprint: blueprintType,
          args: { filters },
        },
        transactionContext as any
      );

      const fetchedRecord = await trx[model.prismaName]
        .findFirst({
          where: transformedArgs.filters,
          ...(!isEmpty(params.populate)
            ? {
                include: reduce(
                  params.populate,
                  (memo, item) => ({
                    ...memo,
                    [item]: true,
                  }),
                  {} as Record<string, boolean>
                ),
              }
            : {}),
        })
        .catch((e: any) => {
          throw e;
        });

      if (!fetchedRecord) {
        throw notFoundError;
      }

      const isAllowed = await model.allowRecord(
        {
          action,
          blueprint: blueprintType,
          record: fetchedRecord,
        },
        transactionContext as any
      );

      if (!isAllowed) {
        throw notFoundError;
      }

      const safeRecord = model.toPublicJson(fetchedRecord);

      return model.transformOutput(
        {
          output: safeRecord as any,
          action,
          blueprint: blueprintType,
          args: transformedArgs,
        },
        transactionContext as any
      );
    },
    {
      maxWait: apicult.prismaTransactionMaxWait,
      timeout: apicult.prismaTransactionTimeout,
    }
  );
}

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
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
          return resolve(
            {
              args,
              context,
              blueprint,
              forbiddenError: forbiddenGraphQLResponse(),
              notFoundError: notFoundGraphQLResponse(),
              populate: [],
            },
            apicult
          );
        },
      });
    },
  });

  return [queryTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model } = blueprint;

  const primaryKeyAttribute = model.attributes[model.primaryKey];

  const populateOptions = reduce(
    model.attributes,
    (memo, attribute) => {
      if (!attribute.private && attribute.type === "model") {
        memo.push({
          value: attribute.name,
          description: attribute.description,
        });
      }

      return memo;
    },
    [] as ModelAttributeOption[]
  );

  return new RestEndpoint<any, any>({
    name: blueprint.name,

    description: `Fetch a single ${model.name} record`,

    method: ["get"],

    openApiTag: model.name,

    policies: model.crud.read.params.policies,

    url: blueprint.endpointUrl,

    args: {
      [primaryKeyAttribute.name]: {
        type: primaryKeyAttribute.scalar
          .apicultType as RestEndpointAttributeType,
      },
      populate: {
        type: "string[]",
        arrayDepth: 1,
        required: false,
        options: populateOptions,
      },
    },

    output: {
      data: {
        type: "model",
        model: model.name,
        required: true,
      },
    },

    async resolve(args, context) {
      const data = await resolve(
        {
          args,
          context,
          blueprint,
          forbiddenError: forbiddenHttpResponse(),
          notFoundError: notFoundHttpResponse(),
          populate: args.populate,
        },
        apicult
      );

      return { data };
    },
  });
}
