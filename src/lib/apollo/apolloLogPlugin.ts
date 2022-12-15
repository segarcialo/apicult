/**
 * Apollo Plugin to log GraphQL operations
 * Heavily inspired by https://github.com/shellscape/apollo-log
 * but rewritten to use Apicult log
 */

import {
  ApolloServerPlugin,
  GraphQLRequestListener,
} from "apollo-server-plugin-base";
import { each, includes } from "lodash";

import { log } from "@/classes/Apicult";
import { stringify } from "@/lib/utils/object";
import { randomNumericString } from "@/lib/utils/string";

const IGNORED_OPS = ["IntrospectionQuery"];

export default function (): ApolloServerPlugin {
  return {
    async requestDidStart(context) {
      const operationId = randomNumericString(5);

      const isIgnored = includes(
        IGNORED_OPS,
        context.request.operationName || ""
      );

      const query = context.request.query
        ?.replace(/\n/g, " ")
        .replace(/\r/g, "");
      const variables = context.request.variables;

      const logPrefix = `Op ${operationId} :`;

      if (!isIgnored) {
        log.trace(`${logPrefix} Query : ${query}`);
        log.trace(`${logPrefix} Variables : ${stringify(variables)}`);
      }

      return {
        didEncounterErrors({ errors }) {
          if (isIgnored) {
            return;
          }

          log.debug(
            `${logPrefix} Response : ${errors.length} error(s) encountered`
          );
          each(errors, (error, i) => {
            log.error(
              `${logPrefix} Response : Error #${i + 1}: ${stringify(error)}`
            );
          });
        },
      } as GraphQLRequestListener;
    },
  };
}
