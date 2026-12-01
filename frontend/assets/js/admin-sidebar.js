class AdminSidebar extends HTMLElement {
  connectedCallback() {
    const activePage = this.getAttribute("active-page") || "";

    const isActive = (page) =>
      activePage === page ? ' active" aria-current="page' : "";

    this.innerHTML = `
      <aside class="admin-sidebar" id="admin-sidebar">
        <div class="admin-sidebar-header">
          <a href="${window.SilipMuntiPaths.base}/site/index.html" class="admin-logo">
            <img
              src="${window.SilipMuntiPaths.base}/site/assets/images/SilipMunti.png"
              alt="SilipMunti logo"
            />
          </a>
          <button
            type="button"
            class="admin-sidebar-close"
            id="admin-sidebar-close"
            aria-label="Close sidebar"
          >
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <nav class="admin-navigation" aria-label="Admin navigation">
          <span class="admin-nav-label">Main</span>

          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/dashboard.html"
            class="admin-nav-link${isActive("dashboard")}"
          >
            <i class="fa-solid fa-table-columns"></i>
            <span>Dashboard</span>
          </a>

          <span class="admin-nav-label sm-nav-group">Management</span>
          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/verifications.html"
            class="admin-nav-link${isActive("verifications")}"
          >
            <i class="fa-solid fa-file-shield"></i>
            <span>Verifications</span>
            <span class="admin-count hidden" id="pending-count">0</span>
          </a>

          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/listings.html"
            class="admin-nav-link${isActive("listings")}"
          >
            <i class="fa-solid fa-building"></i>
            <span>Listings</span>
            <span class="admin-count hidden" id="sidebar-pending-listings-count">0</span>
          </a>

          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/users.html"
            class="admin-nav-link${isActive("users")}"
          >
            <i class="fa-solid fa-users"></i>
            <span>Users</span>
          </a>

          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/rental-types.html"
            class="admin-nav-link${isActive("rental-types")}"
          >
            <i class="fa-solid fa-tags"></i>
            <span>Rental Types</span>
          </a>

          <span class="admin-nav-label sm-nav-group">Insights &amp; settings</span>
          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/reports.html"
            class="admin-nav-link${isActive("reports")}"
          >
            <i class="fa-solid fa-chart-column"></i>
            <span>Reports</span>
          </a>
          <a
            href="${window.SilipMuntiPaths.base}/site/pages/admin/system-settings.html"
            class="admin-nav-link${isActive("system-settings")}"
          >
            <i class="fa-solid fa-gear"></i>
            <span>System Settings</span>
          </a>

          <a href="${window.SilipMuntiPaths.base}/site/pages/notifications/index.html" class="admin-nav-link${isActive("notifications")}"><i class="fa-solid fa-bell"></i><span>Notifications</span></a>
          <span class="admin-nav-label account-label">Account</span>
          <details class="sm-sidebar-profile"${activePage === "profile" ? " open" : ""}>
            <summary class="sm-sidebar-profile-toggle"><i class="fa-solid fa-circle-user" aria-hidden="true"></i><span>Profile</span><i class="fa-solid fa-chevron-down sm-profile-chevron" aria-hidden="true"></i></summary>
            <div class="sm-sidebar-profile-links">
              <a href="${window.SilipMuntiPaths.base}/site/pages/profile/index.html" class="admin-nav-link${isActive("profile")}"><i class="fa-solid fa-user"></i><span>My profile</span></a>
              <button type="button" class="admin-nav-link logout-link" id="logout-button"><i class="fa-solid fa-right-from-bracket"></i><span>Logout</span></button>
            </div>
          </details>
        </nav>

        <div class="admin-sidebar-footer">
          <a href="${window.SilipMuntiPaths.base}/site/index.html">
            <i class="fa-solid fa-arrow-left"></i>
            <span>Back to Website</span>
          </a>
        </div>
      </aside>
    `;

    this.dispatchEvent(
      new CustomEvent("admin-sidebar-ready", {
        bubbles: true,
      }),
    );

    window.SilipMuntiAdminShell?.initialize();
  }
}

if (!customElements.get("admin-sidebar")) {
  customElements.define("admin-sidebar", AdminSidebar);
}

const SilipMuntiAdminShell = (() => {
  let initialized = false;
  let pendingCountRequest = null;
  const pendingCountEndpoint = `${window.SilipMuntiPaths.base}/api/admin/get-pending-verification-count`;

  const pendingListingCountEndpoint = `${window.SilipMuntiPaths.base}/api/admin/get-pending-listing-count`;

  function getToggleButton() {
    return document.querySelector("#admin-sidebar-toggle");
  }

  function getSidebar() {
    return document.querySelector("#admin-sidebar");
  }

  function ensureBackdrop() {
    let backdrop = document.querySelector("#admin-sidebar-backdrop");

    if (backdrop) return backdrop;

    backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.id = "admin-sidebar-backdrop";
    backdrop.className = "admin-sidebar-backdrop";
    backdrop.setAttribute("aria-label", "Close admin navigation");
    document.body.appendChild(backdrop);

    return backdrop;
  }

  function updateAccessibility(isOpen) {
    getToggleButton()?.setAttribute("aria-expanded", String(isOpen));
    getSidebar()?.setAttribute(
      "aria-hidden",
      String(!isOpen && window.innerWidth <= 960),
    );
  }

  function closeSidebar(restoreFocus = false) {
    const wasOpen = document.body.classList.contains("admin-sidebar-open");
    document.body.classList.remove("admin-sidebar-open");
    updateAccessibility(false);
    if (wasOpen && restoreFocus) getToggleButton()?.focus();
  }

  function trapSidebarFocus(event) {
    if (event.key !== "Tab" || window.innerWidth > 960 || !document.body.classList.contains("admin-sidebar-open")) return;
    const drawer = document.getElementById("admin-sidebar");
    const items = [...(drawer?.querySelectorAll("a[href], button:not([disabled]), summary") || [])]
      .filter(element => element.getClientRects().length && getComputedStyle(element).visibility !== "hidden");
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  }

  function openSidebar() {
    ensureBackdrop();
    document.body.classList.add("admin-sidebar-open");
    updateAccessibility(true);
    document.querySelector("#admin-sidebar-close")?.focus();
  }

  async function logout() {
    const sessionManager = window.SilipMuntiSession;

    if (!sessionManager?.logoutUser) {
      await window.SilipModal.error({
        title: "Logout unavailable",
        message: "Please refresh the page and try again.",
      });
      return;
    }

    await sessionManager.logoutUser();
  }

  function initialize() {
    if (initialized || !document.querySelector("admin-sidebar")) return;
    initialized = true;

    ensureBackdrop();
    updateAccessibility(false);
    if (!document.querySelector("admin-sidebar[navigation-only]")) {
      refreshPendingCount();
      window.setInterval(() => {
        if (!document.hidden) refreshPendingCount();
      }, 60000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshPendingCount();
      });
    }

    document.addEventListener("click", (event) => {
      const target = event.target;

      if (target.closest("#admin-sidebar-toggle")) {
        event.preventDefault();
        openSidebar();
        return;
      }

      if (target.closest("#admin-sidebar-close")) {
        event.preventDefault();
        closeSidebar(true);
        return;
      }

      if (target.closest("#admin-sidebar-backdrop")) {
        event.preventDefault();
        closeSidebar();
        getToggleButton()?.focus();
        return;
      }

      if (target.closest("#logout-button")) {
        event.preventDefault();
        logout();
        return;
      }

      const sidebar = document.querySelector("#admin-sidebar");

      if (
        window.innerWidth <= 960 &&
        target.closest("#admin-sidebar .admin-nav-link")
      ) {
        closeSidebar();
        return;
      }

      if (
        document.body.classList.contains("admin-sidebar-open") &&
        !sidebar?.contains(target)
      ) {
        closeSidebar();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeSidebar(true);
      }
      trapSidebarFocus(event);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 960) {
        closeSidebar();
        getSidebar()?.removeAttribute("aria-hidden");
      } else {
        updateAccessibility(
          document.body.classList.contains("admin-sidebar-open"),
        );
      }
    });
  }

  function setPendingCount(value) {
    const element = document.querySelector("#pending-count");
    if (!element) return;

    const count = Math.max(0, Number(value) || 0);
    element.textContent = count > 99 ? "99+" : String(count);
    element.classList.toggle("hidden", count < 1);
  }

  function setPendingListingsCount(value) {
    const count = Number(value);
    if (!Number.isSafeInteger(count) || count < 0 || value == null) return;
    const badge = document.querySelector("#sidebar-pending-listings-count");
    if (badge) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.classList.toggle("hidden", count === 0);
    }
    const tab = document.querySelector("#pending-listings-count");
    if (tab) tab.textContent = String(count);
  }

  async function refreshPendingCount(force = false) {
    if (!document.querySelector("#pending-count")) return;
    const user = await window.SilipMuntiSession?.getCurrentUser();
    if (user?.role !== "admin") return;
    if (pendingCountRequest) {
      if (!force) return pendingCountRequest;
      await pendingCountRequest;
      return refreshPendingCount();
    }

    const fetchCount = async (endpoint, setter) => {
      try {
        const response = await window.SilipMuntiSession.secureFetch(endpoint, {
          credentials: "include",
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        const result = await response.json();
        if (response.ok && result.success && result.data?.pending != null) {
          setter(result.data.pending);
        }
      } catch (error) {
        // Retain the last successful count if a request fails.
      }
    };

    pendingCountRequest = Promise.all([
      fetchCount(pendingCountEndpoint, setPendingCount),
      fetchCount(pendingListingCountEndpoint, setPendingListingsCount),
    ]).finally(() => {
      pendingCountRequest = null;
    });

    return pendingCountRequest;
  }

  function getInitials(firstName, lastName) {
    const initials = `${String(firstName ?? "").charAt(0)}${String(
      lastName ?? "",
    ).charAt(0)}`.toUpperCase();

    return initials || "A";
  }

  function resolveProfileUrl(profilePicture) {
    const value = String(profilePicture ?? "").trim();
    if (!value) return null;

    if (/^(https?:|data:|blob:)/i.test(value) || value.startsWith("/")) {
      return value;
    }

    if (value.startsWith("SilipMunti/")) return `/${value}`;
    if (value.startsWith("backend/"))
      return `${window.SilipMuntiPaths.base}/api/${value.slice(8)}`;

    return `${window.SilipMuntiPaths.base}/api/${value.replace(/^\/+/, "")}`;
  }

  function setAdminProfile(user = {}) {
    const fullName = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();
    const displayName = fullName || "Admin";
    const avatar = document.querySelector("#admin-profile-avatar");
    const picture = document.querySelector("#admin-profile-picture");
    const initialsElement = document.querySelector("#admin-profile-initials");
    const nameElement = document.querySelector("#admin-name");

    if (nameElement) nameElement.textContent = displayName;
    if (!avatar || !picture || !initialsElement) return;

    initialsElement.textContent = getInitials(user.first_name, user.last_name);
    avatar.classList.remove("has-image");
    picture.hidden = true;
    picture.removeAttribute("src");

    const profileUrl = resolveProfileUrl(user.profile_picture);
    if (!profileUrl) return;

    picture.onload = () => {
      picture.hidden = false;
      avatar.classList.add("has-image");
    };

    picture.onerror = () => {
      picture.hidden = true;
      picture.removeAttribute("src");
      avatar.classList.remove("has-image");
    };

    picture.src = profileUrl;
  }

  return {
    initialize,
    closeSidebar,
    setAdminProfile,
    setPendingCount,
    setPendingListingsCount,
    refreshPendingCount,
  };
})();

window.SilipMuntiAdminShell = SilipMuntiAdminShell;

function initializeAdminShell() {
  window.SilipMuntiAdminShell?.initialize();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeAdminShell, {
    once: true,
  });
} else {
  initializeAdminShell();
}
