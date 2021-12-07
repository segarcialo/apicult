import { isArray, includes } from "lodash";
import { PersimonError } from "./Error";
import { PersimonContext } from "./Persimon";
import { resolve } from "path";
import { existsSync, mkdirSync, createWriteStream, statSync } from "fs-extra";
import { finished } from "stream/promises";

export interface PersimonUploadParams {
  filename: string;
  mimetype: string;
  encoding: string;
  createReadStream(): ReadableStream;
}

export interface PersimonUploadConfig {
  save: boolean;
  allowedMimeTypes?: string[];
  ignoredMimeTypes?: string[];
}

export class PersimonUpload {
  id: string;
  filename: string;
  mimetype: string;
  encoding: string;
  path: string;
  size = 0;
  saved = false;

  static uploadsFolder: string;
  static context: PersimonContext;

  constructor(params: PersimonUploadParams) {
    this.filename = params.filename;
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;

    this.createReadStream = params.createReadStream;
  }

  static setContext(context: PersimonContext) {
    this.context = context;
  }

  static setUploadsFolder(path: string) {
    this.uploadsFolder = path;
  }

  createReadStream(): ReadableStream {
    // Overridden
    return null;
  }

  static async process(
    file: Promise<PersimonUploadParams>,
    config?: PersimonUploadConfig
  ) {
    const upload = new PersimonUpload(await file);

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
      const createdRow = await PersimonUpload.context.db.file.create({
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

      const updatedRow = await PersimonUpload.context.db.file.update({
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
      // File path is generated with its corresponding subfolders
      // Hashed Directory Structured is used to optimize file readings
      // See https://medium.com/eonian-technologies/file-name-hashing-creating-a-hashed-directory-structure-eabb03aa4091
      const folder = resolve(
        PersimonUpload.uploadsFolder,
        this.id.slice(0, 2),
        this.id.slice(2, 4),
        this.id
      );

      if (!existsSync(folder)) {
        mkdirSync(folder, { recursive: true });
      }

      this.path = resolve(folder, this.filename);

      const stream: any = this.createReadStream();
      const output = createWriteStream(this.path);

      stream.pipe(output);
      await finished(output);
    } catch (e) {
      console.error(e);
    }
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
}
