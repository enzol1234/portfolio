import { gsap } from "../lib/index";

export function wrap_lines(el) {
  el.lines.forEach((line) => {
    const wrapper = document.createElement("div");
    wrapper.style.cssText = `
      overflow: hidden;
      line-height: 100%;
      transform: translateZ(0);
      backface-visibility: hidden;
      margin-bottom: 0.1rem;
    `;
    line.parentNode.insertBefore(wrapper, line);
    wrapper.appendChild(line);
  });

  gsap.set(el.lines, {
    y: "100%",

    force3D: true,
    willChange: "transform",
  });
}

export function wrap_chars(el) {
  el.chars.forEach((char) => {
    const wrapper = document.createElement("span");
    wrapper.style.cssText = `
      display: inline-block;
      line-height: 1;
      padding: 0.15em 0.03em;
      margin: -0.15em -0.03em;
      vertical-align: top;
      clip-path: inset(-0.15em -0.03em);
    `;
    wrapper.classList.add("char-wrapper");
    char.parentNode.insertBefore(wrapper, char);
    wrapper.appendChild(char);
  });

  gsap.set(el.chars, {
    y: "100%",
    force3D: true,
    rotateX: 60,
  });
}

export default { wrap_lines, wrap_chars };
