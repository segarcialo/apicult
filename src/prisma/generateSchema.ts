// dependencies
import { writeFileSync } from "fs";
import { resolve } from "path";
import { map, flatten, find, compact, snakeCase, chain, reduce } from "lodash";

// types
import type { Persimon } from "../classes/Persimon";
import type { Scalar } from "../classes/Scalar";

// utils
import getEnumName from "../utils/getEnumName";

import staticSchemaContent from "./headers";

interface PrismaAttributeConfig {
  name: string;
  type: string;
  decorators: string[];
  enum?: string;
}

export const toPrismaType = (type: string, scalars: Scalar[]) =>
  ({
    string: "String",
    integer: "Int",
    float: "Float",
    boolean: "Boolean",
    ...reduce(
      scalars,
      (memo, scalar) => ({
        ...memo,
        [scalar.name.toLowerCase()]: scalar.fallbackPrisma,
      }),
      {}
    ),
  }[type.toLowerCase()] || "String");

export default (persimon: Persimon) => {
  // Se guardan los atributos de relaciones inversas de colecciones para usarlos tras definir typeDefs
  const inverseRelationDefs: Record<string, PrismaAttributeConfig[]> = {};

  // Se recorren los modelos
  const typeDefs = map(persimon.models, (model) =>
    chain(model.attributes)
      .reduce(
        (
          memo: Record<string, PrismaAttributeConfig[]>,
          attribute
        ): Record<string, PrismaAttributeConfig[]> => {
          if (attribute.type === "model") {
            const foreignModel = find(
              persimon.models,
              (m) => m.name === attribute.model
            );
            const foreignModelAttribute =
              foreignModel.attributes[foreignModel.primaryKey];
            const foreignFieldName = `${attribute.name}_${foreignModelAttribute.name}`;

            // Las relaciones son N-to-M
            // const relationName = snakeCase(
            //   `${foreignModel.pluralName}_as_${model.name}_${attribute.name}`
            // );

            inverseRelationDefs[foreignModel.name] = [
              ...(inverseRelationDefs[foreignModel.name] || []),
              {
                name: model.pluralName,
                type: `${model.name}[]`,
                decorators: [],
              },
            ];

            // Si es un 1-to-N
            return {
              ...memo,
              [model.name]: [
                ...(memo[model.name] || []),
                {
                  name: attribute.name,
                  type: `${foreignModel.name}${attribute.required ? "" : "?"}`,
                  decorators: [
                    `@relation(fields: [${foreignFieldName}], references: [${foreignModelAttribute.name}])`,
                  ],
                },
                {
                  name: foreignFieldName,
                  type: toPrismaType(
                    foreignModelAttribute.type,
                    persimon.scalars
                  ),
                  decorators: [],
                },
              ],
            };
          }

          // Si contiene un enum
          if (attribute.options) {
            return {
              ...memo,
              [model.name]: [
                ...(memo[model.name] || []),
                {
                  name: attribute.name,
                  type: `${getEnumName(model, attribute)}${
                    attribute.required ? "" : "?"
                  }`,
                  decorators: compact([
                    `@map("${snakeCase(attribute.name)}")`,
                    attribute.defaultsTo
                      ? `@default(${attribute.defaultsTo})`
                      : null,
                  ]),
                  enum: [
                    `enum ${getEnumName(model, attribute)} {`,
                    ...map(attribute.options, (option) => option.value),
                    `}`,
                  ].join("\n"),
                },
              ],
            };
          }

          // Si es un scalar normal
          return {
            ...memo,
            [model.name]: [
              ...(memo[model.name] || []),
              {
                name: attribute.name,
                type: `${toPrismaType(attribute.type, persimon.scalars)}${
                  attribute.isArray ? "[]" : ""
                }${attribute.required || attribute.isArray ? "" : "?"}`,
                decorators: compact([
                  `@map("${snakeCase(attribute.name)}")`,
                  model.primaryKey === attribute.name ? "@id" : null,
                  attribute.unique ? "@unique" : null,
                  attribute.autoIncrement ? "@default(autoincrement())" : null,
                  attribute.autoCreatedAt ? "@default(now())" : null,
                ]),
              },
            ],
          };
        },
        {}
      )
      .reduce(
        (
          memo: string,
          attributeDefs: PrismaAttributeConfig[],
          modelName: string
        ): string => {
          const enumDefs = compact(map(attributeDefs, (def) => def.enum));

          const modelDef = compact([
            `model ${modelName} {`,
            ...map(attributeDefs, (item) => {
              return [item.name, item.type, item.decorators.join(" ")].join(
                " "
              );
            }),
            ...map(inverseRelationDefs[modelName] || [], (item) => {
              return [item.name, item.type, item.decorators.join(" ")].join(
                " "
              );
            }),
            `@@map("${snakeCase(modelName)}")`,
            "}",
          ]).join("\n");

          return [memo, ...enumDefs, modelDef].join("\n");
        },
        ""
      )
      .value()
  );

  const prismaSchemaContent = flatten([staticSchemaContent, ...typeDefs]);

  writeFileSync(
    resolve(".persimon", "schema.prisma"),
    prismaSchemaContent.join("\n")
  );

  //
};
