(() => {
  "use strict";

  if (window.SilipMuntiHomeInitialized) {
    return;
  }

  window.SilipMuntiHomeInitialized = true;

  const API_BASE = `${window.SilipMuntiPaths.base}/api`;
  const FRONTEND_BASE = `${window.SilipMuntiPaths.base}/site`;

  const endpoints = {
    rankings: `${API_BASE}/home/get-rankings.php`,
    listings: `${API_BASE}/listings/get-all.php`,
    rentalTypes: `${API_BASE}/rental-types/get-all.php`,
    verifiedLandlords: `${API_BASE}/landlord/get-verified.php?limit=4`,
    addFavorite: `${API_BASE}/renter/add-favorite.php`,
    getFavorites: `${API_BASE}/renter/get-favorites.php`,
    removeFavorite: `${API_BASE}/renter/remove-favorite.php`,
    reviews: `${API_BASE}/reviews/get-all.php`,
  };

  const consumedInitialData = new Set();
  async function initialHomeResponse(key) {
    const data = window.SilipMuntiSession?.getPageData(key);
    if (data && !consumedInitialData.has(key)) {
      consumedInitialData.add(key);
      return { ok: true, json: async () => data };
    }
    return fetch(endpoints[key], { credentials: "include", cache: "no-store" });
  }

  const propertySearchForm = document.querySelector("#property-search-form");
  const propertyTypeSelect = document.querySelector("#search-type");
  const featuredListings = document.querySelector("#featured-listings");
  const featuredMessage = document.querySelector("#featured-listings-message");
  const newlyAddedListings = document.querySelector("#newly-added-listings");
  const newlyAddedMessage = document.querySelector("#newly-added-message");
  const popularLocations = document.querySelector("#popular-locations");
  const verifiedLandlords = document.querySelector("#verified-landlords");
  const reviewCarousel = document.querySelector("#review-carousel");
  const newlyPreviousButton = document.querySelector("#newly-prev");
  const newlyNextButton = document.querySelector("#newly-next");

  const rankingSections = [
    {
      key: "top_landlords",
      id: "top-rated-landlords",
      messageId: "top-rated-landlords-message",
    },
    {
      key: "top_listings",
      id: "top-landlord-listings",
      messageId: "top-landlord-listings-message",
    },
    {
      key: "most_favorited",
      id: "most-favorited-listings",
      messageId: "most-favorited-listings-message",
    },
  ];
  let homepageRankings = null;
  let rankingsError = "";
  let rankingsRequest = 0;

  const favoriteListingIds = new Set();
  const pendingFavoriteIds = new Set();
  let currentUser = null;
  let allListings = [];
  let listingsLoadFailed = false;
  let reviewsLoadFailed = false;
  let landlordsLoadFailed = false;
  let newlyAddedIndex = 0;
  let reviews = [];
  let verifiedLandlordList = [];

  const barangays = [
    "Alabang",
    "Ayala Alabang",
    "Bayanan",
    "Buli",
    "Cupang",
    "Poblacion",
    "Putatan",
    "Sucat",
    "Tunasan",
  ];

  // Fallback images used for location cards whose barangay has no listings yet.
  // Add more paths here if you have additional generic/stock property photos —
  // they will cycle across the empty cards.
  const placeholderLocationImages = [
    `${FRONTEND_BASE}/assets/images/property-placeholder.svg`,
  ];

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatPrice(price) {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      maximumFractionDigits: 0,
    }).format(Number(price) || 0);
  }

  function formatMemberSince(value) {
    if (!value) return "Recently joined";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return "Recently joined";

    return new Intl.DateTimeFormat("en-PH", {
      month: "short",
      year: "numeric",
    }).format(date);
  }

  function parseListData(value) {
    if (Array.isArray(value)) return value;
    if (typeof value !== "string" || value.trim() === "") return [];

    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  function getListingImage(listing) {
    return (
      listing.primary_image ||
      listing.image_url ||
      listing.images?.[0]?.image_url ||
      `${FRONTEND_BASE}/assets/images/property-placeholder.svg`
    );
  }

  function getProfilePictureUrl(profilePicture) {
    if (!profilePicture) {
      return `${FRONTEND_BASE}/assets/images/default-profile.svg`;
    }

    if (
      /^https?:\/\//i.test(profilePicture) ||
      String(profilePicture).startsWith("/")
    ) {
      return profilePicture;
    }

    return `${API_BASE}/${String(profilePicture).replace(/^\/+/, "")}`;
  }

  function getListingDate(listing) {
    const value = listing.created_at || listing.updated_at || "";
    const date = new Date(String(value).replace(" ", "T"));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function isWithinSevenDays(listing) {
    const date = getListingDate(listing);
    if (!date) return false;

    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    return Date.now() - date.getTime() <= sevenDays;
  }

  function getDayKey() {
    const date = new Date();
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  }

  function seededShuffle(items, seedText) {
    const list = [...items];
    let seed = 0;

    for (let index = 0; index < seedText.length; index += 1) {
      seed = (seed * 31 + seedText.charCodeAt(index)) >>> 0;
    }

    for (let index = list.length - 1; index > 0; index -= 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const randomIndex = seed % (index + 1);
      [list[index], list[randomIndex]] = [list[randomIndex], list[index]];
    }

    return list;
  }

  async function initializeCurrentUser() {
    try {
      currentUser = await window.SilipMuntiSession?.getCurrentUser?.();
    } catch (error) {
      currentUser = null;
    }

    await window.SilipMuntiSiteNavbar?.initialize?.();
  }

  async function loadFavoriteListingIds() {
    favoriteListingIds.clear();

    if (!currentUser || currentUser.role !== "renter") return;

    try {
      const response = await fetch(endpoints.getFavorites, {
        credentials: "include",
        cache: "no-store",
      });
      const result = await response.json();
      const favorites = result.data?.favorites ?? [];

      if (response.ok && result.success && Array.isArray(favorites)) {
        favorites.forEach((favorite) => {
          favoriteListingIds.add(Number(favorite.listing_id));
        });
      }
    } catch (error) {
      // Favorites are optional when unavailable.
    }
  }

  function updateFavoriteButton(button, listingId) {
    button.disabled = pendingFavoriteIds.has(Number(listingId));
    const isFavorite = favoriteListingIds.has(Number(listingId));
    button.classList.toggle("active", isFavorite);
    button.setAttribute("aria-pressed", String(isFavorite));
    button.innerHTML = isFavorite
      ? '<i class="fa-solid fa-heart"></i>'
      : '<i class="fa-regular fa-heart"></i>';
    button.setAttribute(
      "aria-label",
      isFavorite ? "Remove from favorites" : "Add to favorites",
    );
  }

  async function toggleFavorite(listingId, button) {
    if (!currentUser) {
      window.SilipMuntiSession?.showLoginPrompt({
        title: "Save this property",
        message:
          "Sign in using a renter account to add this rental to your favorites.",
      });
      return;
    }

    if (currentUser.role !== "renter") {
      await window.SilipModal.warning({
        title: "Renter account required",
        message: "Only renter accounts can save properties.",
      });
      return;
    }

    const normalizedListingId = Number(listingId);
    if (pendingFavoriteIds.has(normalizedListingId)) return;
    pendingFavoriteIds.add(normalizedListingId);
    document
      .querySelectorAll(
        `.favorite-button[data-listing-id="${normalizedListingId}"]`,
      )
      .forEach((item) => {
        item.disabled = true;
      });
    const isFavorite = favoriteListingIds.has(normalizedListingId);

    button.disabled = true;

    try {
      if (!window.SilipMuntiSession?.secureFetch) {
        throw new Error(
          "Request security is unavailable. Refresh the page and try again.",
        );
      }

      const response = await window.SilipMuntiSession.secureFetch(
        isFavorite ? endpoints.removeFavorite : endpoints.addFavorite,
        {
          method: isFavorite ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ listing_id: normalizedListingId }),
        },
      );
      const result = await response.json();

      if (response.status === 401) {
        currentUser = null;
        window.SilipMuntiSession?.showLoginPrompt({
          title: "Your session has ended",
          message: "Sign in again to update your saved properties.",
        });
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update favorite.");
      }

      if (isFavorite) {
        favoriteListingIds.delete(normalizedListingId);
      } else {
        favoriteListingIds.add(normalizedListingId);
      }

      document
        .querySelectorAll(
          `.favorite-button[data-listing-id="${normalizedListingId}"]`,
        )
        .forEach((item) => updateFavoriteButton(item, normalizedListingId));
      const rankingSection = button.closest(".home-ranking-section");
      const restoreFocus = document.activeElement === button;
      await loadHomepageRankings(true);
      if (restoreFocus && rankingSection) {
        window.setTimeout(() => {
          rankingSection
            .querySelector(
              `.favorite-button[data-listing-id="${normalizedListingId}"]`,
            )
            ?.focus({ preventScroll: true });
        }, 0);
      }
    } catch (error) {
      await window.SilipModal.error({
        title: "Favorite not updated",
        message: error.message || "Unable to update favorite.",
      });
    } finally {
      pendingFavoriteIds.delete(normalizedListingId);
      button.disabled = false;
      document
        .querySelectorAll(
          `.favorite-button[data-listing-id="${normalizedListingId}"]`,
        )
        .forEach((item) => updateFavoriteButton(item, normalizedListingId));
    }
  }

  function createInformationItem(iconClass, text) {
    const item = document.createElement("span");
    const icon = document.createElement("i");
    const label = document.createElement("span");

    icon.className = iconClass;
    label.textContent = text;

    item.append(icon, label);

    return item;
  }

  function createPropertyVerificationBadge(listing) {
    const verified =
      listing.property_verified === true ||
      listing.property_verified === 1 ||
      listing.property_verified === "1";
    const badge = document.createElement("span");
    badge.className = `sm-property-verification ${verified ? "is-verified" : "is-unverified"}`;
    const icon = document.createElement("i");
    icon.className = verified
      ? "fa-solid fa-shield-halved"
      : "fa-solid fa-circle-info";
    icon.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = verified ? "Property Verified" : "Property Unverified";
    badge.append(icon, label);
    badge.title = verified
      ? "Supporting ownership or authority-to-rent document approved by SilipMunti. This is not a guarantee of legal ownership."
      : "No approved ownership or authority-to-rent document. The listing may still be approved for publication.";
    return badge;
  }

  function createPropertyCard(listing) {
    const article = document.createElement("article");
    article.className = "property-card";

    const detailsUrl = `${FRONTEND_BASE}/pages/properties/details.html?id=${encodeURIComponent(listing.id)}`;

    const imageWrapper = document.createElement("div");
    imageWrapper.className = "property-image-wrapper";

    const image = document.createElement("img");
    image.className = "property-image";
    image.loading = "lazy";
    image.decoding = "async";
    image.alt = listing.title || "Rental property";

    image.addEventListener("error", () => {
      image.src = `${FRONTEND_BASE}/assets/images/property-placeholder.svg`;
    }, { once: true });
    image.src = getListingImage(listing);

    const typeBadge = document.createElement("span");
    typeBadge.className = "property-type-badge";
    typeBadge.textContent = listing.rental_type || "Rental";

    const favoriteButton = document.createElement("button");
    favoriteButton.type = "button";
    favoriteButton.className = "favorite-button";
    favoriteButton.dataset.listingId = listing.id;

    updateFavoriteButton(favoriteButton, listing.id);

    favoriteButton.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();

      await toggleFavorite(listing.id, favoriteButton);
    });

    const verificationBadge = createPropertyVerificationBadge(listing);
    imageWrapper.appendChild(verificationBadge);

    const content = document.createElement("div");
    content.className = "property-card-content";

    const price = document.createElement("p");
    price.className = "property-price";
    price.innerHTML = `${formatPrice(listing.price)} <span>/ month</span>`;

    const titleLink = document.createElement("a");
    titleLink.className = "property-card-link";
    titleLink.href = detailsUrl;

    const title = document.createElement("h3");
    title.className = "property-title";
    title.textContent = listing.title || "Untitled property";

    titleLink.appendChild(title);

    const location = document.createElement("p");
    location.className = "property-location";

    const locationIcon = document.createElement("i");
    locationIcon.className = "fa-solid fa-location-dot";

    const locationText = document.createElement("span");
    locationText.textContent = [listing.barangay, listing.city]
      .filter(Boolean)
      .join(", ");

    location.append(locationIcon, locationText);

    const information = document.createElement("div");
    information.className = "property-information";

    const bedroomText =
      Number(listing.bedroom_no) === 0
        ? "Studio"
        : `${listing.bedroom_no ?? 0} ${
            Number(listing.bedroom_no) === 1 ? "bedroom" : "bedrooms"
          }`;

    information.appendChild(
      createInformationItem("fa-solid fa-bed", bedroomText),
    );

    if (
      listing.occupancy_limit !== null &&
      listing.occupancy_limit !== undefined
    ) {
      information.appendChild(
        createInformationItem(
          "fa-solid fa-users",
          `Up to ${listing.occupancy_limit}`,
        ),
      );
    }

    if (listing.listing_size !== null && listing.listing_size !== undefined) {
      information.appendChild(
        createInformationItem(
          "fa-solid fa-ruler-combined",
          `${listing.listing_size} m²`,
        ),
      );
    }

    const description = document.createElement("p");
    description.className = "property-description";
    description.textContent =
      listing.description || "No description available.";

    const divider = document.createElement("hr");
    divider.className = "property-divider";

    const amenitiesList = document.createElement("ul");
    amenitiesList.className = "property-amenities";

    const amenities = parseListData(listing.amenities).slice(0, 4);

    if (amenities.length === 0) {
      const item = document.createElement("li");
      item.textContent = "No amenities listed";
      amenitiesList.appendChild(item);
    } else {
      amenities.forEach((amenity) => {
        const item = document.createElement("li");
        item.textContent = amenity;
        amenitiesList.appendChild(item);
      });
    }

    content.append(
      price,
      titleLink,
      location,
      information,
      description,
      divider,
      amenitiesList,
    );

    imageWrapper.append(image, typeBadge, favoriteButton);

    article.append(imageWrapper, content);

    return article;
  }

  function renderMessage(
    element,
    message,
    icon = "fa-solid fa-house-circle-xmark",
  ) {
    if (!element) return;

    element.innerHTML = `<i class="${icon}"></i><span>${escapeHtml(message)}</span>`;
    element.classList.remove("hidden");
  }

  function clearMessage(element) {
    if (!element) return;
    element.textContent = "";
    element.classList.add("hidden");
  }

  function getUniqueListings(listings) {
    const uniqueListings = new Map();

    listings.forEach((listing) => {
      const key = [
        listing?.title,
        listing?.address,
        listing?.barangay,
        listing?.price,
      ]
        .filter(Boolean)
        .join("|")
        .toLowerCase();

      if (key && !uniqueListings.has(key)) {
        uniqueListings.set(key, listing);
      }
    });

    return [...uniqueListings.values()];
  }

  function renderPropertyGrid(container, messageElement, listings) {
    if (!container) return;

    container.innerHTML = "";

    const uniqueListings = Array.isArray(listings)
      ? getUniqueListings(listings)
      : [];

    if (uniqueListings.length === 0) {
      renderMessage(messageElement, "No verified rentals to show yet.");
      return;
    }

    clearMessage(messageElement);
    uniqueListings.slice(0, 4).forEach((listing) => {
      container.appendChild(createPropertyCard(listing));
    });
  }

  function renderFeaturedListings() {
    const shuffled = seededShuffle(allListings, getDayKey());
    renderPropertyGrid(featuredListings, featuredMessage, shuffled);
  }

  function renderNewlyAddedListings() {
    const freshListings = allListings
      .filter(isWithinSevenDays)
      .sort(
        (a, b) =>
          (getListingDate(b)?.getTime() || 0) -
          (getListingDate(a)?.getTime() || 0),
      );

    if (freshListings.length === 0) {
      renderPropertyGrid(
        newlyAddedListings,
        newlyAddedMessage,
        [...allListings].sort(
          (a, b) =>
            (getListingDate(b)?.getTime() || 0) -
            (getListingDate(a)?.getTime() || 0),
        ),
      );
      return;
    }

    const visibleListings = freshListings.slice(
      newlyAddedIndex,
      newlyAddedIndex + 4,
    );

    renderPropertyGrid(newlyAddedListings, newlyAddedMessage, visibleListings);
  }

  function createLocationElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function buildLocationCardElement(barangay, listings, rank) {
    const sample = listings[0] || null;
    const count = listings.length;
    const hasListings = count > 0;

    const description = sample?.description
      ? sample.description
      : "No available rentals yet in this area.";
    const countText = hasListings ? `${count} available` : "No rentals yet";
    const href = `${FRONTEND_BASE}/pages/properties/index.html?barangay=${encodeURIComponent(barangay)}`;

    const anchor = createLocationElement(
      "a",
      hasListings ? "location-card" : "location-card empty",
    );
    anchor.href = href;
    anchor.dataset.locationCard = barangay;
    anchor.setAttribute(
      "aria-label",
      `${barangay}: ${hasListings ? countText : "no available rentals yet"}`,
    );

    // Real listing photo lang ang ginagamit. Walang inline background, para
    // ang empty cards ay makuha ang navy pattern galing sa CSS.
    if (hasListings) {
      const fallbackImage = placeholderLocationImages[0];
      const image = getListingImage(sample);
      const setImage = (url) =>
        anchor.style.setProperty(
          "--location-image",
          `url("${String(url).replace(/"/g, "%22")}")`,
        );

      const load = () => {
        setImage(image);
        const probe = new Image();
        probe.addEventListener("error", () => setImage(fallbackImage), { once: true });
        probe.src = image;
      };
      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            load();
          }
        }, { rootMargin: "200px" });
        observer.observe(anchor);
      } else load();
    }

    const frame = createLocationElement("span", "location-card-frame");
    const background = createLocationElement("span", "location-card-bg");
    background.setAttribute("aria-hidden", "true");

    const badge = hasListings
      ? createLocationElement("span", "location-card-rank", String(rank))
      : createLocationElement("span", "location-card-chip", "Coming soon");
    badge.setAttribute("aria-hidden", "true");

    const body = createLocationElement("span", "location-card-body");
    const title = createLocationElement(
      "span",
      "location-card-title",
      barangay,
    );
    const countLabel = createLocationElement(
      "span",
      "location-card-count",
      countText,
    );
    const descriptionLabel = createLocationElement(
      "span",
      "location-card-description",
      description,
    );
    const cta = createLocationElement("span", "location-card-cta");
    const ctaIcon = document.createElement("i");

    ctaIcon.className = "fa-solid fa-arrow-right";
    ctaIcon.setAttribute("aria-hidden", "true");
    cta.append(hasListings ? "View rentals" : "View area", ctaIcon);

    body.append(title, countLabel, descriptionLabel, cta);
    frame.append(background, badge, body);
    anchor.append(frame);

    return anchor;
  }

  let locationCarousel = null;

  function createLocationArrow(direction) {
    const button = document.createElement("button");
    const icon = document.createElement("i");

    button.type = "button";
    button.className = `location-arrow location-arrow-${direction}`;
    button.setAttribute(
      "aria-label",
      direction === "prev" ? "Previous locations" : "Next locations",
    );
    icon.className = `fa-solid fa-chevron-${direction === "prev" ? "left" : "right"}`;
    icon.setAttribute("aria-hidden", "true");
    button.appendChild(icon);

    return button;
  }

  // Binabalot ang #popular-locations sa isang wrapper at nilalagyan ng
  // prev/next arrows. Isang beses lang ito tumatakbo.
  function ensureLocationCarousel() {
    if (!popularLocations) return null;
    if (locationCarousel) return locationCarousel;

    const wrapper = document.createElement("div");
    wrapper.className = "location-carousel";

    popularLocations.parentNode.insertBefore(wrapper, popularLocations);
    wrapper.appendChild(popularLocations);

    const previousButton = createLocationArrow("prev");
    const nextButton = createLocationArrow("next");

    wrapper.append(previousButton, nextButton);

    const update = () => {
      const maxScroll =
        popularLocations.scrollWidth - popularLocations.clientWidth;

      wrapper.classList.toggle("has-overflow", maxScroll > 4);
      previousButton.disabled = popularLocations.scrollLeft <= 4;
      nextButton.disabled = popularLocations.scrollLeft >= maxScroll - 4;
    };

    // Isang buong "page" ng cards ang aabutin ng arrows
    const scrollAmount = () => {
      const card = popularLocations.querySelector(".location-card");
      if (!card) return popularLocations.clientWidth;

      const styles = getComputedStyle(popularLocations);
      const gap = parseFloat(styles.columnGap) || 0;
      const gutter = parseFloat(styles.paddingLeft) || 0;
      const step = card.getBoundingClientRect().width + gap;
      const visible = Math.max(
        1,
        Math.round((popularLocations.clientWidth - gutter * 2 + gap) / step),
      );

      return visible * step;
    };

    previousButton.addEventListener("click", () => {
      popularLocations.scrollBy({ left: -scrollAmount(), behavior: "smooth" });
    });

    nextButton.addEventListener("click", () => {
      popularLocations.scrollBy({ left: scrollAmount(), behavior: "smooth" });
    });

    popularLocations.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    locationCarousel = { update };

    return locationCarousel;
  }

  function renderPopularLocations() {
    if (!popularLocations) return;

    const listingsByBarangay = new Map();

    barangays.forEach((barangay) => {
      listingsByBarangay.set(barangay, []);
    });

    allListings.forEach((listing) => {
      const barangay = listing.barangay || "Muntinlupa";
      const listings = listingsByBarangay.get(barangay) || [];
      listings.push(listing);
      listingsByBarangay.set(barangay, listings);
    });

    // Pinakamaraming available na rentals ang una (rank 1, 2, 3...).
    const sortedBarangays = barangays
      .map((barangay) => ({
        barangay,
        listings: listingsByBarangay.get(barangay) || [],
      }))
      .sort((a, b) => b.listings.length - a.listings.length);

    popularLocations.innerHTML = "";

    sortedBarangays.forEach(({ barangay, listings }, index) => {
      popularLocations.appendChild(
        buildLocationCardElement(barangay, listings, index + 1),
      );
    });

    const carousel = ensureLocationCarousel();
    popularLocations.scrollLeft = 0;
    carousel?.update();
    requestAnimationFrame(() => carousel?.update());
  }

  function renderVerifiedLandlords(
    container = verifiedLandlords,
    landlords = verifiedLandlordList,
  ) {
    if (!container) return;

    if (landlords.length === 0) {
      container.innerHTML = `
        <div class="landlord-empty-state">
          <i class="fa-solid fa-user-shield" aria-hidden="true"></i>
          <strong>No verified landlords to display yet</strong>
          <span>Approved property owners will appear here.</span>
        </div>
      `;
      return;
    }

    container.innerHTML = landlords
      .map((landlord) => {
        const activeCount = Number(landlord.active_listing_count) || 0;
        const rating = Number(landlord.average_rating) || 0;
        const reviewCount = Number(landlord.total_reviews) || 0;
        const listingLabel = activeCount === 1 ? "property" : "properties";
        const availableAreas = landlord.available_areas
          ? landlord.available_areas
          : "No available location yet";
        const isFullyVerified =
          landlord.verification_level === "fully_verified";
        const verificationLabel = isFullyVerified
          ? "Fully verified"
          : "Verified";
        const verificationIcon = isFullyVerified
          ? "fa-shield-halved"
          : "fa-circle-check";
        const ratingDisplay = reviewCount > 0 ? rating.toFixed(1) : "—";
        const memberSince = formatMemberSince(landlord.member_since);
        const profileUrl = `${FRONTEND_BASE}/pages/landlord/details.html?id=${encodeURIComponent(landlord.id)}`;

        return `
        <a
          class="home-landlord-card"
          href="${profileUrl}"
          aria-label="View ${escapeHtml(landlord.name)}'s verified landlord profile"
        >
          <div class="home-landlord-photo">
            <span class="home-landlord-monogram" aria-hidden="true">
              ${escapeHtml(
                String(landlord.name || "L")
                  .trim()
                  .charAt(0)
                  .toUpperCase(),
              )}
            </span>
            <img
              src="${escapeHtml(getProfilePictureUrl(landlord.profile_picture_url))}"
              alt=""
              loading="lazy"
            >
          </div>
          <div class="home-landlord-info">
            <div class="home-landlord-name-row">
              <strong>${escapeHtml(landlord.name || "Verified Landlord")}</strong>
              <span
                class="home-landlord-badge${isFullyVerified ? " is-fully-verified" : ""}"
                title="${verificationLabel} landlord"
                aria-label="${verificationLabel} landlord"
              >
                <i class="fa-solid ${verificationIcon}" aria-hidden="true"></i>
              </span>
            </div>
            <div class="home-landlord-details">
              <span>
                <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                ${escapeHtml(availableAreas)}
              </span>
              <span>
                <i class="fa-solid fa-calendar" aria-hidden="true"></i>
                Member since ${escapeHtml(memberSince)}
              </span>
            </div>
            <div class="home-landlord-stats">
              <span>
                <strong><i class="fa-solid fa-star" aria-hidden="true"></i>${ratingDisplay}</strong>
                <small>Rating</small>
              </span>
              <span>
                <strong><i class="fa-solid fa-building" aria-hidden="true"></i>${activeCount}</strong>
                <small>${listingLabel}</small>
              </span>
              <span>
                <strong><i class="fa-solid fa-comment-dots" aria-hidden="true"></i>${reviewCount}</strong>
                <small>${reviewCount === 1 ? "Review" : "Reviews"}</small>
              </span>
            </div>
            <div class="home-landlord-actions">
              <span class="home-landlord-link">
                View profile
                <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
              </span>
            </div>
          </div>
        </a>
      `;
      })
      .join("");

    container.querySelectorAll(".home-landlord-photo img").forEach((image) => {
      const useFallback = () => {
        const fallback = `${FRONTEND_BASE}/assets/images/default-profile.svg`;
        if (image.src.endsWith("/assets/images/default-profile.svg")) return;
        image.src = fallback;
      };

      image.addEventListener("error", useFallback, { once: true });

      if (image.complete && image.naturalWidth === 0) {
        useFallback();
      }
    });
  }

  function renderReviewCard(review) {
    const renterName =
      review.renter_name || review.user_name || "SilipMunti Renter";

    return `
      <article class="review-card">
        <div class="review-top">
          <span>Rating <strong>${escapeHtml(review.rating || 5)}</strong></span>
          <i class="fa-solid fa-quote-right" aria-hidden="true"></i>
        </div>
        <p>${escapeHtml(review.comment || "Great rental experience.")}</p>
        <div class="review-author">
          <span>${escapeHtml(String(renterName).charAt(0))}</span>
          <strong>${escapeHtml(renterName)}</strong>
        </div>
      </article>
    `;
  }

  function buildReviewSet(reviewList, isDuplicate = false) {
    return `
      <div class="review-set"${isDuplicate ? ' aria-hidden="true"' : ""}>
        ${reviewList.map(renderReviewCard).join("")}
      </div>
    `;
  }

  function getLoopingReviews() {
    const sourceReviews = reviews;

    if (!sourceReviews.length) return [];

    const loopingReviews = [...sourceReviews];

    while (loopingReviews.length < 6) {
      loopingReviews.push(...sourceReviews);
    }

    return loopingReviews.slice(0, Math.max(6, sourceReviews.length));
  }

  function renderReviews() {
    if (!reviewCarousel) return;

    if (!reviews.length) {
      reviewCarousel.innerHTML = `
        <div class="review-empty">
          <i class="fa-regular fa-comments" aria-hidden="true"></i>
          <strong>No renter reviews yet</strong>
          <span>Verified renter experiences will appear here.</span>
        </div>
      `;
      return;
    }

    const firstRowReviews = getLoopingReviews();
    const splitIndex = Math.ceil(firstRowReviews.length / 2);
    const secondRowReviews = [
      ...firstRowReviews.slice(splitIndex),
      ...firstRowReviews.slice(0, splitIndex),
    ];

    reviewCarousel.innerHTML = `
      <div class="review-row">
        <div class="review-track review-track-left">
          ${buildReviewSet(firstRowReviews)}
          ${buildReviewSet(firstRowReviews, true)}
        </div>
      </div>
      <div class="review-row">
        <div class="review-track review-track-right">
          ${buildReviewSet(secondRowReviews)}
          ${buildReviewSet(secondRowReviews, true)}
        </div>
      </div>
    `;
  }

  async function loadRentalTypes() {
    if (!propertyTypeSelect) return;

    propertyTypeSelect.disabled = true;
    propertyTypeSelect.innerHTML =
      '<option value="">Loading property types...</option>';

    try {
      const response = await initialHomeResponse("rentalTypes");
      const result = await response.json();
      const rentalTypes =
        result.data?.rental_types ?? result.data?.types ?? result.data ?? [];

      if (!response.ok || !result.success || !Array.isArray(rentalTypes)) {
        throw new Error(result.message || "Unable to load property types.");
      }

      propertyTypeSelect.innerHTML =
        '<option value="">All property types</option>';
      rentalTypes.forEach((type) => {
        const name = type.name || type.rental_type_name || type.type_name;
        if (!type.id || !name) return;

        const option = document.createElement("option");
        option.value = type.id;
        option.textContent = name;
        propertyTypeSelect.appendChild(option);
      });
    } catch (error) {
      propertyTypeSelect.innerHTML =
        '<option value="">All property types</option>';
    } finally {
      propertyTypeSelect.disabled = false;
    }
  }

  async function loadListings() {
    listingsLoadFailed = false;
    try {
      const response = await initialHomeResponse("listings");
      const result = await response.json();
      const listings = result.data?.listings ?? result.data ?? [];

      if (!response.ok || !result.success || !Array.isArray(listings)) {
        throw new Error(result.message || "Unable to load listings.");
      }

      allListings = getUniqueListings(listings);
    } catch (error) {
      allListings = [];
      listingsLoadFailed = true;
      renderMessage(
        featuredMessage,
        "Unable to load rental properties.",
        "fa-solid fa-triangle-exclamation",
      );
      renderMessage(
        newlyAddedMessage,
        "Unable to load newly added units.",
        "fa-solid fa-triangle-exclamation",
      );
    }
  }

  async function loadReviews() {
    reviews = [];

    try {
      const response = await initialHomeResponse("reviews");
      const result = await response.json();
      const fetchedReviews =
        result.data?.reviews ?? result.reviews ?? result.data ?? [];

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load renter reviews.");
      }

      if (!Array.isArray(fetchedReviews)) {
        throw new Error("Invalid reviews response format.");
      }

      reviews = fetchedReviews.filter(
        (review) => review && review.rating && review.comment,
      );
    } catch (error) {
      reviews = [];
      reviewsLoadFailed = true;
      console.error("Unable to load homepage reviews:");
    }
  }

  async function loadVerifiedLandlords() {
    verifiedLandlordList = [];

    try {
      const response = await initialHomeResponse("verifiedLandlords");
      const result = await response.json();
      const landlords = result.data?.verified_landlords ?? [];

      if (!response.ok || !result.success || !Array.isArray(landlords)) {
        throw new Error(result.message || "Unable to load verified landlords.");
      }

      verifiedLandlordList = landlords;
    } catch (error) {
      verifiedLandlordList = [];
      landlordsLoadFailed = true;
      console.error("Unable to load verified landlords:");
    }
  }

  function enableMouseDrag(rail) {
    if (!rail) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let activePointer = null;
    let startX = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;
    let startScrollLeft = 0;
    let moved = false;
    let animation = 0;

    const stopAnimation = () => {
      cancelAnimationFrame(animation);
      animation = 0;
      rail.classList.remove("is-dragging");
    };

    const finishDrag = (event) => {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      if (!moved) return;

      const maxScroll = rail.scrollWidth - rail.clientWidth;
      const projected = Math.max(
        0,
        Math.min(maxScroll, rail.scrollLeft - velocity * 130),
      );
      const cards = Array.from(rail.children).filter((card) =>
        card.matches(".property-card, .home-landlord-card, .location-card"),
      );
      const railLeft = rail.getBoundingClientRect().left;
      const padding = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0;
      const targets = cards.map((card) =>
        Math.max(
          0,
          Math.min(
            maxScroll,
            rail.scrollLeft +
              card.getBoundingClientRect().left -
              railLeft -
              padding,
          ),
        ),
      );
      const target = targets.length
        ? targets.reduce(
            (best, position) =>
              Math.abs(position - projected) < Math.abs(best - projected)
                ? position
                : best,
            targets[0],
          )
        : projected;

      if (reducedMotion.matches || Math.abs(target - rail.scrollLeft) < 1) {
        rail.scrollLeft = target;
        rail.classList.remove("is-dragging");
        return;
      }

      const from = rail.scrollLeft;
      const started = performance.now();
      const duration = 260;
      const animate = (now) => {
        const t = Math.min((now - started) / duration, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        rail.scrollLeft = from + (target - from) * ease;
        if (t < 1) {
          animation = requestAnimationFrame(animate);
        } else {
          animation = 0;
          rail.classList.remove("is-dragging");
        }
      };
      animation = requestAnimationFrame(animate);
    };

    rail.addEventListener("dragstart", (event) => {
      if (activePointer !== null) event.preventDefault();
    });

    rail.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (rail.scrollWidth <= rail.clientWidth + 1) return;
      if (event.target.closest("button, input, select, textarea")) return;
      stopAnimation();
      activePointer = event.pointerId;
      startX = lastX = event.clientX;
      lastTime = performance.now();
      velocity = 0;
      startScrollLeft = rail.scrollLeft;
      moved = false;
    });

    rail.addEventListener("pointermove", (event) => {
      if (event.pointerId !== activePointer) return;
      const distance = event.clientX - startX;
      if (!moved && Math.abs(distance) < 5) return;
      if (!moved) {
        moved = true;
        rail.classList.add("is-dragging");
        rail.setPointerCapture(event.pointerId);
      }
      const now = performance.now();
      const elapsed = now - lastTime;
      if (elapsed > 0) {
        velocity = velocity * 0.7 + ((event.clientX - lastX) / elapsed) * 0.3;
      }
      lastX = event.clientX;
      lastTime = now;
      rail.scrollLeft = startScrollLeft - distance;
      event.preventDefault();
    });

    rail.addEventListener("pointerup", finishDrag);
    rail.addEventListener("pointercancel", finishDrag);
    rail.addEventListener("lostpointercapture", finishDrag);
    rail.addEventListener(
      "click",
      (event) => {
        if (!moved) return;
        event.preventDefault();
        event.stopPropagation();
        moved = false;
      },
      true,
    );
  }

  function renderHomepageRankings() {
    rankingSections.forEach(({ key, id, messageId }) => {
      const container = document.getElementById(id);
      const message = document.getElementById(messageId);
      if (!container) return;
      container.replaceChildren();
      container.setAttribute("aria-busy", "false");
      if (rankingsError) {
        renderMessage(message, rankingsError, "fa-solid fa-circle-exclamation");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "home-ranking-retry";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => {
          retry.disabled = true;
          loadHomepageRankings(true);
        });
        message?.appendChild(retry);
        return;
      }
      const rows = Array.isArray(homepageRankings?.[key])
        ? homepageRankings[key]
        : [];
      if (!rows.length) {
        const text =
          key === "top_landlords"
            ? "No rated landlords with available rentals yet. Published reviews will determine this ranking."
            : key === "top_listings"
              ? "No available properties from rated landlords yet."
              : "No available properties have been saved by renters yet.";
        renderMessage(message, text);
        return;
      }
      clearMessage(message);
      if (key === "top_landlords") {
        renderVerifiedLandlords(container, rows);
        return;
      }
      // Keep distinct listing IDs, even when two units share a title/address.
      const seen = new Set();
      rows.forEach((listing) => {
        const id = Number(listing.id);
        if (!Number.isSafeInteger(id) || id < 1 || seen.has(id)) return;
        seen.add(id);
        const card = createPropertyCard(listing);
        container.appendChild(card);
      });
    });
  }

  async function loadHomepageRankings(render = false) {
    if (!rankingSections.some(({ id }) => document.getElementById(id))) return;
    const request = ++rankingsRequest;
    rankingSections.forEach(({ id }) =>
      document.getElementById(id)?.setAttribute("aria-busy", "true"),
    );
    try {
      const response = await initialHomeResponse("rankings");
      const result = await response.json();
      if (
        !response.ok ||
        !result.success ||
        !result.data ||
        rankingSections.some(({ key }) => !Array.isArray(result.data[key]))
      ) {
        throw new Error("Unable to load rankings. Please try again.");
      }
      if (request !== rankingsRequest) return;
      homepageRankings = result.data;
      rankingsError = "";
    } catch (error) {
      if (request !== rankingsRequest) return;
      homepageRankings = null;
      rankingsError =
        "Rankings could not be loaded. Your other homepage sections are still available.";
    }
    if (render) renderHomepageRankings();
  }

  function bindTopRatedLandlordCarousel() {
    const rail = document.getElementById("top-rated-landlords");
    const previous = document.getElementById("top-rated-prev");
    const next = document.getElementById("top-rated-next");
    if (!rail || !previous || !next) return;
    const update = () => {
      const maximum = Math.max(0, rail.scrollWidth - rail.clientWidth);
      previous.disabled = rail.scrollLeft <= 2;
      next.disabled = rail.scrollLeft >= maximum - 2;
    };
    const scroll = (direction) => {
      const card = rail.querySelector(".home-landlord-card");
      if (!card) return;
      const gap = parseFloat(getComputedStyle(rail).gap) || 18;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      rail.scrollBy({
        left: direction * (card.getBoundingClientRect().width + gap),
        behavior: reduceMotion ? "auto" : "smooth",
      });
    };
    previous.addEventListener("click", () => scroll(-1));
    next.addEventListener("click", () => scroll(1));
    rail.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    new MutationObserver(update).observe(rail, { childList: true });
    update();
  }

  function bindEvents() {
    bindTopRatedLandlordCarousel();
    [
      newlyAddedListings,
      featuredListings,
      popularLocations,
      verifiedLandlords,
      document.getElementById("top-rated-landlords"),
      document.getElementById("top-landlord-listings"),
      document.getElementById("most-favorited-listings"),
    ].forEach(enableMouseDrag);

    propertySearchForm?.addEventListener("submit", (event) => {
      event.preventDefault();

      const formData = new FormData(propertySearchForm);
      const params = new URLSearchParams();

      if (formData.get("barangay"))
        params.set("barangay", formData.get("barangay"));
      if (formData.get("rental_type_id"))
        params.set("rental_type_id", formData.get("rental_type_id"));
      if (formData.get("max_price"))
        params.set("max_price", formData.get("max_price"));

      window.location.href = `${FRONTEND_BASE}/pages/properties/index.html?${params.toString()}`;
    });

    newlyPreviousButton?.addEventListener("click", () => {
      if (newlyAddedListings?.getAttribute("aria-busy") === "true") return;
      const freshCount = Math.max(
        1,
        allListings.filter(isWithinSevenDays).length || allListings.length,
      );
      newlyAddedIndex = (newlyAddedIndex - 1 + freshCount) % freshCount;
      renderNewlyAddedListings();
    });

    newlyNextButton?.addEventListener("click", () => {
      if (newlyAddedListings?.getAttribute("aria-busy") === "true") return;
      const freshCount = Math.max(
        1,
        allListings.filter(isWithinSevenDays).length || allListings.length,
      );
      newlyAddedIndex = (newlyAddedIndex + 1) % freshCount;
      renderNewlyAddedListings();
    });
  }

  function finishHomeLoading(container, render, errorText) {
    if (!container) return;
    try {
      render();
    } catch (error) {
      console.error("Homepage section rendering failed:");
      container.replaceChildren();
      const message = document.createElement("p");
      message.className = "sm-home-load-error";
      message.textContent = errorText;
      container.appendChild(message);
    } finally {
      container.setAttribute("aria-busy", "false");
    }
  }

  function showHomeLoadError(container, text) {
    container.replaceChildren();
    const message = document.createElement("p");
    message.className = "sm-home-load-error";
    message.textContent = text;
    container.appendChild(message);
  }

  async function initializeHomepage() {
    bindEvents();
    // Keep authentication and favorites ready before rendering property cards.
    const userReady = initializeCurrentUser()
      .catch((error) => {
        console.error("Unable to initialize homepage user:");
        currentUser = null;
      })
      .then(() => loadFavoriteListingIds());

    await Promise.allSettled([
      loadRentalTypes(),
      Promise.all([loadListings(), userReady]).then(() => {
        finishHomeLoading(
          newlyAddedListings,
          () => {
            if (listingsLoadFailed) newlyAddedListings.replaceChildren();
            else renderNewlyAddedListings();
          },
          "Unable to load newly added units.",
        );
        finishHomeLoading(
          featuredListings,
          () => {
            if (listingsLoadFailed) featuredListings.replaceChildren();
            else renderFeaturedListings();
          },
          "Unable to load rental properties.",
        );
        finishHomeLoading(
          popularLocations,
          () => {
            if (listingsLoadFailed)
              showHomeLoadError(popularLocations, "Unable to load locations.");
            else renderPopularLocations();
          },
          "Unable to load locations.",
        );
        if (newlyPreviousButton)
          newlyPreviousButton.disabled =
            listingsLoadFailed || allListings.length === 0;
        if (newlyNextButton)
          newlyNextButton.disabled =
            listingsLoadFailed || allListings.length === 0;
      }),
      loadReviews().then(() =>
        finishHomeLoading(
          reviewCarousel,
          () => {
            if (reviewsLoadFailed)
              showHomeLoadError(
                reviewCarousel,
                "Unable to load renter reviews.",
              );
            else renderReviews();
          },
          "Unable to load renter reviews.",
        ),
      ),
      loadVerifiedLandlords().then(() =>
        finishHomeLoading(
          verifiedLandlords,
          () => {
            if (landlordsLoadFailed)
              showHomeLoadError(
                verifiedLandlords,
                "Unable to load verified landlords.",
              );
            else renderVerifiedLandlords();
          },
          "Unable to load verified landlords.",
        ),
      ),
      Promise.all([loadHomepageRankings(), userReady]).then(() =>
        renderHomepageRankings(),
      ),
    ]);
  }

  initializeHomepage();
})();
