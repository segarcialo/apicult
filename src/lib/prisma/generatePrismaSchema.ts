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
  uniq,
} from "lodash";
import { resolve } from "path";

import executePrismaCommand from "./executePrismaCommand";

// types
import { log } from "@/classes/Apicult";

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
  resolve(__dirname, "../../boilerplates/schemas/postgresql.prisma")
).toString();

export default async function generatePrismaSchema(
  apicult: Apicult,
  verbose = false
) {
  const enumDefs: string[] = [];

  const scalarPrismaSchema = compact(
    map(apicult.scalars, (s) => s.prismaSchema)
  );

  const attributeConfig: PrismaAttributeConfig[] = flattenDeep(
    map(apicult.models, (model) =>
      map(model.attributes, (attribute): PrismaAttributeConfig[] => {
        if (attribute.type === "model" && !attribute.isArray) {
          const relationName = `${snakeCase(model.tableName)}__${snakeCase(
            attribute.columnName
          )}`;

          const relationDecoratorItems = [
            `name: "${relationName}"`,
            `fields: [${attribute.foreignAttributeName}]`,
            `references: [${attribute.foreignModelPrimaryKey.name}]`,
            `onUpdate: Cascade`,
          ];

          if (attribute.foreignModel.deleteMode === "cascade") {
            relationDecoratorItems.push(`onDelete: Cascade`);
          }

          if (attribute.foreignModel.deleteMode === "restrict") {
            relationDecoratorItems.push(`onDelete: Restrict`);
          }

          return [
            {
              name: attribute.name,
              description: attribute.description,
              model: model.name,
              type: `${attribute.foreignModel.name}${
                attribute.required ? "" : "?"
              }`,
              decorators: [`@relation(${relationDecoratorItems.join(", ")})`],
            },
            {
              name: attribute.foreignAttributeName,
              description: `${attribute.foreignModelName}.${attribute.foreignModelPrimaryKey.name} related to ${model.name}.${attribute.name}`,
              model: model.name,
              type: `${attribute.foreignModelPrimaryKey.scalar.prismaType}${
                attribute.required ? "" : "?"
              }`,
              decorators: compact([
                attribute.getPrismaDefaultDecorator(),
                `@map("${snakeCase(attribute.foreignAttributeName)}")`,
              ]),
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

        if (attribute.type === "model" && attribute.isArray) {
          return [
            {
              name: attribute.foreignAttributeName,
              description: attribute.description,
              type: `${attribute.foreignModelPrimaryKey.scalar.prismaType}[]`,
              decorators: [`@map("${attribute.columnName}")`],
              model: attribute.model.name,
            },
          ];
        }

        // If it has an enum
        if (attribute.options) {
          const enumDef = [
            // `// Possible values for ${model.name}.${attribute.name}`,
            `enum ${attribute.nexusEnumTypeName} {`,
            ...map(attribute.options, (option) => option.value),
            `@@schema("${model.schemaName}")`,
            ``,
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
              attribute.autoUpdatedAt ? "@updatedAt" : null,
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
        `@@schema("${model.schemaName}")`,
        "}",
      ].join("\n");
    }
  );

  const schemaNames = uniq(map(apicult.models, (m) => `"${m.schemaName}"`));

  const prismaSchemaHeadersWithSchemas = prismaSchemaHeaders.replace(
    `["public"]`,
    `[${schemaNames.join(",")}]`
  );

  const prismaSchemaContent = flattenDeep([
    prismaSchemaHeadersWithSchemas,
    ...scalarPrismaSchema,
    ...enumDefs,
    ...typeDefs,
  ]);

  // Creates prismaSchemaFile
  writeFileSync(apicult.prismaSchemaFile, prismaSchemaContent.join("\n"));

  // Formats this prismaSchemaFile
  const exitCode = await executePrismaCommand({
    apicult,
    verbose,
    command: "format",
    args: [],
  });

  // A failed format is not fatal (the schema is valid, just not formatted),
  // but it usually means the Prisma CLI or its engines are not available
  if (exitCode !== 0) {
    log.warn(
      `\`prisma format\` exited with code ${exitCode}. Prisma schema was generated but not formatted: ${apicult.prismaSchemaFile}`
    );
  }
}
