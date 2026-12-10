"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function RealtimeRefresh() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const reportsChannel = supabase
      .channel("civicpulse-reports")
      .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, () => {
        router.refresh();
      })
      .subscribe();
    const votesChannel = supabase
      .channel("report_votes", { config: { private: true } })
      .on("broadcast", { event: "vote_changed" }, () => {
        router.refresh();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(reportsChannel);
      void supabase.removeChannel(votesChannel);
    };
  }, [router]);

  return null;
}
