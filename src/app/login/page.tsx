"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isNative } from "@/lib/native";
import {
  GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { ambilStaf } from "@/lib/staff";
import { googleDariAplikasi, googleUntukAplikasi, kodeApp } from "@/lib/appLogin";
import { Button, Field, Input, Logo, Spinner } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Login />
    </Suspense>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function UntukApp({ id }: { id: string }) {
  const [st, setSt] = useState<"siap" | "proses" | "ok" | "gagal">("siap");
  const [err, setErr] = useState("");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-5 text-center">
      <Logo size={96} />
      <h1 className="mt-5 font-display text-[26px]">{st === "ok" ? "Berhasil masuk" : "Masuk ke aplikasi"}</h1>
      {st === "ok" ? (
        <p className="mt-2 text-sm text-ink-2">Kembali ke aplikasi Badak Haircut. Halaman ini boleh ditutup.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-ink-2">Pilih akun Google yang sudah didaftarkan admin sebagai staf.</p>
          <Button variant="secondary" size="lg" className="mt-6 w-full" loading={st === "proses"} onClick={async () => {
            setErr(""); setSt("proses");
            try { await googleUntukAplikasi(id); setSt("ok"); }
            catch (e) {
              const c = (e as { code?: string }).code;
              setErr(c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request" ? "" : "Login Google gagal, coba lagi");
              setSt("gagal");
            }
          }}>
            {st !== "proses" && <GoogleIcon />}
            Lanjutkan dengan Google
          </Button>
          {err && <p className="mt-3 text-[13px] text-neg">{err}</p>}
        </>
      )}
    </main>
  );
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(params.get("tolak") ? "Akun ini tidak punya akses ke halaman tersebut" : "");
  const [loading, setLoading] = useState<"" | "email" | "google">("");
  const [native, setNative] = useState(false);

  useEffect(() => setNative(isNative()), []);
  const appId = kodeApp(params.get("app"));

  const lanjut = async (user: User) => {
    const staf = await ambilStaf(user);
    if (!staf) {
      const setup = await getDoc(doc(db, "config", "setup"));
      if (!setup.exists()) {
        router.replace("/setup/");
        return;
      }
      await signOut(auth);
      throw new Error("bukan-staf");
    }
    const ke = params.get("ke");
    router.replace(ke === "kasir" || staf.role === "kasir" ? "/kasir/" : "/admin/");
  };

  const pesanError = (e: unknown) => {
    const code = (e as { code?: string }).code ?? (e as Error).message;
    if (code === "bukan-staf") return "Akun ini belum didaftarkan admin sebagai staf";
    if (code === "waktu-habis") return "Waktu habis. Coba lagi, lalu selesaikan login Google di browser";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
    if (code === "auth/unauthorized-domain") return "Domain website belum diizinkan di Firebase Authentication";
    if (code === "auth/operation-not-allowed") return "Login Google belum diaktifkan di Firebase";
    return "Email atau kata sandi salah";
  };

  const masukEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setLoading("email");
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pw);
      await lanjut(cred.user);
    } catch (e) {
      setErr(pesanError(e));
      setLoading("");
    }
  };

  const masukGoogle = async () => {
    setErr(""); setLoading("google");
    try {
      if (native) {
        await lanjut(await googleDariAplikasi());
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const cred = await signInWithPopup(auth, provider);
        await lanjut(cred.user);
      }
    } catch (e) {
      setErr(pesanError(e));
      setLoading("");
    }
  };

  if (appId && !native) return <UntukApp id={appId} />;

  return (
    <main className="min-h-dvh md:grid md:grid-cols-2">
      <aside className="hidden flex-col items-center justify-center bg-espresso p-12 text-center text-cream md:flex">
        <Logo size={220} />
        <p className="mt-8 font-display text-[32px] leading-tight">Ruang kerja staf</p>
        <p className="mt-2 max-w-xs text-[15px] text-cream/60">Antrean pembayaran, galeri pelanggan, dan laporan Badak Haircut.</p>
      </aside>

      <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-12">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="md:hidden"><Logo size={88} /></div>
          <h1 className="mt-5 font-display text-[28px] md:mt-0">Masuk staf</h1>
          <p className="mt-1 text-sm text-ink-2">Kasir dan admin Badak Haircut</p>
        </div>

        {(
          <>
            <Button variant="secondary" size="lg" className="w-full" loading={loading === "google"} disabled={!!loading} onClick={masukGoogle}>
              {loading !== "google" && <GoogleIcon />}
              Lanjutkan dengan Google
            </Button>
            {native && loading === "google" && <p className="mt-2 text-center text-[13px] text-ink-3">Selesaikan login di browser, lalu kembali ke aplikasi ini.</p>}
            <div className="my-6 flex items-center gap-3 text-[13px] text-ink-3">
              <span className="h-px flex-1 bg-line" /> atau dengan email <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <form onSubmit={masukEmail} className="space-y-4">
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </Field>
          <Field label="Kata sandi">
            <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
          </Field>
          {err && <p className="text-[13px] text-neg">{err}</p>}
          <Button type="submit" size="lg" className="w-full" loading={loading === "email"} disabled={!!loading}>
            Masuk
          </Button>
        </form>
      </div>
    </main>
  );
}
