import { objectType } from "nexus";
import { each } from "lodash";
import pascalCase from "../utils/pascalCase";

import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) =>
  objectType({
    name: pascalCase(`${controller.name}_controller_output`),
    description: `Outputs for ${controller.name} controller`,
    definition(t) {
      each(controller.outputs, (output) => {
        const tInput = output.required ? t.nonNull : t.nullable;

        tInput.field({
          name: output.name,
          description: output.description || output.name,
          type: output.scalar.nexusType,
        });
      });
    },
  });
