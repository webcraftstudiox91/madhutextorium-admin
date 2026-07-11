"use client";

import { useState } from "react";

// ─── Slot configuration ───────────────────────────────────────────────────────
const IMAGE_SLOTS = [
  {
    id: "hero-dark-desktop",
    label: "Dark Theme — Desktop / Laptop",
    r2Key: "images/hero.png",
    hint: "Recommended: 1920x1080px or wider. PNG / JPG.",
    emoji: "moon",
  },
  {
    id: "hero-dark-mobile",
    label: "Dark Theme — Mobile",
    r2Key: "images/hero-mobile.png",
    hint: "Recommended: 768x1024px (portrait). PNG / JPG.",
    emoji: "moon",
  },
  {
    id: "hero-light-desktop",
    label: "Light Theme — Desktop / Laptop",
    r2Key: "images/hero-light.png",
    hint: "Recommended: 1920x1080px or wider. PNG / JPG.",
    emoji: "sun",
  },
  {
    id: "hero-light-mobile",
    label: "Light Theme — Mobile",
    r2Key: "images/hero-light-mobile.png",
    hint: "Recommended: 768x1024px (portrait). PNG / JPG.",
    emoji: "sun",
  },
] as const;

type SlotId = (typeof IMAGE_SLOTS)[number]["id"];

interface SlotState {
  uploading: boolean;
  uploadStatus: "idle" | "uploading" | "success" | "error";
  uploadMsg: string;
  publicUrl: string;
  resetting: boolean;
  resetStatus: "idle" | "resetting" | "success" | "error";
  resetMsg: string;
  savingDefault: boolean;
  saveDefaultStatus: "idle" | "saving" | "success" | "error";
  saveDefaultMsg: string;
}

const defaultSlotState = (): SlotState => ({
  uploading: false,
  uploadStatus: "idle",
  uploadMsg: "",
  publicUrl: "",
  resetting: false,
  resetStatus: "idle",
  resetMsg: "",
  savingDefault: false,
  saveDefaultStatus: "idle",
  saveDefaultMsg: "",
});

const INITIAL: Record<SlotId, SlotState> = {
  "hero-dark-desktop": defaultSlotState(),
  "hero-dark-mobile": defaultSlotState(),
  "hero-light-desktop": defaultSlotState(),
  "hero-light-mobile": defaultSlotState(),
};

export default function HomeImagePage() {
  const [states, setStates] = useState<Record<SlotId, SlotState>>(INITIAL);
  const [resetAllStatus, setResetAllStatus] = useState<
    "idle" | "resetting" | "success" | "error"
  >("idle");
  const [resetAllMsg, setResetAllMsg] = useState("");

  const patch = (id: SlotId, update: Partial<SlotState>) =>
    setStates((prev) => ({ ...prev, [id]: { ...prev[id], ...update } }));

  // ── Upload active image ──────────────────────────────────────────────────────
  const handleUpload = async (id: SlotId, r2Key: string, file: File) => {
    patch(id, {
      uploading: true,
      uploadStatus: "uploading",
      uploadMsg: "Uploading to Cloudflare R2...",
      publicUrl: "",
    });
    try {
      const res = await fetch("/api/r2-presigned-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder: "",
          publicId: r2Key,
          contentType: file.type || "image/png",
        }),
      });
      if (!res.ok) throw new Error("Failed to get upload URL");
      const { uploadUrl, publicUrl } = await res.json();

      const up = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (!up.ok) throw new Error("R2 upload failed");

      patch(id, {
        uploading: false,
        uploadStatus: "success",
        uploadMsg:
          "✅ Uploaded! The website will show this image immediately.",
        publicUrl,
      });
    } catch (err) {
      patch(id, {
        uploading: false,
        uploadStatus: "error",
        uploadMsg: `❌ ${err instanceof Error ? err.message : "Upload failed"}`,
      });
    }
  };

  // ── Reset a single slot to default ──────────────────────────────────────────
  const handleReset = async (id: SlotId) => {
    if (!confirm(`Reset "${IMAGE_SLOTS.find(s => s.id === id)?.label}" to its default image?\n\nYour custom (festival) image will be removed and the original default will be restored.`)) return;
    patch(id, {
      resetting: true,
      resetStatus: "resetting",
      resetMsg: "Restoring default image...",
    });
    try {
      const res = await fetch("/api/reset-hero-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      patch(id, {
        resetting: false,
        resetStatus: "success",
        resetMsg: "✅ Default image restored successfully!",
        uploadStatus: "idle",
        uploadMsg: "",
        publicUrl: "",
      });
    } catch (err) {
      patch(id, {
        resetting: false,
        resetStatus: "error",
        resetMsg: `❌ ${err instanceof Error ? err.message : "Reset failed"}`,
      });
    }
  };

  // ── Reset ALL slots to defaults ──────────────────────────────────────────────
  const handleResetAll = async () => {
    if (!confirm("Reset ALL 4 images to their defaults?\n\nThis will remove all festival/custom images and restore the original backgrounds for every theme and device.")) return;
    setResetAllStatus("resetting");
    setResetAllMsg("Restoring all default images...");
    try {
      const res = await fetch("/api/reset-hero-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: "all" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");

      // Clear all individual slot statuses too
      setStates(INITIAL);
      setResetAllStatus("success");
      setResetAllMsg("✅ All hero images restored to defaults!");
    } catch (err) {
      setResetAllStatus("error");
      setResetAllMsg(`❌ ${err instanceof Error ? err.message : "Reset failed"}`);
    }
  };

  // ── Save current image as the new permanent default ──────────────────────────
  const handleSaveDefault = async (id: SlotId) => {
    if (!confirm(`Save the current ACTIVE image as the new permanent default for this slot?\n\nThis replaces the old default — use only when you are sure the current image should become the new baseline.`)) return;
    patch(id, {
      savingDefault: true,
      saveDefaultStatus: "saving",
      saveDefaultMsg: "Saving as default...",
    });
    try {
      const res = await fetch("/api/save-default-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      patch(id, {
        savingDefault: false,
        saveDefaultStatus: "success",
        saveDefaultMsg: "✅ Current image saved as the new default!",
      });
    } catch (err) {
      patch(id, {
        savingDefault: false,
        saveDefaultStatus: "error",
        saveDefaultMsg: `❌ ${err instanceof Error ? err.message : "Save failed"}`,
      });
    }
  };

  const busy = (id: SlotId) =>
    states[id].uploading || states[id].resetting || states[id].savingDefault;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Home Background Images</h1>
        <p className="page-subtitle">
          Upload festival or seasonal hero images for the main website. Reset
          anytime to restore the permanent defaults.
        </p>
      </div>

      {/* ── Info card ── */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h2 className="card-title">ℹ️ How this works</h2>
        </div>
        <div className="card-body">
          <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.7, margin: 0 }}>
            The website shows <strong>4 hero background images</strong> — one for each combination of
            theme (Dark / Light) and device (Desktop / Mobile). You can replace any of them with a
            festival or seasonal image at any time.<br /><br />
            <strong>🔒 Default images</strong> are permanently saved in a separate location and are
            never overwritten by uploads. Clicking <strong>Reset</strong> on any slot copies the
            stored default back as the active image instantly — no re-upload needed.
          </p>
        </div>
      </div>

      {/* ── Reset All banner ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: "16px 20px",
          marginBottom: 24,
        }}
      >
        <div>
          <p style={{ fontWeight: 600, color: "var(--text)", margin: 0 }}>Reset All to Defaults</p>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: "4px 0 0" }}>
            Restore all 4 hero images to their permanent defaults in one click.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {resetAllMsg && (
            <span
              style={{
                fontSize: "0.83rem",
                color: resetAllStatus === "success" ? "#10b981" : "#ef4444",
              }}
            >
              {resetAllMsg}
            </span>
          )}
          <button
            onClick={handleResetAll}
            disabled={resetAllStatus === "resetting"}
            className="btn btn-outline"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#f59e0b",
              borderColor: "#f59e0b",
              opacity: resetAllStatus === "resetting" ? 0.6 : 1,
            }}
          >
            {resetAllStatus === "resetting" ? "⏳ Resetting..." : "↩️ Reset All to Defaults"}
          </button>
        </div>
      </div>

      {/* ── Slot cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(440px, 1fr))",
          gap: 20,
        }}
      >
        {IMAGE_SLOTS.map((slot) => {
          const s = states[slot.id];
          const emojiChar = slot.emoji === "sun" ? "☀️" : "🌙";
          const isUploading = s.uploadStatus === "uploading";
          const isResetting = s.resetStatus === "resetting";
          const isSaving = s.saveDefaultStatus === "saving";
          const isBusy = busy(slot.id);

          return (
            <div key={slot.id} className="card">
              <div className="card-header">
                <h2 className="card-title">
                  {emojiChar} {slot.label}
                </h2>
              </div>
              <div className="card-body">
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: 6 }}>
                  {slot.hint}
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", opacity: 0.65, marginBottom: 20, fontFamily: "monospace" }}>
                  Active path: <strong>{slot.r2Key}</strong>
                </p>

                {/* Upload drop-zone */}
                <label
                  htmlFor={`file-${slot.id}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                    border: `2px dashed ${s.uploadStatus === "success" ? "#10b981" : s.uploadStatus === "error" ? "#ef4444" : "var(--border)"}`,
                    borderRadius: 12,
                    padding: "28px 16px",
                    cursor: isBusy ? "not-allowed" : "pointer",
                    background:
                      s.uploadStatus === "success"
                        ? "rgba(16,185,129,0.05)"
                        : s.uploadStatus === "error"
                        ? "rgba(239,68,68,0.05)"
                        : "var(--bg-soft)",
                    transition: "all 0.2s",
                    textAlign: "center",
                    opacity: isBusy ? 0.65 : 1,
                  }}
                >
                  <span style={{ fontSize: "1.8rem" }}>
                    {isUploading ? "⏳" : s.uploadStatus === "success" ? "✅" : "📁"}
                  </span>
                  <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--text)" }}>
                    {isUploading ? "Uploading..." : "Click to upload festival / seasonal image"}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>PNG or JPG</span>
                </label>
                <input
                  id={`file-${slot.id}`}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  disabled={isBusy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(slot.id, slot.r2Key, file);
                    e.target.value = "";
                  }}
                />

                {/* Upload status */}
                {s.uploadMsg && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "9px 12px",
                      borderRadius: 8,
                      fontSize: "0.82rem",
                      background:
                        s.uploadStatus === "success"
                          ? "rgba(16,185,129,0.09)"
                          : "rgba(239,68,68,0.09)",
                      color: s.uploadStatus === "success" ? "#10b981" : "#ef4444",
                      lineHeight: 1.5,
                    }}
                  >
                    {s.uploadMsg}
                    {s.publicUrl && (
                      <div style={{ marginTop: 6 }}>
                        <a
                          href={s.publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#10b981", textDecoration: "underline", fontSize: "0.76rem" }}
                        >
                          View uploaded image ↗
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Action buttons */}
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    marginTop: 16,
                    flexWrap: "wrap",
                  }}
                >
                  {/* Reset to default */}
                  <button
                    onClick={() => handleReset(slot.id)}
                    disabled={isBusy}
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      padding: "9px 14px",
                      borderRadius: 8,
                      border: "1px solid #f59e0b",
                      background: "rgba(245,158,11,0.07)",
                      color: "#f59e0b",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: isBusy ? "not-allowed" : "pointer",
                      opacity: isBusy ? 0.6 : 1,
                      transition: "all 0.2s",
                      minWidth: 0,
                    }}
                  >
                    {isResetting ? "⏳ Resetting..." : "↩️ Reset to Default"}
                  </button>

                  {/* Save current as new default */}
                  <button
                    onClick={() => handleSaveDefault(slot.id)}
                    disabled={isBusy}
                    title="Save the current active image as the new permanent default"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      padding: "9px 14px",
                      borderRadius: 8,
                      border: "1px solid var(--border)",
                      background: "var(--bg-soft)",
                      color: "var(--text-muted)",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: isBusy ? "not-allowed" : "pointer",
                      opacity: isBusy ? 0.6 : 1,
                      transition: "all 0.2s",
                      minWidth: 0,
                    }}
                  >
                    {isSaving ? "⏳ Saving..." : "🔒 Save as Default"}
                  </button>
                </div>

                {/* Reset status */}
                {s.resetMsg && (
                  <p
                    style={{
                      marginTop: 8,
                      fontSize: "0.8rem",
                      color: s.resetStatus === "success" ? "#10b981" : "#ef4444",
                    }}
                  >
                    {s.resetMsg}
                  </p>
                )}

                {/* Save-default status */}
                {s.saveDefaultMsg && (
                  <p
                    style={{
                      marginTop: s.resetMsg ? 2 : 8,
                      fontSize: "0.8rem",
                      color: s.saveDefaultStatus === "success" ? "#10b981" : "#ef4444",
                    }}
                  >
                    {s.saveDefaultMsg}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Footer guidance ── */}
      <div
        className="card"
        style={{ marginTop: 24, borderColor: "rgba(245,158,11,0.25)", background: "rgba(245,158,11,0.04)" }}
      >
        <div className="card-body">
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.7, margin: 0 }}>
            <strong style={{ color: "#f59e0b" }}>📌 First-time setup:</strong> If you have not saved defaults yet, upload
            your current/original images using the upload area above, then click{" "}
            <strong>"🔒 Save as Default"</strong> for each slot. This creates permanent backups.
            After that, any future festival uploads can be reset instantly at any time.
          </p>
        </div>
      </div>
    </>
  );
}
