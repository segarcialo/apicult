// dependencies
import { readFileSync, writeFileSync, appendFileSync } from "fs";
import { resolve } from "path";
import { map, flatten, find, compact, snakeCase, chain } from "lodash";

// types
import type Model from "../classes/Model";

// config
const STATIC_SCHEMA_PATH = "./static.prisma";
const OUTPUT_SCHEMA_PATH = "../../.persimon/schema.prisma";

interface PrismaAttributeConfig {
  name: string;
  type: string;
  decorators: string[];
}

export const toPrismaType = (type: string) =>
  ({
    string: "String",
    number: "Int",
    boolean: "Boolean",
  }[type] || type);

export const writePrismaSchema = (content: string, override = false) => {
  const outputSchemaPath = resolve(__dirname, OUTPUT_SCHEMA_PATH);

  if (override) {
    writeFileSync(outputSchemaPath, content);
    return;
  }

  appendFileSync(outputSchemaPath, content);
};

export default (models: Model[]) => {
  // Se crean los headers estáticos de Prisma
  const staticSchemaPath = resolve(__dirname, STATIC_SCHEMA_PATH);
  const staticSchemaContent = readFileSync(staticSchemaPath, "utf8").toString();

  // Se guardan los atributos de relaciones inversas de colecciones para usarlos tras definir typeDefs
  const inverseRelationDefs: Record<string, PrismaAttributeConfig[]> = {};

  // Se recorren los modelos
  const typeDefs = map(models, (model) =>
    chain(model.attributes)
      .reduce(
        (
          memo: Record<string, PrismaAttributeConfig[]>,
          attribute
        ): Record<string, PrismaAttributeConfig[]> => {
          if (attribute.type === "model") {
            const foreignModel = find(
              models,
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

            return {
              ...memo,
              [model.name]: [
                ...(memo[model.name] || []),
                {
                  name: attribute.name,
                  type: `${foreignModel.name}${attribute.allowNull ? "?" : ""}`,
                  decorators: [
                    `@relation(fields: [${foreignFieldName}], references: [${foreignModelAttribute.name}])`,
                  ],
                },
                {
                  name: foreignFieldName,
                  type: toPrismaType(foreignModelAttribute.type),
                  decorators: [],
                },
              ],
            };
          }

          return {
            ...memo,
            [model.name]: [
              ...(memo[model.name] || []),
              {
                name: attribute.name,
                type: `${toPrismaType(attribute.type)}${
                  attribute.allowNull ? "?" : ""
                }`,
                decorators: compact([
                  `@map("${snakeCase(attribute.name)}")`,
                  model.primaryKey === attribute.name ? "@id" : null,
                  attribute.unique ? "@unique" : null,
                  attribute.autoincrement ? "@default(autoincrement())" : null,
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
          const currentModel = compact([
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
            `}`,
          ]).join("\n");

          return [...memo, "\n", currentModel].join("\n");
        },
        ""
      )
      .value()
  );

  const prismaSchemaContent = flatten([staticSchemaContent, ...typeDefs]);
  writePrismaSchema(prismaSchemaContent.join("\n"), true);

  //
};
