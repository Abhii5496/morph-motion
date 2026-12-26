var clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
var between = (value, start2, end) => end === start2 ? value >= end ? 1 : 0 : clamp((value - start2) / (end - start2));
var mix = (from, to, amount) => from + (to - from) * amount;
var smooth = (value) => value * value * (3 - 2 * value);
var smoother = (value) => value * value * value * (value * (value * 6 - 15) + 10);
var wrap = (value, size) => (value % size + size) % size;
function staggered(phase, lag) {
  const shift = (amount) => smooth(clamp((amount - lag) / Math.max(1e-4, 1 - lag)));
  return phase < 0 ? shift(1 + phase) - 1 : shift(phase);
}
function feel(duration, bounce = 0) {
  const root = 2 * Math.PI / (1.2 * duration);
  return { stiffness: root * root, damping: 2 * (1 - bounce) * root };
}
var RESPECT = "morph-respect-motion";
var calmListeners = new Set();
var calmQuery = () => typeof window === "undefined" ? null : window.matchMedia("(prefers-reduced-motion: reduce)");
var isCalm = () => typeof document !== "undefined" && document.documentElement.classList.contains(RESPECT) && (calmQuery()?.matches ?? false);
function respectReducedMotion(on = true) {
  if (typeof document === "undefined") return;
  const { classList } = document.documentElement;
  if (classList.contains(RESPECT) === on) return;
  classList.toggle(RESPECT, on);
  Array.from(calmListeners).forEach((change) => change());
}
function onCalmChange(change) {
  const query = calmQuery();
  const listener = () => change();
  calmListeners.add(listener);
  query?.addEventListener("change", listener);
  return () => {
    calmListeners.delete(listener);
    query?.removeEventListener("change", listener);
  };
}
var ticks = new Set();
var frame = 0;
var last = 0;
function loop(now) {
  const seconds = Math.min(0.05, Math.max(1e-3, (now - last) / 1e3));
  last = now;
  ticks.forEach((tick) => tick(seconds));
  frame = ticks.size ? requestAnimationFrame(loop) : 0;
}
function onTick(tick) {
  ticks.add(tick);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  return () => {
    ticks.delete(tick);
  };
}
function spring(initial, change, settings = { stiffness: 250, damping: 32 }, rest) {
  let value = initial;
  let goal = initial;
  let speed = 0;
  let current = settings;
  let running = null;
  const stop = () => {
    running?.();
    running = null;
  };
  const tick = (seconds) => {
    const steps = Math.ceil(seconds / 4e-3);
    const slice = seconds / steps;
    for (let step = 0; step < steps; step++) {
      speed += ((goal - value) * current.stiffness - speed * current.damping) * slice;
      value += speed * slice;
    }
    const settled = Math.abs(goal - value) < 4e-4 && Math.abs(speed) < 4e-3;
    if (settled) {
      value = goal;
      speed = 0;
      stop();
    }
    change(value);
    if (settled) rest?.();
  };
  return {
    get: () => value,
    target: () => goal,
    set: (to, velocity, next) => {
      goal = to;
      if (next) current = next;
      if (velocity !== void 0) speed = velocity;
      if (isCalm()) {
        stop();
        value = to;
        speed = 0;
        change(value);
        rest?.();
        return;
      }
      if (!running) running = onTick(tick);
    },
    jump: (to) => {
      stop();
      value = to;
      goal = to;
      speed = 0;
      change(value);
    },
    stop
  };
}
function boxWithin(element, ancestor = null) {
  let left = 0;
  let top = 0;
  let node = element;
  while (node && node !== ancestor) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent;
  }
  return {
    left,
    top,
    width: element.offsetWidth,
    height: element.offsetHeight
  };
}
function watchLayout(measure, update) {
  const both = () => {
    measure();
    update();
  };
  both();
  const observer = new ResizeObserver(both);
  observer.observe(document.documentElement);
  if (document.body) observer.observe(document.body);
  window.addEventListener("resize", both);
  window.addEventListener("scroll", update, { passive: true });
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", both);
    window.removeEventListener("scroll", update);
  };
}
var inset = (sides, unit, radius) => `inset(${sides.map((side) => `${side.toFixed(3)}${unit}`).join(" ")} round ${radius.toFixed(1)}px)`;
var pick = (root, selector) => root.querySelector(selector);
var pickAll = (root, selector) => Array.from(root.querySelectorAll(selector));

var reader = (element) => {
  const list = (name, fallback) => {
    const parts = (element.dataset[name] ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
    return parts.length && parts.every(Number.isFinite) ? parts : fallback;
  };
  return {
    list,
    number: (name, fallback) => list(name, [fallback])[0],
    pair: (name, fallback) => {
      const parts = list(name, fallback);
      return parts.length === 2 ? [parts[0], parts[1]] : fallback;
    },
    flag: (name) => element.dataset[name] !== void 0 && element.dataset[name] !== "false"
  };
};
var put = (element, styles) => Object.assign(element.style, styles);
var layered = (element) => {
  element.style.display = getComputedStyle(element).display.startsWith("inline") ? "inline-grid" : "grid";
};
var rise = (element, read) => {
  const distance = read.number("distance", 36);
  const lag = read.number("lag", 0);
  const scale = read.flag("scale");
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: scale ? [0.25, 0] : [0.12, 0],
    render: (phase, calm) => {
      const value = staggered(phase, lag);
      put(element, {
        opacity: String(1 - Math.abs(value)),
        translate: calm ? "none" : `0 ${(-value * distance).toFixed(2)}px`,
        scale: calm || !scale ? "none" : String(1 - 0.05 * Math.abs(value))
      });
    }
  };
};
var drift = (element, read) => {
  const x = read.number("x", 0);
  const y = read.number("y", 0);
  const rotate = read.number("rotate", 0);
  const shrink = read.number("shrink", 0);
  const lag = read.number("lag", 0);
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: [0.12, 0],
    render: (phase, calm) => {
      const value = staggered(phase, lag);
      const away = Math.abs(value);
      put(element, {
        opacity: String(1 - away),
        translate: calm ? "none" : `${(away * x).toFixed(2)}px ${(-value * y).toFixed(2)}px`,
        rotate: calm ? "none" : `${(-value * rotate).toFixed(3)}deg`,
        scale: calm ? "none" : String(1 - away * shrink)
      });
    }
  };
};
var photo = (element, read) => {
  const x = read.number("x", 0);
  const y = read.number("y", 0);
  const rotate = read.number("rotate", 0);
  const shrink = read.number("shrink", 0.12);
  const zoom = read.number("zoom", 0.3);
  const inner = element.firstElementChild;
  element.style.overflow = "hidden";
  return {
    kind: "phase",
    enter: [0.98, 0.55],
    exit: [0.42, 0.08],
    render: (phase, calm) => {
      const away = Math.abs(staggered(phase, 0));
      const apart = calm ? 0 : away;
      put(element, {
        opacity: String(
          calm ? 1 - away : 1 - smooth(between(away, 0.45, 1))
        ),
        translate: `${(apart * x).toFixed(3)}% ${(apart * y).toFixed(3)}%`,
        rotate: `${(apart * rotate).toFixed(3)}deg`,
        scale: String(1 - apart * shrink)
      });
      if (inner) inner.style.scale = String(1 + apart * zoom);
    }
  };
};
function splitWords(root) {
  const words2 = [];
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const pieces = (child.textContent ?? "").split(/(\s+)/).filter((piece) => piece !== "");
        const parts = pieces.map((piece) => {
          if (!piece.trim()) return document.createTextNode(" ");
          const word = document.createElement("span");
          word.className = "morph-word";
          word.textContent = piece;
          words2.push(word);
          return word;
        });
        child.replaceWith(...parts);
        return;
      }
      if (!(child instanceof HTMLElement) || child.tagName === "BR") return;
      if (child.matches("[data-morph], [data-whole], svg, img")) {
        if (!child.matches("[data-morph]")) words2.push(child);
        return;
      }
      walk(child);
    });
  };
  walk(root);
  return words2;
}
var words = (element, read) => {
  const original = element.innerHTML;
  const pieces = splitWords(element);
  const spread = read.number("spread", 0.55);
  const lift = read.number("lift", 0.7);
  const final = Math.max(1, pieces.length - 1);
  return {
    kind: "phase",
    enter: [0.98, 0.72],
    exit: [0.12, 0],
    render: (phase, calm) => {
      pieces.forEach((piece, index) => {
        const value = staggered(phase, index / final * spread);
        put(piece, {
          opacity: String(1 - Math.abs(value)),
          translate: calm ? "none" : `0 ${(-value * lift).toFixed(4)}em`
        });
      });
    },
    dispose: () => {
      element.innerHTML = original;
    }
  };
};
var JOINED = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Nko}]/u;
var graphemes = (text) => typeof Intl !== "undefined" && "Segmenter" in Intl ? Array.from(
  new Intl.Segmenter(void 0, { granularity: "grapheme" }).segment(text),
  (part) => part.segment
) : Array.from(text);
var letters = (element, read) => {
  const text = element.textContent ?? "";
  if (element.childElementCount || JOINED.test(text)) {
    return words(element, read);
  }
  const spread = read.number("spread", 0.6);
  const pieces = [];
  const quiet = document.createElement("span");
  const shown = document.createElement("span");
  quiet.className = "morph-quiet";
  quiet.textContent = text;
  shown.className = "morph-letters";
  shown.setAttribute("aria-hidden", "true");
  text.trim().split(/\s+/).forEach((word, index) => {
    if (index) shown.append(" ");
    const holder = document.createElement("span");
    holder.className = "morph-letters-word";
    graphemes(word).forEach((letter) => {
      const piece = document.createElement("span");
      piece.className = "morph-letter";
      piece.textContent = letter;
      pieces.push(piece);
      holder.append(piece);
    });
    shown.append(holder);
  });
  element.replaceChildren(quiet, shown);
  const final = Math.max(1, pieces.length - 1);
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    exit: [0.14, 0],
    render: (phase, calm) => {
      shown.toggleAttribute("data-moving", !calm && phase !== 0);
      pieces.forEach((piece, index) => {
        const value = staggered(phase, index / final * spread);
        put(piece, {
          opacity: calm ? String(1 - Math.abs(value)) : "",
          translate: calm ? "none" : `0 calc(${(-value * 100).toFixed(2)}% + ${(-value * 0.35).toFixed(4)}em)`
        });
      });
    },
    dispose: () => {
      element.textContent = text;
    }
  };
};
var SIGNS = "0123456789+=*";
var THIN_SIGNS = "-:;!|";
var decode = (element, read) => {
  const text = element.textContent ?? "";
  if (element.childElementCount || JOINED.test(text)) {
    return words(element, read);
  }
  const spread = read.number("spread", 0.65);
  const changes = Math.max(1, read.number("changes", 6));
  const pieces = [];
  const quiet = document.createElement("span");
  const shown = document.createElement("span");
  quiet.className = "morph-quiet";
  quiet.textContent = text;
  shown.setAttribute("aria-hidden", "true");
  text.trim().split(/\s+/).forEach((word, index) => {
    if (index) shown.append(" ");
    const holder = document.createElement("span");
    holder.className = "morph-decode-word";
    graphemes(word).forEach((letter) => {
      const piece = document.createElement("span");
      piece.className = "morph-decode-letter";
      piece.textContent = letter;
      pieces.push(piece);
      holder.append(piece);
    });
    shown.append(holder);
  });
  element.replaceChildren(quiet, shown);
  const final = Math.max(1, pieces.length - 1);
  let signs = pieces.map(() => SIGNS);
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    exit: [0.14, 0],
    measure: () => {
      const size = parseFloat(getComputedStyle(element).fontSize) || 16;
      signs = pieces.map(
        (piece) => piece.offsetWidth < size * 0.5 ? THIN_SIGNS : SIGNS
      );
    },
    render: (phase, calm) => {
      pieces.forEach((piece, index) => {
        const away = Math.abs(staggered(phase, index / final * spread));
        const arrived = 1 - away;
        piece.style.opacity = String(calm ? arrived : between(arrived, 0, 0.3));
        if (calm || away < 0.35) {
          delete piece.dataset.sign;
          return;
        }
        const turn = index * 7 + Math.floor(arrived * changes) * 5;
        piece.dataset.sign = signs[index][turn % signs[index].length];
      });
    },
    dispose: () => {
      element.textContent = text;
    }
  };
};
var lines = (element, read) => {
  const original = element.innerHTML;
  const pieces = splitWords(element);
  const spread = read.number("spread", 0.45);
  const inners = pieces.map((piece) => {
    if (!piece.classList.contains("morph-word")) return piece;
    const inner = document.createElement("span");
    inner.className = "morph-line-inner";
    inner.textContent = piece.textContent;
    piece.replaceChildren(inner);
    piece.classList.add("morph-line-word");
    return inner;
  });
  let rows = [];
  return {
    kind: "phase",
    enter: [0.95, 0.62],
    exit: [0.14, 0],
    measure: () => {
      let row = -1;
      let last2 = -Infinity;
      rows = pieces.map((piece) => {
        const top = piece.offsetTop;
        if (top > last2 + piece.offsetHeight * 0.5) {
          row += 1;
          last2 = top;
        }
        return row;
      });
    },
    render: (phase, calm) => {
      const final = Math.max(1, rows[rows.length - 1] ?? 1);
      element.toggleAttribute("data-moving", !calm && phase !== 0);
      inners.forEach((inner, index) => {
        const value = staggered(phase, (rows[index] ?? 0) / final * spread);
        const masked = inner !== pieces[index];
        put(inner, {
          opacity: calm || !masked ? String(1 - Math.abs(value)) : "",
          translate: calm || !masked ? "none" : `0 calc(${(-value * 100).toFixed(2)}% + ${(-value * 0.35).toFixed(4)}em)`
        });
      });
    },
    dispose: () => {
      element.removeAttribute("data-moving");
      element.innerHTML = original;
    }
  };
};
var readAlong = (element, read) => {
  const original = element.innerHTML;
  const pieces = splitWords(element);
  const dim = read.number("dim", 0.28);
  const soft = read.number("soft", 5);
  return {
    kind: "phase",
    enter: [0.82, 0.5],
    until: "end",
    render: (phase, calm) => {
      const reached = (1 + phase) * (pieces.length + soft);
      pieces.forEach((piece, index) => {
        piece.style.opacity = String(
          calm ? 1 : mix(dim, 1, between(reached, index, index + soft))
        );
      });
    },
    dispose: () => {
      element.innerHTML = original;
    }
  };
};
function numberFormat(text) {
  const found = text.match(/^(\D*)(\d(?:[\d,.\u00a0\u202f' ]*\d)?)(\D*)$/);
  if (!found) return null;
  const [, before, figure, after] = found;
  const digits = figure.replace(/\D/g, "");
  const tail = figure.match(/[.,](\d+)$/);
  const decimals = tail && tail[1].length !== 3 ? tail[1].length : 0;
  return (amount) => {
    const value = String(Math.round(Number(digits) * amount)).padStart(
      decimals + 1,
      "0"
    );
    let left = value.length;
    let result = "";
    for (let index = figure.length - 1; index >= 0 && left > 0; index--) {
      result = (/\d/.test(figure[index]) ? value[--left] : figure[index]) + result;
    }
    return before + result + after;
  };
}
var count = (element) => {
  const text = (element.textContent ?? "").trim();
  const format = numberFormat(text);
  const ghost = document.createElement("span");
  const shown = document.createElement("span");
  ghost.textContent = text;
  ghost.className = "morph-type-ghost";
  shown.setAttribute("aria-hidden", "true");
  element.classList.add("morph-count");
  layered(element);
  element.replaceChildren(ghost, shown);
  return {
    kind: "phase",
    enter: [0.95, 0.6],
    render: (phase, calm) => {
      shown.textContent = calm || !format ? text : format(1 + phase);
    },
    dispose: () => {
      element.classList.remove("morph-count");
      element.textContent = text;
    }
  };
};
var panel = (element, read) => {
  const from = read.list("from", [34, 38, 34, 38]);
  const startRadius = read.number("startRadius", 260);
  let radius = read.number("radius", 28);
  return {
    kind: "phase",
    enter: [1, 0.5],
    exit: [0.3, 0.02],
    measure: () => {
      if (element.dataset.radius === void 0) {
        radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      }
    },
    render: (phase, calm) => {
      const amount = smooth(Math.abs(phase));
      put(element, {
        opacity: calm ? String(1 - Math.abs(phase)) : "",
        clipPath: calm || amount < 1e-3 ? "none" : inset(
          from.map((side) => side * amount),
          "%",
          mix(radius, startRadius, Math.sqrt(amount))
        )
      });
    }
  };
};
var deal = (element) => {
  const siblings = Array.from(element.parentElement?.children ?? []);
  const index = siblings.indexOf(element);
  const middle = (siblings.length - 1) / 2;
  let wide = true;
  return {
    kind: "phase",
    enter: [1, 0.6],
    exit: [0.32, 0.04],
    measure: () => {
      wide = window.innerWidth >= 768;
    },
    render: (phase, calm) => {
      const away = Math.abs(staggered(phase, index * 0.08));
      const reach = wide ? (middle - index) * 104 : index % 2 ? 14 : -14;
      const turn = wide ? (index - middle) * 9 : index % 2 ? 4 : -4;
      put(element, {
        opacity: String(1 - smooth(away)),
        translate: calm ? "none" : `${(away * reach).toFixed(3)}% ${(-phase * 60).toFixed(2)}px`,
        rotate: calm ? "none" : `${(away * turn).toFixed(3)}deg`,
        scale: calm ? "none" : String(1 - away * 0.14)
      });
    }
  };
};
var widen = (element, read) => {
  let side = 20;
  let radius = 35;
  return {
    kind: "scrub",
    enter: [1, 0.4],
    measure: () => {
      const wide = window.innerWidth >= 1024;
      side = read.number("side", wide ? 20 : 10);
      radius = read.number("radius", wide ? 35 : 22);
    },
    render: (value, calm) => {
      const left = calm ? 0 : 1 - value;
      element.style.clipPath = left < 1e-3 ? "none" : inset([side * left], "px", radius * left);
    }
  };
};
var ridge = (element, read) => {
  const cuts = read.list("cut", [0.2, 1, 0.35, 0.75, 0]);
  const blocks = Math.round(clamp(read.number("blocks", 0), 0, 60));
  const share = read.number("depth", 18);
  const height = (place) => {
    const spot = clamp(place) * (cuts.length - 1);
    const index = Math.min(cuts.length - 2, Math.floor(spot));
    return cuts.length < 2 ? cuts[0] : mix(cuts[index], cuts[index + 1], spot - index);
  };
  const corners = blocks ? Array.from({ length: blocks }, (_, index) => {
    const uneven = index * 37 % 11 / 10 - 0.5;
    const depth = clamp(height((index + 0.5) / blocks) + uneven * 0.35);
    return [index / blocks, (index + 1) / blocks].map((x) => ({
      x,
      depth: Math.round(depth * 8) / 8,
      lag: index * 5 % 7 / 20
    }));
  }).flat() : cuts.map((depth, index) => ({
    x: index / Math.max(1, cuts.length - 1),
    depth,
    lag: index % 3 * 0.12
  }));
  let reach = 0;
  return {
    kind: "scrub",
    enter: [1, 0.3],
    measure: () => {
      reach = Math.min(
        window.innerHeight * share / 100,
        element.offsetHeight / 2
      );
    },
    render: (value, calm) => {
      if (calm || value > 0.999) {
        element.style.clipPath = "none";
        return;
      }
      const top = corners.map(({ x, depth, lag }) => {
        const left = -staggered(clamp(value) - 1, lag);
        return `${(x * 100).toFixed(3)}% ${(depth * reach * left).toFixed(2)}px`;
      });
      element.style.clipPath = `polygon(${top.join(", ")}, 100% 100%, 0% 100%)`;
    }
  };
};
var board = (element, read) => {
  const siblings = Array.from(element.parentElement?.children ?? []);
  const side = siblings.indexOf(element) % 2 === 0 ? -1 : 1;
  const x = read.number("x", 26);
  const y = read.number("y", 34);
  return {
    kind: "scrub",
    enter: [1.34, side < 0 ? 0.72 : 0.68],
    feel: { stiffness: 260, damping: 40 },
    render: (value, calm) => {
      const left = calm ? 0 : Math.pow(1.6 * Math.max(0, 1 - value), 2);
      element.style.translate = `${(side * x * left).toFixed(3)}vw ${(-y * Math.min(1.2, left)).toFixed(3)}vh`;
    }
  };
};
var marker = (element) => ({
  kind: "phase",
  enter: [0.92, 0.6],
  exit: [0.2, 0.04],
  render: (phase, calm) => {
    const away = smooth(Math.abs(phase));
    put(element, {
      scale: calm ? "none" : String(1 - away * 0.72),
      rotate: calm ? "none" : `${(phase * 90).toFixed(2)}deg`,
      borderRadius: calm ? "50%" : `${50 - away * 32}%`,
      opacity: calm ? String(1 - away) : ""
    });
  }
});
var line = (element, read) => {
  const across = read.flag("across");
  element.style.transformOrigin = across ? "left" : "top";
  return {
    kind: "scrub",
    enter: [0.62, 0.55],
    until: "end",
    render: (value, calm) => {
      const amount = calm ? 1 : value;
      element.style.scale = across ? `${amount} 1` : `1 ${amount}`;
    }
  };
};
var slide = (element, read) => {
  const x = read.number("x", 11);
  return {
    kind: "scrub",
    enter: [1, 1],
    until: "end",
    feel: { stiffness: 140, damping: 28 },
    render: (value, calm) => {
      element.style.translate = calm ? "none" : `${((1 - value) * x).toFixed(3)}% 0`;
    }
  };
};
var pill = (element) => {
  const content = element.firstElementChild;
  let full = 0;
  let radius = 16;
  return {
    kind: "scrub",
    enter: [0.86, 0.36],
    feel: { stiffness: 170, damping: 28 },
    measure: () => {
      full = content?.offsetWidth ?? 0;
      radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
    },
    render: (raw, calm) => {
      const value = calm ? 1 : raw;
      const spread = smooth(between(value, 0.05, 0.95));
      const cut = 50 * (1 - smooth(between(value, 0, 0.45)));
      put(element, {
        width: full ? `${(full * spread).toFixed(2)}px` : "",
        marginInlineStart: `${(smooth(between(spread, 0, 0.5)) * 0.24).toFixed(4)}em`,
        clipPath: `inset(${cut.toFixed(3)}% 0% round ${radius}px)`
      });
      if (content) {
        content.style.opacity = String(smooth(between(value, 0.55, 0.95)));
      }
    }
  };
};
var stage = (element, read) => {
  const surface2 = element.firstElementChild;
  let growth = 1.3;
  let rest = { side: 13, bottom: 14, radius: 35 };
  return {
    kind: "scrub",
    enter: [1, 0.12],
    feel: { stiffness: 220, damping: 38 },
    measure: () => {
      const wide = window.innerWidth >= 1024;
      rest = {
        side: read.number("side", wide ? 13 : 4),
        bottom: read.number("bottom", wide ? 14 : 6),
        radius: read.number("radius", wide ? 35 : 24)
      };
      growth = Math.max(
        1.3,
        document.documentElement.clientWidth / Math.max(1, element.offsetWidth)
      );
    },
    render: (value, calm) => {
      if (!surface2) return;
      const settled = calm ? 1 : smooth(between(value, 0.08, 1));
      put(surface2, {
        transformOrigin: "top",
        scale: String(mix(growth, 1, settled)),
        clipPath: `inset(0% ${rest.side * settled}% ${rest.bottom * settled}% ${rest.side * settled}% round ${rest.radius * settled}px)`
      });
    }
  };
};
var grow = (element, read) => {
  const share = read.number("size", 16);
  const gap = read.number("gap", 20);
  const corner = read.number("cornerRadius", 14);
  const left = element.dataset.side === "left";
  const given = element.dataset.enter !== void 0;
  const inline = element.style.borderRadius;
  let radius = 0;
  let shift = { x: 0, y: 0, scale: 1 };
  let shown = { value: 0, calm: false };
  element.style.transformOrigin = "0 0";
  element.style.overflow = "hidden";
  const anchor = () => {
    const chosen = element.dataset.from;
    if (chosen) return document.querySelector(chosen);
    const section = element.closest("section") ?? element;
    return section.previousElementSibling;
  };
  const paint = () => {
    const value = shown.calm ? 1 : clamp(shown.value);
    if (value > 0.9995) {
      put(element, { translate: "none", scale: "none", borderRadius: inline });
      return;
    }
    const scale = mix(shift.scale, 1, value);
    put(element, {
      translate: `${(shift.x * (1 - value)).toFixed(2)}px ${(shift.y * (1 - value)).toFixed(2)}px`,
      scale: scale.toFixed(5),
      borderRadius: `${(mix(corner, radius, value) / scale).toFixed(2)}px`
    });
  };
  const effect = {
    kind: "scrub",
    enter: [1, 0.1],
    feel: { stiffness: 320, damping: 40 },
    measure: () => {
      const view = window.innerHeight;
      const page = document.documentElement.clientWidth;
      const own = boxWithin(element);
      const source = anchor();
      const from = source ? boxWithin(source) : { left: 0, top: own.top - view, width: page, height: view };
      const bottom = from.top + from.height;
      const width = Math.min(own.width, Math.max(120, page * share / 100));
      const scale = width / Math.max(1, own.width);
      const right = Math.min(page, from.left + from.width);
      shift = {
        scale,
        x: (left ? Math.max(0, from.left) + gap : right - gap - width) - own.left,
        y: bottom - gap - own.height * scale - own.top
      };
      element.style.borderRadius = inline;
      radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
      if (!given) {
        effect.enter = [
          (own.top - Math.max(0, bottom - view)) / view,
          Math.max(0.04, (1 - own.height / view) / 2)
        ];
      }
      paint();
    },
    render: (value, calm) => {
      shown = { value, calm };
      paint();
    }
  };
  return effect;
};
var type = (element, read) => {
  const text = element.textContent ?? "";
  const pace = read.number("pace", 34);
  const ghost = document.createElement("span");
  const shown = document.createElement("span");
  let timer;
  let begun = false;
  ghost.textContent = text;
  ghost.className = "morph-type-ghost";
  shown.className = "morph-type-shown";
  shown.setAttribute("aria-hidden", "true");
  element.classList.add("morph-type");
  layered(element);
  element.replaceChildren(ghost, shown);
  return {
    kind: "phase",
    enter: [0.95, 0.8],
    exit: [0, -0.2],
    render: (phase, calm) => {
      if (calm) {
        begun = true;
        clearInterval(timer);
        shown.textContent = text;
        return;
      }
      if (begun || phase < -0.3) return;
      begun = true;
      let length = 0;
      timer = setInterval(() => {
        length += 1;
        shown.textContent = text.slice(0, length);
        if (length >= text.length) clearInterval(timer);
      }, pace);
    },
    dispose: () => {
      clearInterval(timer);
      element.classList.remove("morph-type");
      element.textContent = text;
    }
  };
};
var progress = (element) => {
  element.style.transformOrigin = "left";
  return {
    kind: "scrub",
    enter: [0, 0],
    feel: { stiffness: 220, damping: 36 },
    render: (value) => {
      element.style.scale = `${value} 1`;
    }
  };
};
var effects = {
  rise,
  drift,
  photo,
  words,
  letters,
  decode,
  lines,
  read: readAlong,
  count,
  panel,
  deal,
  widen,
  ridge,
  board,
  marker,
  line,
  slide,
  pill,
  stage,
  grow,
  type,
  progress
};
function start(root = document, { hold = false } = {}) {
  let calm = isCalm();
  let released = false;
  const timers = [];
  const self = root instanceof HTMLElement && root.matches("[data-morph]") ? [root] : [];
  const elements = [...self, ...pickAll(root, "[data-morph]")].filter(
    (element) => effects[element.dataset.morph ?? ""] && element.dataset.morphReady === void 0
  );
  const before = new Map(
    elements.map((element) => [element, element.getAttribute("style")])
  );
  const items = elements.map((element) => {
    const read = reader(element);
    const effect = effects[element.dataset.morph](element, read);
    effect.enter = read.pair("enter", effect.enter);
    if (effect.exit) effect.exit = read.pair("exit", effect.exit);
    const selector = element.dataset.track;
    const tracked = selector && element.closest(selector) || element;
    const resting = effect.kind === "phase" ? -1 : 0;
    const item = {
      effect,
      tracked,
      whole: element.dataset.morph === "progress",
      load: read.flag("load"),
      delay: read.number("delay", 0),
      range: { from: 0, to: 1, leave: Infinity, gone: Infinity },
      value: spring(resting, () => item.render(), effect.feel),
      arrival: spring(0, () => item.render(), feel(1)),
      render: () => {
        const value = item.value.get();
        const arrived = item.load ? item.arrival.get() : 1;
        effect.render(
          effect.kind === "phase" ? value > 0 ? value : Math.min(value + 1, arrived) - 1 : Math.min(value, arrived),
          calm
        );
      }
    };
    element.dataset.morphReady = "";
    return item;
  });
  const aim = (item) => {
    const at = window.scrollY;
    const { from, to, leave, gone } = item.range;
    const entered = between(at, from, to);
    if (item.effect.kind === "scrub") return entered;
    const leaving = between(at, leave, gone);
    return leaving > 0 ? leaving : entered - 1;
  };
  const measure = () => {
    const view = window.innerHeight;
    const limit = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    items.forEach((item) => {
      const { effect, tracked } = item;
      effect.measure?.();
      if (item.whole) {
        item.range = { from: 0, to: limit, leave: Infinity, gone: Infinity };
        return;
      }
      const { top, height } = boxWithin(tracked);
      const bottom = top + height;
      let from = top - effect.enter[0] * view;
      let to = (effect.until === "end" ? bottom : top) - effect.enter[1] * view;
      const span = Math.max(1, to - from);
      if (from <= 0 && to > 0 && effect.kind === "phase") {
        if (!released) item.load = true;
        from = -span;
        to = 0;
      }
      if (to > limit) {
        to = limit;
        from = Math.min(from, limit - span);
      }
      const exit = effect.exit;
      const leave = exit ? bottom - exit[0] * view : Infinity;
      const gone = exit ? bottom - exit[1] * view : Infinity;
      const settled = Math.max(leave, to, 0);
      item.range = {
        from,
        to,
        leave: settled,
        gone: exit ? Math.max(settled + 1, leave < 0 ? gone - leave : gone) : Infinity
      };
    });
  };
  let first = true;
  const update = () => {
    items.forEach((item) => {
      const next = aim(item);
      if (first || calm) {
        item.value.jump(next);
      } else if (next !== item.value.target()) {
        item.value.set(next);
      }
    });
    first = false;
  };
  const release = () => {
    if (released) return;
    released = true;
    items.forEach((item) => {
      if (!item.load) return;
      if (calm) {
        item.arrival.jump(1);
        return;
      }
      timers.push(
        setTimeout(() => item.arrival.set(1), clamp(item.delay, 0, 20) * 1e3)
      );
    });
  };
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(() => {
    calm = isCalm();
    if (calm) items.forEach((item) => item.arrival.jump(1));
    update();
    items.forEach((item) => item.render());
  });
  if (!hold) release();
  return {
    release,
    refresh: () => {
      measure();
      update();
    },
    stop: () => {
      unwatch();
      uncalm();
      timers.forEach(clearTimeout);
      items.forEach((item) => {
        item.value.stop();
        item.arrival.stop();
        item.effect.dispose?.();
      });
      elements.forEach((element) => {
        const style = before.get(element);
        if (style) element.setAttribute("style", style);
        else element.removeAttribute("style");
        delete element.dataset.morphReady;
      });
    }
  };
}

var DEFAULTS = {
  cover: "#0C324F",
  cursor: ["#00B72B", "#F5D451", "#C88AFA"],
  top: ["#F5D451", "#FA5D1E"],
  bottom: ["#9DE6EC", "#A3349B"],
  band: "#00B72B",
  sparkles: ["#00B72B", "#FA5D1E", "#A3349B", "#F5D451", "#FA5D1E", "#0C324F"]
};
var APPEAR = 0.4;
var SPIN = 1.4;
var TRAVEL = 2.5;
var TEAR = 3.8;
var END = 6.4;
var SPOTS = [
  [0.24, 0.34, 13],
  [0.42, 0.68, 10],
  [0.58, 0.26, 17],
  [0.69, 0.57, 12],
  [0.81, 0.34, 15],
  [0.9, 0.7, 11]
];
var ramp = (time, from, to) => clamp((time - from) / (to - from));
function tile(size, base, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = base;
  context.fillRect(0, 0, size, size);
  draw(context);
  return canvas;
}
var stripes = ([base, ink]) => tile(48, base, (context) => {
  context.strokeStyle = ink;
  context.lineWidth = 14;
  for (let shift = -48; shift <= 96; shift += 48) {
    context.beginPath();
    context.moveTo(shift, 48);
    context.lineTo(shift + 48, 0);
    context.stroke();
  }
});
var rings = ([base, ink]) => tile(56, base, (context) => {
  context.strokeStyle = ink;
  context.lineWidth = 6;
  context.beginPath();
  context.arc(28, 28, 16, 0, Math.PI * 2);
  context.stroke();
});
var dots = (base) => tile(18, base, (context) => {
  context.fillStyle = "rgba(255,255,255,0.45)";
  context.beginPath();
  context.arc(9, 9, 1.6, 0, Math.PI * 2);
  context.fill();
});
function eye(context, { width, height, tipX, tipY, spread, time }, extra) {
  const from = -40;
  const to = Math.min(width + 40, tipX);
  const steps = 60;
  const edge = (x, side) => {
    const along = clamp(x / Math.max(1, tipX));
    const taper = Math.pow(1 - along, 1.25);
    const wave = Math.sin(along * 6 - time * 3 + (side > 0 ? 2.1 : 0)) * height * 0.07 * Math.sin(along * Math.PI) * clamp(spread * 3);
    return tipY + side * (spread * height + extra) * taper + wave;
  };
  context.beginPath();
  for (let step = 0; step <= steps; step++) {
    const x = mix(from, to, step / steps);
    if (step === 0) context.moveTo(x, edge(x, -1));
    else context.lineTo(x, edge(x, -1));
  }
  for (let step = steps; step >= 0; step--) {
    const x = mix(from, to, step / steps);
    context.lineTo(x, edge(x, 1));
  }
  context.closePath();
}
function cursorAt(time, width, height) {
  const wobble = (at) => Math.sin(Math.max(0, at - SPIN) * 5) * 14;
  if (time < TRAVEL) {
    const drift2 = smoother(ramp(time, SPIN, TRAVEL));
    return {
      x: mix(width * 0.56, width * 0.47, drift2),
      y: mix(height * 0.45, height * 0.52, drift2) + wobble(time)
    };
  }
  const glide = smoother(ramp(time, TRAVEL, TEAR - 0.25));
  return {
    x: mix(width * 0.47, 6, glide),
    y: mix(height * 0.52 + wobble(TRAVEL), height * 0.56, glide) - Math.sin(glide * Math.PI) * 60
  };
}
function sparkle(context, size) {
  context.beginPath();
  context.moveTo(0, -size);
  context.quadraticCurveTo(0, 0, size, 0);
  context.quadraticCurveTo(0, 0, 0, size);
  context.quadraticCurveTo(0, 0, -size, 0);
  context.quadraticCurveTo(0, 0, 0, -size);
  context.fill();
}
var ARROW = '<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l17 7.2-7.3 2.5L10.2 20z" fill="currentColor" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
function tear(cover2, {
  colors,
  pace = 1,
  skipLabel = "Skip intro",
  onOpening,
  onDone
} = {}) {
  const palette = { ...DEFAULTS, ...colors };
  const canvas = document.createElement("canvas");
  const cursor = document.createElement("div");
  const skip = document.createElement("button");
  const context = canvas.getContext("2d");
  const overflow = document.documentElement.style.overflow;
  let frame2 = 0;
  let time = 0;
  let last2;
  let opening = false;
  let finished = false;
  let width = 0;
  let height = 0;
  let ratio = 1;
  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  };
  const clean = () => {
    cancelAnimationFrame(frame2);
    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", finish);
    cover2.removeEventListener("click", finish);
    document.documentElement.style.overflow = overflow;
    cover2.replaceChildren();
  };
  function finish() {
    if (finished) return;
    finished = true;
    clean();
    cover2.hidden = true;
    if (!opening) onOpening?.();
    onDone?.();
  }
  if (!context || isCalm()) {
    finish();
    return () => {
    };
  }
  canvas.className = "morph-tear-canvas";
  canvas.setAttribute("aria-hidden", "true");
  cursor.className = "morph-tear-cursor";
  cursor.innerHTML = ARROW;
  skip.className = "morph-tear-skip";
  skip.type = "button";
  skip.textContent = skipLabel;
  cover2.hidden = false;
  cover2.replaceChildren(canvas, cursor, skip);
  document.documentElement.style.overflow = "hidden";
  const top = context.createPattern(stripes(palette.top), "repeat");
  const bottom = context.createPattern(rings(palette.bottom), "repeat");
  const band = context.createPattern(dots(palette.band), "repeat");
  const arrow = cursor.firstElementChild;
  const draw = (now) => {
    time += Math.min(0.05, (now - (last2 ?? now)) / 1e3) / pace;
    last2 = now;
    const progress2 = ramp(time, TEAR, END);
    const pulled = smoother(progress2);
    const resting = cursorAt(Math.min(time, TEAR), width, height);
    const tipX = mix(resting.x, width * 3.4, pulled);
    const tipY = mix(resting.y, height * 0.5, pulled);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.fillStyle = palette.cover;
    context.fillRect(0, 0, width, height);
    if (progress2 > 0) {
      const shape = {
        width,
        height,
        tipX,
        tipY,
        spread: 2.6 * pulled * pulled,
        time
      };
      const rim = 60 + 230 * pulled;
      context.save();
      eye(context, shape, rim);
      context.clip();
      context.fillStyle = top ?? palette.top[0];
      context.fillRect(0, 0, width, tipY);
      context.fillStyle = bottom ?? palette.bottom[0];
      context.fillRect(0, tipY, width, height - tipY);
      context.restore();
      eye(context, shape, rim * 0.42);
      context.fillStyle = band ?? palette.band;
      context.fill();
      context.globalCompositeOperation = "destination-out";
      eye(context, shape, 0);
      context.fill();
      context.globalCompositeOperation = "source-over";
      SPOTS.forEach(([left, down, size], index) => {
        const x = left * width;
        if (x > tipX) return;
        context.save();
        context.globalAlpha = ramp(tipX - x, 0, width * 0.15) * (1 - ramp(time, END - 0.6, END));
        context.fillStyle = palette.sparkles[index % palette.sparkles.length];
        context.translate(x, down * height + Math.sin(time * 4 + index) * 9);
        context.rotate(time * (index % 2 ? 0.9 : -0.9));
        sparkle(context, size);
        context.restore();
      });
    }
    const spot = progress2 > 0 ? { x: tipX, y: tipY } : resting;
    const shade = Math.min(
      palette.cursor.length - 1,
      Math.floor(ramp(time, APPEAR, TRAVEL) * palette.cursor.length)
    );
    cursor.style.opacity = time > APPEAR ? "1" : "0";
    cursor.style.color = palette.cursor[shade];
    cursor.style.transform = `translate3d(${spot.x}px, ${spot.y}px, 0)`;
    arrow.style.rotate = `${360 * smoother(ramp(time, APPEAR + 0.1, SPIN))}deg`;
    cover2.style.backgroundColor = "transparent";
    if (!opening && progress2 > 0.3) {
      opening = true;
      onOpening?.();
    }
    if (time >= END) finish();
    else frame2 = requestAnimationFrame(draw);
  };
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("keydown", finish);
  cover2.addEventListener("click", finish);
  frame2 = requestAnimationFrame(draw);
  return clean;
}

var HEAD = 0.1;
var REACH = 0.92;
function restAt(index, count2) {
  if (index === 0) return 0.03;
  if (index === count2 - 1) return 0.96;
  const gap = REACH / (count2 - 1);
  return HEAD + gap * (index - 1) + gap * 0.825;
}
function stepAt(progress2, count2) {
  const gap = REACH / Math.max(1, count2 - 1);
  let total = 0;
  for (let index = 0; index < count2 - 1; index++) {
    const start2 = HEAD + gap * index;
    total += smooth(between(progress2, start2, start2 + gap * 0.65));
  }
  return total;
}
function pinned(track, count2, change, travel = 57) {
  let from = 0;
  let length = 1;
  let locked = false;
  const value = spring(
    0,
    (step) => change(step, clamp(Math.round(step), 0, count2 - 1)),
    { stiffness: 260, damping: 34 }
  );
  const measure = () => {
    locked = !isCalm() && window.innerHeight >= 560;
    track.toggleAttribute("data-pinned", locked);
    track.style.height = locked ? `${100 + (count2 - 1) * travel}vh` : "";
    from = boxWithin(track).top;
    length = Math.max(1, track.offsetHeight - window.innerHeight);
  };
  const update = () => {
    if (!locked) return;
    value.set(stepAt(between(window.scrollY, from, from + length), count2));
  };
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(measure);
  return {
    go: (index) => {
      if (!locked) {
        value.set(index);
        return;
      }
      window.scrollTo({
        top: from + length * restAt(index, count2),
        behavior: "smooth"
      });
    },
    stop: () => {
      unwatch();
      uncalm();
      value.stop();
      track.style.height = "";
      track.removeAttribute("data-pinned");
    }
  };
}
function shapes(track) {
  const room = pick(track, "[data-shape-room]");
  const frame2 = pick(track, "[data-shape-frame]");
  const marker2 = pick(track, "[data-shape-marker]");
  const buttons = pickAll(track, "[data-shape-ratio]");
  if (!room || !frame2 || buttons.length < 2) return () => {
  };
  let step = 0;
  const paint = () => {
    const sizes = buttons.map((button) => {
      const ratio = Number(button.dataset.shapeRatio) || 1;
      const width = Math.min(
        Number(button.dataset.shapeWidth) || Infinity,
        room.clientWidth,
        room.clientHeight * ratio
      );
      return { width, height: width / ratio };
    });
    const value = clamp(step, 0, sizes.length - 1);
    const from = Math.min(sizes.length - 2, Math.floor(value));
    const rest = value - from;
    frame2.style.width = `${mix(sizes[from].width, sizes[from + 1].width, rest)}px`;
    frame2.style.height = `${mix(sizes[from].height, sizes[from + 1].height, rest)}px`;
    if (marker2) marker2.style.translate = `${value * 100}% 0`;
    const active = Math.round(value);
    buttons.forEach(
      (button, index) => button.setAttribute("aria-pressed", String(index === active))
    );
  };
  const pin = pinned(track, buttons.length, (next) => {
    step = next;
    paint();
  });
  const clicks = buttons.map((button, index) => {
    const click = () => pin.go(index);
    button.addEventListener("click", click);
    return () => button.removeEventListener("click", click);
  });
  const observer = new ResizeObserver(paint);
  observer.observe(room);
  paint();
  return () => {
    observer.disconnect();
    clicks.forEach((undo) => undo());
    pin.stop();
  };
}
var radiusOf = (element) => {
  const raw = getComputedStyle(element).borderTopLeftRadius;
  const value = parseFloat(raw) || 0;
  const half = Math.min(element.offsetWidth, element.offsetHeight) / 2;
  return Math.min(half, raw.endsWith("%") ? value / 50 * half : value);
};
function traveller(root, { minWidth = 1024, land = 0.54 } = {}) {
  const source = pick(root, "[data-travel-from]");
  const target = pick(root, "[data-travel-to]");
  if (!source || !target) return () => {
  };
  if (getComputedStyle(root).position === "static") {
    root.style.position = "relative";
  }
  const flyer = source.cloneNode(true);
  flyer.removeAttribute("id");
  flyer.removeAttribute("data-travel-from");
  flyer.removeAttribute("data-morph");
  flyer.removeAttribute("data-morph-ready");
  flyer.removeAttribute("style");
  flyer.setAttribute("aria-hidden", "true");
  flyer.classList.add("morph-flyer");
  root.append(flyer);
  let route = null;
  const paint = (progress2) => {
    if (!route) return;
    const { from, to } = route;
    const amount = smooth(progress2);
    const width = mix(from.width, to.width, amount);
    const height = mix(from.height, to.height, amount);
    const circle = Math.min(width, height) / 2;
    const radius = progress2 < 0.5 ? mix(route.start, circle, smooth(progress2 * 2)) : mix(circle, route.end, smooth(progress2 * 2 - 1));
    const flying = progress2 > 0 && progress2 < 1;
    Object.assign(flyer.style, {
      left: `${mix(from.left, to.left, amount)}px`,
      top: `${mix(from.top, to.top, amount)}px`,
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: `${radius}px`,
      rotate: `${Math.sin(progress2 * Math.PI) * -10}deg`,
      visibility: flying ? "visible" : "hidden"
    });
    source.style.visibility = progress2 > 0 ? "hidden" : "";
    target.style.visibility = progress2 < 1 ? "hidden" : "";
    root.toggleAttribute("data-landed", progress2 >= 1);
  };
  const measure = () => {
    const from = boxWithin(source, root);
    const to = boxWithin(target, root);
    const length = boxWithin(root).top + to.top + to.height / 2 - window.innerHeight * land;
    const allowed = !isCalm() && window.innerWidth >= minWidth && length > 80;
    route = allowed ? {
      from,
      to,
      length,
      start: radiusOf(source),
      end: radiusOf(target)
    } : null;
    if (!route) {
      flyer.style.visibility = "hidden";
      source.style.visibility = "";
      target.style.visibility = "";
      root.setAttribute("data-landed", "");
    }
  };
  const update = () => {
    if (route) paint(between(window.scrollY, 0, route.length));
  };
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(() => {
    measure();
    update();
  });
  return () => {
    unwatch();
    uncalm();
    flyer.remove();
    source.style.visibility = "";
    target.style.visibility = "";
  };
}
var COLUMN_REST = [18, 0, 46, 26];
var COLUMN_ENTRY = [70, 0, 115, 35];
var PILE_COLUMNS = 4;
var NUDGE_X = [-0.06, 0.05, -0.03, 0.08];
var NUDGE_Y = [-0.08, 0.1, -0.04, 0.12];
var PILE_SHRINK = 0.56;
var FLAP = 0.8;
var SOFT = 80;
function planPile(stage2, target, ratios) {
  const height = stage2.clientHeight;
  const wide = stage2.clientWidth >= 768;
  const columns = wide ? 4 : 2;
  const count2 = wide ? ratios.length : Math.min(12, ratios.length);
  const gap = wide ? 20 : 10;
  const width = (stage2.clientWidth - gap * (columns + 1)) / columns;
  const bottoms = Array.from(
    { length: columns },
    (_, column) => wide ? gap + COLUMN_REST[column] : gap + column * 26
  );
  const tiles = ratios.slice(0, count2).map((ratio, index) => {
    const column = index % columns;
    const tileHeight = width / ratio;
    const tile2 = {
      x: gap + column * (width + gap) + width / 2,
      y: bottoms[column] + tileHeight / 2,
      width,
      height: tileHeight,
      column,
      order: Math.floor(index / columns) / Math.max(1, Math.ceil(count2 / columns) - 1)
    };
    bottoms[column] += tileHeight + gap;
    return tile2;
  });
  const box = boxWithin(target, stage2);
  const centre = {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    width: box.width,
    height: box.height
  };
  const travel = Math.max(0, Math.max(...bottoms) - height * 0.9);
  const gatherFrom = Math.max(travel * 0.45, height * 0.08);
  const gatherTo = Math.max(travel, height * 0.25) + height * 0.3;
  const dockAt = gatherTo + height * 0.79 - centre.y;
  const filledAt = dockAt + height * 0.3;
  return {
    tiles,
    height,
    target: centre,
    pileWidth: Math.min(centre.width * 0.82, stage2.clientWidth * 0.25),
    pileRows: Math.ceil(count2 / PILE_COLUMNS),
    gatherFrom,
    gatherTo,
    dockAt,
    filledAt,
    length: Math.round(filledAt + height * 0.2)
  };
}
function dockOffset(plan, scrolled) {
  const left = plan.dockAt - scrolled;
  if (left >= SOFT) return left;
  if (left <= -SOFT) return 0;
  return (left + SOFT) ** 2 / (4 * SOFT);
}
function pilePose(plan, index, scrolled, calm) {
  const tile2 = plan.tiles[index];
  const { target, height, pileWidth, pileRows } = plan;
  const entering = calm ? 0 : 1 - smooth(between(scrolled, -height, 0));
  const gridY = tile2.y - Math.max(0, scrolled) + COLUMN_ENTRY[tile2.column] * entering;
  if (calm) return { x: tile2.x, y: gridY, scale: 1 };
  const pileColumn = index % PILE_COLUMNS;
  const pileRow = Math.floor(index / PILE_COLUMNS);
  const nudge = (pileColumn + pileRow) % PILE_COLUMNS;
  const spread = pileColumn - (PILE_COLUMNS - 1) / 2;
  const together = between(
    scrolled,
    plan.gatherFrom + tile2.order * height * 0.08,
    plan.gatherTo
  );
  const filling = between(
    scrolled,
    plan.gatherTo - height * 0.04,
    plan.filledAt
  );
  const squeeze = mix(1, PILE_SHRINK, smooth(between(filling, 0, 0.62)));
  const sunk = Math.max(0, filling - 0.12) / 0.14;
  const start2 = 0.2 + (pileRows - 1 - pileRow) * 0.14 + pileColumn * 3 % 4 * 0.02;
  const inserting = between(filling, start2, start2 + 0.3);
  const narrowing = smooth(between(inserting, 0, 0.72));
  const falling = smooth(between(inserting, 0.1, 1));
  const targetY = target.y + dockOffset(plan, scrolled);
  const mouthY = targetY - target.height * 0.3;
  const flap = target.height * FLAP;
  const pileX = target.x + (spread * 0.86 + NUDGE_X[nudge]) * pileWidth * squeeze;
  const pileY = mouthY + (Math.min(0, pileRow - pileRows + 1 + sunk) * 0.84 - 0.5 + NUDGE_Y[nudge]) * pileWidth * squeeze;
  const insideScale = Math.min(
    flap * 0.76 / tile2.height,
    target.width * 0.5 / tile2.width
  );
  return {
    x: mix(
      mix(tile2.x, pileX, smooth(together)),
      target.x + spread * target.width * 0.12,
      narrowing
    ),
    y: mix(
      mix(gridY, pileY, smooth(between(together, 0.12, 1))),
      targetY + target.height / 2 - flap * 0.47,
      falling
    ),
    scale: mix(
      mix(1, pileWidth / tile2.width, smooth(together)) * squeeze,
      insideScale,
      narrowing
    )
  };
}
function pile(section) {
  const stage2 = pick(section, "[data-pile-stage]");
  const target = pick(section, "[data-pile-target]");
  const flap = pick(section, "[data-pile-flap]");
  const card = pick(section, "[data-pile-card]");
  const riders = pickAll(section, "[data-pile-ride]");
  const tiles = pickAll(section, "[data-pile-tile]");
  if (!stage2 || !target || !tiles.length) return () => {
  };
  const ratios = tiles.map((tile2) => Number(tile2.dataset.pileTile) || 1);
  let plan = null;
  const measure = () => {
    plan = planPile(stage2, target, ratios);
    section.style.height = `calc(100vh + ${plan.length}px)`;
    tiles.forEach((tile2, index) => {
      const box = plan?.tiles[index];
      tile2.style.display = box ? "" : "none";
      if (!box) return;
      tile2.style.width = `${box.width}px`;
      tile2.style.height = `${box.height}px`;
      tile2.style.zIndex = String(20 + Math.floor(index / PILE_COLUMNS));
    });
  };
  const update = () => {
    if (!plan) return;
    const calm = isCalm();
    const at = -section.getBoundingClientRect().top;
    const { height, gatherTo, dockAt, filledAt } = plan;
    const shift = dockOffset(plan, at);
    plan.tiles.forEach((box, index) => {
      const pose = pilePose(plan, index, at, calm);
      const visible = calm ? 1 - between(at, gatherTo - height * 0.4, gatherTo - height * 0.1) : at > filledAt + height * 0.12 ? 0 : 1;
      Object.assign(tiles[index].style, {
        transform: `translate3d(${pose.x - box.width / 2}px, ${pose.y - box.height / 2}px, 0) scale(${pose.scale})`,
        borderRadius: `${Math.min(40, 16 / Math.sqrt(pose.scale))}px`,
        opacity: String(visible)
      });
    });
    riders.forEach((rider) => {
      rider.style.translate = `0 ${shift}px`;
    });
    if (card) {
      const shown = smooth(
        between(at, gatherTo - height * 0.35, dockAt - height * 0.05)
      );
      card.style.translate = `0 ${shift}px`;
      card.style.clipPath = shown > 0.999 ? "none" : `inset(${((1 - shown) * 100).toFixed(2)}% -60px -60px -60px)`;
    }
    if (flap) {
      const open = smooth(between(at, gatherTo - height * 0.3, gatherTo - height * 0.05)) * (1 - smooth(between(at, filledAt - height * 0.03, filledAt + height * 0.12)));
      flap.style.transformOrigin = "bottom left";
      flap.style.transform = calm ? "none" : `skewX(${open * -15}deg) scaleY(${1 - open * 0.08})`;
    }
  };
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(update);
  return () => {
    unwatch();
    uncalm();
    section.style.height = "";
  };
}
function flyInto(thumb, frame2, swap2) {
  if (isCalm()) {
    swap2();
    return () => {
    };
  }
  const to = frame2.getBoundingClientRect();
  const from = thumb.getBoundingClientRect();
  const ratio = frame2.offsetWidth / Math.max(1, to.width);
  const start2 = {
    x: (from.left - to.left) * ratio,
    y: (from.top - to.top) * ratio,
    width: from.width * ratio,
    height: from.height * ratio,
    radius: radiusOf(thumb)
  };
  const end = radiusOf(frame2);
  const flyer = thumb.cloneNode(true);
  flyer.removeAttribute("id");
  flyer.setAttribute("aria-hidden", "true");
  flyer.classList.add("morph-flyer");
  frame2.append(flyer);
  let landed = false;
  const across = spring(
    0,
    (value) => {
      Object.assign(flyer.style, {
        left: `${mix(start2.x, 0, value)}px`,
        width: `${mix(start2.width, frame2.offsetWidth, value)}px`,
        height: `${mix(start2.height, frame2.offsetHeight, value)}px`,
        borderRadius: `${mix(start2.radius, end, value)}px`,
        rotate: `${Math.sin(clamp(value) * Math.PI) * -7}deg`,
        visibility: "visible"
      });
      if (value < 0.995 || landed) return;
      landed = true;
      swap2();
      flyer.remove();
    },
    feel(0.85)
  );
  const down = spring(
    0,
    (value) => {
      flyer.style.top = `${mix(start2.y, 0, value)}px`;
    },
    feel(0.65)
  );
  down.jump(0);
  across.jump(0);
  down.set(1);
  across.set(1);
  return () => {
    across.stop();
    down.stop();
    flyer.remove();
  };
}
function slideshow(root, {
  interval = 5200,
  onShow
} = {}) {
  const slides = pickAll(root, "[data-show-slide]");
  const dots2 = pickAll(root, "[data-show-dot]");
  const pause = pick(root, "[data-show-pause]");
  const abort = new AbortController();
  const { signal } = abort;
  let index = 0;
  let layer = 1;
  let held = false;
  let paused = false;
  let visible = false;
  let timer;
  let leaving;
  let origin = "50% 100%";
  const mark = () => dots2.forEach(
    (dot, at) => dot.setAttribute("aria-pressed", String(at === index))
  );
  const inner = (slide2) => slide2?.firstElementChild;
  const open = spring(
    1,
    (value) => {
      const slide2 = slides[index];
      slide2.style.clipPath = value > 0.999 ? "none" : `circle(${Math.max(0, value * 132)}% at ${origin})`;
      const picture = inner(slide2);
      if (picture) picture.style.scale = String(mix(1.35, 1, value));
      const last2 = inner(leaving);
      if (last2) last2.style.scale = String(mix(1, 1.12, clamp(value)));
    },
    feel(1.15)
  );
  const queue = () => {
    clearTimeout(timer);
    if (held || paused || !visible || isCalm() || slides.length < 2) return;
    timer = setTimeout(() => show((index + 1) % slides.length), interval);
  };
  const show = (next) => {
    if (next === index || !slides[next]) return;
    open.jump(1);
    leaving = slides[index];
    index = next;
    layer += 1;
    const slide2 = slides[index];
    slide2.style.zIndex = String(layer);
    slides.forEach(
      (item) => item.setAttribute("aria-hidden", String(item !== slide2))
    );
    const dot = dots2[index];
    const frame2 = slide2.getBoundingClientRect();
    if (dot && frame2.width && frame2.height) {
      const spot = dot.getBoundingClientRect();
      origin = `${((spot.left + spot.width / 2 - frame2.left) / frame2.width * 100).toFixed(1)}% ${((spot.top + spot.height / 2 - frame2.top) / frame2.height * 100).toFixed(1)}%`;
    }
    open.jump(0);
    open.set(1);
    mark();
    onShow?.(index);
    queue();
  };
  const hold = (next) => () => {
    held = next;
    queue();
  };
  slides.forEach((slide2, at) => {
    slide2.style.zIndex = at === 0 ? "1" : "0";
    slide2.setAttribute("aria-hidden", String(at !== 0));
  });
  dots2.forEach(
    (dot, at) => dot.addEventListener("click", () => show(at), { signal })
  );
  pause?.addEventListener(
    "click",
    () => {
      paused = !paused;
      pause.textContent = paused ? "Play" : "Pause";
      queue();
    },
    { signal }
  );
  root.addEventListener("pointerenter", hold(true), { signal });
  root.addEventListener("pointerleave", hold(false), { signal });
  root.addEventListener("focusin", hold(true), { signal });
  root.addEventListener("focusout", hold(false), { signal });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    queue();
  });
  observer.observe(root);
  const uncalm = onCalmChange(queue);
  mark();
  return {
    show,
    stop: () => {
      abort.abort();
      observer.disconnect();
      uncalm();
      clearTimeout(timer);
      open.stop();
    }
  };
}
function expand(track) {
  const screen = pick(track, ".morph-pin-screen");
  const slot = pick(track, "[data-expand-slot]");
  const picture = pick(track, "[data-expand-picture]");
  if (!screen || !slot || !picture) return () => {
  };
  const before = pickAll(track, "[data-expand-before]");
  const after = pickAll(track, "[data-expand-after]");
  const story = pickAll(track, "[data-expand-story]");
  let step = 0;
  const paint = () => {
    const small = boxWithin(slot, screen);
    const grown = smooth(between(step, 0, 0.82));
    const left = mix(small.left, 0, grown);
    const top = mix(small.top, 0, grown);
    const width = mix(small.width, screen.clientWidth, grown);
    const height = mix(small.height, screen.clientHeight, grown);
    const radius = radiusOf(slot);
    picture.style.left = `${left.toFixed(2)}px`;
    picture.style.top = `${top.toFixed(2)}px`;
    picture.style.width = `${width.toFixed(2)}px`;
    picture.style.height = `${height.toFixed(2)}px`;
    picture.style.borderRadius = `${(radius * (1 - grown)).toFixed(2)}px`;
    const push = (elements, distance) => elements.forEach((element) => {
      element.style.translate = `${distance.toFixed(2)}px 0`;
    });
    push(before, left - small.left);
    push(after, left + width - small.left - small.width);
    const pinnedNow = track.hasAttribute("data-pinned");
    story.forEach((element, index) => {
      const told = pinnedNow ? smooth(between(step, 0.74 + index * 0.05, 0.92 + index * 0.04)) : 1;
      element.style.opacity = String(told);
      element.style.translate = `0 ${((1 - told) * 28).toFixed(2)}px`;
      element.style.visibility = told > 0 ? "" : "hidden";
    });
  };
  const pin = pinned(
    track,
    2,
    (next) => {
      step = clamp(next);
      paint();
    },
    Number(track.dataset.travel) || 150
  );
  const observer = new ResizeObserver(() => {
    if (!track.hasAttribute("data-pinned")) step = 0;
    paint();
  });
  observer.observe(screen);
  observer.observe(slot);
  if (slot.parentElement) observer.observe(slot.parentElement);
  paint();
  return () => {
    observer.disconnect();
    pin.stop();
    const clear = (elements, names) => elements.forEach(
      (element) => names.forEach((name) => element.style.removeProperty(name))
    );
    clear([picture], ["left", "top", "width", "height", "border-radius"]);
    clear([...before, ...after], ["translate"]);
    clear(story, ["opacity", "translate", "visibility"]);
  };
}
function stack(list) {
  const cards = pickAll(list, "[data-stack-card]");
  if (cards.length < 2) return () => {
  };
  const peek = Number(list.dataset.peek) || 14;
  const shrink = Number(list.dataset.shrink) || 0.04;
  let arrivals = [];
  let flat = false;
  const paint = (at) => {
    const still = flat || isCalm();
    const arrived = arrivals.map(({ from, to }) => between(at, from, to));
    cards.forEach((card, index) => {
      const covered = arrived.slice(index + 1).reduce((total, amount) => total + smooth(amount), 0);
      card.style.scale = still ? "none" : String(1 - Math.min(5, covered) * shrink);
    });
  };
  const value = spring(window.scrollY, paint, { stiffness: 260, damping: 34 });
  const measure = () => {
    const view = window.innerHeight;
    const style = getComputedStyle(list);
    const gap = parseFloat(style.rowGap) || 0;
    const base = Number(list.dataset.top) || Math.round(view * 0.12);
    const tallest = Math.max(...cards.map((card) => card.offsetHeight));
    flat = tallest + base + peek * (cards.length - 1) > view;
    list.toggleAttribute("data-flat", flat);
    let top = boxWithin(list).top + (parseFloat(style.paddingTop) || 0);
    arrivals = cards.map((card, index) => {
      const rest = base + index * peek;
      card.style.top = flat ? "" : `${rest}px`;
      const to = top - rest;
      top += card.offsetHeight + gap;
      return { from: to - card.offsetHeight, to };
    });
  };
  let first = true;
  const update = () => {
    if (first) value.jump(window.scrollY);
    else value.set(window.scrollY);
    first = false;
  };
  const unwatch = watchLayout(() => {
    measure();
    paint(value.get());
  }, update);
  const uncalm = onCalmChange(() => paint(value.get()));
  return () => {
    unwatch();
    uncalm();
    value.stop();
    list.removeAttribute("data-flat");
    cards.forEach((card) => {
      card.style.removeProperty("top");
      card.style.removeProperty("scale");
    });
  };
}
function cover(pair) {
  const under = pick(pair, "[data-cover-under]");
  const over = pick(pair, "[data-cover-over]");
  if (!under || !over) return () => {
  };
  let from = 0;
  let length = 1;
  const value = spring(
    0,
    (raw) => {
      const amount = isCalm() ? 0 : clamp(raw);
      under.style.scale = String(1 - amount * 0.08);
      under.style.opacity = String(1 - amount * 0.65);
      over.style.borderRadius = `${((1 - smooth(between(raw, 0.55, 1))) * 35).toFixed(2)}px ${((1 - smooth(between(raw, 0.55, 1))) * 35).toFixed(2)}px 0 0`;
    },
    { stiffness: 260, damping: 36 }
  );
  const measure = () => {
    const view = window.innerHeight;
    const height = under.offsetHeight;
    under.style.top = `${Math.min(0, view - height)}px`;
    under.style.transformOrigin = `50% ${height - Math.min(view, height) / 2}px`;
    from = boxWithin(over).top - view;
    length = Math.max(1, Math.min(view, height));
  };
  let first = true;
  const update = () => {
    const next = between(window.scrollY, from, from + length);
    if (first) value.jump(next);
    else value.set(next);
    first = false;
  };
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(() => value.jump(value.target()));
  return () => {
    unwatch();
    uncalm();
    value.stop();
    ["top", "transform-origin", "scale", "opacity"].forEach(
      (name) => under.style.removeProperty(name)
    );
    over.style.removeProperty("border-radius");
  };
}
function spotlight(track) {
  const list = pick(track, "[data-spot-list]");
  const items = pickAll(track, "[data-spot]");
  const views = pickAll(track, "[data-spot-view]");
  if (!list || items.length < 2) return () => {
  };
  let step = 0;
  const paint = () => {
    const live = track.hasAttribute("data-pinned");
    const middles = items.map((item) => item.offsetTop + item.offsetHeight / 2);
    const from = Math.min(items.length - 2, Math.floor(step));
    const middle = mix(middles[from], middles[from + 1], step - from);
    list.style.translate = live ? `0 ${(middles[0] - middle).toFixed(2)}px` : "none";
    items.forEach((item, index) => {
      item.style.opacity = live ? String(mix(0.3, 1, smooth(clamp(1 - Math.abs(index - step))))) : "";
    });
    views.forEach((view, index) => {
      const shown = index === 0 ? 1 : smooth(between(step, index - 0.85, index - 0.1));
      view.style.clipPath = shown > 0.999 ? "none" : `inset(${((1 - shown) * 100).toFixed(2)}% 0 0 0)`;
      const picture = view.firstElementChild;
      if (picture) picture.style.scale = String(1.25 - 0.25 * shown);
    });
  };
  const pin = pinned(track, items.length, (next) => {
    step = clamp(next, 0, items.length - 1);
    paint();
  });
  const observer = new ResizeObserver(paint);
  observer.observe(list);
  observer.observe(track);
  paint();
  return () => {
    observer.disconnect();
    pin.stop();
    list.style.removeProperty("translate");
    items.forEach((item) => item.style.removeProperty("opacity"));
    views.forEach((view) => {
      view.style.removeProperty("clip-path");
      const picture = view.firstElementChild;
      picture?.style.removeProperty("scale");
    });
  };
}
function sideways(track) {
  const screen = pick(track, ".morph-pin-screen");
  const row = pick(track, "[data-side-row]");
  if (!screen || !row) return () => {
  };
  const drifters = pickAll(row, "[data-side-drift]");
  let middles = [];
  let from = 0;
  let travel = 0;
  let room = 1;
  let locked = false;
  const value = spring(
    0,
    (at) => {
      row.style.translate = locked ? `${(-at).toFixed(2)}px 0` : "none";
      drifters.forEach((element, index) => {
        const away = clamp((middles[index] - at - room / 2) / room, -1, 1);
        const reach = Number(element.dataset.sideDrift) || 60;
        element.style.translate = locked ? `${(away * reach).toFixed(2)}px 0` : "none";
      });
    },
    { stiffness: 230, damping: 34 }
  );
  const measure = () => {
    room = screen.clientWidth;
    travel = Math.max(0, row.scrollWidth - room);
    locked = !isCalm() && window.innerHeight >= 560 && travel > 0;
    track.toggleAttribute("data-pinned", locked);
    track.style.height = locked ? `calc(100vh + ${travel}px)` : "";
    if (locked) row.scrollLeft = 0;
    from = boxWithin(track).top;
    middles = drifters.map((element) => {
      const box = boxWithin(element, row);
      return box.left + box.width / 2;
    });
  };
  let first = true;
  const update = () => {
    const next = locked ? clamp(window.scrollY - from, 0, travel) : 0;
    if (first || !locked) value.jump(next);
    else value.set(next);
    first = false;
  };
  const focus = (event) => {
    if (!locked || !event.target.matches(":focus-visible")) {
      return;
    }
    const box = boxWithin(event.target, row);
    window.scrollTo({
      top: from + clamp(box.left + box.width / 2 - room / 2, 0, travel),
      behavior: "smooth"
    });
  };
  row.addEventListener("focusin", focus);
  const unwatch = watchLayout(measure, update);
  const uncalm = onCalmChange(() => {
    measure();
    update();
  });
  return () => {
    unwatch();
    uncalm();
    value.stop();
    row.removeEventListener("focusin", focus);
    track.removeAttribute("data-pinned");
    track.style.removeProperty("height");
    [row, ...drifters].forEach(
      (element) => element.style.removeProperty("translate")
    );
  };
}

function surface(root, initial, duration = 0.6, bounce = 0) {
  const faces = pickAll(root, ":scope > [data-face]");
  const find = (name) => faces.find((face) => face.dataset.face === name) ?? faces[0];
  let current = find(initial);
  const width = spring(
    current.offsetWidth,
    (value) => {
      root.style.width = `${Math.max(0, value)}px`;
    },
    feel(duration, bounce)
  );
  const height = spring(
    current.offsetHeight,
    (value) => {
      root.style.height = `${Math.max(0, value)}px`;
    },
    feel(duration, bounce)
  );
  const paint = () => faces.forEach((face) => {
    const active = face === current;
    face.toggleAttribute("data-active", active);
    face.inert = !active;
  });
  const fit = () => {
    width.set(current.offsetWidth);
    height.set(current.offsetHeight);
  };
  root.classList.add("morph-surface");
  root.dataset.shown = initial;
  width.jump(current.offsetWidth);
  height.jump(current.offsetHeight);
  paint();
  const observer = new ResizeObserver(fit);
  faces.forEach((face) => observer.observe(face));
  return {
    show: (name) => {
      current = find(name);
      root.dataset.shown = name;
      paint();
      fit();
    },
    stop: () => {
      observer.disconnect();
      width.stop();
      height.stop();
    }
  };
}
function follow(list, { selector = "a, button", keep = "" } = {}) {
  const across = list.dataset.followAxis === "x";
  const marker2 = document.createElement("span");
  marker2.className = "morph-follow";
  marker2.setAttribute("aria-hidden", "true");
  list.classList.add("morph-follow-list");
  list.prepend(marker2);
  const lead = { stiffness: 520, damping: 34 };
  const trail = { stiffness: 210, damping: 24 };
  let shown = false;
  const abort = new AbortController();
  const { signal } = abort;
  const near = spring(0, (value) => {
    marker2.style[across ? "left" : "top"] = `${value}px`;
  });
  const far = spring(0, (value) => {
    marker2.style[across ? "right" : "bottom"] = `${value}px`;
  });
  const mark = (item) => {
    const outer = list.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    const from = across ? inner.left - outer.left : inner.top - outer.top;
    const to = across ? outer.right - inner.right : outer.bottom - inner.bottom;
    if (across) {
      marker2.style.top = `${inner.top - outer.top}px`;
      marker2.style.height = `${inner.height}px`;
    } else {
      marker2.style.left = `${inner.left - outer.left}px`;
      marker2.style.width = `${inner.width}px`;
    }
    if (!shown) {
      near.jump(from);
      far.jump(to);
    } else {
      const forward = from > near.target();
      near.set(from, void 0, forward ? trail : lead);
      far.set(to, void 0, forward ? lead : trail);
    }
    shown = true;
    marker2.toggleAttribute("data-shown", true);
  };
  const rest = () => {
    const item = keep ? pick(list, keep) : null;
    if (item) {
      mark(item);
      return;
    }
    shown = false;
    marker2.removeAttribute("data-shown");
  };
  const touch = (event) => {
    const item = event.target.closest(selector);
    if (item && list.contains(item)) mark(item);
  };
  list.addEventListener("pointerover", touch, { signal });
  list.addEventListener("pointerdown", touch, { signal });
  list.addEventListener("focusin", touch, { signal });
  list.addEventListener("pointerleave", rest, { signal });
  list.addEventListener(
    "focusout",
    (event) => {
      if (!list.contains(event.relatedTarget)) rest();
    },
    { signal }
  );
  if (keep) rest();
  return () => {
    abort.abort();
    near.stop();
    far.stop();
    marker2.remove();
  };
}
function menu(root) {
  const button = pick(root, "[data-menu-button]");
  const card = pick(root, "[data-menu-card]");
  const body = pick(root, "[data-menu-body]");
  const shade = pick(root, "[data-menu-shade]");
  if (!button || !card || !body) throw new Error("menu markup is incomplete");
  const abort = new AbortController();
  const { signal } = abort;
  const small = button.offsetWidth;
  let open = false;
  let overflow = "";
  const amount = spring(
    0,
    (value) => {
      const width = body.offsetWidth;
      const height = Math.min(body.offsetHeight, window.innerHeight - 32);
      Object.assign(card.style, {
        width: `${mix(small, width, value)}px`,
        height: `${mix(small, height, value)}px`,
        borderRadius: `${mix(small / 2, 28, clamp(value))}px`
      });
    },
    feel(0.55, 0.22)
  );
  const set = (next, focus = false) => {
    if (open === next) return;
    open = next;
    if (open) {
      overflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = overflow;
    }
    root.toggleAttribute("data-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    body.inert = !open;
    amount.set(open ? 1 : 0);
    if (!open && focus) button.focus();
  };
  pickAll(body, "[data-menu-item]").forEach(
    (item, index) => item.style.setProperty("--order", String(index))
  );
  body.inert = true;
  button.setAttribute("aria-expanded", "false");
  amount.jump(0);
  button.addEventListener("click", () => set(!open), { signal });
  shade?.addEventListener("click", () => set(false), { signal });
  body.addEventListener(
    "click",
    (event) => {
      if (event.target.closest("a")) set(false);
    },
    { signal }
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && open) set(false, true);
    },
    { signal }
  );
  root.addEventListener(
    "focusout",
    (event) => {
      const next = event.relatedTarget;
      if (open && next && !root.contains(next)) set(false);
    },
    { signal }
  );
  return {
    set,
    stop: () => {
      set(false);
      abort.abort();
      amount.stop();
    }
  };
}
function scrubber(bar, {
  line: line2 = 0.45,
  jump = (top) => window.scrollTo({ top, behavior: "instant" })
} = {}) {
  const buttons = pickAll(bar, "[data-scrub-section]");
  const marker2 = pick(bar, "[data-scrub-marker]");
  const label = pick(bar, "[data-scrub-label]");
  if (!marker2 || !buttons.length) return () => {
  };
  const abort = new AbortController();
  const { signal } = abort;
  let stops = [];
  let edges = [];
  let place = 0;
  let drag = null;
  let suppress = false;
  const at = (values, point) => {
    const safe = clamp(point, 0, values.length - 1);
    const index = Math.min(values.length - 2, Math.floor(safe));
    return mix(values[index], values[index + 1], safe - index);
  };
  const eased = spring(
    0,
    (value) => {
      marker2.style.translate = `${at(stops, value)}px 0`;
    },
    { stiffness: 440, damping: 60 }
  );
  const measure = () => {
    const boxes = buttons.map((button) => boxWithin(button, bar));
    const final = boxes[boxes.length - 1];
    stops = [
      boxes[0].left + 12,
      ...boxes.map((box) => box.left + box.width / 2),
      final.left + final.width - 12
    ];
    const sections = buttons.map(
      (button) => (pick(document, button.dataset.scrubSection ?? "")?.getBoundingClientRect().top ?? 0) + window.scrollY
    );
    const before = bar.dataset.scrubFrom;
    const after = bar.dataset.scrubTo;
    const first = before ? pick(document, before) : null;
    const end = after ? pick(document, after) : null;
    edges = [
      first ? first.getBoundingClientRect().bottom + window.scrollY : Math.min(0, sections[0]),
      ...sections,
      end ? end.getBoundingClientRect().top + window.scrollY : document.documentElement.scrollHeight
    ];
  };
  const update = () => {
    const y = window.scrollY + window.innerHeight * line2;
    let next = 0;
    for (let index = 0; index < edges.length - 1; index++) {
      if (edges[index] > y) break;
      next = index + Math.min(
        0.999,
        (y - edges[index]) / Math.max(1, edges[index + 1] - edges[index])
      );
    }
    place = next;
    if (drag?.moving) eased.jump(next);
    else eased.set(next);
    const active = clamp(Math.floor(next) - 1, 0, buttons.length - 1);
    buttons.forEach((button, index) => {
      if (index === active) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    const name = buttons[active].textContent?.trim() ?? "";
    if (label) label.textContent = name;
    marker2.setAttribute("aria-valuenow", String(active + 1));
    marker2.setAttribute("aria-valuetext", name);
  };
  const scrub = (point) => {
    const limit = edges[edges.length - 1] - window.innerHeight;
    jump(
      clamp(
        at(edges, point) - window.innerHeight * line2,
        0,
        Math.max(0, limit)
      )
    );
  };
  const trace = (clientX) => {
    const x = clientX - bar.getBoundingClientRect().left;
    let index = 0;
    while (index < stops.length - 2 && x > stops[index + 1]) index++;
    scrub(
      index + (x - stops[index]) / Math.max(1, stops[index + 1] - stops[index])
    );
  };
  const release = () => {
    if (drag?.moving) {
      setTimeout(() => {
        suppress = false;
      }, 0);
    }
    drag = null;
    bar.removeAttribute("data-dragging");
  };
  marker2.setAttribute("role", "slider");
  marker2.setAttribute("tabindex", "0");
  marker2.setAttribute("aria-valuemin", "1");
  marker2.setAttribute("aria-valuemax", String(buttons.length));
  if (!marker2.hasAttribute("aria-label")) {
    marker2.setAttribute("aria-label", "Scroll through the page");
  }
  bar.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      suppress = false;
      drag = { id: event.pointerId, from: event.clientX, moving: false };
      window.getSelection()?.removeAllRanges();
      event.preventDefault();
    },
    { signal }
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moving) {
        if (Math.abs(event.clientX - drag.from) < 5) return;
        drag.moving = true;
        suppress = true;
        bar.toggleAttribute("data-dragging", true);
      }
      trace(event.clientX);
    },
    { signal }
  );
  window.addEventListener("pointerup", release, { signal });
  window.addEventListener("pointercancel", release, { signal });
  bar.addEventListener(
    "click",
    (event) => {
      if (!suppress) return;
      suppress = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal }
  );
  buttons.forEach(
    (button) => button.addEventListener(
      "click",
      () => pick(document, button.dataset.scrubSection ?? "")?.scrollIntoView({
        behavior: isCalm() ? "auto" : "smooth"
      }),
      { signal }
    )
  );
  marker2.addEventListener(
    "keydown",
    (event) => {
      const step = event.key === "ArrowRight" ? 0.25 : event.key === "ArrowLeft" ? -0.25 : 0;
      if (!step) return;
      event.preventDefault();
      scrub(place + step);
    },
    { signal }
  );
  const unwatch = watchLayout(measure, update);
  return () => {
    unwatch();
    abort.abort();
    eased.stop();
  };
}
var curve = (from, to, leaving, arriving, t) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return from * (2 * t3 - 3 * t2 + 1) + leaving * (t3 - 2 * t2 + t) + to * (3 * t2 - 2 * t3) + arriving * (t3 - t2);
};
var cylinderReach = (offset) => {
  const distance = Math.abs(offset);
  const reach = distance <= 1 ? curve(0, 1, 0.8, 0.5, distance) : curve(1, 0.75, 0.5, -0.82, Math.min(1, distance - 1));
  return Math.sign(offset) * reach;
};
var cylinderScale = (offset, smallest = 0.24) => smallest + (1 - smallest) * (1 + Math.cos(Math.min(2, Math.abs(offset)) * Math.PI / 2)) / 2;
function cylinder(stage2, {
  interval = 4200,
  onActive
} = {}) {
  const slides = pickAll(stage2, "[data-slide]");
  const pause = stage2.parentElement ? pick(stage2.parentElement, "[data-carousel-pause]") : null;
  const count2 = slides.length;
  const abort = new AbortController();
  const { signal } = abort;
  let reach = 1;
  let active = -1;
  let visible = false;
  let hovered = false;
  let focused = false;
  let paused = false;
  let activity = performance.now();
  let suppress = false;
  let idle;
  let wheelFrom = 0;
  let drag = null;
  const offsetOf = (index, position2) => wrap(index - position2 + count2 / 2, count2) - count2 / 2;
  const paint = (position2) => {
    slides.forEach((slide2, index) => {
      const offset = offsetOf(index, position2);
      const away = Math.abs(offset);
      Object.assign(slide2.style, {
        transform: `translateX(${(reach * cylinderReach(offset)).toFixed(2)}px) scale(${cylinderScale(offset).toFixed(4)})`,
        zIndex: String(Math.round(100 - away * 20)),
        opacity: String(1 - smooth(between(away, 1.7, 1.97)))
      });
      const detail = pick(slide2, "[data-slide-detail]");
      if (detail) {
        detail.style.opacity = String(smooth(1 - between(away, 0.08, 0.4)));
      }
    });
    const next = wrap(Math.round(position2), count2);
    if (next === active) return;
    active = next;
    slides.forEach((slide2, index) => {
      slide2.inert = index !== active;
      slide2.toggleAttribute("data-active", index === active);
    });
    onActive?.(active);
  };
  const position = spring(0, paint, feel(0.7));
  const touch = () => {
    activity = performance.now();
  };
  const settle = (to, velocity = 0, glide = false) => position.set(
    to,
    velocity,
    glide ? feel(1.4) : feel(0.7, velocity ? 0.12 : 0)
  );
  const measure = () => {
    const card = slides[0]?.offsetWidth ?? 0;
    reach = window.innerWidth < 768 ? window.innerWidth * 0.58 : Math.max(1, stage2.clientWidth / 2 - card * 0.31);
    paint(position.get());
  };
  const observer = new ResizeObserver(measure);
  observer.observe(stage2);
  const watcher = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      touch();
    },
    { threshold: 0.35 }
  );
  watcher.observe(stage2);
  const timer = setInterval(() => {
    if (isCalm() || paused) return;
    const now = performance.now();
    if (!visible || document.hidden || hovered || focused || drag) {
      activity = Math.max(activity, now - interval / 2);
      return;
    }
    if (now - activity < interval) return;
    activity = now;
    settle(Math.round(position.target()) + 1, 0, true);
  }, 100);
  stage2.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      position.stop();
      touch();
      suppress = false;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        originX: event.clientX,
        origin: position.get(),
        moving: false,
        trail: [{ x: event.clientX, time: event.timeStamp }]
      };
    },
    { signal }
  );
  stage2.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moving) {
        const across = Math.abs(event.clientX - drag.x);
        const down = Math.abs(event.clientY - drag.y);
        if (across < 8 || across < down) return;
        drag.moving = true;
        drag.originX = event.clientX;
        suppress = true;
        stage2.setPointerCapture(event.pointerId);
      }
      drag.trail.push({ x: event.clientX, time: event.timeStamp });
      drag.trail = drag.trail.filter(
        (point) => event.timeStamp - point.time < 100
      );
      position.jump(
        drag.origin - (event.clientX - drag.originX) / (reach * 1.08)
      );
    },
    { signal }
  );
  const release = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { moving, origin, trail } = drag;
    drag = null;
    touch();
    if (!moving) {
      settle(Math.round(position.get()));
      return;
    }
    const recent = trail.filter((point) => event.timeStamp - point.time < 100);
    const first = recent[0];
    const final = recent[recent.length - 1];
    const elapsed = first && final ? final.time - first.time : 0;
    const velocity = elapsed ? -(final.x - first.x) / elapsed * (1e3 / (reach * 1.08)) : 0;
    const from = Math.round(origin);
    const moved = position.get() - origin;
    const projected = Math.round(position.get() + velocity * 0.2);
    const next = projected === from && Math.abs(moved) > 0.15 ? from + Math.sign(moved) : projected;
    settle(clamp(next, from - 2, from + 2), velocity);
  };
  stage2.addEventListener("pointerup", release, { signal });
  stage2.addEventListener("pointercancel", release, { signal });
  stage2.addEventListener("dragstart", (event) => event.preventDefault(), {
    signal
  });
  stage2.addEventListener(
    "click",
    (event) => {
      if (suppress) {
        suppress = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const box = stage2.getBoundingClientRect();
      const hit = slides.map((slide2, index) => ({
        index,
        box: slide2.getBoundingClientRect(),
        depth: Number(slide2.style.zIndex)
      })).filter(
        (item) => event.clientX >= item.box.left && event.clientX <= item.box.right && event.clientY >= item.box.top && event.clientY <= item.box.bottom
      ).sort((a, b) => b.depth - a.depth)[0];
      if (!hit || !box.width || hit.index === active) return;
      touch();
      const from = Math.round(position.get());
      settle(from + offsetOf(hit.index, from));
    },
    { capture: true, signal }
  );
  stage2.addEventListener(
    "wheel",
    (event) => {
      const sideways2 = event.shiftKey && !event.deltaX;
      const delta = sideways2 ? event.deltaY : event.deltaX;
      if (!sideways2 && Math.abs(delta) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      event.stopPropagation();
      touch();
      if (idle === void 0) wheelFrom = Math.round(position.get());
      position.jump(
        position.get() + (event.deltaMode === 1 ? delta * 32 : delta) / (reach * 1.08)
      );
      clearTimeout(idle);
      idle = setTimeout(() => {
        idle = void 0;
        const moved = position.get() - wheelFrom;
        const nearest = Math.round(position.get());
        settle(
          nearest === wheelFrom && Math.abs(moved) > 0.15 ? wheelFrom + Math.sign(moved) : nearest
        );
      }, 130);
    },
    { passive: false, signal }
  );
  stage2.addEventListener(
    "keydown",
    (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      touch();
      settle(Math.round(position.target()) + step);
    },
    { signal }
  );
  stage2.addEventListener(
    "pointerover",
    (event) => {
      hovered = event.pointerType === "mouse" && event.target.closest("[data-slide]") !== null;
    },
    { signal }
  );
  stage2.addEventListener(
    "pointerleave",
    () => {
      hovered = false;
    },
    { signal }
  );
  stage2.addEventListener(
    "focusin",
    (event) => {
      focused = event.target.matches(":focus-visible");
    },
    { signal }
  );
  stage2.addEventListener(
    "focusout",
    () => {
      focused = false;
    },
    { signal }
  );
  pause?.addEventListener(
    "click",
    () => {
      paused = !paused;
      pause.textContent = paused ? "Play" : "Pause";
      touch();
    },
    { signal }
  );
  measure();
  return {
    go: (to) => {
      touch();
      const from = Math.round(position.get());
      settle(from + offsetOf(to, from));
    },
    stop: () => {
      abort.abort();
      observer.disconnect();
      watcher.disconnect();
      clearInterval(timer);
      clearTimeout(idle);
      position.stop();
    }
  };
}
function preview(list, { selector = "[data-preview-item]" } = {}) {
  const card = pick(list, "[data-preview-card]");
  if (!card) return () => {
  };
  const items = pickAll(list, selector);
  const pictures = Array.from(card.children);
  const abort = new AbortController();
  const { signal } = abort;
  const chase = { stiffness: 210, damping: 27 };
  let open = false;
  let point = { x: 0, y: 0 };
  const place = () => {
    const lean = isCalm() ? 0 : clamp((x.target() - x.get()) / 28, -7, 7);
    card.style.translate = `${x.get().toFixed(2)}px ${y.get().toFixed(2)}px`;
    card.style.rotate = `${lean.toFixed(2)}deg`;
  };
  const x = spring(0, () => place(), chase);
  const y = spring(0, () => place(), chase);
  const roll = spring(
    0,
    (value) => pictures.forEach((picture, index) => {
      picture.style.translate = `0 ${((index - value) * 100).toFixed(2)}%`;
    }),
    { stiffness: 190, damping: 27 }
  );
  const shown = spring(
    0,
    (value) => {
      const amount = clamp(value);
      card.style.clipPath = amount > 0.999 ? "none" : `inset(${((1 - amount) * 50).toFixed(2)}% 0% round var(--morph-preview-radius, 14px))`;
      card.style.visibility = amount > 2e-3 ? "visible" : "hidden";
    },
    feel(0.45)
  );
  const aim = (instant) => {
    const outer = list.getBoundingClientRect();
    const half = card.offsetWidth / 2;
    const nextX = clamp(point.x - outer.left, half, Math.max(half, outer.width - half)) - half;
    const nextY = point.y - outer.top - card.offsetHeight / 2;
    if (instant) {
      x.jump(nextX);
      y.jump(nextY);
    } else {
      x.set(nextX);
      y.set(nextY);
    }
  };
  const show = (item) => {
    const index = items.indexOf(item);
    if (index < 0 || !pictures[index]) return;
    items.forEach(
      (other) => other.toggleAttribute("data-preview-on", other === item)
    );
    if (open) roll.set(index);
    else roll.jump(index);
    aim(!open && shown.get() < 0.05);
    open = true;
    shown.set(1);
  };
  const hide = () => {
    open = false;
    items.forEach((item) => item.removeAttribute("data-preview-on"));
    shown.set(0);
  };
  const itemAt = (event) => event.target.closest(selector);
  list.classList.add("morph-preview");
  card.setAttribute("aria-hidden", "true");
  shown.jump(0);
  roll.jump(0);
  list.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      point = { x: event.clientX, y: event.clientY };
      const item = itemAt(event);
      if (item && !item.hasAttribute("data-preview-on")) show(item);
      else if (open) aim(false);
    },
    { signal }
  );
  list.addEventListener(
    "pointerover",
    (event) => {
      if (event.pointerType !== "mouse") return;
      point = { x: event.clientX, y: event.clientY };
      const item = itemAt(event);
      if (item) show(item);
    },
    { signal }
  );
  list.addEventListener("pointerleave", hide, { signal });
  list.addEventListener(
    "focusin",
    (event) => {
      const item = itemAt(event);
      if (!item || !event.target.matches(":focus-visible")) {
        return;
      }
      const box = item.getBoundingClientRect();
      point = { x: box.right, y: box.top + box.height / 2 };
      show(item);
    },
    { signal }
  );
  list.addEventListener(
    "focusout",
    (event) => {
      if (!list.contains(event.relatedTarget)) hide();
    },
    { signal }
  );
  window.addEventListener("scroll", () => open && aim(false), {
    signal,
    passive: true
  });
  return () => {
    abort.abort();
    [x, y, roll, shown].forEach((value) => value.stop());
    items.forEach((item) => item.removeAttribute("data-preview-on"));
    list.classList.remove("morph-preview");
    card.removeAttribute("style");
    pictures.forEach((picture) => picture.style.removeProperty("translate"));
  };
}

var POINTS = 14;
function bowedShape(value, amount) {
  const depth = Math.abs(value) * amount * 100;
  const down = value > 0;
  const top = [];
  const bottom = [];
  for (let index = 0; index <= POINTS; index++) {
    const along = index / POINTS;
    const middle = 4 * along * (1 - along);
    const x = (along * 100).toFixed(2);
    top.push(`${x}% ${(depth * (down ? middle : 1 - middle)).toFixed(3)}%`);
    bottom.unshift(
      `${x}% ${(100 - depth * (down ? 1 - middle : middle)).toFixed(3)}%`
    );
  }
  return `polygon(${[...top, ...bottom].join(", ")})`;
}
function bend(element, { amount = 0.08, zoom = 0.05 } = {}) {
  const inner = element.firstElementChild;
  let near = false;
  let lastTop = window.scrollY;
  let lastTime = performance.now();
  let timer;
  const value = spring(
    0,
    (now) => {
      element.style.clipPath = Math.abs(now) < 2e-3 ? "none" : bowedShape(clamp(now, -1, 1), amount);
      if (inner) inner.style.scale = String(1 + Math.abs(now) * zoom);
    },
    { stiffness: 130, damping: 22 }
  );
  const scroll = () => {
    const top = window.scrollY;
    const time = performance.now();
    const speed = (top - lastTop) / clamp(time - lastTime, 16, 100);
    lastTop = top;
    lastTime = time;
    if (!near || isCalm()) return;
    value.set(clamp(speed / 3, -1, 1));
    clearTimeout(timer);
    timer = setTimeout(() => value.set(0), 90);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      near = entries[entries.length - 1].isIntersecting;
      if (!near) value.jump(0);
    },
    { rootMargin: "10%" }
  );
  observer.observe(element);
  window.addEventListener("scroll", scroll, { passive: true });
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", scroll);
    clearTimeout(timer);
    value.jump(0);
    element.style.clipPath = "";
    if (inner) inner.style.scale = "";
  };
}
function tint(root = document) {
  const sections = pickAll(root, "[data-tint]");
  const page = document.documentElement;
  let areas = [];
  let shown = -1;
  const measure = () => {
    areas = sections.map((section) => {
      const { top, height } = boxWithin(section);
      return {
        from: top,
        to: top + height,
        paper: section.dataset.tint ?? "",
        ink: section.dataset.tintInk ?? ""
      };
    });
    shown = -2;
  };
  const update = () => {
    const line2 = window.scrollY + window.innerHeight * 0.55;
    const next = areas.findIndex(({ from, to }) => line2 >= from && line2 < to);
    if (next === shown) return;
    shown = next;
    page.style.backgroundColor = areas[next]?.paper ?? "";
    page.style.color = areas[next]?.ink ?? "";
  };
  const unwatch = watchLayout(measure, update);
  const timer = requestAnimationFrame(() => page.classList.add("morph-tint"));
  return () => {
    unwatch();
    cancelAnimationFrame(timer);
    page.classList.remove("morph-tint");
    page.style.backgroundColor = "";
    page.style.color = "";
  };
}
async function swap(update) {
  if (isCalm() || typeof document.startViewTransition !== "function") {
    await update();
    return;
  }
  const transition = document.startViewTransition(update);
  transition.ready.catch(() => {
  });
  await transition.updateCallbackDone;
}
export {
  bend,
  between,
  bowedShape,
  boxWithin,
  clamp,
  cover,
  cylinder,
  cylinderReach,
  cylinderScale,
  effects,
  expand,
  feel,
  flyInto,
  follow,
  inset,
  isCalm,
  menu,
  mix,
  numberFormat,
  onCalmChange,
  onTick,
  pick,
  pickAll,
  pile,
  pilePose,
  pinned,
  planPile,
  preview,
  respectReducedMotion,
  restAt,
  scrubber,
  shapes,
  sideways,
  slideshow,
  smooth,
  smoother,
  spotlight,
  spring,
  stack,
  staggered,
  start,
  stepAt,
  surface,
  swap,
  tear,
  tint,
  traveller,
  watchLayout,
  wrap
};
