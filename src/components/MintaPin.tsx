"use client";
import { useEffect, useState } from "react";
import { cekPin, pinValid } from "@/lib/pin";
import { Button, Input, Sheet } from "./ui";

/** Kotak PIN 6 digit. onSukses boleh melempar Error, pesannya tampil di sini. */
export function MintaPin({
  open, judul, tombol = "Konfirmasi", onClose, onSukses,
}: {
  open: boolean;
  judul: string;
  tombol?: string;
  onClose: () => void;
  onSukses: () => Promise<void>;
}) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [proses, setProses] = useState(false);
  const [salah, setSalah] = useState(0);
  const [kunci, setKunci] = useState(0);

  useEffect(() => {
    if (open) { setPin(""); setErr(""); }
  }, [open]);

  const kirim = async () => {
    if (Date.now() < kunci) {
      setErr(`Terlalu banyak salah. Coba lagi ${Math.ceil((kunci - Date.now()) / 1000)} detik lagi`);
      return;
    }
    setProses(true); setErr("");
    try {
      if (!(await cekPin(pin))) {
        const n = salah + 1;
        setSalah(n);
        if (n >= 5) { setKunci(Date.now() + 30000); setSalah(0); }
        setErr("PIN salah");
        setPin("");
        return;
      }
      await onSukses();
    } catch (e) {
      setErr((e as Error).message || "Gagal, coba lagi");
    } finally {
      setProses(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={judul}>
      <form onSubmit={(e) => { e.preventDefault(); if (pinValid(pin)) kirim(); }} className="space-y-4">
        <p className="text-sm text-ink-2">Masukkan PIN admin 6 digit.</p>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="••••••"
          className="tnum h-14 text-center text-2xl tracking-[0.5em]"
        />
        {err && <p className="text-center text-[13px] text-neg">{err}</p>}
        <Button type="submit" size="lg" className="w-full" loading={proses} disabled={!pinValid(pin)}>
          {tombol}
        </Button>
      </form>
    </Sheet>
  );
}
