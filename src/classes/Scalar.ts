import { scalarType } from "nexus";
import type { NexusScalarTypeDef } from "nexus/dist/definitions/scalarType";
import { resolve, basename } from "path";
import { chain, first } from "lodash";

// utils
import getFilesOfType from "../utils/getFilesOfType";

interface IScalarFn {
  (value: any): any;
}

export interface IScalar {
  name: string;
  description?: string;
  fallbackPrisma?: string;
  fallbackGraphQL?: string;
  serialize: IScalarFn;
  parseValue: IScalarFn;
  parseLiteral: IScalarFn;
}

export class Scalar {
  name: string;
  description: string;
  fallbackPrisma: string;
  fallbackGraphQL: string;
  serialize: IScalarFn;
  parseValue: IScalarFn;
  parseLiteral: IScalarFn;
  scalarType: NexusScalarTypeDef<string>;

  constructor(params: IScalar) {
    this.name = params.name;
    this.description = params.description || params.name;

    // TODO comprobar que Fallback sea válido
    this.fallbackPrisma = params.fallbackPrisma || "String";
    this.fallbackGraphQL = params.fallbackPrisma || "String";

    this.serialize = params.serialize;
    this.parseValue = params.parseValue;
    this.parseLiteral = params.parseLiteral;

    this.scalarType = scalarType({
      name: this.name,
      description: this.description || `${this.name} scalar type`,
      asNexusMethod: this.fallbackGraphQL,
      serialize: this.serialize,
      parseValue: this.parseValue,
      parseLiteral: this.parseLiteral,
    });
  }

  static getScalars(dir: string) {
    const files = getFilesOfType(
      [resolve(__dirname, "../static"), dir],
      "scalar"
    );

    return chain(files)
      .map((path) => {
        const filename = basename(path);

        try {
          const content: IScalar = require(path).default;

          return new Scalar({
            ...content,
            name: content.name || first(filename.split(".")),
          });
        } catch (e) {
          // TODO Error
          console.error(`ERROR EN ${filename}`);
          console.error(e);
          return;
        }
      })
      .compact()
      .value();
  }
}
