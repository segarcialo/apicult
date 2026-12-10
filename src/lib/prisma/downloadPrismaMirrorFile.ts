import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "fs";
import { get as httpsGet } from "https";
import { basename, dirname, relative, resolve, sep } from "path";

import { Apicult, log } from "@/main";

const BASE_URL = `https://binaries.prisma.sh/`;

const MAX_REDIRECTS = 5;

export default async function downloadPrismaMirrorFile(
  apicult: Apicult,
  path: string
) {
  const cacheFolder = resolve(apicult.cacheDir, "prisma-engines");
  const folder = resolve(cacheFolder, dirname(path));
  const file = resolve(folder, basename(path));

  // Requested paths come from an HTTP request: never write outside the cache
  if (relative(cacheFolder, file).startsWith("..") || !file.startsWith(cacheFolder + sep)) {
    throw new Error(`Invalid Prisma engine path: ${path}`);
  }

  if (!existsSync(folder)) {
    mkdirSync(folder, {
      recursive: true,
    });
  }

  if (!existsSync(file)) {
    const url = new URL(path, BASE_URL).toString();

    log.trace(`Cached Prisma file does not exist. Fetching from ${url}...`);

    // Download to a temporary file and move it to the cache only when the
    // download succeeded, so failed downloads (404, network errors) are never
    // cached as if they were the engine
    const temporaryFile = `${file}.download`;
    await downloadFile(url, temporaryFile);
    renameSync(temporaryFile, file);

    log.trace(`Cached Prisma file created: ${file}`);
    return file;
  }

  log.trace(`Cached Prisma file already exists: ${file}`);

  return file;
}

function downloadFile(url: string, destination: string, redirects = 0) {
  return new Promise<void>((resolve, reject) => {
    const fail = (error: Error) => {
      rmSync(destination, { force: true });
      reject(error);
    };

    const request = httpsGet(url, (response) => {
      const { statusCode = 0, headers } = response;

      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        response.resume();

        if (redirects >= MAX_REDIRECTS) {
          return fail(new Error(`Too many redirects downloading ${url}`));
        }

        return downloadFile(
          new URL(headers.location, url).toString(),
          destination,
          redirects + 1
        ).then(resolve, reject);
      }

      if (statusCode !== 200) {
        response.resume();
        return fail(new Error(`HTTP ${statusCode} downloading ${url}`));
      }

      const writeStream = createWriteStream(destination);

      writeStream.on("error", fail);
      response.on("error", fail);
      writeStream.on("finish", () => {
        writeStream.close();
        resolve();
      });

      response.pipe(writeStream);
    });

    // Network errors (no Internet, DNS...) used to crash the whole process
    request.on("error", fail);
  });
}
