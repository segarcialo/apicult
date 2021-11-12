import { extendType, arg, nonNull } from "nexus";
import { reduce, camelCase } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) =>
  extendType({
    type: pascalCase(controller.type),
    definition(t) {
      t.field(camelCase(controller.name), {
        description: controller.description,
        type: controller.nexusResultType,
        args: reduce(
          controller.inputs,
          (memo, input) => {
            const argParams = { type: input.scalar.nexusType };
            return {
              ...memo,
              [input.name]: input.required
                ? nonNull(arg(argParams))
                : arg(argParams),
            };
          },
          {}
        ),
        async resolve(_, args, context) {
          try {
            const response = await controller.resolve(args, context);
            return response.error || response.data;
          } catch (e) {
            console.error(e);
          }
        },
      });
    },
  });
