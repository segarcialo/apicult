// dependencies
import { writeFileSync } from "node:fs";

import postgresqlPrismaHeaderJson from "@/boilerplates/schemas/postgresql.json";
import executePrismaCommand from "@/lib/prisma/executePrismaCommand";
import {
  compact,
  flatten,
  groupBy,
  snakeCase,
  times,
  uniq,
} from "@/lib/utils/lodash";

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

export default async function generatePrismaSchema(
  apicult: Apicult,
  verbose = false
) {
  const enumDefs: string[] = [];

  const scalarPrismaSchema = compact(
    apicult.scalars.map((s) => s.prismaSchema)
  );

  const attributeConfig: PrismaAttributeConfig[] = flatten(
    apicult.models.map((model) =>
      Object.values(model.attributes).map(
        (attribute): PrismaAttributeConfig[] => {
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
              ...attribute.options.map((option) => option.value),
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
        }
      )
    )
  );

  const typeDefs = Object.entries(groupBy(attributeConfig, "model")).map(
    ([modelName, items]) => {
      const model = apicult.models.find((m) => m.name === modelName);

      const sortedItems = items.sort((prev, curr) => {
        if (prev.reverse === curr.reverse) {
          return 0;
        }

        return prev.reverse ? 1 : -1;
      });

      const modelKeyword = model.isView ? "view" : "model";

      return [
        // `// ${model.description}`,
        `${modelKeyword} ${modelName} {`,
        ...sortedItems.map((item) => {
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

  const prismaSchemaHeaders = getPrismaSchemaHeaders({
    schemas: uniq(apicult.models.map((model) => model.schemaName)),
    extensions: apicult.postgresqlExtensions,
  });

  const prismaSchemaContent = flatten([
    prismaSchemaHeaders,
    ...scalarPrismaSchema,
    ...enumDefs,
    ...typeDefs,
  ]);

  // Creates prismaSchemaFile
  writeFileSync(apicult.prismaSchemaFile, prismaSchemaContent.join("\n"));

  // Formats this prismaSchemaFile
  await executePrismaCommand({
    apicult,
    verbose,
    command: "format",
    args: [],
  });
}

interface GetSchemaPrismaHeadersParams {
  schemas: string[];
  extensions: string[];
}

function getPrismaSchemaHeaders(params: Partial<GetSchemaPrismaHeadersParams>) {
  const { db, client } = postgresqlPrismaHeaderJson;

  const computedSchemas = params.schemas?.map((schema) => `"${schema}"`) || [];

  const computedExtensions = params.extensions || [];

  const clientHeader = [
    `${client.__keyword} ${client.__name} {`,
    `${client.__provider} = ${client.provider}`,
    `${client.__previewFeatures} = ${client.previewFeatures}`,
    `}`,
  ].join("\n");

  const dbHeader = [
    `${db.__keyword} ${db.__name} {`,
    `${db.__provider} = ${db.provider}`,
    `${db.__url} = ${db.url}`,
    `${db.__schemas} = ${
      computedSchemas.length ? `[${computedSchemas.join(", ")}]` : db.schemas
    }`,
    `${db.__extensions} = ${
      computedExtensions.length
        ? `[${computedExtensions.join(", ")}]`
        : db.extensions
    }`,
    `}`,
  ].join("\n");

  return [dbHeader, clientHeader].join("\n\n");
}
