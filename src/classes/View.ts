import { Model, ModelParams } from "@/classes/Model";
import { ModelAttributeParams } from "@/classes/ModelAttribute";
import { PolicyNamesList } from "@/classes/Policy";

export type ViewAttributeParams = Exclude<
  ModelAttributeParams,
  "model" | "model[]"
>;

// export interface ViewParams<T> extends ModelParams<T> {
//   sql: string;
//   attributes: Record<string, ViewAttributeParams>;
// }

type FilteredModelParams<T> = Omit<
  ModelParams<T>,
  | "deleteMode"
  | "tableName"
  | "beforeCreate"
  | "afterCreate"
  | "beforeUpdate"
  | "afterUpdate"
  | "beforeDelete"
  | "afterDelete"
>;

export interface ViewParams<T> extends FilteredModelParams<T> {
  sql: string;
  attributes: Record<string, ViewAttributeParams>;
  policies: PolicyNamesList;
  viewName?: string;
  viewDependencies?: string[];
}

export class View<T> extends Model<T> {
  constructor(params: ViewParams<T>) {
    super(
      {
        ...params,
        tableName: params.viewName,
      },
      params
    );
  }
}
