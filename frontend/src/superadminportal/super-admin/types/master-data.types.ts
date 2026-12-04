export type MasterCategoryCode =
  | "SCHOOL_TYPE"
  | "EDUCATION_BOARD"
  | "ORGANIZATION_TYPE";
export interface MasterValue {
  id: string;
  code: string;
  name: string;
  sort_order: number;
}
export interface MasterCategory {
  id: string;
  code: string;
  name: string;
  values: MasterValue[];
}