import { each } from "lodash";
import { inputObjectType, objectType } from "nexus";

import { PersimonStruct } from "../../classes/Struct";

export default function getNexusObjectTypes(struct: PersimonStruct) {
  const inputType = inputObjectType({
    name: struct.nexusInputTypeName,
    description: `Custom ${struct.name} object`,
    definition(t) {
      each(struct.attributes, (attribute) => {
        const tOutputRequired = attribute.required ? t.nonNull : t.nullable;
        const tOutput = attribute.isArray
          ? tOutputRequired.list
          : tOutputRequired;

        let type = attribute.scalar.nexusInputTypeName;

        if (attribute.model) {
          type = attribute.model.nexusModelTypeName;
        }

        if (attribute.struct) {
          type = attribute.struct.nexusInputTypeName;
        }

        tOutput.field({
          name: attribute.name,
          description: attribute.description,
          type,
        });
      });
    },
  });

  const outputType = objectType({
    name: struct.nexusOutputTypeName,
    description: struct.description || `Custom ${struct.name} struct output`,
    definition(t) {
      each(struct.attributes, (attribute) => {
        const tOutputRequired = attribute.required ? t.nonNull : t.nullable;
        const tOutput = attribute.isArray
          ? tOutputRequired.list
          : tOutputRequired;

        let type = attribute.scalar.nexusOutputTypeName;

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
