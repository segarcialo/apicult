import { extendType, arg, nonNull } from "nexus";
import { reduce } from "lodash";

import type { PersimonController } from "../../classes/Controller";
import pascalCase from "../utils/pascalCase";

export default (controller: PersimonController) =>
  extendType({
    type: pascalCase(controller.type),
    definition(t) {
      t.field(controller.name, {
        description: controller.description,
        type: controller.nexusOutputTypeDef,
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
            return controller.fn(args, context);
          } catch (e) {
            console.error(e);
          }
        },
      });
    },
  });
