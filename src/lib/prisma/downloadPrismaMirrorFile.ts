import { get as httpsGet } from "https";
import { createWriteStream, existsSync, mkdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

import { Apicult, log } from "@/main";

const BASE_URL = `https://binaries.prisma.sh/`;

export default async function downloadPrismaMirrorFile(
  apicult: Apicult,
  path: string
) {
  const folder = resolve(apicult.cacheDir, "prisma-engines", dirname(path));
  const file = resolve(folder, basename(path));

  if (!existsSync(folder)) {
    mkdirSync(folder, {
      recursive: true,
    });
  }

  if (!existsSync(file)) {
    const url = new URL(path, BASE_URL).toString();

    log.trace(`Cached Prisma file does not exist. Fetching from ${url}...`);
    return new Promise<string>((resolve) => {
      const writeStream = createWriteStream(file);

      return httpsGet(url, function (response) {
        response.pipe(writeStream);

        // after download completed close filestream
        writeStream.on("finish", () => {
          log.trace(`Cached Pisma file created: ${file}`);
          writeStream.close();
          return resolve(file);
        });
      });
    });
  }

  log.trace(`Cached Prisma file already exists: ${file}`);

  return file;
}
