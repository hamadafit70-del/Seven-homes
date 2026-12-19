// Cloudflare Worker entry: hands every request to the TanStack Start SSR handler.
import handler from "@tanstack/react-start/server-entry";

export default {
  fetch(request: Request) {
    return handler.fetch(request);
  },
};
