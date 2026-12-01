export interface BulkIssueUpdateResult<T> {
   succeeded: T[];
   failedIdentifiers: string[];
}

/** Update selected issues with bounded concurrency and preserve per-issue failures. */
export async function runBulkIssueUpdate<T>(
   identifiers: string[],
   update: (identifier: string) => Promise<T>,
   concurrency = 8
): Promise<BulkIssueUpdateResult<T>> {
   if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new RangeError('Bulk issue update concurrency must be a positive integer');
   }

   const uniqueIdentifiers = [...new Set(identifiers)];
   const outcomes: Array<{ status: 'succeeded'; value: T } | { status: 'failed' } | undefined> =
      new Array(uniqueIdentifiers.length);
   let nextIndex = 0;

   const worker = async () => {
      while (nextIndex < uniqueIdentifiers.length) {
         const index = nextIndex++;
         const identifier = uniqueIdentifiers[index];
         try {
            // oxlint-disable-next-line no-await-in-loop -- each worker runs its share sequentially to bound concurrency
            outcomes[index] = { status: 'succeeded', value: await update(identifier) };
         } catch {
            outcomes[index] = { status: 'failed' };
         }
      }
   };

   await Promise.all(
      Array.from({ length: Math.min(concurrency, uniqueIdentifiers.length) }, () => worker())
   );

   return {
      succeeded: outcomes.flatMap((outcome) =>
         outcome?.status === 'succeeded' ? [outcome.value] : []
      ),
      failedIdentifiers: outcomes.flatMap((outcome, index) =>
         outcome?.status === 'failed' ? [uniqueIdentifiers[index]] : []
      ),
   };
}
