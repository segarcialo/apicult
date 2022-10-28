import {
  createWriteStream,
  existsSync,
  mkdirSync,
  statSync,
  unlinkSync,
} from "fs";
import { copyFile } from "fs-extra";
import { includes, isArray } from "lodash";
import { ReadableStream } from "node:stream/web";
import { tmpdir } from "os";
import { extname, resolve } from "path";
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
  save: boolean;
  allowedMimeTypes?: string[];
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
  id: string;
  filename: string;
  extension: string;
  mimetype: string;
  encoding: string;
  path: string;
  private tmpPath: string;
  size = 0;
  saved = false;

  static apicult: Apicult;

  constructor(params: FileParams) {
    this.filename = params.filename;
    this.extension = extname(this.filename);
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;

    this.createReadStream = params.createReadStream;
  }

  static setApicult(apicult: Apicult) {
    this.apicult = apicult;
  }

  createReadStream(): ReadableStream {
    // Overridden
    return null;
  }

  static async process(file: Promise<FileParams>, config?: FileConfig) {
    const upload = new File(await file);

    if (
      (isArray(config.allowedMimeTypes) &&
        !includes(config.allowedMimeTypes, upload.mimetype)) ||
      (isArray(config.ignoredMimeTypes) &&
        includes(config.ignoredMimeTypes, upload.mimetype))
    ) {
      throw badRequestGraphQLResponse(
        `MIME Type ${upload.mimetype} not allowed`
      );
    }

    await upload.saveFile(!config.save);

    return upload;
  }

  async saveFile(tmp?: boolean) {
    if (this.saved) {
      return;
    }

    /**
     * If `true`, save file in uploadsDir
     * If `false`, save file as a tmp dir
     *
     * When saving to tmp, do not write file into database
     * and do not provide a `path` attribute, as `tmpPath` is private
     */
    if (tmp) {
      this.tmpPath = await this.writeTmpFile();
      this.size = this.getFileSize();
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

      // If tmp file exists, just copy it
      if (this.tmpPath && existsSync(this.tmpPath)) {
        copyFile(this.tmpPath, this.path);
        return this.tmpPath;
      }

      const path = resolve(File.getFileFolder(this.id, true), this.filename);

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

  private async writeTmpFile() {
    const tmpFolder = resolve(tmpdir(), "apicult");

    try {
      if (!existsSync(tmpFolder)) {
        mkdirSync(tmpFolder, { recursive: true });
      }

      const tmpPath = resolve(tmpFolder, this.id);
      const stream: any = this.createReadStream();
      const output = createWriteStream(this.tmpPath);

      stream.pipe(output);
      await finished(output);

      return tmpPath;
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
    if (!this.path || this.tmpPath) {
      return 0;
    }
    try {
      if (this.path && existsSync(this.path)) {
        const stats = statSync(this.path);
        return stats.size;
      }

      if (this.tmpPath && existsSync(this.tmpPath)) {
        const stats = statSync(this.tmpPath);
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
    try {
      if (this.path && existsSync(this.path)) {
        unlinkSync(this.path);
      }
    } catch (e) {
      log.error(
        `Could not remove Apicult file ${this.filename} in ${this.path}`
      );
      log.error(e);
    }

    try {
      if (this.tmpPath && existsSync(this.tmpPath)) {
        unlinkSync(this.tmpPath);
      }
    } catch (e) {
      log.error(
        `Could not remove Apicult tmp file ${this.filename} in ${this.tmpPath}`
      );
      log.error(e);
    }

    try {
      await File.apicult.context.db.file.delete({
        where: {
          id: this.id,
        },
      });
    } catch (e) {
      log.error(
        `Could not delete file ${this.filename} (id=${this.id}) from database`
      );
      log.error(e);
    }
  }
}
