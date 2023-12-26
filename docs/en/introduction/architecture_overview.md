# Architecture Overview

A common Apicult project consists of the following folders. All folders but `src` are autocreated once Apicult is started for the first time.

```
my-apicult-project/
├── src/
├── migrations/
├── node_modules/
│   └── .apicult/
│       ├── dist/
│       └── schemas/
│           ├── schema.graphql
│           └── schema.prisma
├── uploads/
└── package.json
```

## Sources folder: `src`

Apicult is composed by different types of JavaScript/TypeScript files that reside under the `src` folder.

The **folder structure under `src` is completely up to you**, as the framework is unopinionated about it. The only requirement is that files have to export a single Apicult class by default and the filename needs to match a certain pattern.

The filename does not necessarily has to match the class name, but it is highly encouraged for better navigation. For example, a Model named `User` may have the filename `user.model.ts`.

| Class                                         | Filename pattern                         |
| --------------------------------------------- | ---------------------------------------- |
| [Model](en/core_concepts/models)              | `<name>.model.ts`                        |
| [Controller](en/classes/controllers.md)       | `<name>.query.ts` / `<name>.mutation.ts` |
| [Struct](en/classes/structs.md)               | `<name>.struct.ts`                       |
| [REST Endpoint](en/classes/rest_endpoints.md) | `<name>.rest.ts`                         |
| [Log](en/classes/log.md)                      | `log.config.ts`                          |
| [Trigger](en/classes/triggers.md)             | `triggers.config.ts`                     |
| [Policy](en/classes/policies.md)              | `<name>.policy.ts`                       |
| [Cron](en/classes/cron.md)                    | `<name>.cron.ts`                         |
| [Seed](en/classes/seeds.md)                   | `<name>.seeds.ts`                        |

## Migrations folder: `migrations`

Folder containing all Prisma migrations for the project. It is highly encouraged **not to modify any content of this folder**, as it is managed by the Prisma migrations engine and any change could result in data corruption and hence in serious data loss.

It has one folder per migration and **has to be shipped to production** along with the sources.

## Uploads folder: `uploads`

Folder containing all uploaded files from controllers. Apicult stores in this folder all files received in `file` attributes in [en/core_concepts/Controllers].

It uses a hashed directory structure to improve performance and to avoid name conflicts.

## Dot Apicult folder: `node_modules/.apicult`

The schemas folder resides under `node_modules` and contains all transpiled code (`node_modules/.apicult/dist`) and the generated schemas for the API. Those schemas get generated on every run.

- GraphQL Schema: `./node_modules/.apicult/schemas/schema.graphql`
- Prisma Schema: `./node_modules/.apicult/schemas/schema.prisma`
