import { each } from "lodash";
import {
  arg,
  booleanArg,
  extendType,
  inputObjectType,
  list,
  nonNull,
  nullable,
} from "nexus";

import { Apicult } from "@/classes/Apicult";
import { ModelCrudAction } from "@/classes/ModelCrud";
import {
  forbiddenGraphQLResponse,
  notFoundGraphQLResponse,
} from "@/classes/Responses";
import { RestEndpoint } from "@/classes/RestEndpoint";
import { checkModelArgConsistency } from "@/lib/nexus/checkModelArgConsistency";
import translate from "@/lib/utils/locales";

import type {
  ModelBlueprint,
  ModelBlueprintResolveFnParams,
  ModelBlueprintType,
  ModelBrlueprintTransformBaseParams,
} from "@/classes/ModelBlueprint";
export interface CreateOneBlueprintTransformParams<T>
  extends ModelBrlueprintTransformBaseParams {
  readonly action: "read";
  readonly blueprint: "count";
  readonly output: T;
}

const action = "create" as ModelCrudAction;
const blueprintType = "createOne" as ModelBlueprintType;

export function getNexusTypeDefs(blueprint: ModelBlueprint, apicult: Apicult) {
  const { model, inputTypeName } = blueprint;

  const inputTypeDef = inputObjectType({
    name: inputTypeName,
    description: `New ${model.name} record to create`,
    definition(t) {
      each(model.attributes, (attribute) => {
        if (attribute.noCreateInput) {
          return;
        }

        let type;

        if (attribute.type === "model") {
          type = attribute.foreignModelPrimaryKey.scalar.nexusInputTypeName;
        } else if (attribute.options) {
          type = attribute.nexusEnumTypeName;
        } else {
          type = attribute.scalar.nexusInputTypeName;
        }
        const tAttribute =
          attribute.required ||
          (attribute.options && !attribute.hasDefaultValue)
            ? t.nonNull
            : t.nullable;

        tAttribute.field(attribute.name, {
          type: attribute.isArray ? list(type) : type,
          description: attribute.description,
        });
      });
    },
  });

  const mutationTypeDef = extendType({
    type: blueprint.operation,
    definition(t) {
      t.nonNull.field(blueprint.name, {
        description: `Create a single ${model.name} record`,
        type: model.name,
        args: {
          data: arg({
            type: nonNull(inputTypeName),
            description: `New ${model.name} record to create`,
          }),
          ...(model.allowUnsafeNonTransactionalMutations
            ? {
                unsafeNonTransactionalMutation: nullable(
                  booleanArg({
                    description: translate(
                      "blueprints:unsafe_transactional_mutation_arg_description"
                    ),
                  })
                ),
              }
            : {}),
        },
        async resolve(_, args, context) {
          return await context.db.$transaction(
            async (trx) => {
              const db = args.unsafeNonTransactionalMutation ? context.db : trx;

              return resolve({
                args,
                context: { ...context, db },
                blueprint,
                forbiddenError: forbiddenGraphQLResponse(),
                notFoundError: notFoundGraphQLResponse(),
                populate: args.populate,
              });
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

  return [inputTypeDef, mutationTypeDef];
}

export function getRestEndpoints(blueprint: ModelBlueprint, apicult: Apicult) {
  return [] as RestEndpoint<any, any>[];
  // const { model } = blueprint;

  // const primaryKeyAttribute = model.attributes[model.primaryKey];

  // return new RestEndpoint<any, any>({
  //   name: blueprint.name,

  //   description: `Fetch a single ${model.name} record`,

  //   method: ["get"],

  //   openApiTag: model.name,

  //   policies: model.crud.read.params.policies,

  //   url: blueprint.endpointUrl,

  //   args: {
  //     [primaryKeyAttribute.name]: {
  //       type: primaryKeyAttribute.scalar
  //         .apicultType as RestEndpointAttributeType,
  //     },
  //   },

  //   output: {
  //     data: {
  //       type: "model",
  //       model: model.name,
  //       required: true,
  //     },
  //   },

  //   async resolve(args, context) {
  //     return await context.db.$transaction(
  //       async (trx) => {
  //         const db = args.unsafeNonTransactionalMutation ? context.db : trx;

  //         const data = await resolve({
  //           args,
  //           context: { ...context, db },
  //           blueprint,
  //           forbiddenError: forbiddenHttpResponse(),
  //           notFoundError: notFoundHttpResponse(),
  //           populate: args.populate,
  //         });

  //         return { data };
  //       },
  //       {
  //         maxWait: apicult.prismaTransactionMaxWait,
  //         timeout: apicult.prismaTransactionTimeout,
  //       }
  //     );
  //   },
  // });
}

export async function resolve(params: ModelBlueprintResolveFnParams) {
  const { args, context, blueprint, forbiddenError } = params;
  const { model } = blueprint;

  await checkModelArgConsistency({
    args: args.data,
    context,
    model,
  });

  const transformedArgs = await model.transformArgs(
    {
      action,
      blueprint: blueprintType,
      args,
    },
    context
  );

  const data = model.parsePrismaModel(transformedArgs.data);

  const sanitizedData = await model.beforeCreate(
    {
      record: data,
    },
    context
  );

  let isAllowed = await model.allowRecord(
    {
      action,
      blueprint: blueprintType,
      record: sanitizedData,
    },
    context
  );

  if (!isAllowed) {
    throw forbiddenError;
  }

  const createdRecord = await context.db[model.prismaName]
    .create({
      data: sanitizedData,
    })
    .catch((e: any) => {
      throw e;
    });

  // Check again if the created record is allowed
  // Otherwise, delete it like if nothing happened
  isAllowed = await model.allowRecord(
    {
      action,
      blueprint: blueprintType,
      record: createdRecord,
    },
    context
  );

  if (!isAllowed) {
    await context.db[model.prismaName]
      .delete({
        where: {
          [model.primaryKey]: createdRecord[model.primaryKey],
        },
      })
      .catch((e: any) => {
        throw e;
      });

    throw forbiddenError;
  }

  const sanitizedOutputRecord = await model.afterCreate(
    {
      record: model.toJSON(createdRecord),
    },
    context
  );

  const safeRecord = model.toPublicJson(sanitizedOutputRecord);

  return model.transformOutput(
    {
      output: safeRecord as any,
      action,
      blueprint: blueprintType,
      args: transformedArgs,
    },
    context
  );
}
