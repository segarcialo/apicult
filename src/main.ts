/**
 * Global exports for the `persimon` package
 *
 * import { whatever } from 'persimon'
 */

// classes/Persimon
export type { Persimon } from "./classes/Persimon";
export type { PersimonOptions, PersimonContext } from "./classes/Persimon";

// classes/Model
export type {
  IModel as PersimonModel,
  IModelBlueprints as PersimonBlueprints,
} from "./classes/Model";
