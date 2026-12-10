(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const body = document.body;
  const boot = document.querySelector(".boot");
  const bootBar = document.querySelector(".boot__bar span");

  function finishBoot() {
    if (boot) boot.classList.add("is-done");
    body.classList.remove("is-loading");
    body.classList.add("is-ready");
  }

  if (reduceMotion) {
    finishBoot();
  } else {
    body.classList.add("is-loading");
    let p = 0;
    const tick = window.setInterval(() => {
      p = Math.min(100, p + 10 + Math.random() * 16);
      if (bootBar) bootBar.style.width = `${p}%`;
      if (p >= 100) {
        window.clearInterval(tick);
        window.setTimeout(finishBoot, 160);
      }
    }, 55);
    window.setTimeout(() => {
      if (bootBar) bootBar.style.width = "100%";
      window.clearInterval(tick);
      finishBoot();
    }, 880);
  }

  const themeBtn = document.querySelector(".theme-toggle");
  const applyTheme = (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    if (themeBtn) {
      themeBtn.setAttribute("aria-label", theme === "light" ? "Switch to dark mode" : "Switch to light mode");
    }
    try {
      localStorage.setItem("vera-theme", theme);
    } catch (err) {
      /* private mode */
    }
  };
  if (themeBtn) {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(next);
    });
  }

  const progress = document.querySelector(".scroll-progress span");
  const nav = document.querySelector(".nav");

  const onScroll = () => {
    if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 12);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
    }
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  let lenis = null;
  window.veraScroll = {
    pause() {
      if (lenis) lenis.stop();
    },
    resume() {
      const menuOpen = document.querySelector(".nav__toggle")?.getAttribute("aria-expanded") === "true";
      if (menuOpen || document.documentElement.classList.contains("is-scroll-locked")) return;
      if (lenis) lenis.start();
    },
  };
  const startLenis = () => {
    if (reduceMotion || typeof Lenis === "undefined" || lenis) return;
    const root = document.documentElement;
    root.classList.add("lenis", "lenis-smooth");
    lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      infinite: false,
      autoResize: true,
    });
    lenis.on("scroll", onScroll);
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
    if (root.classList.contains("is-scroll-locked")) lenis.stop();
    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || link.hasAttribute("data-book")) return;
      const id = link.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -80, duration: 1.4 });
    });
    window.addEventListener("load", () => lenis.resize());
  };
  if (!reduceMotion) {
    if (typeof Lenis !== "undefined") startLenis();
    else {
      const lenisScript = document.createElement("script");
      lenisScript.src = "https://unpkg.com/lenis@1.1.18/dist/lenis.min.js";
      lenisScript.onload = startLenis;
      document.head.appendChild(lenisScript);
    }
  }

  const toggle = document.querySelector(".nav__toggle");
  const mobile = document.querySelector(".nav__mobile");
  if (toggle && mobile) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      mobile.classList.toggle("is-open", !open);
      body.style.overflow = open ? "" : "hidden";
      if (lenis) {
        if (open) lenis.start();
        else lenis.stop();
      }
    });
    mobile.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        toggle.setAttribute("aria-expanded", "false");
        mobile.classList.remove("is-open");
        body.style.overflow = "";
        if (lenis) lenis.start();
      });
    });
  }

  const addRoll = (el) => {
    if (el.querySelector(":scope > .roll")) return;
    const label = [...el.childNodes]
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!label) return;
    const roll = document.createElement("span");
    roll.className = "roll";
    const inner = document.createElement("span");
    inner.dataset.text = label;
    inner.textContent = label;
    roll.appendChild(inner);
    [...el.childNodes].forEach((node) => {
      if (node.nodeType === 3) node.remove();
    });
    el.insertBefore(roll, el.firstChild);
  };

  document.querySelectorAll(".nav__links a, .nav__mobile a:not(.btn)").forEach(addRoll);
  document.querySelectorAll(".btn").forEach((btn) => {
    if (!btn.querySelector(":scope > .btn__ripple")) {
      const ripple = document.createElement("span");
      ripple.className = "btn__ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.innerHTML = "<span></span>";
      btn.prepend(ripple);
    }
    addRoll(btn);
    const roll = btn.querySelector(":scope > .roll");
    const lead = btn.querySelector(":scope > .btn__lead");
    const trail = btn.querySelector(":scope > .btn__arr");
    if (roll && lead) btn.insertBefore(lead, roll);
    if (roll && trail) btn.appendChild(trail);
  });

  document.querySelectorAll("[data-split]").forEach((el) => {
    if (reduceMotion) return;
    const text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.innerHTML = text
      .split(/\s+/)
      .map((word, i) => `<span class="word" style="--i:${i}"><span>${word}</span></span>`)
      .join(" ");
  });

  const reveals = document.querySelectorAll(".reveal");
  if (reveals.length && !reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".btn--magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.16}px, ${y * 0.2}px) scaleX(1.02)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  const cursor = document.querySelector(".cursor");
  const cursorDot = document.querySelector(".cursor__dot");
  const liftCursor = () => {
    [cursor, cursorDot].forEach((el) => {
      if (!el || typeof el.showPopover !== "function") return;
      if (!el.hasAttribute("popover")) el.setAttribute("popover", "manual");
      try {
        if (el.matches(":popover-open")) el.hidePopover();
        el.showPopover();
      } catch (err) {
        /* already open or unsupported */
      }
    });
  };
  window.veraCursor = { lift: liftCursor };

  if (cursor && cursorDot && finePointer && !reduceMotion) {
    body.classList.add("has-cursor");
    liftCursor();
    let x = 0;
    let y = 0;
    let cx = 0;
    let cy = 0;
    window.addEventListener(
      "pointermove",
      (e) => {
        x = e.clientX;
        y = e.clientY;
        cursorDot.style.transform = `translate(${x}px, ${y}px)`;
      },
      { passive: true }
    );
    const loop = () => {
      cx += (x - cx) * 0.18;
      cy += (y - cy) * 0.18;
      cursor.style.transform = `translate(${cx}px, ${cy}px)`;
      requestAnimationFrame(loop);
    };
    loop();

    document.addEventListener("pointerover", (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== "function") return;
      const onProject = target.closest(".work-item");
      const onNavOrButton = target.closest(".btn, button, .nav, .nav__mobile");
      if (onNavOrButton && !onProject) {
        body.classList.add("cursor-dot");
        body.classList.remove("cursor-hover", "cursor-project");
        return;
      }
      body.classList.remove("cursor-dot");
      if (target.closest("a, button, .work-item, input, textarea")) {
        body.classList.add("cursor-hover");
        body.classList.toggle("cursor-project", !!onProject);
      } else {
        body.classList.remove("cursor-hover", "cursor-project");
      }
    });
  }

  const form = document.querySelector(".form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      form.querySelectorAll("input, textarea, button").forEach((el) => {
        el.disabled = true;
      });
      if (btn) {
        const label = btn.querySelector(".roll > span");
        if (label) {
          label.textContent = "Message sent ✓";
          label.dataset.text = "Message sent ✓";
        } else {
          btn.textContent = "Message sent ✓";
        }
      }
      form.classList.add("is-sent");
    });
  }

  document.querySelectorAll("[data-year]").forEach((year) => {
    year.textContent = String(new Date().getFullYear());
  });

  document.querySelectorAll(".footer-top").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (lenis) lenis.scrollTo(0, { duration: 1.4 });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  const footerReveals = [...document.querySelectorAll("[data-footer-reveal]")];
  if (footerReveals.length) {
    const revealFooterEl = (el) => el.classList.add("is-in");
    if (reduceMotion) {
      footerReveals.forEach(revealFooterEl);
    } else {
      const checkFooterReveal = () => {
        const vh = window.innerHeight || 0;
        footerReveals.forEach((el) => {
          if (el.classList.contains("is-in")) return;
          const rect = el.getBoundingClientRect();
          if (rect.top < vh * 0.88 && rect.bottom > 48) revealFooterEl(el);
        });
      };
      const runFooterReveal = () => window.requestAnimationFrame(checkFooterReveal);
      runFooterReveal();
      window.addEventListener("scroll", runFooterReveal, { passive: true });
      window.addEventListener("resize", runFooterReveal);
      window.setTimeout(runFooterReveal, 200);
      window.setTimeout(runFooterReveal, 900);
      if ("IntersectionObserver" in window) {
        const fio = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                revealFooterEl(entry.target);
                fio.unobserve(entry.target);
              }
            });
          },
          { rootMargin: "0px 0px -4% 0px", threshold: 0.05 }
        );
        footerReveals.forEach((el) => fio.observe(el));
      }
    }
  }

  const footerForm = document.querySelector(".footer-news__form");
  if (footerForm) {
    footerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      footerForm.classList.add("is-sent");
      const btn = footerForm.querySelector(".footer-news__submit");
      footerForm.querySelectorAll("input, button").forEach((el) => {
        el.disabled = true;
      });
      if (btn) btn.setAttribute("aria-label", "Sent");
      const note = footerForm.querySelector(".footer-news__note");
      if (note) note.textContent = "Thanks — this demo does not send mail yet.";
    });
  }

  /* Toolkit marquee: even copies, always wider than the row (no empty right gap) */
  const fillToolkitTracks = () => {
    document.querySelectorAll("[data-tk-track]").forEach((track) => {
      const row = track.closest(".tk-row");
      if (!row) return;

      let base = track._tkBase;
      if (!base) {
        base = [...track.children]
          .filter((el) => !el.hasAttribute("aria-hidden"))
          .map((el) => el.cloneNode(true));
        if (!base.length) {
          base = [...track.children].map((el) => {
            const c = el.cloneNode(true);
            c.removeAttribute("aria-hidden");
            return c;
          });
        }
        track._tkBase = base;
      }
      if (!base.length) return;

      track.replaceChildren();
      let sets = 0;
      const appendSet = (hidden) => {
        base.forEach((el) => {
          const clone = el.cloneNode(true);
          if (hidden) clone.setAttribute("aria-hidden", "true");
          else clone.removeAttribute("aria-hidden");
          track.appendChild(clone);
        });
        sets += 1;
      };

      appendSet(false);
      appendSet(true);
      while (track.scrollWidth < row.clientWidth * 2.15 && sets < 10) {
        appendSet(true);
        appendSet(true); // keep even set count for translateX(-50%)
      }
    });
  };

  fillToolkitTracks();
  let tkResizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(tkResizeTimer);
      tkResizeTimer = window.setTimeout(fillToolkitTracks, 120);
    },
    { passive: true }
  );

  /* Platform-style ticker: auto marquee + vertical-scroll linked offset */
  const megaTrack = document.querySelector("[data-mega-track]");
  if (megaTrack && !reduceMotion) {
    let half = 0;
    let base = 0;
    let scrollBoost = 0;
    let lastScrollY = window.scrollY;
    let raf = 0;

    const measure = () => {
      const items = megaTrack.querySelectorAll(".footer-mega__item");
      if (items.length < 2) {
        half = megaTrack.scrollWidth / 2;
        return;
      }
      const mid = Math.floor(items.length / 2);
      half = items[mid].offsetLeft || megaTrack.scrollWidth / 2;
    };

    const render = () => {
      if (!half) measure();
      base += 0.55;
      const x = -((base + scrollBoost) % (half || 1));
      megaTrack.style.transform = `translate3d(${x}px, 0, 0)`;
      raf = window.requestAnimationFrame(render);
    };

    measure();
    window.addEventListener(
      "resize",
      () => {
        measure();
      },
      { passive: true }
    );
    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY;
        scrollBoost += (y - lastScrollY) * 0.45;
        lastScrollY = y;
      },
      { passive: true }
    );
    raf = window.requestAnimationFrame(render);
  }
})();
