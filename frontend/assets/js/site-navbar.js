class SiteNavbar extends HTMLElement {
  connectedCallback() {
    this.loadNavbarFont();

    const activePage = this.getAttribute("active-page") || "";
    const isActive = (page) =>
      activePage === page ? ' class="active" aria-current="page"' : "";

    this.innerHTML = `
      <header class="site-header">
        <nav class="navbar">
          <a href="${window.SilipMuntiPaths.base}/site/index.html" class="navbar-logo">
            <img
              src="${window.SilipMuntiPaths.base}/site/assets/images/SilipMunti.png"
              alt="SilipMunti logo"
            />
          </a>

          <button
            type="button"
            class="mobile-menu-button"
            id="mobile-menu-button"
            aria-label="Open navigation menu"
            aria-controls="navbar-content"
            aria-expanded="false"
          >
            <i class="fa-solid fa-bars"></i>
          </button>

          <button type="button" class="navbar-backdrop" id="navbar-backdrop"
            aria-label="Close navigation menu" tabindex="-1" aria-hidden="true"></button>

          <div class="navbar-content" id="navbar-content" aria-label="Site navigation">
            <div class="mobile-drawer-heading">
              <img
                class="sm-drawer-logo"
                src="${window.SilipMuntiPaths.base}/site/assets/images/SilipMunti.png"
                alt="SilipMunti"
                decoding="async"
              />

              <button
                type="button"
                class="mobile-menu-close"
                id="mobile-menu-close"
                aria-label="Close navigation menu"
              >
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
              </button>
            </div>
            <div class="sm-mobile-section sm-mobile-main">Main</div>
            <ul class="navbar-links">
              <li>
                <a href="${window.SilipMuntiPaths.base}/site/index.html"${isActive("home")}>
                  <i class="fa-solid fa-house sm-mobile-nav-icon" aria-hidden="true"></i><span>Home</span>
                </a>
              </li>
              <li>
                <a
                  href="${window.SilipMuntiPaths.base}/site/pages/properties/index.html"${isActive("properties")}
                >
                  <i class="fa-solid fa-building sm-mobile-nav-icon" aria-hidden="true"></i><span>Properties</span>
                </a>
              </li>
              <li>
                <a href="${window.SilipMuntiPaths.base}/site/pages/about/index.html"${isActive("about")}>
                  <i class="fa-solid fa-circle-info sm-mobile-nav-icon" aria-hidden="true"></i><span>About</span>
                </a>
              </li>
              <li>
                <a href="${window.SilipMuntiPaths.base}/site/pages/landlord/index.html"${isActive("landlords")}>
                  <i class="fa-solid fa-users sm-mobile-nav-icon" aria-hidden="true"></i><span>Landlord</span>
                </a>
              </li>
            </ul>

            <div class="guest-actions" id="guest-actions">
              <a
                href="${window.SilipMuntiPaths.base}/site/pages/auth/login.html"
                class="navbar-button sign-in-button"
              >
                Sign In
              </a>
              <a
                href="${window.SilipMuntiPaths.base}/site/pages/auth/register.html"
                class="navbar-button sign-up-button"
              >
                Sign Up
              </a>
            </div>

            <div class="user-actions hidden" id="user-actions">
              <div class="sm-mobile-section">Account</div>
              <button
                type="button"
                class="notification-button"
                id="notification-button"
                aria-label="Open notifications"
                aria-expanded="false"
              >
                <i class="fa-solid fa-bell"></i>
                <span class="mobile-notification-label">Notifications</span>
                <span class="notification-count hidden" id="notification-count">
                  0
                </span>
              </button>

              <div class="profile-menu">
                <button
                  type="button"
                  class="profile-menu-button"
                  id="profile-menu-button"
                  aria-label="Open profile menu"
                  aria-controls="profile-dropdown"
                  aria-expanded="false"
                >
                  <img
                    id="navbar-profile-picture"
                    src="${window.SilipMuntiPaths.base}/site/assets/images/default-profile.svg"
                    alt="Profile picture"
                  />
                  <span class="mobile-profile-label">Profile</span>
                </button>

                <div class="profile-dropdown hidden" id="profile-dropdown">
                  <div class="profile-summary">
                    <img
                      id="dropdown-profile-picture"
                      src="${window.SilipMuntiPaths.base}/site/assets/images/default-profile.svg"
                      alt="Profile"
                    />
                    <div>
                      <strong id="dropdown-user-name">User</strong>
                      <span id="dropdown-user-role">Renter</span>
                    </div>
                  </div>

                  <a
                    href="${window.SilipMuntiPaths.base}/site/pages/profile/index.html"
                    class="dropdown-link${activePage === "profile" ? " active" : ""}"
                  >
                    <i class="fa-solid fa-user"></i>
                    My profile
                  </a>

                  <a
                    href="${window.SilipMuntiPaths.base}/site/pages/messages/index.html"
                    id="navbar-messages-link" class="dropdown-link${activePage === "messages" ? " active" : ""}"
                  >
                    <i class="fa-solid fa-comments"></i>
                    Messages
                  </a>

                  <div class="renter-menu hidden" id="renter-menu">
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/renter/favorites.html"
                      class="dropdown-link${activePage === "favorites" ? " active" : ""}"
                    >
                      <i class="fa-solid fa-heart"></i>
                      My Favorites
                    </a>
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/reviews/index.html?type=platform"
                      class="dropdown-link${activePage === "reviews" ? " active" : ""}"
                    >
                      <i class="fa-solid fa-pen-to-square"></i>
                      Reviews & Feedback
                    </a>
                  </div>

                  <div class="landlord-menu hidden" id="landlord-menu">
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/landlord/dashboard.html"
                      class="dropdown-link"
                    >
                      <i class="fa-solid fa-chart-line"></i>
                      Landlord Dashboard
                    </a>
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/landlord/listings.html"
                      class="dropdown-link"
                    >
                      <i class="fa-solid fa-building"></i>
                      My Listings
                    </a>
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/landlord/create-listing.html"
                      class="dropdown-link"
                    >
                      <i class="fa-solid fa-circle-plus"></i>
                      Add Property
                    </a>
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/landlord/verification.html"
                      class="dropdown-link"
                    >
                      <i class="fa-solid fa-file-shield"></i>
                      Verification
                    </a>
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/reviews/index.html?type=platform"
                      class="dropdown-link${activePage === "reviews" ? " active" : ""}"
                    >
                      <i class="fa-solid fa-pen-to-square"></i>
                      Reviews & Feedback
                    </a>
                  </div>

                  <div class="admin-menu hidden" id="admin-menu">
                    <a
                      href="${window.SilipMuntiPaths.base}/site/pages/admin/dashboard.html"
                      class="dropdown-link"
                    >
                      <i class="fa-solid fa-gauge-high"></i>
                      Admin Dashboard
                    </a>
                  </div>

                  <button
                    type="button"
                    class="dropdown-link logout-button"
                    id="logout-button"
                  >
                    <i class="fa-solid fa-right-from-bracket"></i>
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        </nav>
      </header>
    `;

    window.SilipMuntiSiteNavbar?.initialize();
  }

  loadNavbarFont() {
    if (document.querySelector('link[href*="family=Poppins"]')) return;

    const fontStylesheet = document.createElement("link");
    fontStylesheet.rel = "stylesheet";
    fontStylesheet.href =
      "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(fontStylesheet);
  }
}

if (!customElements.get("site-navbar")) {
  customElements.define("site-navbar", SiteNavbar);
}

const SilipMuntiSiteNavbar = (() => {
  let initialized = false;
  let currentUser = null;

  const API_ROOT = `${window.SilipMuntiPaths.base}/api`;
  const FRONTEND_ROOT = `${window.SilipMuntiPaths.base}/site`;
  const endpoints = {
    notifications: `${API_ROOT}/notifications/get-all?status=unread`,
  };

  function getDashboardUrl(role) {
    const urls = {
      admin: `${FRONTEND_ROOT}/pages/admin/dashboard.html`,
      landlord: `${FRONTEND_ROOT}/pages/landlord/dashboard.html`,
      renter: `${FRONTEND_ROOT}/index.html`,
    };

    return urls[role] || `${FRONTEND_ROOT}/index.html`;
  }

  function getProfileUrl(profilePicture) {
    if (!profilePicture) {
      return `${FRONTEND_ROOT}/assets/images/default-profile.svg`;
    }

    if (
      /^https?:\/\//i.test(profilePicture) ||
      profilePicture.startsWith("/")
    ) {
      return profilePicture;
    }

    return `${API_ROOT}/${profilePicture}`;
  }

  function setImageFallback(image) {
    if (!image) return;

    image.addEventListener("error", () => {
      if (!image.src.endsWith("/default-profile.svg")) {
        image.src = `${FRONTEND_ROOT}/assets/images/default-profile.svg`;
      }
    });
  }

  function showRoleMenus(role) {
    document
      .querySelector("#renter-menu")
      ?.classList.toggle("hidden", role !== "renter");
    document
      .querySelector("#landlord-menu")
      ?.classList.toggle("hidden", role !== "landlord");
    document
      .querySelector("#admin-menu")
      ?.classList.toggle("hidden", role !== "admin");
  }

  function closeProfileDropdown() {
    document.querySelector("#profile-dropdown")?.classList.add("hidden");
    document
      .querySelector("#profile-menu-button")
      ?.setAttribute("aria-expanded", "false");
  }

  function toggleProfileDropdown() {
    const button = document.querySelector("#profile-menu-button");
    const dropdown = document.querySelector("#profile-dropdown");

    if (!button || !dropdown) return;

    const isHidden = dropdown.classList.toggle("hidden");
    button.setAttribute("aria-expanded", String(!isHidden));
  }

  const mobileBreakpoint = window.matchMedia("(max-width: 960px)");
  let focusBeforeOpen = null;

  function closeMobileMenu(restoreFocus = true) {
    const content = document.querySelector("#navbar-content");
    const button = document.querySelector("#mobile-menu-button");
    const wasOpen = content?.classList.contains("open");
    content?.classList.remove("open");
    document.querySelector("#navbar-backdrop")?.classList.remove("open");
    button?.setAttribute("aria-expanded", "false");
    button?.setAttribute("aria-label", "Open navigation menu");
    document.body.classList.remove("mobile-nav-open");
    closeProfileDropdown();
    if (wasOpen && restoreFocus && focusBeforeOpen?.isConnected) {
      focusBeforeOpen.focus();
    }
    focusBeforeOpen = null;
  }

  function toggleMobileMenu() {
    const button = document.querySelector("#mobile-menu-button");
    const content = document.querySelector("#navbar-content");
    if (!button || !content || !mobileBreakpoint.matches) return;
    if (content.classList.contains("open")) {
      closeMobileMenu();
      return;
    }
    focusBeforeOpen = document.activeElement;
    content.classList.add("open");
    document.querySelector("#navbar-backdrop")?.classList.add("open");
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-label", "Close navigation menu");
    document.body.classList.add("mobile-nav-open");
    document.querySelector("#mobile-menu-close")?.focus();
  }

  function trapDrawerFocus(event) {
    if (event.key !== "Tab" || !mobileBreakpoint.matches) return;
    const drawer = document.querySelector("#navbar-content.open");
    if (!drawer) return;
    const focusable = [
      ...drawer.querySelectorAll("a[href], button:not([disabled])"),
    ].filter((element) => element.getClientRects().length);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function hydrateUser() {
    try {
      currentUser = await window.SilipMuntiSession?.getCurrentUser();
    } catch (error) {
      currentUser = null;
    }

    const guestActions = document.querySelector("#guest-actions");
    const userActions = document.querySelector("#user-actions");

    if (!currentUser) {
      guestActions?.classList.remove("hidden");
      userActions?.classList.add("hidden");
      return;
    }

    guestActions?.classList.add("hidden");
    userActions?.classList.remove("hidden");

    const fullName =
      `${currentUser.first_name ?? ""} ${currentUser.last_name ?? ""}`.trim() ||
      "User";
    const role = currentUser.role || "user";
    const profileUrl = getProfileUrl(currentUser.profile_picture);
    const navbarPicture = document.querySelector("#navbar-profile-picture");
    const dropdownPicture = document.querySelector("#dropdown-profile-picture");

    const name = document.querySelector("#dropdown-user-name");
    const roleLabel = document.querySelector("#dropdown-user-role");
    if (name) name.textContent = fullName;
    if (roleLabel) roleLabel.textContent = role;

    if (navbarPicture) navbarPicture.src = profileUrl;
    if (dropdownPicture) dropdownPicture.src = profileUrl;

    setImageFallback(navbarPicture);
    setImageFallback(dropdownPicture);
    showRoleMenus(role);
    document
      .querySelector("#navbar-messages-link")
      ?.classList.toggle("hidden", role === "admin");
    await mountAccountWorkspace(role);
  }

  // Shared account pages reuse the exact workspace sidebar for the signed-in role.
  async function mountAccountWorkspace(role) {
    const host = document.querySelector("site-navbar[data-account-workspace]");
    if (!host || !["landlord", "admin"].includes(role)) return;
    const isLandlord = role === "landlord";
    const tag = isLandlord ? "landlord-sidebar" : "admin-sidebar";
    const page = host.getAttribute("active-page") || "profile";
    if (page === "messages" && !isLandlord) return;
    if (!customElements.get(tag)) {
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = `${FRONTEND_ROOT}/assets/js/${tag}.js?v=navref20261202`;
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      } catch (_) {
        return;
      } // Retain usable public navigation if asset fails.
    }
    if (
      !host.isConnected ||
      !customElements.get(tag) ||
      currentUser?.role !== role
    )
      return;
    closeMobileMenu(false);
    const shell = document.createElement("div");
    shell.className = "sm-account-shell";
    const sidebar = document.createElement(tag);
    sidebar.setAttribute("active-page", page);
    sidebar.setAttribute("navigation-only", "");
    const header = document.createElement("header");
    header.className = "sm-account-topbar";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.id = isLandlord ? "sidebar-toggle" : "admin-sidebar-toggle";
    toggle.className = isLandlord ? "sidebar-toggle" : "admin-sidebar-toggle";
    toggle.setAttribute("aria-label", "Open navigation menu");
    toggle.setAttribute(
      "aria-controls",
      isLandlord ? "dashboard-sidebar" : "admin-sidebar",
    );
    toggle.setAttribute("aria-expanded", "false");
    toggle.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    const title = document.createElement("div");
    title.className = "sm-account-title";
    title.textContent = isLandlord ? "Landlord workspace" : "Admin workspace";
    header.append(toggle, title);
    shell.append(sidebar, header);
    document.body.classList.add("sm-account-workspace");
    document.body.dataset.workspaceRole = role;
    host.replaceWith(shell);
    window.addEventListener(
      "silipmunti:session-expired",
      () => {
        window.SilipMuntiSession?.redirectToLogin();
      },
      { once: true },
    );
  }

  async function loadNotificationCount() {
    const countElement = document.querySelector("#notification-count");

    if (!countElement || !currentUser) return;

    try {
      const response = await fetch(endpoints.notifications, {
        credentials: "include",
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load notifications.");
      }

      const count = Number(result.data?.unread_count || 0);

      countElement.textContent = count > 99 ? "99+" : String(count);
      countElement.classList.toggle("hidden", count < 1);
    } catch (error) {
      countElement.classList.add("hidden");
    }
  }

  async function logout() {
    if (!window.SilipMuntiSession?.logoutUser) {
      await window.SilipModal.error({
        title: "Logout unavailable",
        message: "Please refresh the page and try again.",
      });
      return;
    }

    await window.SilipMuntiSession.logoutUser();
  }

  function setupEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!document.querySelector("site-navbar")) return;

      if (target.closest("#mobile-menu-button")) {
        event.preventDefault();
        toggleMobileMenu();
        return;
      }

      if (target.closest("#mobile-menu-close, #navbar-backdrop")) {
        event.preventDefault();
        closeMobileMenu();
        return;
      }

      if (target.closest("#profile-menu-button")) {
        event.preventDefault();
        event.stopPropagation();
        toggleProfileDropdown();
        return;
      }

      if (target.closest("#logout-button")) {
        event.preventDefault();
        closeMobileMenu(false);
        logout();
        return;
      }

      if (target.closest("#notification-button")) {
        event.preventDefault();
        if (mobileBreakpoint.matches) {
          window.location.href = `${FRONTEND_ROOT}/pages/notifications/index.html`;
        } else if (!window.SilipMuntiNotificationDropdown) {
          window.location.href = `${FRONTEND_ROOT}/pages/notifications/index.html`;
        }
        closeProfileDropdown();
        return;
      }

      if (target.closest("#navbar-content a[href]")) {
        closeMobileMenu(false);
        return;
      }

      if (!target.closest(".profile-menu")) closeProfileDropdown();
      if (!target.closest("#navbar-content, #mobile-menu-button")) {
        closeMobileMenu(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeProfileDropdown();
        closeMobileMenu();
      }
      trapDrawerFocus(event);
    });

    window.addEventListener("resize", () => {
      if (!mobileBreakpoint.matches) closeMobileMenu(false);
    });
  }

  window.addEventListener("silipmunti:session-expired", () => {
    currentUser = null;
    void hydrateUser();
  });
  async function initialize() {
    if (initialized) return;
    initialized = true;

    setupEvents();
    await hydrateUser();
    if (
      document.querySelector("site-navbar") &&
      !document.querySelector("site-navbar[active-page=notifications]") &&
      !window.SilipMuntiNotificationDropdown &&
      !document.querySelector('script[src*="/notifications.js"]')
    )
      await loadNotificationCount();
  }

  return {
    initialize,
    getDashboardUrl,
  };
})();

window.SilipMuntiSiteNavbar = SilipMuntiSiteNavbar;

if (document.querySelector("site-navbar")) {
  window.SilipMuntiSiteNavbar.initialize();
}
