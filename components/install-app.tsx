"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download, Smartphone } from "lucide-react";
import { Dialog } from "radix-ui";

type InstallPromptEvent = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallState = {
  available: boolean;
  requestInstall: () => Promise<boolean>;
};

const InstallContext = createContext<InstallState | null>(null);

export function AppInstallProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const updateDisplayMode = () => setInstalled(
      displayMode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    updateDisplayMode();
    setReady(true);
    displayMode.addEventListener("change", updateDisplayMode);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      displayMode.removeEventListener("change", updateDisplayMode);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function requestInstall() {
    if (!promptEvent) return false;
    setPromptEvent(null);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") setInstalled(true);
      return true;
    } catch {
      return false;
    }
  }

  return (
    <InstallContext.Provider value={{ available: ready && !installed, requestInstall }}>
      {children}
    </InstallContext.Provider>
  );
}

export default function InstallApp({ compact = false }: { compact?: boolean }) {
  const install = useContext(InstallContext);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"confirm" | "waiting" | "guide">("confirm");

  if (!install?.available) return null;

  async function confirmInstall() {
    setStep("waiting");
    if (await install?.requestInstall()) {
      setOpen(false);
      return;
    }
    setStep("guide");
  }

  return (
    <div className={compact ? "header-install" : "app-install"}>
      <Dialog.Root open={open} onOpenChange={next => {
        if (next) setStep("confirm");
        setOpen(next);
      }}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            className={compact ? "round-button" : "secondary app-install-button"}
            aria-label="Instal aplikasi"
            title={compact ? "Instal aplikasi" : undefined}
          >
            <span className="app-install-icon" aria-hidden="true"><Smartphone size={16} /><Download size={13} /></span>
            {!compact && "Instal aplikasi"}
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="app-install-overlay" />
          <Dialog.Content className="app-install-dialog">
            <Dialog.Title>{step === "guide" ? "Cara menambahkan aplikasi" : "Instal TKC 25 Sinau?"}</Dialog.Title>
            <Dialog.Description>
              {step === "guide"
                ? "Ikuti langkah sesuai perangkat yang kamu pakai."
                : "Tambahkan TKC 25 Sinau ke layar utama agar jadwal dan tugas bisa dibuka langsung dari ikon aplikasi."}
            </Dialog.Description>
            {step === "guide" && (
              <div className="app-install-guide">
                <p>
                  <strong>Android · Chrome</strong>
                  Buka menu ⋮, pilih <b>Instal dan buat pintasan</b> atau <b>Tambahkan ke layar utama</b>, lalu pilih <b>Instal</b>.
                </p>
                <p>
                  <strong>iPhone · Safari</strong>
                  Ketuk <b>Bagikan</b>, pilih <b>Tambah ke Layar Utama</b>, aktifkan <b>Buka sebagai App Web</b> bila tersedia, lalu ketuk <b>Tambah</b>.
                </p>
              </div>
            )}
            <div className="app-install-actions">
              <Dialog.Close asChild>
                <button type="button" className={step === "guide" ? undefined : "secondary"}>{step === "guide" ? "Tutup" : "Batal"}</button>
              </Dialog.Close>
              {step !== "guide" && (
                <button type="button" disabled={step === "waiting"} onClick={confirmInstall}>
                  {step === "waiting" ? "Memproses…" : "Lanjutkan"}
                </button>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
