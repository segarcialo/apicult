import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  rmdirSync,
  rmSync,
  statSync,
} from "fs";
import { each, includes, isArray, isEmpty, map } from "lodash";
import { ReadableStream } from "node:stream/web";
import { extname, relative, resolve } from "path";
import { finished } from "stream/promises";

import { Apicult, log } from "./Apicult";
import { badRequestGraphQLResponse } from "./Responses";

export interface FileParams {
  filename: string;
  mimetype: string;
  encoding: string;
  createReadStream(): ReadableStream;
}

export interface FileConfig {
  acceptedMimeTypes?: string[];
  ignoredMimeTypes?: string[];
}

export interface FileInterface {
  id: string;
  filename: string;
  extension: string;
  mimetype: string;
  encoding: string;
  path: string;
  size: number;
  getContent(): Promise<string>;
  delete(): Promise<void>;
}

export class File implements FileInterface {
  private params: FileParams;
  id: string;
  filename: string;
  extension: string;
  mimetype: string;
  encoding: string;
  path: string;
  size = 0;
  saved = false;

  static apicult: Apicult;

  constructor(params: FileParams) {
    this.params = params;
    this.filename = params.filename;
    this.extension = extname(this.filename);
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;
  }

  static setApicult(apicult: Apicult) {
    this.apicult = apicult;
  }

  static async process(file: Promise<FileParams>, config?: FileConfig) {
    const upload = new File(await file);

    if (
      (isArray(config.acceptedMimeTypes) &&
        !includes(config.acceptedMimeTypes, upload.mimetype)) ||
      (isArray(config.ignoredMimeTypes) &&
        includes(config.ignoredMimeTypes, upload.mimetype))
    ) {
      throw badRequestGraphQLResponse(
        `MIME Type ${upload.mimetype} not allowed`
      );
    }

    await upload.saveFile();

    return upload;
  }

  async saveFile() {
    if (this.saved) {
      return;
    }

    try {
      const createdRow = await File.apicult.context.db.file.create({
        data: {
          filename: this.filename,
          extension: this.extension,
          mimetype: this.mimetype,
          encoding: this.encoding,
          saved: false,
        } as any,
      });

      this.id = createdRow.id;

      this.path = await this.writeFile();
      this.size = this.getFileSize();

      const updatedRow = await File.apicult.context.db.file.update({
        where: {
          id: this.id,
        },
        data: {
          size: this.size,
          saved: true,
        } as any,
      });

      this.saved = true;

      return updatedRow;
    } catch (e) {
      log.error(e);
    }
  }

  private async writeFile() {
    try {
      resolve(File.getFileFolder(this.id, true), this.filename);

      const path = resolve(File.getFileFolder(this.id, true), this.filename);

      const stream: any = this.params.createReadStream();
      const output = createWriteStream(path);

      stream.pipe(output);
      await finished(output);

      return path;
    } catch (e) {
      log.error(e);
      return undefined;
    }
  }

  static getFileFolder(id: string, create?: boolean) {
    // File path is generated with its corresponding subfolders
    // Hashed Directory Structured is used to optimize file readings
    // See https://medium.com/eonian-technologies/file-name-hashing-creating-a-hashed-directory-structure-eabb03aa4091
    const folder = resolve(
      File.apicult.uploadsDir,
      id.slice(0, 2),
      id.slice(2, 4),
      id
    );

    if (!existsSync(folder) && create) {
      mkdirSync(folder, { recursive: true });
    }

    return resolve(folder);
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
    const stream: any = this.params.createReadStream();

    return new Promise((resolve, reject) => {
      let content = "";

      stream.on("data", (data: any) => {
        content += data.toString();
      });

      stream.on("end", () => resolve(content));

      stream.on("error", (error: any) => reject(error));
    });
  }

  static async getFilePath(id: string) {
    if (!id) {
      return null;
    }

    const file = await File.apicult.context.db.file.findUnique({
      where: { id },
    });

    if (!file) {
      return null;
    }

    const filePath = resolve(File.getFileFolder(id), file.filename);

    if (!existsSync(filePath)) {
      return null;
    }

    return filePath;
  }

  async delete() {
    if (!this.path) {
      return;
    }

    try {
      if (this.path && existsSync(this.path)) {
        rmSync(this.path);
      }

      const { uploadsDir } = File.apicult;

      // Delete all subfolder that have no data from most deep to root
      const relativePath = relative(uploadsDir, this.path).replace(/\\/gi, "/");
      const splittedPath = relativePath.split("/").slice(0, -1);

      // Create an array of subfolders starting from the deepest one
      const fullPaths = map(splittedPath, (item, i) => {
        return resolve(uploadsDir, ...splittedPath.slice(0, i + 1));
      }).reverse();

      each(fullPaths, (path) => {
        if (!existsSync(path)) {
          return;
        }

        const folderContent = readdirSync(path);

        if (isEmpty(folderContent)) {
          rmdirSync(path);
        }
      });
    } catch (e) {
      log.error(
        `Could not completely remove Apicult file ${this.filename} in ${this.path}`
      );
      log.error(e);
    }
  }
}
