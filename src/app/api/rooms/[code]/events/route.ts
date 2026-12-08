import { NextRequest } from "next/server";
import {
  getOrCreateRoom,
  registerGuestHeartbeat,
  subscribeRoomEvents,
} from "@/lib/server-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalized = code.trim().toUpperCase();
  const { searchParams } = new URL(request.url);
  const guestId = searchParams.get("guestId");

  const initial = guestId
    ? registerGuestHeartbeat(normalized, guestId)
    : getOrCreateRoom(normalized);

  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      if (initial) {
        sendEvent("room", initial);
      } else {
        sendEvent("missing", { code: normalized });
      }

      unsubscribe = subscribeRoomEvents(normalized, (snapshot) => {
        sendEvent("room", snapshot);
      });

      heartbeatTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
        }
      }, 15_000);
    },
    cancel() {
      unsubscribe?.();
      if (heartbeatTimer) clearInterval(heartbeatTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
