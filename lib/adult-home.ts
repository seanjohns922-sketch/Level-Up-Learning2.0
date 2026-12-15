// Where a signed-in adult belongs when they open RELIQ without a destination (the front page).
// Parents sign up with role "parent" in their sign-up details (app/login); everyone else is staff.
// Routing only: every parent and teacher screen still checks the role on the server.
export function adultHomeFor(user: { user_metadata?: Record<string, unknown> | null }) {
  return user.user_metadata?.role === "parent" ? "/parent" : "/teacher/dashboard";
}
