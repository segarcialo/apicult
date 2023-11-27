import { mkdirSync } from "fs-extra";
import {
  createWriteStream,
  existsSync,
  readdirSync,
  rmdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { extname, relative, resolve } from "node:path";
import { ReadableStream } from "node:stream/web";
import { finished } from "stream/promises";

import { log } from "@/classes/Apicult";
import { badRequestGraphQLResponse } from "@/classes/Responses";
import { isEmpty } from "@/lib/utils/lodash";
import { randomString } from "@/lib/utils/string";

export interface FileParams {
  filename: string;
  mimetype: string;
  encoding: string;
  createReadStream(): ReadableStream;
}

export interface FileConfig {
  acceptedMimeTypes: string[];
  ignoredMimeTypes: string[];
  save: boolean;
  folder: string;
  hashedDirectory: boolean;
}

export interface FileInterface {
  id: string;
  filename: string;
  extension: string;
  mimetype: string;
  encoding: string;
  path?: string;
  size?: number;
  getContent(): Promise<string>;
  delete(): Promise<void>;
  save(): Promise<FileInterface>;
  saved: boolean;
}

export class File implements FileInterface {
  id: string;
  filename: string;
  extension: string;
  mimetype: string;
  encoding: string;
  path: string;
  size?: number;
  saved = false;
  private folder: string;
  hashedDirectory: boolean;

  constructor(params: FileParams & FileConfig) {
    this.id = randomString(25);
    this.filename = params.filename;
    this.extension = extname(this.filename);
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;
    this.folder = params.folder;
    this.hashedDirectory = params.hashedDirectory;
    this.createReadStream = params.createReadStream;
  }

  createReadStream(): ReadableStream<any> {
    return;
  }

  static async process(file: Promise<FileParams>, config?: FileConfig) {
    const upload = new File({
      ...(await file),
      ...config,
    });

    if (
      (Array.isArray(config.acceptedMimeTypes) &&
        !config.acceptedMimeTypes.includes(upload.mimetype)) ||
      (Array.isArray(config.ignoredMimeTypes) &&
        config.ignoredMimeTypes.includes(upload.mimetype))
    ) {
      throw badRequestGraphQLResponse(
        `MIME Type ${upload.mimetype} not allowed`
      );
    }

    if (config.save) {
      await upload.save();
    }

    return upload;
  }

  async save() {
    if (this.saved) {
      return this;
    }

    try {
      this.path = await this.writeFile();
      this.size = this.getFileSize();
      this.saved = true;

      return this;
    } catch (e) {
      log.error(e);
      return this;
    }
  }

  private async writeFile() {
    try {
      // File path is generated with its corresponding subfolders
      // Hashed Directory Structured is used to optimize file readings
      // See https://medium.com/eonian-technologies/file-name-hashing-creating-a-hashed-directory-structure-eabb03aa4091
      const targetFolder = this.hashedDirectory
        ? resolve(
            this.folder,
            this.id.slice(0, 2),
            this.id.slice(2, 4),
            this.id
          )
        : this.folder;

      log.debug(
        `Uploaded file ${this.filename} will be saved into ${targetFolder}`
      );

      if (existsSync(targetFolder)) {
        log.debug(`Target folder ${targetFolder} already exists`);
      } else {
        log.debug(
          `Target folder ${targetFolder} does not exist and will be created`
        );
        mkdirSync(targetFolder, { recursive: true });
      }

      const path = resolve(targetFolder, this.filename);

      const stream: any = this.createReadStream();
      const output = createWriteStream(path);

      stream.pipe(output);
      await finished(output);

      return path;
    } catch (e) {
      log.error(e);
      return undefined;
    }
  }

  private getFileSize() {
    if (!this.path) {
      return 0;
    }
    try {
      if (this.path && existsSync(this.path)) {
        const stats = statSync(this.path);
        return stats.size;
      }

      return 0;
    } catch (e) {
      return 0;
    }
  }

  async getContent(): Promise<string> {
    const stream: any = this.createReadStream();

    return new Promise((resolve, reject) => {
      let content = "";

      stream.on("data", (data: any) => {
        content += data.toString();
      });

      stream.on("end", () => resolve(content));

      stream.on("error", (error: any) => reject(error));
    });
  }

  async delete() {
    if (!this.path) {
      log.debug(
        `Uploaded file ${this.filename} will not be removed as it was not saved`
      );
      return;
    }

    try {
      // If the file exists, delete it
      if (this.path && existsSync(this.path)) {
        log.debug(
          `Uploaded file ${this.filename} will be deleted from ${this.path}`
        );
        rmSync(this.path);
      }

      // If directories are not hashed, there is nothing else to delete
      if (!this.hashedDirectory) {
        return;
      }

      // Delete all subfolder that have no data from most deep to root
      const relativePath = relative(this.folder, this.path).replace(
        /\\/gi,
        "/"
      );
      const splittedPath = relativePath.split("/").slice(0, -1);

      // Create an array of subfolders starting from the deepest one
      const fullPaths = splittedPath
        .map((item, i) => {
          return resolve(this.folder, ...splittedPath.slice(0, i + 1));
        })
        .reverse();

      log.debug(
        `Deleted file ${this.filename} was uploaded as hashed directory, so ${fullPaths.length} additional empty folders will be deleted`
      );

      fullPaths.forEach((path) => {
        if (!existsSync(path)) {
          return;
        }

        const folderContent = readdirSync(path);

        if (isEmpty(folderContent)) {
          log.debug(`Folder ${path} will be deleted`);
          rmdirSync(path);
        } else {
          log.debug(`Folder ${path} will not be deleted as it is not empty`);
        }
      });
    } catch (e) {
      log.error(
        `Could not completely remove file ${this.filename} at ${this.path}`
      );
      log.error(e);
    }
  }
}
