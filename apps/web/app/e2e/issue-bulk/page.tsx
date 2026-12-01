import { notFound } from 'next/navigation';
import { IssueBulkE2EHarness } from './issue-bulk-e2e-harness';

export default function IssueBulkE2EPage() {
   if (process.env.NODE_ENV === 'production' || process.env.CIRCLE_E2E_HARNESS !== '1') {
      notFound();
   }

   return <IssueBulkE2EHarness />;
}
