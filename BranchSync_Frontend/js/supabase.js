import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://kycbrznvhaswugdtqsyy.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_hYD13E4eLlYwH4BvOj_zQw_QbJtTTQd";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);