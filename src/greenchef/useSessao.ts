import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useSessao() {
  const [user, setUser] = useState<User | null>(null);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { setUser(data.user); setPronto(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  // Sessões do modo experimental são utilizadores anónimos do Supabase (claim is_anonymous).
  return { user, pronto, anonimo: !!user?.is_anonymous };
}
