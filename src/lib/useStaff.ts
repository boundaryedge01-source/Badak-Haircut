"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { auth, db } from "./firebase";
import type { Role, Staff } from "./types";

/** Penjaga halaman staf. role "admin" hanya untuk admin; "kasir" boleh kasir & admin. */
export function useStaff(perlu: Role) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [staff, setStaff] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.replace(`/login/?ke=${perlu}`);
        return;
      }
      const s = await getDoc(doc(db, "staff", u.uid));
      const data = s.exists() ? (s.data() as Staff) : null;
      if (!data || (perlu === "admin" && data.role !== "admin")) {
        await signOut(auth);
        router.replace(`/login/?ke=${perlu}&tolak=1`);
        return;
      }
      setUser(u);
      setStaff(data);
      setLoading(false);
    });
  }, [perlu, router]);

  return { user, staff, loading, keluar: () => signOut(auth) };
}
