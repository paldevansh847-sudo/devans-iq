import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

const launchPublicCors = {
  ...corsHeaders,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: launchPublicCors })
  }

  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: {
        ...launchPublicCors,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error.' }), {
      status: 500,
      headers: {
        ...launchPublicCors,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    })
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await admin.rpc('get_public_launch_state')
  if (error || !data) {
    return new Response(JSON.stringify({ error: 'Unable to load launch state.' }), {
      status: 500,
      headers: {
        ...launchPublicCors,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    })
  }

  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      ...launchPublicCors,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  })
})
