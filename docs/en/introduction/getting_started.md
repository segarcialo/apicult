# Getting Started

First thing to kickstart a new Apicult project is to install `apicult` along with its peer dependencies `prisma@5` and `@prisma/client@5`.

<!-- tabs:start -->

<!-- tab:npm -->

```sh
mkdir my-apicult-project
cd my-apicult-project

npm install apicult prisma@5 @prisma/client@5
```

<!-- tab:yarn -->

```sh
mkdir my-apicult-project
cd my-apicult-project

yarn add apicult prisma@5 @prisma/client@5
```

<!-- tab:pnpm -->

```sh
mkdir my-apicult-project
cd my-apicult-project

pnpm add apicult prisma@5 @prisma/client@5
```

<!-- tabs:end -->

Now create some `package.json` scripts to run the project. We will get into more details in the [CLI Commands page](en/cli/introduction).

```json
{
  ...
  "scripts": {
    "dev": "apicult start",
    "patch": "apicult patch",
    "deploy": "apicult deploy",
    "prestart": "apicult deploy",
    "start": "apicult start --seed --fix-sequences",
    "studio": "apicult studio",
  }
}
```

Create also a `.env` file and add your [PostgreSQL URI string](https://www.prisma.io/dataguide/postgresql/short-guides/connection-uris) as `DATABASE_URL`:

```sh
DATABASE_URL="postgresql://<user>:<password>@<host>:<port>/<database>"
```

Finally, create a sources `src` folder, add some models, launch your project and you are ready to buzz 🐝!

<!-- tabs:start -->

<!-- tab:npm -->

```sh
npm run dev
```

<!-- tab:yarn -->

```sh
yarn dev
```

<!-- tab:pnpm -->

```sh
pnpm run dev
```

<!-- tabs:end -->

## Using TypeScript

When using TypeScript (you definitivelly should), install also the `typescript` package and initialize the project.

<!-- tabs:start -->

<!-- tab:npm -->

```sh
npm install typescript
npx tsc --init
```

<!-- tab:yarn -->

```sh
yarn add typescript
yarn tsc --init
```

<!-- tab:pnpm -->

```sh
pnpm add typescript
npx tsc --init
```

<!-- tabs:end -->
