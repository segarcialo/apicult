import {
  camelCase,
  endsWith,
  find,
  isArray,
  isEmpty,
  map,
  reduce,
} from "lodash";

import pascalCase from "@/lib/utils/pascalCase";

import { ModelAttribute } from "./ModelAttribute";

import type { Apicult } from "./Apicult";
import type { RestEndpoint } from "./RestEndpoint";
import type { Scalar } from "./Scalar";
import type { Model } from "./Model";
export type RestEndpointAttributeValidation = {
  valid: boolean;
  errors: string[];
  parsed: any;
};

export type RestEndpointAttributeKeyType = "arg" | "output";

export type RestEndpointAttributeType =
  | "string"
  | "string[]"
  | "integer"
  | "integer[]"
  | "float"
  | "float[]"
  | "boolean"
  | "boolean[]"
  | "datetime"
  | "datetime[]"
  | "model"
  | "model[]"
  // | "json"
  // | "file"
  | "bigint"
  | "bigint[]"
  | "jwt";

/**
 * Possible values a string with restricted values can have
 */
export interface RestEndpointAttributeOption {
  /**
   * Actual value of the field
   */
  value: string;
  /**
   * Description for the value
   */
  description?: string;
}

/**
 * Input or output for a single RestEndpoint
 */
export interface RestEndpointAttributeParams {
  /**
   * Custom name for the RestEndpoint input or output.
   */
  name?: string;

  /**
   * Optional description of the field
   */
  description?: string;

  /**
   * Is it required to call the RestEndpoint or to return it inside the success response?
   */
  required?: boolean;

  type: RestEndpointAttributeType;

  // /**
  //  * If set to `true`, the uploaded file will be saved into the filesystem
  //  *
  //  * Enable with caution, as it can be a security risk.
  //  *
  //  * Ignored if `type` is not set to `file`.
  //  */
  // saveOnUpload?: boolean;

  // /**
  //  * List of MIME types allowed for uploads.
  //  *
  //  * Ignored if `type` is not set to `file`.
  //  */
  // allowedMimeTypes?: string[];

  // /**
  //  * List of MIME types ignored for uploads.
  //  *
  //  * Ignored if `type` is not set to `file` or if `allowedMimeTypes` is set.
  //  */
  // ignoredMimeTypes?: string[];

  /**
   * Name of the associated Model
   *
   * Ignored if `type` is not set to `model`
   */
  model?: string;

  /**
   * Format of the associated JSON attribute
   *
   * Ignored if `type` is not set to `json`
   *
   * It has the same format of RestEndpoint.args or RestEndpoint.output,
   * where keys are the JSON key names and their values are of type
   * `{type: "string"}`, etc.
   */
  json?: Record<string, RestEndpointAttributeParams>;

  /**
   * Depth of the array. Defaults to `1`
   * Ignored if `type` does not end with `[]`.
   * Only valid for scalar types
   *
   * Ie. An attribute with type `string[]` and `arrayDepth = 3`
   * will be converted to `string[][][]`.
   */
  arrayDepth?: number;

  /**
   * Checks if this attribute can be found as part of the URL
   */
  url?: boolean;

  /**
   * Possible value options the attribute can have.
   *
   * Ignored if `type` is not set to `string`.
   */
  options?: RestEndpointAttributeOption[];

  /**
   * Default value for the attribute when none is defined
   */
  defaultValue?: any;

  example?: any;
}

interface RestEndpointAdditionalParams {
  isUrlParam: boolean;
  restEndpoint: RestEndpoint<any, any>;
}

/**
 * Input or output for a single RestEndpoint
 *
 * @export
 * @class RestEndpointAttribute
 */
export class RestEndpointAttribute {
  params: RestEndpointAttributeParams;
  name: string;
  description: string;
  required: boolean;
  type: RestEndpointAttributeType;
  scalar: Scalar;
  restEndpoint: RestEndpoint<any, any>;
  model: Model;
  json: RestEndpointAttribute[];
  isArray: boolean;
  arrayDepth: number;
  isUrlParam: boolean;
  defaultValue: any;
  example: any;
  options: RestEndpointAttributeOption[];

  foreignModelName: string;
  foreignModel: Model;
  foreignAttributeName: string;
  foreignModelPrimaryKey: ModelAttribute;

  // uploads
  // saveOnUpload: boolean;
  // allowedMimeTypes: string[];
  // ignoredMimeTypes: string[];

  constructor(
    params: RestEndpointAttributeParams,
    additionalParams: RestEndpointAdditionalParams
  ) {
    this.params = params;
    this.restEndpoint = additionalParams.restEndpoint;

    this.name = camelCase(params.name);
    this.description = params.description || params.name;
    this.required = params.required ?? true;
    this.example = params.example;

    this.isArray = endsWith(params.type, "[]");
    this.arrayDepth = this.isArray ? params?.arrayDepth || 1 : 0;

    if (params.model) {
      this.type = "model";
      this.foreignModelName = pascalCase(params.model.trim());
    } else {
      this.type = (
        this.isArray ? params.type.slice(0, -2) : params.type
      ).toLowerCase() as RestEndpointAttributeType;
    }
    // if (this.type === "file") {
    //   this.ignoredMimeTypes = params.ignoredMimeTypes;
    //   this.allowedMimeTypes = params.allowedMimeTypes;
    //   this.saveOnUpload = Boolean(params.saveOnUpload);
    // }

    // if (this.type === "json") {
    //   this.json = map(
    //     params.json,
    //     (val, key) =>
    //       new RestEndpointAttribute(
    //         {
    //           ...val,
    //           name: key,
    //         },
    //         this.restEndpoint
    //       )
    //   );
    // }

    this.isUrlParam =
      additionalParams.isUrlParam &&
      !this.isArray &&
      (params.type === "string" || params.type === "integer");

    this.options =
      this.type !== "string" || isEmpty(params.options)
        ? null
        : map(params.options, (option) => ({
            value: option.value,
            description: option.description || option.value,
          }));
  }

  hydrate(apicult: Apicult) {
    if (this.type === "model") {
      const foreignModel = find(
        apicult.models,
        (m) => m.name === this.foreignModelName
      );

      if (!foreignModel || !foreignModel.attributes[foreignModel.primaryKey]) {
        // If foreignModel or it's primary key are invalid,
        // an error is captured on associated model hydration
        // No need for more actions here
        return;
      }
      this.foreignModel = foreignModel;
      this.foreignModelName = this.foreignModel.name;
      this.foreignModelPrimaryKey =
        foreignModel.attributes[foreignModel.primaryKey];
      this.example = this.example ?? this.foreignModelPrimaryKey.scalar.example;
      return;
    }

    this.scalar = find(apicult.scalars, (s) => s.apicultType === this.type);
    this.example = this.example ?? this.scalar.example;
  }

  /**
   * Validates and parses the attribute for a given value
   *
   * - Check if a value is null when it can not be null
   * - Check if a value is an array when it must not be and viceversa
   * - Check if a value is of a given type
   */
  validate(
    type: RestEndpointAttributeKeyType,
    value: any,
    parents?: string[]
  ): RestEndpointAttributeValidation {
    // `parents` is used as a key name when printing names for nested json attributes
    const name = [...(parents || []), this.name].join(".");

    if (this.required && (value === null || value === undefined)) {
      return {
        valid: false,
        errors: [`\`${name}\` is required but has no defined value`],
        parsed: this.scalar.fallback,
      };
    }

    // Json is a special type, since it has nested attributes
    // if (this.type === "json") {
    //   if (isEmpty(value) || isEmpty(this.json)) {
    //     return {
    //       valid: false,
    //       errors: [
    //         `\`${name}\` has an invalid JSON value: ${value}`,
    //       ],
    //       parsed: this.scalar.fallback,
    //     };
    //   }

    //   return reduce(
    //     this.json,
    //     (memo, val, key) => {
    //       const result = val.validate(type, value[key], [
    //         ...parents,
    //         this.name,
    //       ]);

    //       if (!result.valid) {
    //         memo.valid = false;
    //         memo.errors = [...memo.errors, ...result.errors];
    //         memo.parsed = this.scalar.fallback;

    //         return memo;
    //       }

    //       if (memo.valid) {
    //         memo.parsed[this.name] = {
    //           ...(memo.parsed[this.name] || {}),
    //           [key]: result.parsed,
    //         };
    //       }

    //       return memo;
    //     },
    //     {
    //       valid: true as boolean,
    //       errors: [] as string[],
    //       parsed: {} as Record<string, any>,
    //     }
    //   );
    // }

    if (this.isArray) {
      // All values come as string from Express
      // Try to JSON.parse values to check if it is an array
      let parsedValue: any;

      try {
        parsedValue = JSON.parse(value);
      } catch {
        parsedValue = value;
      }

      // If not an array, don't check
      if (!isArray(parsedValue)) {
        return {
          valid: false,
          errors: [`\`${name}\` has an invalid ${this.type}[] value: ${value}`],
          parsed: this.scalar.fallback,
        };
      }

      return reduce(
        parsedValue,
        (memo, item, index) => {
          const validItem = this.scalar.validate(item);

          if (!validItem) {
            memo.valid = false;
            memo.errors.push(
              `\`${name}\` has an invalid ${this.type}[${index}] value: ${item}`
            );
            memo.parsed = this.scalar.fallback;
            return memo;
          }

          if (memo.valid) {
            memo.parsed[index] = this.scalar.parse(item);
          }

          return memo;
        },
        {
          valid: true as boolean,
          errors: [] as string[],
          parsed: [] as Record<string, any>,
        }
      );
    }

    // If not an array type but value is an array
    if (isArray(value)) {
      return {
        valid: false,
        errors: [`\`${name}\` has an invalid ${this.type} value: ${value}`],
        parsed: this.scalar.fallback,
      };
    }

    const isValid = this.scalar.validate(value);

    if (!isValid) {
      return {
        valid: false,
        errors: [`\`${name}\` has an invalid ${this.type} value: ${value}`],
        parsed: this.scalar.fallback,
      };
    }

    /**
     * As parameters can come from URL params (getting serialized into string)
     * and from req body as json or form-data,
     * try to parse value casting to string first and then parsing it from string
     */
    try {
      const serialized = this.scalar.serialize(value);
      const parsed = this.scalar.parse(serialized);

      return {
        valid: true,
        errors: [],
        parsed,
      };
    } catch {
      return {
        valid: false,
        errors: [`\`${name}\` has an invalid ${this.type} value: ${value}`],
        parsed: this.scalar.fallback,
      };
    }
  }

  getOpenApiAttributeSchema(keyType: RestEndpointAttributeKeyType) {
    if (this.type === "model" && keyType === "output") {
      return {
        [this.name]: {
          $ref: `#/components/schemas/${this.foreignModel.openApiName}`,
        },
      };
    }

    let coreDefinition: Record<string, any> = {};

    if (this.type === "model" && keyType === "arg") {
      coreDefinition = {
        description: this.description,
        type: this.foreignModelPrimaryKey.scalar.openApiType,
        ...(this.foreignModelPrimaryKey.scalar.openApiFormat
          ? { format: this.foreignModelPrimaryKey.scalar.openApiFormat }
          : {}),
        example: this.example,
      };
    } else {
      coreDefinition = {
        description: this.description,
        type: this.scalar.openApiType,
        ...(this.scalar.openApiFormat
          ? { format: this.scalar.openApiFormat }
          : {}),
        ...(this.options ? { enum: map(this.options, "value") } : {}),
        example: this.example,
      };
    }

    if (this.isArray) {
      return {
        [this.name]: {
          type: "array",
          items: coreDefinition,
        },
      };
    }

    return {
      [this.name]: coreDefinition,
    };
  }
}
