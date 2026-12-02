/*
 * <iguana-photo-editor src="photo.jpg"> - web port of the IguanaPhotoEditor applet.
 * Needs iguana-operations.js loaded first. Size the element with normal CSS.
 */
(function () {
  'use strict';

  const O = globalThis.IguanaOperations;
  const MAX_SIZE = 2000;    // largest accepted width / height, as in the applet
  const MAX_UNDO = 30;      // each level holds a full copy of the image
  const PREVIEW_SIZE = 200;

  const CSS = `
    :host { display: flex; flex-direction: column; height: 640px; min-height: 240px; box-sizing: border-box;
      position: relative; border: 1px solid var(--line); overflow: hidden;
      font: 14px/1.4 system-ui, sans-serif; color: var(--text); background: var(--panel);
      color-scheme: light dark; accent-color: var(--accent);
      --panel: light-dark(#f4f5f2, #23262a); --stage: light-dark(#d9dcd5, #16181b);
      --text: light-dark(#1d2420, #e6e9e6); --line: light-dark(#b9beb4, #3c4147);
      --accent: light-dark(#3f7d2c, #7fbf68); --on-accent: light-dark(#fff, #10160d); }
    :host(:focus) { outline: none; }
    :host(:focus-visible) { outline: 2px solid var(--accent); }
    :host([hidden]) { display: none; }
    button, input, select { font: inherit; color: inherit; }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    .bar { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--line); }
    .menu { position: relative; }
    .bar button { border: 0; background: none; padding: 6px 12px; cursor: pointer; text-align: left; }
    .bar button:hover, .menu.open > button { background: var(--accent); color: var(--on-accent); }
    .items { display: none; position: absolute; z-index: 2; top: 100%; left: 0; min-width: 210px;
      max-height: 70vh; overflow: auto; padding: 4px 0; background: var(--panel);
      border: 1px solid var(--line); box-shadow: 0 4px 12px rgb(0 0 0 / .25); }
    .menu.open .items { display: block; }
    .items button { display: flex; justify-content: space-between; gap: 24px; width: 100%; }
    .items .key, .items .group { opacity: .7; }
    .items .group { padding: 6px 12px 2px; }
    .items .sub { padding-left: 26px; }
    .stage { flex: 1; min-height: 0; overflow: auto; display: grid; padding: 8px; background: var(--stage); }
    .holder { position: relative; margin: auto; line-height: 0; }
    canvas { touch-action: none; }
    .holder canvas { cursor: crosshair; }
    .clip { position: absolute; border: 1px solid red; box-sizing: border-box; pointer-events: none; }
    .empty { margin: auto; padding: 24px; text-align: center; }
    .busy { position: absolute; inset: 0; z-index: 3; cursor: wait; }
    [hidden] { display: none !important; }
    @media (pointer: coarse) { .holder canvas { max-width: 100%; height: auto; } }
    dialog { border: 1px solid var(--line); background: var(--panel); color: var(--text); padding: 16px;
      min-width: 260px; max-width: 90vw; box-sizing: border-box; }
    dialog::backdrop { background: rgb(0 0 0 / .35); }
    dialog h2 { margin: 0 0 12px; font-size: 16px; }
    dialog p { margin: 0 0 12px; white-space: pre-line; }
    dialog canvas { display: block; margin: 0 auto 12px; }
    label { display: block; margin-bottom: 10px; }
    label span { display: flex; justify-content: space-between; }
    label input, label select { width: 100%; box-sizing: border-box; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
    .actions button { padding: 5px 16px; border: 1px solid var(--line); background: none; cursor: pointer; }
    .actions .ok { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
  `;

  const HTML = `
    <div class="bar" part="bar"></div>
    <div class="stage">
      <p class="empty" hidden></p>
      <div class="holder" hidden><canvas></canvas><div class="clip" hidden></div></div>
    </div>
    <div class="busy" hidden></div>
    <input type="file" accept="image/*" hidden>
    <dialog></dialog>
  `;

  const ERRORS = {
    save: 'Could not save image',
    load: 'Could not load image',
    size: 'Image file is too big or incompatible'
  };

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function draw(canvas, img) {
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  }

  /** Form field descriptions used by the dialogs. */
  const slider = (name, label, min, max, value, unit = '') => ({ type: 'range', name, label, min, max, value, unit });
  const integer = (name, label, min, max, value) => ({ type: 'number', name, label, min, max, value, step: 1 });
  const decimal = (name, label, value) => ({ type: 'number', name, label, value, step: 'any' });
  const choice = (name, label, options, value) => ({ type: 'select', name, label, options, value });

  class IguanaPhotoEditor extends HTMLElement {
    static observedAttributes = ['src'];

    #image = null;      // current image
    #undo = [];
    #clip = null;       // crop selection, in image pixels
    #loadId = 0;

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.append(el('style', { textContent: CSS }));
      const template = el('template', { innerHTML: HTML });
      root.append(template.content);
      const $ = s => root.querySelector(s);
      this.$ = {
        bar: $('.bar'), stage: $('.stage'), empty: $('.empty'), holder: $('.holder'),
        canvas: $('.holder canvas'), clip: $('.clip'), busy: $('.busy'),
        file: $('input[type=file]'), dialog: $('dialog')
      };
      this.#buildMenus();
      this.#bindSelection();
      this.$.file.addEventListener('change', () => {
        const file = this.$.file.files[0];
        this.$.file.value = '';
        if (file) this.#loadFile(file);
      });
      this.addEventListener('keydown', e => this.#shortcut(e));
    }

    connectedCallback() {
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      if (!this.#image && !this.hasAttribute('src')) this.#showEmpty('Use Options > Load Image to open a picture.');
    }

    attributeChangedCallback(name, old, src) {
      if (src) this.#loadUrl(src);
    }

    // --- Menus ----------------------------------------------------------------

    #buildMenus() {
      const menus = [
        ['Options', [
          ['Load Image', () => this.$.file.click(), 'Ctrl+L'],
          ['Save Image', () => this.#save(), 'Ctrl+S']]],
        ['Edit', [
          ['Undo', () => this.#popUndo(), 'Ctrl+Z'],
          ['Crop', () => this.#crop(), 'Ctrl+Y']]],
        ['Transform', [
          'Resize',
          ['By Percent', () => this.#resizePercent()],
          ['By Values', () => this.#resizeValues()],
          'Rotate',
          ['By Fixed Angle', () => this.#rotateFixed()],
          ['By Any Angle', () => this.#rotateAny()],
          null,
          ['Flip', () => this.#flip()],
          ['Inverse', () => this.#inverse()],
          ['Shear', () => this.#shear()],
          ['Linear Transform', () => this.#linear()]]],
        ['Filters', [
          ['Edge Detection', () => this.#choose('Edge Detection', 'Choose operator',
            { Sobel: i => O.edgeDetection(i, 'sobel'), Laplace: i => O.edgeDetection(i, 'laplace'),
              Kirsch: i => O.edgeDetection(i, 'kirsch'), Prewitt: i => O.edgeDetection(i, 'prewitt') }, 'Laplace')],
          ['Posterize', () => this.#choose('Posterize', 'Choose algorithm', { Posterize: O.posterize })],
          ['Blur', () => this.#choose('Blur', 'Choose algorithm', { 'Standard Blur': O.blur })],
          ['Sharpen', () => this.#choose('Sharpen', 'Choose algorithm', { Sharpen: O.sharpen })],
          ['Oil Painting', () => this.#oilPainting()]]],
        ['Color Correction', [
          ['Adjust Colors', () => this.#adjustColors()],
          ['Contrast & Brightness', () => this.#contrastBrightness()],
          'Invert Colors',
          ['Negative', () => this.#choose('Invert Colors', 'Choose algorithm', { 'Invert Colors': O.invert })],
          ['Invert a Specific Color', () => this.#choose('Invert a Specific Color', 'Choose color to invert',
            { Red: i => O.invertChannel(i, 0), Green: i => O.invertChannel(i, 1), Blue: i => O.invertChannel(i, 2) })],
          null,
          ['Convert to Grayscale', () => this.#choose('Convert to Grayscale', 'Choose algorithm',
            { 'Standard Grayscale': O.grayscale, 'Darker Grayscale': O.grayscaleDarker })],
          ['Sepia', () => this.#sepia()],
          ['Anaglyph', () => this.#anaglyph()]]],
        ['Help', [
          ['Index', () => this.#message('To be implemented', 'Missing implementation')],
          ['About', () => this.#message('To be implemented', 'Missing implementation')]]]
      ];
      // Commands that make sense without an image.
      const always = ['Load Image', 'Index', 'About'];

      for (const [title, entries] of menus) {
        const items = el('div', { className: 'items' });
        let sub = false;
        for (const entry of entries) {
          if (entry === null) { sub = false; continue; }
          if (typeof entry === 'string') {
            sub = true;
            items.append(el('div', { className: 'group', textContent: entry }));
            continue;
          }
          const [name, run, key] = entry;
          const button = el('button', { type: 'button', className: sub ? 'sub' : '' }, el('span', { textContent: name }));
          if (key) button.append(el('span', { className: 'key', textContent: key }));
          button.addEventListener('click', () => {
            this.#closeMenus();
            this.focus({ preventScroll: true });
            if (this.#image || always.includes(name)) run();
            else this.#message(`Load an image first!`);
          });
          items.append(button);
        }
        const button = el('button', { type: 'button', textContent: title });
        button.setAttribute('aria-expanded', 'false');
        const menu = el('div', { className: 'menu' }, button, items);
        button.addEventListener('click', () => {
          const open = menu.classList.contains('open');
          this.#closeMenus();
          if (!open) this.#openMenu(menu);
        });
        menu.addEventListener('pointerenter', e => {
          if (e.pointerType === 'mouse' && this.$.bar.querySelector('.open') && !menu.classList.contains('open')) {
            this.#closeMenus();
            this.#openMenu(menu);
          }
        });
        this.$.bar.append(menu);
      }

      this.$.bar.addEventListener('keydown', e => this.#menuKeys(e));
      this.$.bar.addEventListener('focusout', e => {
        if (!this.$.bar.contains(e.relatedTarget)) this.#closeMenus();
      });
      this.$.stage.addEventListener('pointerdown', () => this.#closeMenus());
    }

    #openMenu(menu) {
      menu.classList.add('open');
      menu.firstChild.setAttribute('aria-expanded', 'true');
      // Keep the list inside the editor when the menu sits near the right edge.
      const items = menu.lastChild;
      items.style.left = '0';
      const over = items.getBoundingClientRect().right - this.getBoundingClientRect().right;
      if (over > 0) items.style.left = -over + 'px';
    }

    #closeMenus() {
      for (const menu of this.$.bar.querySelectorAll('.open')) {
        menu.classList.remove('open');
        menu.firstChild.setAttribute('aria-expanded', 'false');
      }
    }

    #menuKeys(e) {
      const menu = e.target.closest('.menu');
      const open = this.$.bar.querySelector('.open');
      if (!menu) return;
      const move = (list, from, step) => list[(from + step + list.length) % list.length];
      if (e.key === 'Escape' && open) {
        this.#closeMenus();
        menu.firstChild.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const menus = [...this.$.bar.children];
        const next = move(menus, menus.indexOf(menu), e.key === 'ArrowRight' ? 1 : -1);
        this.#closeMenus();
        if (open) this.#openMenu(next);
        next.firstChild.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!open) this.#openMenu(menu);
        const buttons = [...menu.lastChild.querySelectorAll('button')];
        const at = buttons.indexOf(e.target);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        (at < 0 ? buttons.at(step > 0 ? 0 : -1) : move(buttons, at, step)).focus();
      } else return;
      e.preventDefault();
    }

    #shortcut(e) {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || this.$.dialog.open || !this.$.busy.hidden) return;
      const key = e.key.toLowerCase();
      if (key === 'l') this.$.file.click();
      else if (!this.#image) return;
      else if (key === 's') this.#save();
      else if (key === 'z') this.#popUndo();
      else if (key === 'y') this.#crop();
      else return;
      e.preventDefault();
    }

    // --- Loading and saving ---------------------------------------------------

    async #loadUrl(url) {
      const id = ++this.#loadId;
      const img = new Image();
      img.crossOrigin = 'anonymous'; // needed to read the pixels of images from other sites
      img.src = url;
      let error = null, pixels = null;
      try {
        await img.decode();
        pixels = this.#toPixels(img);
        if (!pixels) error = ERRORS.size;
      } catch {
        error = ERRORS.load;
      }
      if (id !== this.#loadId) return; // a newer load replaced this one
      if (pixels) this.#setFirst(pixels);
      else if (this.#image) this.#message(error);
      else this.#showEmpty(error + '. Use Options > Load Image to open a picture.');
    }

    async #loadFile(file) {
      const id = ++this.#loadId;
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        if (id !== this.#loadId) return;
        const pixels = this.#toPixels(img);
        if (pixels) this.#setFirst(pixels);
        else this.#message(ERRORS.size);
      } catch {
        this.#message(ERRORS.load);
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    /** Pixels of a loaded <img> on black, or null if the size is not accepted. */
    #toPixels(img) {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (w < 1 || h < 1 || w > MAX_SIZE || h > MAX_SIZE) return null;
      const g = el('canvas', { width: w, height: h }).getContext('2d', { willReadFrequently: true });
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, w, h);
    }

    async #save() {
      const values = await this.#form('Save Image', [
        { type: 'text', name: 'name', label: 'File name (.png or .jpg)', value: 'image.jpg' }]);
      if (!values) return;
      let name = values.name.trim();
      const png = /\.png$/i.test(name);
      if (!png && !/\.jpe?g$/i.test(name)) name += '.jpg';
      this.$.canvas.toBlob(blob => {
        if (!blob) return this.#message(ERRORS.save);
        const url = URL.createObjectURL(blob);
        el('a', { href: url, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }, png ? 'image/png' : 'image/jpeg', 0.92);
    }

    // --- Image state ----------------------------------------------------------

    #showEmpty(text) {
      this.$.empty.textContent = text;
      this.$.empty.hidden = false;
    }

    #show(img) {
      this.#image = img;
      this.#setClip(null);
      draw(this.$.canvas, img);
      this.$.empty.hidden = true;
      this.$.holder.hidden = false;
    }

    /** A newly loaded picture starts its own undo history. */
    #setFirst(img) {
      this.#undo = [];
      this.#show(img);
    }

    #update(img) {
      this.#undo.push(this.#image);
      if (this.#undo.length > MAX_UNDO) this.#undo.shift();
      this.#show(img);
    }

    /** Runs an operation on the current image, letting the wait cursor appear first. */
    #apply(operation) {
      this.$.busy.hidden = false;
      setTimeout(() => {
        try {
          this.#update(operation(this.#image));
        } catch (e) {
          this.#message(e.message);
        } finally {
          this.$.busy.hidden = true;
        }
      }, 30);
    }

    #popUndo() {
      if (this.#undo.length) this.#show(this.#undo.pop());
      else this.#message('There are no undo levels available');
    }

    // --- Crop selection -------------------------------------------------------

    #bindSelection() {
      const canvas = this.$.canvas;
      let start = null;
      const point = e => {
        const r = canvas.getBoundingClientRect();
        const at = (v, size, pixels) => Math.max(0, Math.min(pixels, Math.round(v * pixels / size)));
        return { x: at(e.clientX - r.left, r.width, canvas.width), y: at(e.clientY - r.top, r.height, canvas.height) };
      };
      canvas.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        start = point(e);
        this.#setClip(null);
      });
      canvas.addEventListener('pointermove', e => {
        if (!start) return;
        const end = point(e);
        this.#setClip({
          x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
          w: Math.abs(start.x - end.x), h: Math.abs(start.y - end.y)
        });
      });
      const stop = () => { start = null; };
      canvas.addEventListener('pointerup', stop);
      canvas.addEventListener('pointercancel', stop);
    }

    #setClip(clip) {
      this.#clip = clip;
      const box = this.$.clip;
      box.hidden = !clip;
      if (!clip) return;
      const { width, height } = this.#image;
      Object.assign(box.style, {
        left: 100 * clip.x / width + '%', top: 100 * clip.y / height + '%',
        width: 100 * clip.w / width + '%', height: 100 * clip.h / height + '%'
      });
    }

    #crop() {
      const c = this.#clip;
      if (c && c.w > 0 && c.h > 0) this.#update(O.crop(this.#image, c.x, c.y, c.w, c.h));
      else {
        this.#setClip(null);
        this.#message('Select an area first!');
      }
    }

    // --- Dialogs --------------------------------------------------------------

    /** Shows a dialog; resolves to true for Ok and false for Cancel / Escape. */
    #openDialog(form) {
      const dialog = this.$.dialog;
      if (dialog.open) return Promise.resolve(false); // e.g. a late load error while another dialog is up
      dialog.replaceChildren(form);
      dialog.returnValue = '';
      dialog.showModal();
      return new Promise(resolve => {
        dialog.addEventListener('close', () => {
          dialog.replaceChildren();
          this.focus({ preventScroll: true });
          resolve(dialog.returnValue === 'ok');
        }, { once: true });
      });
    }

    #actions(cancel) {
      const actions = el('div', { className: 'actions' }, el('button', { className: 'ok', value: 'ok', textContent: 'Ok' }));
      if (cancel) {
        const button = el('button', { type: 'button', textContent: 'Cancel' });
        button.addEventListener('click', () => this.$.dialog.close());
        actions.append(button);
      }
      return actions;
    }

    #message(text, title = 'Oops!') {
      return this.#openDialog(el('form', { method: 'dialog' },
        el('h2', { textContent: title }), el('p', { textContent: text }), this.#actions(false)));
    }

    /**
     * Asks for values; resolves to { name: value } or null when cancelled.
     * preview(image, values) is shown on the middle part of the picture as values change.
     */
    async #form(title, fields, { preview, text } = {}) {
      const form = el('form', { method: 'dialog' }, el('h2', { textContent: title }));
      const inputs = {};
      const read = () => Object.fromEntries(fields.map(f =>
        [f.name, f.type === 'range' || f.type === 'number' ? inputs[f.name].valueAsNumber : inputs[f.name].value]));

      let canvas, sample;
      if (preview) {
        sample = this.#centerClip();
        canvas = el('canvas');
        canvas.style.width = sample.width + 'px';
        canvas.style.height = sample.height + 'px';
        form.append(canvas);
      }
      if (text) form.append(el('p', { textContent: text }));

      const refresh = () => {
        for (const f of fields) {
          if (f.type === 'range') inputs[f.name].output.textContent = inputs[f.name].value + f.unit;
        }
        if (!preview) return;
        let result = sample;
        if (form.checkValidity()) {
          try { result = preview(sample, read()); } catch { /* sample too small for this effect */ }
        }
        draw(canvas, result);
      };

      for (const f of fields) {
        let input;
        if (f.type === 'select') {
          input = el('select', {}, ...f.options.map(o => el('option', { value: o, textContent: o })));
        } else {
          input = el('input', { type: f.type, required: true });
          for (const a of ['min', 'max', 'step']) if (f[a] !== undefined) input[a] = f[a];
        }
        input.name = f.name;
        if (f.value !== undefined) input.value = f.value;
        const caption = el('span', {}, f.label);
        if (f.type === 'range') {
          input.output = el('output');
          caption.append(input.output);
        }
        inputs[f.name] = input;
        input.addEventListener('input', refresh);
        form.append(el('label', {}, caption, input));
      }
      form.append(this.#actions(true));
      refresh();
      return await this.#openDialog(form) ? read() : null;
    }

    #centerClip() {
      const { width, height } = this.#image;
      const size = n => Math.max(1, n >= 2 * PREVIEW_SIZE ? PREVIEW_SIZE : Math.floor(n / 2));
      return O.crop(this.#image, Math.floor(width / 4), Math.floor(height / 4), size(width), size(height));
    }

    /** A dialog that picks one of several operations: { label: operation }. */
    async #choose(title, label, operations, value) {
      const v = await this.#form(title, [choice('pick', label, Object.keys(operations), value)]);
      if (v) this.#apply(operations[v.pick]);
    }

    /** A dialog with live preview whose Ok applies the same operation to the whole image. */
    async #adjust(title, fields, operation, text) {
      const v = await this.#form(title, fields, { preview: operation, text });
      if (!v) return;
      const unchanged = fields.length && fields.every(f => f.type === 'range' && v[f.name] === f.value);
      if (!unchanged) this.#apply(img => operation(img, v));
    }

    #checkSize({ width, height }) {
      const ok = width > 0 && height > 0 && width <= MAX_SIZE && height <= MAX_SIZE;
      if (!ok) this.#message('Image size out of bounds');
      return ok;
    }

    // --- Commands -------------------------------------------------------------

    async #resizePercent() {
      const v = await this.#form('Resize Image', [slider('p', 'Percent of image', 1, 200, 100, '%')]);
      if (!v || v.p === 100) return;
      const width = Math.floor(v.p * this.#image.width / 100);
      const height = Math.floor(v.p * this.#image.height / 100);
      if (this.#checkSize({ width, height })) this.#apply(img => O.resize(img, width, height));
    }

    async #resizeValues() {
      const { width, height } = this.#image;
      const v = await this.#form('Resize Image', [
        integer('w', 'Width', 1, MAX_SIZE, width), integer('h', 'Height', 1, MAX_SIZE, height)]);
      if (v && (v.w !== width || v.h !== height)) this.#apply(img => O.resize(img, v.w, v.h));
    }

    #rotateFixed() {
      return this.#choose('Image Rotate', 'Choose rotation angle',
        { '-90 Degrees': O.rotate90Left, '+90 Degrees': O.rotate90Right, '+/-180 Degrees': O.rotate180 }, '+90 Degrees');
    }

    #rotateAny() {
      return this.#adjust('Rotate', [slider('a', 'Rotation Angle', -180, 180, 0, '°')],
        (img, v) => O.rotate(img, v.a));
    }

    #flip() {
      return this.#choose('Image Flip', 'Choose flip type',
        { Horizontal: O.flipHorizontal, Vertical: O.flipVertical });
    }

    #inverse() {
      return this.#adjust('Inverse Image', [integer('k', 'Radius', 1, 999, 100)],
        (img, v) => O.inversion(img, v.k));
    }

    async #shear() {
      const v = await this.#form('Shear',
        [slider('x', 'X Factor', 0, 10, 0), slider('y', 'Y Factor', 0, 10, 0)],
        { preview: (img, v) => O.shear(img, v.x, v.y) });
      if (!v || (v.x === 0 && v.y === 0)) return;
      if (this.#checkSize(O.shearSize(this.#image, v.x, v.y))) this.#apply(img => O.shear(img, v.x, v.y));
    }

    async #linear() {
      const center = 'Center of the image';
      const v = await this.#form('Linear Transform', [
        choice('origin', 'Select origin', ['Upper left corner', center]),
        decimal('a1', 'a1', 1), decimal('b1', 'b1', 0), decimal('c1', 'c1', 0),
        decimal('a2', 'a2', 0), decimal('b2', 'b2', 1), decimal('c2', 'c2', 0)]);
      if (v) this.#apply(img => O.linearTransform(img, [v.a1, v.b1, v.c1, v.a2, v.b2, v.c2], v.origin === center));
    }

    #oilPainting() {
      return this.#adjust('Oil Painting', [integer('n', 'Brush Size', 1, 11, 3)],
        (img, v) => O.oilPainting(img, v.n));
    }

    #adjustColors() {
      return this.#adjust('Adjust Colors',
        [slider('r', 'Red', -255, 255, 0), slider('g', 'Green', -255, 255, 0), slider('b', 'Blue', -255, 255, 0)],
        (img, v) => O.adjustColors(img, v.r, v.g, v.b));
    }

    #contrastBrightness() {
      return this.#adjust('Contrast & Brightness',
        [slider('c', 'Contrast', 1, 100, 10), slider('b', 'Brightness', -510, 510, 0)],
        (img, v) => O.contrastBrightness(img, v.c / 10, v.b / 2));
    }

    #sepia() {
      return this.#adjust('Sepia', [], img => O.sepia(img, 30), 'Default sepia filter');
    }

    #anaglyph() {
      return this.#adjust('Anaglyph', [],
        img => O.resize(O.anaglyph(img), img.width, img.height), 'Anaglyph image creator');
    }
  }

  customElements.define('iguana-photo-editor', IguanaPhotoEditor);
})();
