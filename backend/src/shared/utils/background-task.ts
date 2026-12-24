export const runInBackground = (
  label: string,
  task: () => Promise<unknown>,
) => {
  setImmediate(() => {
    task().catch((error: unknown) => {
      console.error(`Background task "${label}" failed:`, error);
    });
  });
};
