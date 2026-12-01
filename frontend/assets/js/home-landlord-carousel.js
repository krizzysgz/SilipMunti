document.addEventListener("DOMContentLoaded", () => {
        const rail = document.getElementById("verified-landlords");
        const prev = document.getElementById("landlord-prev");
        const next = document.getElementById("landlord-next");

        if (!rail || !prev || !next) return;

        function updateArrows() {
          if (rail.getAttribute("aria-busy") === "true") {
            prev.disabled = next.disabled = true;
            return;
          }
          const maxScroll = rail.scrollWidth - rail.clientWidth;

          prev.disabled = rail.scrollLeft <= 2;
          next.disabled = rail.scrollLeft >= maxScroll - 2;
        }

        function scrollLandlords(direction) {
          const card = rail.querySelector(".home-landlord-card");
          if (!card) return;

          const gap = parseFloat(getComputedStyle(rail).gap) || 18;
          const distance = card.getBoundingClientRect().width + gap;

          rail.scrollBy({
            left: direction * distance,
            behavior: "smooth",
          });
        }

        prev.addEventListener("click", () => scrollLandlords(-1));
        next.addEventListener("click", () => scrollLandlords(1));

        rail.addEventListener("scroll", updateArrows, { passive: true });
        window.addEventListener("resize", updateArrows);

        new MutationObserver(updateArrows).observe(rail, {
          childList: true,
          attributes: true,
          attributeFilter: ["aria-busy"],
        });

        updateArrows();
      });
