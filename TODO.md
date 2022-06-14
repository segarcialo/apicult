# TODOs

## Done

- [x] scalars
- [x] enums
- [x] Express middleware
- [x] findMany filters
- [x] Custom controllers
- [x] JSON where filters
- [x] `updateOne` blueprint
- [x] `deleteOne` blueprint
- [x] `count` blueprint
- [x] permissions
- [x] custom errors
- [x] array model attributes
- [x] json model attributes
- [x] password model attributes
- [x] default values
- [x] JWT auth
- [x] routes
- [x] REST endpoints
- [x] file uploads
- [x] cron
- [x] seeds with model.seeds.ts
- [x] structs

## Pending

- [ ] Types for arguments in `resolve` functions
- [ ] Better JSDocs
- [ ] Type `serial` for attributes as alias for BigInt with `autoIncrement: true`
- [ ] Config file in project root: `persimon.config.json`
- [ ] `updateMany` blueprint
- [ ] `deleteMany` blueprint
- [ ] N-to-M relations with `model[]` types
- [ ] Validate model attributes with an async `validation(value)` function. Ie. for validating emails, regexp...
- [ ] Better errors
- [ ] Better error report on start
- [ ] TypeScript types for created models and resolvers
- [ ] mock data using `faker`
- [ ] check database connectivity before starting server
- [ ] JSON validator (`jsonschema`) to ensure validation for REST Controllers
- [ ] Plugin system:
  - [ ] Extract REST to plugin
  - [ ] Extract CRON to plugin
  - [ ] Faker plugin
  - [ ] Validation plugin
- [ ] Curated REST responses
- [ ] GraphQL Subscriptions (maybe as plugin)
- [ ] Persimon init wizard (with CLI). Initialize `package.json` with scripts, demo with SQLite...
- [ ] Colors in terminal (`chalk`)
- [ ] GraphQL Subscriptions!!
- [ ] Better file handling and deletion
- [ ] Flexibility for private attributes as mutation inputs
- [ ] Allow other Prisma connectors: MySQL, SQLite, SQLServer
- [ ] ESLint plugin!!
- [ ] Inferr name of model/controller/etc from filename in the form of `<name>.model.ts`
