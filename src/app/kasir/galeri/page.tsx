"use client";
import { kasirNav } from "@/lib/nav";
import { useStaff } from "@/lib/useStaff";
import { StaffShell } from "@/components/StaffShell";
import { CariGaleri } from "@/components/CariGaleri";
import { Spinner } from "@/components/ui";

export default function KasirGaleri() {
  const { staff, loading, keluar } = useStaff("kasir");
  return (
    <StaffShell nav={kasirNav} staff={staff} onLogout={keluar} title="Galeri pelanggan">
      {loading ? <Spinner /> : <CariGaleri />}
    </StaffShell>
  );
}
