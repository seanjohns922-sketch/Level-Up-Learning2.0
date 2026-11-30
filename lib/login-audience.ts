/** The three kinds of login. "teacher" covers every educator, including school leaders. */
export type LoginAudience = "student" | "teacher" | "parent";

/** Reads ?as= (website and email links) or ?recovery= (password reset links). Null when absent or unknown. */
export function parseLoginAudience(value: string | string[] | undefined): LoginAudience | null {
  switch (value) {
    case "student":
    case "parent":
    case "teacher":
      return value;
    case "educator":
      return "teacher";
    default:
      return null;
  }
}
