import { isArray, includes } from "lodash";
import { PersimonError } from "./Error";
import type { Persimon } from "./Persimon";
import { resolve } from "path";
import { existsSync, mkdirSync, createWriteStream, statSync } from "fs-extra";
import { finished } from "stream/promises";

export interface PersimonFileParams {
  filename: string;
  mimetype: string;
  encoding: string;
  createReadStream(): ReadableStream;
}

export interface PersimonFileConfig {
  save: boolean;
  allowedMimeTypes?: string[];
  ignoredMimeTypes?: string[];
}

export class PersimonFile {
  id: string;
  filename: string;
  mimetype: string;
  encoding: string;
  path: string;
  size = 0;
  saved = false;

  static persimon: Persimon;

  constructor(params: PersimonFileParams) {
    this.filename = params.filename;
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;

    this.createReadStream = params.createReadStream;
  }

  static setPersimon(persimon: Persimon) {
    this.persimon = persimon;
  }

  createReadStream(): ReadableStream {
    // Overridden
    return null;
  }

  static async process(
    file: Promise<PersimonFileParams>,
    config?: PersimonFileConfig
  ) {
    const upload = new PersimonFile(await file);

    if (
      (isArray(config.allowedMimeTypes) &&
        !includes(config.allowedMimeTypes, upload.mimetype)) ||
      (isArray(config.ignoredMimeTypes) &&
        includes(config.ignoredMimeTypes, upload.mimetype))
    ) {
      throw new PersimonError({
        code: "INVALID_MIMETYPE",
        message: `MIME Type ${upload.mimetype} not allowed`,
      });
    }

    if (config.save) {
      await upload.saveFile();
    }

    return upload;
  }

  async saveFile() {
    if (this.saved) {
      return;
    }

    try {
      const createdRow = await PersimonFile.persimon.context.db.file.create({
        data: {
          filename: this.filename,
          mimetype: this.mimetype,
          encoding: this.encoding,
          saved: false,
        } as any,
      });

      this.id = createdRow.id;

      await this.writeFile();
      this.getFileSize();

      const updatedRow = await PersimonFile.persimon.context.db.file.update({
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
      console.error(e);
    }
  }

  private async writeFile() {
    try {
      this.path = resolve(
        PersimonFile.getFileFolder(this.id, true),
        this.filename
      );

      const stream: any = this.createReadStream();
      const output = createWriteStream(this.path);

      stream.pipe(output);
      await finished(output);
    } catch (e) {
      console.error(e);
    }
  }

  static getFileFolder(id: string, create?: boolean) {
    // File path is generated with its corresponding subfolders
    // Hashed Directory Structured is used to optimize file readings
    // See https://medium.com/eonian-technologies/file-name-hashing-creating-a-hashed-directory-structure-eabb03aa4091
    const folder = resolve(
      PersimonFile.persimon.uploads,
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
      return;
    }
    try {
      const stats = statSync(this.path);
      this.size = stats.size;
    } catch (e) {
      this.size = 0;
      console.error(e);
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

    const file = await PersimonFile.persimon.context.db.file.findUnique({
      where: { id },
    });

    if (!file) {
      return null;
    }

    const filePath = resolve(PersimonFile.getFileFolder(id), file.filename);

    if (!existsSync(filePath)) {
      return null;
    }

    return filePath;
  }
}
