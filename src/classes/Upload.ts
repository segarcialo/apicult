import { isArray, includes } from "lodash";
import { PersimonError } from "./Error";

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
  filename: string;
  mimetype: string;
  encoding: string;
  path: string;

  static outputTypeName = "PersimonFile";

  constructor(params: PersimonUploadParams) {
    this.filename = params.filename;
    this.mimetype = params.mimetype;
    this.encoding = params.encoding;

    this.createReadStream = params.createReadStream;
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
      await upload.saveFileSystem();
    }

    return upload;
  }

  async saveFileSystem() {
    console.log("SAVE TO FILESYSTEM");
  }
}
