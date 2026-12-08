import {safeEqual} from '@/lib/auth';
import {runNotifications} from '@/lib/notify';

// The scheduler's door. It sits outside the sign-in screen (a scheduler has
// no cookie) and answers only to CRON_SECRET, sent as a bearer token; Vercel
// Cron sends that header by itself when the variable is set.
//
//   GET /api/cron/notify          send what is due; answers with counts only
//   GET /api/cron/notify?dry=1    list what would be sent, and send nothing

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({error: 'CRON_SECRET is not set'}, {status: 503});
  }
  if (!safeEqual(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return Response.json({error: 'Not allowed'}, {status: 401});
  }
  const url = new URL(request.url);
  const isDryRun = url.searchParams.has('dry');
  // Off a production deployment, `at` rehearses another moment of the day.
  const at = process.env.NODE_ENV === 'production' ? null : url.searchParams.get('at');
  const run = await runNotifications({isDryRun, now: at ? new Date(at) : undefined});
  // Scheduler logs can be public. Titles only leave in a dry run, which a
  // person asks for; a real run reports numbers.
  return Response.json(
    isDryRun
      ? run
      : {status: run.status, due: run.due.length, delivered: run.delivered, failed: run.failed},
  );
}

export const POST = GET;
