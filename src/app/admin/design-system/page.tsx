import React from "react";
import { prisma } from "@/lib/db";
import { getSiteLockConfig } from "@/lib/siteLockActions";
import DesignSystemForm from "./DesignSystemForm";
import SiteLockControl from "../SiteLockControl";
import AdminHeader from "../AdminHeader";
import styles from "../admin-cockpit.module.css";

export const dynamic = "force-dynamic";

export default async function DesignSystemPage() {
  const [settings, lockConfig] = await Promise.all([
    prisma.siteSettings.findUnique({
      where: {
        config_key: "design_system",
      },
    }),
    getSiteLockConfig(),
  ]);

  const defaultSettings = {
    theme: "light",
    colors: {
      bg: "#FEFCF5",
      accent: "#FF4D1C",
      text_primary: "#111111",
      text_secondary: "#666666",
      border: "rgba(0, 0, 0, 0.12)",
    },
    fonts: {
      title_family: "Outfit",
      collection_title_family: "Geostar",
      body_family: "Plus Jakarta Sans",
      title_weight: "700",
      body_weight: "300",
    },
    effects: {
      border_width: "1px",
      backdrop_blur: "12px",
    },
  };

  const dbVal = (settings?.config_value || {}) as Partial<typeof defaultSettings>;
  const initialData = {
    ...defaultSettings,
    ...dbVal,
    colors: { ...defaultSettings.colors, ...(dbVal.colors || {}) },
    fonts: { ...defaultSettings.fonts, ...(dbVal.fonts || {}) },
    effects: { ...defaultSettings.effects, ...(dbVal.effects || {}) },
  };

  return (
    <div className={styles.adminLayout}>
      <AdminHeader />

      <main className={styles.mainContainer}>
        <div className={styles.deptModuleHeader}>
          <h1 className={styles.moduleTitle}>Design System &amp; Identidade Visual</h1>
          <span className={styles.partnerOwnerBadge}>Vitrine Pública</span>
        </div>

        <SiteLockControl
          initialIsLocked={lockConfig.isLocked}
          initialPassword={lockConfig.password}
        />

        <DesignSystemForm initialData={initialData} />
      </main>
    </div>
  );
}
