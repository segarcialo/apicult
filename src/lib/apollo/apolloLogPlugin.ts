/**
 * Apollo Plugin to log GraphQL operations
 * Heavily inspired by https://github.com/shellscape/apollo-log
 * but rewritten to use Apicult log
 */

import chalk from "chalk";

import { log } from "@/classes/Apicult";
import { randomNumericString } from "@/lib/utils/string";
import { stringify } from "@/lib/utils/stringify";
import { ApolloServerPlugin, GraphQLRequestListener } from "@apollo/server";

const MAX_BODY_LENGTH = 1000;

export default function (): ApolloServerPlugin {
  return {
    async requestDidStart(context) {
      const operationId = randomNumericString(5);

      const isIgnored = context.request.query.length > MAX_BODY_LENGTH;

      const query = isIgnored
        ? `Long operation \`${context.request.operationName}\` with body length of ${context.request.query.length} characters\nOnly bodies of less than ${MAX_BODY_LENGTH} characters will be shown`
        : context.request.query;

      const variables = context.request.variables;

      const logPrefix = `Op #${operationId}`;

      log.debug(chalk.underline(`${logPrefix} Body`));
      log.debug(query);
      log.debug(chalk.underline(`${logPrefix} Variables`));
      log.debug(stringify(variables) || "{}");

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
          errors.forEach((error, i) => {
            log.error(`Error #${i + 1}: ${stringify(error)}`);
          });
        },
      } as GraphQLRequestListener<any>;
    },
  };
}
