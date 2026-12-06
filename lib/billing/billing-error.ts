/** An error whose message is safe to show the parent, with the HTTP status to send. */
export class BillingError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "BillingError";
  }
}

export function billingErrorResponseBody(error: unknown) {
  if (error instanceof BillingError) return { status: error.status, body: { error: error.message } };
  return { status: 500, body: { error: "Billing is unavailable right now. Please try again shortly." } };
}
