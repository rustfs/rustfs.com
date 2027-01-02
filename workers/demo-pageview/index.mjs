import script from "./visit.js.txt";
import style from "./visit.css.txt";
import { handle } from "./worker.mjs";

export default {
  fetch(request) {
    return handle(request, fetch, { script, style });
  },
};
