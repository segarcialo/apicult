/**
 * Apollo Plugin to log GraphQL operations
 * Heavily inspired by https://github.com/shellscape/apollo-log
 * but rewritten to use Apicult log
 */

import chalk from "chalk";
import { format } from "graphql-formatter";
import { each, includes } from "lodash";

import { log } from "@/classes/Apicult";
import { stringify } from "@/lib/utils/object";
import { randomNumericString } from "@/lib/utils/string";
import { ApolloServerPlugin, GraphQLRequestListener } from "@apollo/server";

const IGNORED_OPS = ["IntrospectionQuery"];

export default function (): ApolloServerPlugin {
  return {
    async requestDidStart(context) {
      const operationId = randomNumericString(5);

      const isIgnored = includes(
        IGNORED_OPS,
        context.request.operationName || ""
      );

      const query = format(context.request.query);
      const variables = context.request.variables;

      const logPrefix = `Op #${operationId}`;
      if (!isIgnored) {
        log.debug(chalk.underline(`${logPrefix} Body`));
        log.debug(query);
        log.debug(chalk.underline(`${logPrefix} Variables`));
        log.debug(stringify(variables));
      }

      return {
        didEncounterErrors({ errors }) {
          if (isIgnored) {
            return;
          }
          log.debug(
            `${chalk.underline(`${logPrefix} Response`)}: ${
              errors.length
            } error(s) encountered`
          );
          each(errors, (error, i) => {
            log.error(`Error #${i + 1}: ${stringify(error)}`);
          });
        },
      } as GraphQLRequestListener<any>;
    },
  };
}
