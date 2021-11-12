import { unionType } from "nexus";
import { PersimonError } from "../../classes/Error";

import type { PersimonController } from "../../classes/Controller";

export default (controller: PersimonController) =>
  unionType({
    name: controller.nexusResultType,
    description: `Results or error for ${controller.name} controller`,
    definition(t) {
      t.members(controller.nexusOutputType, PersimonError.nexusType);
    },
    resolveType(item) {
      return item instanceof PersimonError
        ? PersimonError.nexusType
        : controller.nexusOutputType;
    },
  });
