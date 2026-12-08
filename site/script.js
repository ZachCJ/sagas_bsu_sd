(function initSiteInteractions() {
  /**
   * Shared filter helper for button-driven resource lists (API explorer & preview gallery).
   */
  function initGroupFilter({
    buttonAttr,
    itemAttr,
    statusId,
    singularLabel,
    pluralLabel,
  }) {
    const buttons = document.querySelectorAll(`[${buttonAttr}]`);
    const items = document.querySelectorAll(`[${itemAttr}]`);
    const statusEl = document.getElementById(statusId);

    if (!buttons.length || !items.length) {
      return;
    }

    function applyFilter(selectedGroup) {
      let visibleCount = 0;

      items.forEach((item) => {
        const group = item.getAttribute(itemAttr);
        const matches = selectedGroup === "all" || group === selectedGroup;
        item.hidden = !matches;
        if (matches) {
          visibleCount += 1;
        }
      });

      buttons.forEach((button) => {
        const isSelected = button.getAttribute(buttonAttr) === selectedGroup;
        button.setAttribute("aria-pressed", String(isSelected));
      });

      if (statusEl) {
        const noun = visibleCount === 1 ? singularLabel : pluralLabel;
        statusEl.textContent = `Showing ${visibleCount} ${noun}.`;
      }
    }

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        applyFilter(button.getAttribute(buttonAttr) || "all");
      });
    });

    applyFilter("all");
  }

  function initPreviewLightbox() {
    const dialog = document.getElementById("preview-lightbox");
    const imageEl = document.getElementById("lightbox-image");
    const titleEl = document.getElementById("lightbox-title");
    const captionEl = document.getElementById("lightbox-caption");
    const closeBtn = document.getElementById("lightbox-close");
    const triggers = document.querySelectorAll("[data-lightbox-src]");

    if (
      !(dialog instanceof HTMLDialogElement) ||
      !(imageEl instanceof HTMLImageElement) ||
      !triggers.length
    ) {
      return;
    }

    triggers.forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const src = trigger.getAttribute("data-lightbox-src") || "";
        const title = trigger.getAttribute("data-lightbox-title") || "";
        const caption = trigger.getAttribute("data-lightbox-caption") || "";
        const thumb = trigger.querySelector("img");

        imageEl.src = src;
        imageEl.alt = thumb ? thumb.alt : title;
        if (titleEl) titleEl.textContent = title;
        if (captionEl) captionEl.textContent = caption;

        dialog.showModal();
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        dialog.close();
      });
    }

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    dialog.addEventListener("close", () => {
      imageEl.removeAttribute("src");
      imageEl.alt = "";
    });
  }

  initGroupFilter({
    buttonAttr: "data-api-filter",
    itemAttr: "data-api-group",
    statusId: "api-filter-status",
    singularLabel: "endpoint",
    pluralLabel: "endpoints",
  });

  initGroupFilter({
    buttonAttr: "data-preview-filter",
    itemAttr: "data-preview-group",
    statusId: "preview-filter-status",
    singularLabel: "screenshot",
    pluralLabel: "screenshots",
  });

  initPreviewLightbox();
})();
