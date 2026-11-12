/** The message of an error and every error in its `cause` chain, since Drizzle wraps D1's. */
export async function rejectionText(promise: PromiseLike<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const messages: string[] = [];
    for (let current: unknown = error; current instanceof Error; current = current.cause) {
      messages.push(current.message);
    }
    return messages.join("\n");
  }
  throw new Error("Expected the promise to reject.");
}
