import { type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icone/|downloads/|local-app/|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|exe|zip|command)$).*)',
  ],
}
