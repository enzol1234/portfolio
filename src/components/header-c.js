class Header extends HTMLElement {
  constructor() {
    super();
    this._rendered = false;
  }

  connectedCallback() {
    if (!this._rendered) {
      this.render();
      this._rendered = true;
    }
  }

  disconnectedCallback() {
    this._rendered = false;
  }

  render() {
    this.innerHTML = "";
  }
}

customElements.define("header-c", Header);
