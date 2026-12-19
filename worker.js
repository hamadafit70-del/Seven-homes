// Worker main: re-export only the default fetch handler from the built SSR bundle.
import server from "./dist/server/server.js";
export default server;
