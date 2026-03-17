import "./style.css";
import "./components/index.js";
import { Preloader } from "./components/preloader.js";
import { router } from "./router.js";

// Init preloader first, then reveal the page
const preloader = new Preloader();
router.init(preloader);
