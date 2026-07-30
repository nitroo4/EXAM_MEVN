<script setup>
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();

const isPublicPage = computed(() => {
  return (
    route.path === "/login" ||
    route.path === "/inscription" ||
    route.path.startsWith("/ticket/") ||
    route.path.startsWith("/client/") ||
    route.path === "/reserver"
  );
});

const user = computed(() => {
  const userData = localStorage.getItem("user");

  if (!userData) return null;

  try {
    return JSON.parse(userData);
  } catch (error) {
    return null;
  }
});

const initiales = computed(() => {
  const nom = user.value?.nom || "Admin";

  return nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((partie) => partie.charAt(0).toUpperCase())
    .join("");
});

const navigation = [
  {
    label: "Dashboard",
    to: "/dashboard",
    badge: "DB"
  },
  {
    label: "Bus",
    to: "/bus",
    badge: "BS"
  },
  {
    label: "Trajets",
    to: "/trajets",
    badge: "TR"
  },
  {
    label: "Réservations",
    to: "/reservations",
    badge: "RS"
  },
  {
    label: "Historique",
    to: "/historique-reservations",
    badge: "HI"
  },
  {
    label: "Contrôle ticket",
    to: "/controle-ticket",
    badge: "CT"
  },
  {
    label: "Suivi",
    to: "/tracking",
    badge: "SV"
  },
  {
    label: "Mon compte",
    to: "/compte",
    badge: "MC"
  }
];

const pageActive = computed(() => {
  return (
    navigation.find((item) => route.path === item.to) ||
    navigation.find(
      (item) => item.to !== "/dashboard" && route.path.startsWith(item.to)
    ) ||
    {
      label: "Administration",
      to: "/dashboard",
      badge: "AD"
    }
  );
});

const sousTitrePage = computed(() => {
  const textes = {
    "/dashboard": "Vue générale de l’activité de transport",
    "/bus": "Gestion du parc bus et disponibilités",
    "/trajets": "Planification des trajets et itinéraires",
    "/reservations": "Suivi des réservations actives",
    "/historique-reservations": "Archives des réservations effectuées",
    "/controle-ticket": "Validation des tickets et embarquements",
    "/tracking": "Suivi des bus en temps réel",
    "/compte": "Profil et sécurité du compte admin"
  };

  return textes[pageActive.value.to] || "Espace d’administration";
});

const deconnexion = () => {
  const confirmation = window.confirm("Voulez-vous quitter le portail admin ?");

  if (!confirmation) return;

  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("clientToken");
  localStorage.removeItem("client");
  localStorage.removeItem("transportMevn.trajetSuiviEnCours");

  router.push("/login");
};
</script>

<template>
  <RouterView v-if="isPublicPage" />

  <div v-else class="layout">
    <aside class="sidebar">
      <div class="sidebar-inner">
        <div class="brand-card">
          <div class="brand-logo">
            TM
          </div>

          <div>
            <h2>Transport MEVN</h2>
            <p>Portail administrateur</p>
          </div>
        </div>

        <nav class="menu">
          <RouterLink
            v-for="item in navigation"
            :key="item.to"
            :to="item.to"
            class="menu-link"
          >
            <span class="menu-badge">{{ item.badge }}</span>
            <span class="menu-label">{{ item.label }}</span>
          </RouterLink>
        </nav>

        <div class="sidebar-footer">
          <span>Session active</span>
          <strong>{{ user?.nom || "Administrateur" }}</strong>
          <small>{{ user?.email || "Compte admin" }}</small>
        </div>
      </div>
    </aside>

    <div class="main-content">
      <header class="topbar">
        <div class="page-title">
          <span class="top-eyebrow">Espace admin</span>
          <h1>{{ pageActive.label }}</h1>
          <p>{{ sousTitrePage }}</p>
        </div>

        <div class="topbar-actions">
          <div v-if="user" class="user-chip">
            <div class="avatar">
              {{ initiales }}
            </div>

            <div>
              <span>Connecté</span>
              <strong>{{ user.nom }}</strong>
            </div>
          </div>

          <button
            class="exit-button"
            title="Portail de sortie"
            aria-label="Portail de sortie"
            @click="deconnexion"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              class="exit-icon"
            >
              <path
                d="M10 4H6.8C5.8 4 5 4.8 5 5.8v12.4c0 1 .8 1.8 1.8 1.8H10"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
              <path
                d="M14 16l4-4-4-4"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="M18 12H9"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <main class="content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.layout {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 286px 1fr;
  background:
    radial-gradient(circle at top left, rgba(37, 99, 235, 0.1), transparent 35%),
    linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%);
}

.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  padding: 18px;
  background: #0f172a;
}

.sidebar-inner {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.brand-card {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 13px;
  align-items: center;
  padding: 16px;
  border-radius: 24px;
  color: white;
  background:
    linear-gradient(135deg, rgba(37, 99, 235, 0.32), rgba(22, 163, 74, 0.12)),
    rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.brand-logo {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border-radius: 16px;
  font-weight: 1000;
  letter-spacing: 0.08em;
  color: white;
  background: linear-gradient(135deg, #2563eb, #22c55e);
  box-shadow: 0 14px 28px rgba(37, 99, 235, 0.28);
}

.brand-card h2 {
  font-size: 18px;
  line-height: 1.1;
  margin-bottom: 5px;
  letter-spacing: -0.03em;
}

.brand-card p {
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 800;
}

.menu {
  display: grid;
  gap: 8px;
  overflow-y: auto;
  padding-right: 4px;
}

.menu::-webkit-scrollbar {
  width: 5px;
}

.menu::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.35);
  border-radius: 999px;
}

.menu-link {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 11px;
  align-items: center;
  padding: 11px 12px;
  border-radius: 17px;
  color: #cbd5e1;
  text-decoration: none;
  font-weight: 850;
  transition: 0.2s ease;
  border: 1px solid transparent;
}

.menu-link:hover {
  color: white;
  background: rgba(255, 255, 255, 0.07);
  transform: translateX(2px);
}

.menu-link.router-link-active {
  color: white;
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  border-color: rgba(255, 255, 255, 0.16);
  box-shadow: 0 12px 28px rgba(37, 99, 235, 0.25);
}

.menu-badge {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: #dbeafe;
  background: rgba(255, 255, 255, 0.08);
  font-size: 11px;
  font-weight: 1000;
  letter-spacing: 0.05em;
}

.menu-link.router-link-active .menu-badge {
  background: rgba(255, 255, 255, 0.18);
  color: white;
}

.menu-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-footer {
  margin-top: auto;
  padding: 15px;
  border-radius: 22px;
  color: white;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.sidebar-footer span,
.sidebar-footer small {
  display: block;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 800;
}

.sidebar-footer strong {
  display: block;
  margin: 5px 0;
  color: white;
  overflow: hidden;
  text-overflow: ellipsis;
}

.main-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  min-height: 92px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  padding: 18px 26px;
  background: rgba(255, 255, 255, 0.86);
  border-bottom: 1px solid rgba(226, 232, 240, 0.9);
  backdrop-filter: blur(18px);
}

.top-eyebrow {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 5px 10px;
  margin-bottom: 7px;
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  font-size: 11px;
  font-weight: 1000;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.page-title h1 {
  color: #0f172a;
  font-size: 25px;
  line-height: 1.1;
  letter-spacing: -0.04em;
}

.page-title p {
  margin-top: 4px;
  color: #64748b;
  font-weight: 750;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-chip {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 11px;
  align-items: center;
  padding: 9px 12px;
  border-radius: 18px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.avatar {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  color: white;
  font-weight: 1000;
  background: linear-gradient(135deg, #2563eb, #16a34a);
}

.user-chip span {
  display: block;
  color: #64748b;
  font-size: 11px;
  font-weight: 900;
  margin-bottom: 3px;
}

.user-chip strong {
  display: block;
  max-width: 170px;
  color: #0f172a;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exit-button {
  width: 46px;
  height: 46px;
  border: none;
  border-radius: 16px;
  padding: 0;
  color: white;
  background: linear-gradient(135deg, #dc2626, #991b1b);
  cursor: pointer;
  transition: 0.2s ease;
  box-shadow: 0 12px 28px rgba(220, 38, 38, 0.18);
  display: grid;
  place-items: center;
  flex: none;
}

.exit-icon {
  width: 22px;
  height: 22px;
}

.exit-button:hover {
  transform: translateY(-1px);
  filter: brightness(0.98);
  box-shadow: 0 16px 34px rgba(220, 38, 38, 0.24);
}

.content {
  flex: 1;
  min-width: 0;
}

@media (max-width: 1100px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: relative;
    height: auto;
    padding: 14px;
  }

  .sidebar-inner {
    gap: 14px;
  }

  .menu {
    display: flex;
    flex-direction: row;
    overflow-x: auto;
    padding-bottom: 5px;
  }

  .menu-link {
    min-width: max-content;
  }

  .sidebar-footer {
    display: none;
  }

  .topbar {
    position: relative;
  }
}

@media (max-width: 760px) {
  .topbar {
    flex-direction: column;
    align-items: flex-start;
    padding: 16px;
  }

  .topbar-actions {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }

  .user-chip {
    width: 100%;
  }

  .user-chip strong {
    max-width: none;
  }

  .exit-button {
    width: 46px;
    height: 46px;
    align-self: flex-end;
  }

  .brand-card {
    grid-template-columns: auto 1fr;
  }
}
</style>
