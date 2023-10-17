import {
  camelCase,
  capitalize,
  compact,
  each,
  filter,
  flatten,
  has,
  includes,
  isEmpty,
  map,
  merge,
  omit,
  reduce,
} from "lodash";

import getFilesOfType from "@/lib/utils/getFilesOfType";
import { enhanceContext, getArgsFromReq } from "@/lib/utils/reqUtils";

import { Apicult, Context, log } from "./Apicult";
import { ApicultError } from "./ApicultError";
import { Policy } from "./Policy";
import {
  badRequestHttpResponse,
  forbiddenHttpResponse,
  HttpStatuses,
  openApiErrorResponses,
  RestResponse,
  serverErrorHttpResponse,
  successHttpResponse,
} from "./Responses";
import {
  RestEndpointAttribute,
  RestEndpointAttributeKeyType,
  RestEndpointAttributeParams,
} from "./RestEndpointAttribute";

import type { PolicyList, PolicyNamesList } from "./Policy";
export type RestEndpointArgs = Record<string, any>;

export type RestEndpointMethod = "get" | "post" | "patch" | "put" | "delete";

export interface RestEndpointValidation<T> {
  valid: boolean;
  errors: string[];
  parsed: T;
}

export interface RestEndpointParams<Args, Output> {
  name: string;
  description?: string;
  method: RestEndpointMethod | RestEndpointMethod[];
  url: string;
  policies: PolicyNamesList;
  resolve(args: Args, context: Context): Output;
  args?: Record<string, RestEndpointAttributeParams>;
  output?: Record<string, RestEndpointAttributeParams>;
  openApiTag?: string;
}

export class RestEndpoint<
  Args extends Record<string, any>,
  Output extends Record<string, any>
> {
  params: RestEndpointParams<Args, Output>;
  name: string;
  description: string;
  methods: RestEndpointMethod[];
  policies: PolicyList;
  expressUrl: string;
  openApiUrl: string;
  args: Record<string, RestEndpointAttribute>;
  output: Record<string, RestEndpointAttribute>;
  openApiTag: string;

  prismaTransactionMaxWait: number;
  prismaTransactionTimeout: number;

  static ignoredAttributes = ["__jwt"];

  constructor(params: RestEndpointParams<Args, Output>) {
    this.params = params;
    this.name = params.name;
    this.methods = flatten([params.method]);
    this.description =
      params.description ||
      `REST ${this.methods.join("/").toUpperCase()} ${this.name} controller`;

    this.openApiTag = params.openApiTag || "Custom endpoints";

    const urlArgs = map(params.url.match(/\{\w+\}/gi), (param) => {
      return camelCase(param.slice(1, -1));
    });

    this.openApiUrl = params.url;

    let expressUrl = this.openApiUrl;
    each(urlArgs, (arg) => {
      expressUrl = expressUrl.replace(
        new RegExp(`({){1,}${arg}(}){1,}`, "gi"),
        `:${arg}`
      );
    });
    this.expressUrl = expressUrl;

    this.args = reduce(
      params.args,
      (memo, arg, argName) => {
        const endpointArg = new RestEndpointAttribute(arg, {
          name: argName,
          restEndpoint: this,
          isUrlParam: includes(urlArgs, camelCase(argName)),
        });

        return {
          ...memo,
          [endpointArg.name]: endpointArg,
        };
      },
      {}
    );

    /**
     * Url args not present in params.args are generated as required strings
     */

    each(urlArgs, (urlArg) => {
      if (has(this.args, urlArg)) {
        return;
      }

      this.args[urlArg] = new RestEndpointAttribute(
        {
          type: "string",
          required: true,
        },
        {
          name: urlArg,
          restEndpoint: this,
          isUrlParam: true,
        }
      );
    });

    this.output = reduce(
      params.output,
      (memo, output, outputName) => {
        const endpointOutput = new RestEndpointAttribute(output, {
          name: outputName,
          restEndpoint: this,
          isUrlParam: false,
        });

        return {
          ...memo,
          [endpointOutput.name]: endpointOutput,
        };
      },
      {}
    );
  }

  hydrate(apicult: Apicult) {
    this.policies = Policy.hydratePolicies(apicult, this.params.policies);

    each(this.args, (arg) => {
      arg.hydrate(apicult);
    });

    each(this.output, (arg) => {
      arg.hydrate(apicult);
    });

    this.prismaTransactionMaxWait = apicult.prismaTransactionMaxWait;
    this.prismaTransactionTimeout = apicult.prismaTransactionTimeout;
  }

  async resolve(args: Args, context: Context) {
    return await context.db.$transaction(
      async (trx) => {
        const transactionContext = {
          ...context,
          db: trx,
        };

        return this.params.resolve(args, transactionContext as any);
      },
      {
        maxWait: this.prismaTransactionMaxWait,
        timeout: this.prismaTransactionTimeout,
      }
    );
  }

  registerMiddleware(apicult: Apicult) {
    const middlewareResolver = async (req: any, res: any) => {
      const context = enhanceContext(apicult.context, req);
      try {
        const args: Args = getArgsFromReq<Args>(req);

        /**
         * Check if all args are valid and parse them if so
         * There is a paradox now, because parsed args are needed to check
         * if policies are allowed (as `args` is passed as parameter)
         * but user cannot be notified of bad request before a forbidden
         *
         */
        const {
          valid,
          errors,
          parsed: parsedArgs,
        } = this.validateAttributes<Args>("arg", args);

        const isAllowed = await Policy.isAllowed(
          this.policies,
          parsedArgs || args,
          context
        ).catch((e) => {
          log.error(e);
          return false;
        });

        if (!isAllowed) {
          return forbiddenHttpResponse().send(res);
        }

        if (!valid) {
          return badRequestHttpResponse({ errors }).send(res);
        }

        /**
         * Invoke resolver and return the resolved value as 200 OK
         * If it throws an error, return a 500 Server Error
         * If it returns a RestError instance, return it as an error
         */
        const output = await this.resolve(parsedArgs, context).catch(
          (e: any) => {
            // If resolver throws a RestResponse, worry about it later on
            if (e instanceof RestResponse) {
              return e;
            }

            // If not a RestResponse, just return a 500 Server Error
            log.error(e);

            return serverErrorHttpResponse();
          }
        );

        if (output instanceof RestResponse) {
          return output.send(res);
        }

        return successHttpResponse(output).send(res);
      } catch (e) {
        throw new ApicultError(e).restError;
      }
    };

    each(this.methods, (method) => {
      apicult.server.app[method](this.expressUrl, middlewareResolver);
    });
  }

  static getRestEndpoints(apicult: Apicult) {
    const restEndpoints = <RestEndpoint<any, any>[]>getFilesOfType({
      dirs: [apicult.distDir],
      types: ["rest"],
      serializeName(object) {
        return object.name;
      },
    });

    each(restEndpoints, (endpoint) => {
      endpoint.hydrate(apicult);
    });

    return restEndpoints;
  }

  /**
   * Check if all arguments are valid
   */
  validateAttributes<T>(
    type: RestEndpointAttributeKeyType,
    values: Record<string, any>
  ): RestEndpointValidation<T> {
    const attributeList = type === "arg" ? this.args : this.output;

    let valid = true;
    const errors: string[] = [];

    // Check if a particular attribute is missing
    if (type === "arg") {
      each(this.args, (arg) => {
        if (arg.required && !has(values, arg.name)) {
          valid = false;
          errors.push(
            `${capitalize(type)} ${arg.name} is required but was not provided`
          );
        }
      });
    }

    return reduce(
      values,
      (memo, val, key) => {
        if (includes(RestEndpoint.ignoredAttributes, key)) {
          return memo;
        }

        // Error parsed attribute is not declared in RestEndpoint definition
        if (!has(attributeList, key)) {
          memo.errors.push(
            `Endpoint ${this.name} received an unknown parameter ${key}`
          );

          memo.valid = false;

          return memo;
        }

        // Validate each attribute and return error if one of them has errors
        const result = attributeList[key].validate(type, val);

        if (!result.valid) {
          memo.valid = false;
          memo.errors = [...memo.errors, ...result.errors];
          memo.parsed = undefined;
          return memo;
        }

        if (memo.valid) {
          memo.parsed[key] = result.parsed;
        }

        return memo;
      },
      {
        valid: valid as boolean,
        errors,
        parsed: {} as any,
      }
    );
  }

  getOpenApiPathSchema() {
    /**
     * When HTTP method is GET, all parameters should be in path
     * Otherwise, as body payload (except from the ones in the url)
     */
    const parameters = map(this.args, (arg) => {
      return {
        name: arg.name,
        in: arg.isUrlParam ? "path" : "query",
        required: arg.required || arg.isUrlParam,
        explode: true,
        schema: arg.getOpenApiAttributeSchema("arg"),
      };
    });

    const getMethodParameters = parameters;

    const postMethodParameters = filter(
      parameters,
      (item) => item.in === "path"
    );

    const getMethodRequestBody = {};

    const postMethodRequesyBody = compact(
      map(parameters, (item) => {
        if (item.in === "path") {
          return;
        }

        return omit(item, "in");
      })
    );

    const endpointSchema = {
      tags: [this.openApiTag],
      summary: this.description,
      description: this.description,
      operationId: this.name,
      responses: {
        [HttpStatuses.OK]: {
          description: HttpStatuses.OK,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: reduce(
                  this.output,
                  (memo, output) => {
                    return merge(
                      memo,
                      output.getOpenApiAttributeSchema("output")
                    );
                  },
                  {} as Record<string, any>
                ),
              },
              required: true,
            },
          },
        },
        ...openApiErrorResponses,
      },
      security: [
        {
          policies: this.params.policies,
        },
      ],
    };

    return {
      [this.openApiUrl]: reduce(
        this.methods,
        (memo, method) => {
          const parameters =
            method === "get" ? getMethodParameters : postMethodParameters;

          const requestBody =
            method === "get" ? getMethodRequestBody : postMethodRequesyBody;

          return merge(memo, {
            [method]: {
              ...endpointSchema,
              ...(isEmpty(parameters) ? {} : { parameters }),
              ...(isEmpty(requestBody) ? {} : { requestBody }),
            },
          });
        },
        {} as Record<string, any>
      ),
    };
  }
}
