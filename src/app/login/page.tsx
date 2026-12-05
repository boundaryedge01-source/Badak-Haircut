"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { Staff } from "@/lib/types";
import { Button, Field, Input, Logo, Spinner } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Login />
    </Suspense>
  );
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(params.get("tolak") ? "Akun ini tidak punya akses ke halaman tersebut" : "");
  const [loading, setLoading] = useState(false);

  const masuk = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pw);
      const s = await getDoc(doc(db, "staff", cred.user.uid));
      if (!s.exists()) throw new Error("bukan-staf");
      const role = (s.data() as Staff).role;
      const ke = params.get("ke");
      router.replace(ke === "kasir" || role === "kasir" ? "/kasir/" : "/admin/");
    } catch (e) {
      setErr((e as Error).message === "bukan-staf" ? "Akun belum terdaftar sebagai staf" : "Email atau kata sandi salah");
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size={88} />
        <h1 className="mt-5 font-display text-[28px]">Masuk staf</h1>
        <p className="mt-1 text-sm text-ink-2">Kasir dan admin Badak Haircut</p>
      </div>
      <form onSubmit={masuk} className="space-y-4">
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Kata sandi">
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
        </Field>
        {err && <p className="text-[13px] text-neg">{err}</p>}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Masuk
        </Button>
      </form>
    </main>
  );
}
