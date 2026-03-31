import "./style.css";
import "./components/index.js";
import { Preloader } from "./components/preloader.js";
import { router } from "./router.js";
import { initSmoothScroll } from "./components/smooth-scroll.js";

// Global buttery smooth scroll (landonorris.com config)
initSmoothScroll();

// Init preloader first, then reveal the page
const preloader = new Preloader();
router.init(preloader);
