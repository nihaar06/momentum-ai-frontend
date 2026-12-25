// app/page.tsx: send the visitor to the dashboard or the login page
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Spinner } from "@/components/page-shell";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      router.replace(data.user ? "/dashboard" : "/login");
    });
  }, [router]);

  return (
    <div className="page-bg flex items-center justify-center">
      <Spinner className="w-6 h-6 text-blue-400" />
    </div>
  );
}
