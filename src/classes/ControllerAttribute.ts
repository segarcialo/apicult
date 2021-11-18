import { find } from "lodash";
import type { PersimonController } from "./Controller";
import type { PersimonScalar } from "./Scalar";

/**
 * Input or output for a single PersimonController
 */
export interface PersimonControllerAttributeParams {
  /**
   * Custom name for the controller input or output.
   */
  name?: string;

  /**
   * Optional description of the field
   */
  description?: string;

  /**
   * Is it required to call the controller or to return it inside the success response?
   */
  required?: boolean;

  /**
   * Value type. Options are:
   *
   * * `string`
   * * `integer`
   * * `float`
   * * `boolean`
   * * `datetime`: `Date` instance serialized into [ISOString format](https://developer.mozilla.org/es/docs/Web/JavaScript/Reference/Global_Objects/Date/toISOString)
   * * `json`: plain JSON object serialized into string
   */
  type: "string" | "integer" | "float" | "boolean" | "datetime" | "json";

  /**
   * PersimonController instance attribute belongs to
   */
  _controller?: PersimonController;
}

/**
 * Input or output for a single PersimonController
 *
 * @export
 * @class PersimonControllerAttribute
 */
export class PersimonControllerAttribute {
  name: string;
  description: string;
  required: boolean;
  type: string;
  scalar: PersimonScalar;
  _controller: PersimonController;

  constructor(params: PersimonControllerAttributeParams) {
    this.name = params.name;
    this.description = params.description || params.name;
    this.required = Boolean(params.required);
    this.type = params.type;
    this._controller = params._controller;
  }

  hydrate(scalars: PersimonScalar[]) {
    this.scalar = find(scalars, (s) => s.persimonType === this.type);
  }
}
