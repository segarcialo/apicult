// dependencies
import { readFileSync, writeFileSync } from "fs";
import {
  compact,
  find,
  flattenDeep,
  groupBy,
  map,
  snakeCase,
  times,
} from "lodash";
import { resolve } from "path";

import executePrismaCommand from "./executePrismaCommand";

// types
import type { Apicult } from "@/classes/Apicult";
interface PrismaAttributeConfig {
  model: string;
  name: string;
  description: string;
  type: string;
  decorators: string[];
  reverse?: boolean;
}

const prismaSchemaHeaders = readFileSync(
  resolve(__dirname, "../../boilerplates/schemas/common.prisma")
).toString();

export default (apicult: Apicult, verbose = false) => {
  const enumDefs: string[] = [];

  const scalarPrismaSchema = compact(
    map(apicult.scalars, (s) => s.prismaSchema)
  );

  const attributeConfig: PrismaAttributeConfig[] = flattenDeep(
    map(apicult.models, (model) =>
      map(model.attributes, (attribute): PrismaAttributeConfig[] => {
        if (attribute.type === "model" || attribute.type === "file") {
          const relationName = `${snakeCase(model.tableName)}__${snakeCase(
            attribute.columnName
          )}`;

          return [
            {
              name: attribute.name,
              description: attribute.description,
              model: model.name,
              type: `${attribute.foreignModel.name}${
                attribute.required ? "" : "?"
              }`,
              decorators: [
                `@relation(name: "${relationName}", fields: [${attribute.foreignAttributeName}], references: [${attribute.foreignModelPrimaryKey.name}])`,
              ],
            },
            {
              name: attribute.foreignAttributeName,
              description: `${attribute.foreignModelName}.${attribute.foreignModelPrimaryKey.name} related to ${model.name}.${attribute.name}`,
              model: model.name,
              type: `${attribute.foreignModelPrimaryKey.scalar.prismaType}${
                attribute.required ? "" : "?"
              }`,
              decorators: compact([attribute.getPrismaDefaultDecorator()]),
            },
            {
              name: attribute.foreignReverseAttributeName,
              description: `Related ${model.name}.${attribute.name} records`,
              model: attribute.foreignModel.name,
              type: `${model.name}[]`,
              decorators: [`@relation("${relationName}")`],
              reverse: true,
            },
          ];
        }

        // If it has an enum
        if (attribute.options) {
          const enumDef = [
            // `// Possible values for ${model.name}.${attribute.name}`,
            `enum ${attribute.nexusEnumTypeName} {`,
            ...map(attribute.options, (option) => option.value),
            `}`,
          ].join("\n");

          enumDefs.push(enumDef);

          return [
            {
              name: attribute.name,
              description: attribute.description,
              model: model.name,
              type: `${attribute.nexusEnumTypeName}${
                attribute.required || attribute.hasDefaultValue ? "" : "?"
              }`,
              decorators: compact([
                `@map("${attribute.columnName}")`,
                attribute.getPrismaDefaultDecorator(),
              ]),
            },
          ];
        }

        // If it's a normal scalar
        return [
          {
            name: attribute.name,
            description: attribute.description,
            model: model.name,
            type: `${attribute.scalar.prismaType}${times(
              attribute.arrayDepth,
              () => "[]"
            ).join("")}${
              attribute.isPrimaryKey ||
              attribute.required ||
              attribute.isArray ||
              attribute.hasDefaultValue
                ? ""
                : "?"
            }`,
            decorators: compact([
              `@map("${attribute.columnName}")`,
              model.primaryKey === attribute.name ? "@id" : null,
              attribute.type === "bigint" ? "@db.BigInt" : null,
              attribute.type === "uuid" ? "@default(uuid())" : null,
              attribute.cuid ? "@default(cuid())" : null,
              attribute.unique ? "@unique" : null,
              attribute.autoIncrement ? "@default(autoincrement())" : null,
              attribute.autoCreatedAt ? "@default(now())" : null,
              attribute.autoCreatedAt ? "@updatedAt" : null,
              attribute.getPrismaDefaultDecorator(),
            ]),
          },
        ];
      })
    )
  );

  const typeDefs = map(
    groupBy(attributeConfig, "model"),
    (items, modelName) => {
      const model = find(apicult.models, (m) => m.name === modelName);

      const sortedItems = items.sort((prev, curr) => {
        if (prev.reverse === curr.reverse) {
          return 0;
        }

        return prev.reverse ? 1 : -1;
      });

      return [
        // `// ${model.description}`,
        `model ${modelName} {`,
        ...map(sortedItems, (item) => {
          return [
            // `// ${item.description}`,
            [item.name, item.type, item.decorators.join(" ")].join(" "),
          ].join("\n");
        }),
        `@@map("${model.tableName}")`,
        "}",
      ].join("\n");
    }
  );

  const prismaSchemaContent = flattenDeep([
    prismaSchemaHeaders,
    ...scalarPrismaSchema,
    ...enumDefs,
    ...typeDefs,
  ]);

  // Creates prismaSchemaFile
  writeFileSync(apicult.prismaSchemaFile, prismaSchemaContent.join("\n"));

  // Formats this prismaSchemaFile
  executePrismaCommand({ apicult, verbose, command: "format" });
};
