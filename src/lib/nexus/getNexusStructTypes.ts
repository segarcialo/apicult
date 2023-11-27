import { inputObjectType, objectType } from "nexus";

import { Struct } from "@/classes/Struct";
import { times } from "@/lib/utils/lodash";

export default function getNexusObjectTypes(struct: Struct) {
  const inputType = inputObjectType({
    name: struct.nexusInputTypeName,
    description: `Custom ${struct.name} object`,
    definition(t) {
      Object.values(struct.attributes).forEach((attribute) => {
        let tOutput = attribute.required ? t.nonNull : t.nullable;

        times(attribute.arrayDepth, () => {
          tOutput = tOutput.list;
        });

        tOutput.field({
          name: attribute.name,
          description: attribute.description,
          type: attribute.struct
            ? attribute.struct.nexusInputTypeName
            : attribute.scalar.nexusInputTypeName,
        });
      });
    },
  });

  const outputType = objectType({
    name: struct.nexusOutputTypeName,
    description: struct.description || `Custom ${struct.name} struct output`,
    definition(t) {
      Object.values(struct.attributes).forEach((attribute) => {
        let tOutput = attribute.required ? t.nonNull : t.nullable;

        times(attribute.arrayDepth, () => {
          tOutput = tOutput.list;
        });

        let type = attribute.scalar?.nexusOutputTypeName;

        if (attribute.model) {
          type = attribute.model.nexusModelTypeName;
        }

        if (attribute.struct) {
          type = attribute.struct.nexusOutputTypeName;
        }

        tOutput.field({
          name: attribute.name,
          description: attribute.description,
          type,
        });
      });
    },
  });

  return [inputType, outputType];
}
